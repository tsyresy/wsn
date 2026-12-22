import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkout,config,newOrder,verify} from '../server/orange.mjs';
const env={OM_DEV_CLIENT_ID:'dev',OM_DEV_CLIENT_SECRET:'s',OM_DEV_MERCHANT_KEY:'m',
  OM_PROD_CLIENT_ID:'prod',OM_PROD_CLIENT_SECRET:'s',OM_PROD_MERCHANT_KEY:'m'};
test('Orange : sélection des clés, isolation test et tarifs serveur',()=>{
  assert.equal(config(env).id,'dev');
  assert.equal(config({...env,VERCEL_ENV:'production'}).sandbox,true);
  assert.equal(config({...env,VERCEL_ENV:'preview',OM_SANDBOX:'false'}).sandbox,true);
  const live=config({...env,VERCEL_ENV:'production',OM_SANDBOX:'false'});
  assert.equal(live.id,'prod');
  assert.match(live.endpoint,/\/mg\//);
  assert.equal(newOrder('x','standard',true).amount,10000);
  assert.equal(newOrder('x','pro',false).amount,30000);
  assert.throws(()=>newOrder('x','free',true));
});
test('Orange : seul le statut serveur correspondant peut activer la formule',async t=>{
  const c=config(env);
  const order={...newOrder('user','standard',true),pay_token:'pay'};
  let result:Record<string,unknown>={status:'PENDING'};
  t.mock.method(globalThis,'fetch',async(url:string)=>Response.json(url.includes('oauth')?{access_token:'fake'}:result));
  assert.equal((await verify(c,order)).status,'pending');
  result={status:'SUCCESS',txnid:'txn',amount:10};
  await assert.rejects(verify(c,order));
  result={status:'SUCCESS',txnid:'txn',amount:10000,order_id:order.id};
  assert.deepEqual(await verify(c,order),{status:'paid',txn:'txn'});
  await assert.rejects(verify(c,{...order,sandbox:false}));
});
test('WebPay : OUV en DEV et en sandbox Vercel, MGA en production réelle',async t=>{
  const sent:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if(url.includes('oauth'))return Response.json({access_token:'fake'});
    sent.push(JSON.parse(String(init.body)).currency);
    return Response.json({payment_url:'https://mpayment.orange-money.com/',pay_token:'fake',notif_token:'fake'});
  });
  for(const mode of [{VERCEL_ENV:'development',OM_SANDBOX:'false'},
    {VERCEL_ENV:'production',OM_SANDBOX:'true'},{VERCEL_ENV:'production',OM_SANDBOX:'false'}]){
    const c=config({...env,...mode});
    await checkout(c,newOrder('user','standard',c.sandbox));
  }
  assert.deepEqual(sent,['OUV','OUV','MGA']);
});
test('WebPay cible directement le domaine www pour les retours et la notification',()=>{
  const production={...env,VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:'wsn.vercel.app'};
  assert.equal(config(production).origin,'https://www.woosensi.com');
  assert.equal(config({...production,OM_BASE_URL:'https://woosensi.com/'}).origin,'https://www.woosensi.com');
  assert.equal(config({...production,OM_BASE_URL:'https://test.example/'}).origin,'https://test.example');
  assert.throws(()=>config({...production,OM_BASE_URL:'http://test.example/'}));
});

test('WebPay réutilise le jeton et la même commande après une limitation courte',async t=>{
  let tokens=0;
  const bodies:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    if(url.includes('oauth')){
      tokens++;
      return Response.json({access_token:'mock',expires_in:3600});
    }
    assert.equal(new Headers(init.headers).get('Authorization'),'Bearer mock');
    if(url.endsWith('transactionstatus'))return Response.json({status:'PENDING'});
    bodies.push(String(init.body));
    if(bodies.length===1)return new Response(null,{status:429,headers:{'Retry-After':'1'}});
    return Response.json({payment_url:'https://mpayment.orange-money.com/pay',pay_token:'p',notif_token:'n'});
  });
  const c=config({...env,OM_DEV_CLIENT_ID:'retry'});
  const order=newOrder('user','standard',true);
  const payment=await checkout(c,order);
  assert.equal(bodies.length,2);
  assert.equal(bodies[0],bodies[1]);
  await verify(c,{...order,pay_token:payment.pay_token});
  assert.equal(tokens,1);
});

test('WebPay ne relance pas une commande si la réponse est incertaine',async t=>{
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    if(url.includes('oauth'))return Response.json({access_token:'mock'});
    calls++;
    throw new Error('timeout');
  });
  await assert.rejects(checkout(config(env),newOrder('user','standard',true)),/timeout/);
  assert.equal(calls,1);
});
