import {test} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/orange.js';

test('Notification Orange : ignore le statut du navigateur et valide via transactionstatus',async t=>{
  Object.assign(process.env,{OM_DEV_CLIENT_ID:'local',OM_DEV_CLIENT_SECRET:'local',OM_DEV_MERCHANT_KEY:'local',
    OM_SANDBOX:'true',VERCEL_ENV:'development',NODE_ENV:'development',VITE_SUPABASE_URL:'https://db.example',
    SUPABASE_SERVICE_ROLE_KEY:'test-only'});
  let status='PENDING',settlements=0;
  t.mock.method(globalThis,'fetch',async(input:string|Request,init?:RequestInit)=>{
    const url=new URL(String(input));
    if(url.pathname==='/rest/v1/om_orders')return Response.json(url.searchParams.get('notif_token')==='eq.known'?
      [{id:'ref',amount:30000,sandbox:true,pay_token:'private'}]:[]);
    if(url.pathname==='/oauth/v3/token')return Response.json({access_token:'mock'});
    if(url.pathname.endsWith('/transactionstatus')){
      assert.deepEqual(JSON.parse(String(init?.body)),{order_id:'ref',amount:30000,pay_token:'private'});
      return Response.json({status,txnid:'verified'});
    }
    if(url.pathname.endsWith('/wsn_settle')){
      assert.deepEqual(JSON.parse(String(init?.body)),{order_ref:'ref',txn:'verified'});
      settlements++;return new Response(null,{status:204});
    }
    throw Error('Requête imprévue');
  });
  async function notify(token:string){
    const res={statusCode:0,setHeader(){},end(){}};
    await handler({method:'POST',url:'/api/orange?action=notify',body:{notif_token:token,status:'SUCCESS',txnid:'unverified'}},res);
    return res.statusCode;
  }
  assert.equal(await notify('unknown'),404);
  assert.equal(await notify('known'),503);
  assert.equal(settlements,0);
  status='SUCCESS';
  assert.equal(await notify('known'),200);
  assert.equal(settlements,1);
});
