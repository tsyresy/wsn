import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handlePayment} from '../api/orange.js';

const env={
  VERCEL_ENV:'development',VITE_SUPABASE_URL:'https://db.example',
  VITE_SUPABASE_PUBLISHABLE_KEY:'public-test',SUPABASE_SERVICE_ROLE_KEY:'private-test',
  OM_DEV_CLIENT_ID:'test',OM_DEV_CLIENT_SECRET:'fake',OM_DEV_MERCHANT_KEY:'test',
  OM_BASE_URL:'https://site.example',OM_TEST_USER_IDS:'user-1'
};
async function call(action:string,body:object,settings:object,token='session'){
  let output:any;
  const req={url:'/api/orange?action='+action,method:'POST',headers:{authorization:token?'Bearer '+token:''},body};
  const res={statusCode:0,setHeader(){},end(raw:string){output=JSON.parse(raw)}};
  await handlePayment(req,res,settings);
  return {status:res.statusCode,data:output};
}

test('Ouverture des offres sans appel réseau ni secret, contrôle du mode serveur',async t=>{
  const fetchMock=t.mock.method(globalThis,'fetch',()=>{throw Error('appel inattendu')});
  assert.deepEqual(await call('options',{},{}),{status:200,data:{sandbox:true}});
  assert.deepEqual(await call('options',{},{VERCEL_ENV:'production',OM_SANDBOX:'false'}),{status:200,data:{sandbox:false}});
  assert.equal((await call('create',{},env,'')).status,401);
  assert.equal(fetchMock.mock.calls.length,0);
});

test('Compte Free de test : configuration, transaction WebPay et validation de la commande',async t=>{
  let order:any;
  let applied=false;
  const input={plan:'standard',amount:1,sandbox:true};
  t.mock.method(globalThis,'fetch',async(path:string,init:RequestInit)=>{
    const url=new URL(String(path));
    const method=init.method||'GET';
    const body=String(init.body??'');
    if(url.pathname==='/auth/v1/user')return Response.json({id:'user-1'});
    if(url.pathname==='/rest/v1/rpc/my_subscription'){
      assert.equal(new Headers(init.headers).get('authorization'),'Bearer session');
      return Response.json({id:'user-1',role:'user',plan:'free',suspended:false});
    }
    if(url.pathname==='/rest/v1/om_orders'){
      assert.equal(new Headers(init.headers).get('apikey'),'private-test');
      if(method==='POST'){
        order=JSON.parse(body);
        assert.equal(order.amount,10000);
        assert.equal(order.user_id,'user-1');
        return new Response(null,{status:201});
      }
      if(method==='PATCH'){
        Object.assign(order,JSON.parse(body));
        return Response.json({id:order.id});
      }
      assert.equal(url.searchParams.get('user_id'),'eq.user-1');
      return Response.json(order?[order]:[]);
    }
    if(url.pathname==='/oauth/v3/token')return Response.json({access_token:'mock'});
    if(url.pathname.endsWith('/dev/v1/webpayment')){
      assert.equal(JSON.parse(body).currency,'OUV');
      assert.equal(JSON.parse(body).notif_url,'https://site.example/api/orange?action=notify');
      return Response.json({payment_url:'https://mpayment.orange-money.com/pay',pay_token:'pay',notif_token:'notification'});
    }
    if(url.pathname.endsWith('/transactionstatus'))return Response.json({txnid:'txn',status:'SUCCESS',order_id:order.id,amount:10000,currency:'OUV'});
    if(url.pathname.endsWith('/wsn_settle')){applied=true;return new Response(null,{status:204})}
    throw Error('Requête inattendue');
  });
  const missing=await call('create',input,{...env,SUPABASE_SERVICE_ROLE_KEY:''});
  assert.match(missing.data.error,/SUPABASE_SERVICE_ROLE_KEY/);
  assert.equal((await call('create',input,{...env,OM_TEST_USER_IDS:'other'})).status,403);
  assert.equal((await call('create',{...input,sandbox:false},env)).status,409);
  assert.equal(order,undefined);
  const created=await call('create',input,env);
  assert.equal(created.status,200);
  assert.equal(created.data.id,order.id);
  assert.equal(created.data.sandbox,true);
  assert.equal(created.data.amount,10000);
  assert.equal(created.data.returnOrigin,'https://site.example');
  assert.equal(order.notif_token,'notification');
  assert.equal(applied,false);
  assert.deepEqual((await call('status',{id:order.id},env)).data,{status:'paid',sandbox:true});
  assert.equal(applied,true);
});

test('Un délai Orange long est transmis au client sans autre appel ni création en double',async t=>{
  let orders=0,tokens=0;
  t.mock.method(globalThis,'fetch',async(path:string,init:RequestInit)=>{
    const url=new URL(String(path));
    if(url.pathname==='/auth/v1/user')return Response.json({id:'user-1'});
    if(url.pathname.endsWith('my_subscription'))return Response.json({id:'user-1',role:'user',plan:'free'});
    if(url.pathname.endsWith('om_orders')){
      if(init.method==='POST')orders++;
      return Response.json([]);
    }
    if(url.pathname.includes('oauth')){
      tokens++;
      return new Response(null,{status:429,headers:{'Retry-After':'45'}});
    }
    throw Error('Appel inattendu');
  });
  const result=await call('create',{plan:'standard',sandbox:true},env);
  assert.equal(result.status,429);
  assert.equal(result.data.retryAfter,45);
  assert.equal(orders,1);
  assert.equal(tokens,1);
});
