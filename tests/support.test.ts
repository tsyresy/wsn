import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handlePayment} from '../api/orange.js';

const settings={
  VERCEL_ENV:'production',OM_SANDBOX:'false',VITE_SUPABASE_URL:'https://db.example',
  SUPABASE_SERVICE_ROLE_KEY:'test',OM_PROD_CLIENT_ID:'support-test',
  OM_PROD_CLIENT_SECRET:'mock',OM_PROD_MERCHANT_KEY:'fake',OM_BASE_URL:'https://site.example'
};
async function call(action:string,body:object,env=settings){
  let data:any;
  const req={url:'/api/orange?action='+action,method:'POST',headers:{'x-woosensi-support':'1'},
    socket:{remoteAddress:'127.0.0.1'},body};
  const res={statusCode:0,setHeader(){},end(raw:string){data=JSON.parse(raw)}};
  await handlePayment(req,res,env);
  return {status:res.statusCode,data};
}

test('Soutien : paiement indépendant, montant fixe, confirmation serveur obligatoire',async context=>{
  let order:any,amount=5000,status='PENDING',settlements=0,reserve=true;
  context.mock.method(globalThis,'fetch',async(input:string,init:RequestInit)=>{
    const url=new URL(String(input));
    const path=url.pathname;
    if(path==='/oauth/v3/token')return Response.json({access_token:'mock'});
    const body=init?.body?JSON.parse(String(init.body)):{};
    if(path.endsWith('/wsn_reserve_support')){
      assert.equal(body.ip_hash.length,64);
      order={id:body.order_ref,sandbox:false,amount:5000};
      return Response.json(reserve);
    }
    if(path.endsWith('/webpayment')){
      assert.equal(body.amount,5000);
      assert.equal(body.currency,'MGA');
      assert.equal(body.notif_url,'https://site.example/api/orange?action=support-notify');
      return Response.json({payment_url:'https://mpayment.orange-money.com/test',pay_token:'private',notif_token:'notify'});
    }
    if(path==='/rest/v1/om_support_orders'){
      if(init.method==='PATCH'){
        Object.assign(order,body);
        if(body.paid_at){settlements++;return new Response(null,{status:204})}
        return Response.json([order]);
      }
      return Response.json([order]);
    }
    if(path.endsWith('/transactionstatus')){
      assert.equal(body.pay_token,'private');
      return Response.json({status,amount,txnid:'server',currency:'MGA'});
    }
    throw Error('Accès inattendu');
  });
  assert.equal((await call('support',{},{...settings,OM_SANDBOX:'true'})).status,403);
  const start=await call('support',{amount:1,plan:'pro'});
  assert.equal(start.status,200);
  assert.equal(start.data.amount,5000);
  assert.equal(start.data.pay_token,undefined);
  const request={id:start.data.id,status:'paid'};
  assert.equal((await call('support-status',request)).data.status,'pending');
  status='CANCELLED';
  assert.equal((await call('support-status',request)).data.status,'failed');
  status='SUCCESS';amount=1;
  assert.equal((await call('support-status',request)).status,503);
  assert.equal(settlements,0);
  amount=5000;
  assert.equal((await call('support-notify',{notif_token:'notify'})).data.status,'paid');
  assert.equal((await call('support-status',request)).data.status,'paid');
  assert.equal(order.txn,'server');
  assert.equal(settlements,1);
  reserve=false;
  assert.equal((await call('support',{})).status,429);
});
