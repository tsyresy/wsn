import { randomBytes } from 'node:crypto';

export const prices = {standard:10000, pro:30000};
export function config(env) {
  const online = ['production','preview'].includes(env.VERCEL_ENV) || (!env.VERCEL_ENV && env.NODE_ENV==='production');
  const prefix = online ? 'OM_PROD_' : 'OM_DEV_';
  const sandbox = !online || env.VERCEL_ENV==='preview' || env.OM_SANDBOX!=='false';
  const base = new URL(env.OM_BASE_URL || env.VITE_SITE_URL || 'https://woosensi.com');
  const [id,secret,merchant] = ['CLIENT_ID','CLIENT_SECRET','MERCHANT_KEY'].map(name=>env[prefix+name]?.trim());
  if (!id || !secret || !merchant || base.protocol!=='https:') throw Error('configuration');
  return {sandbox, merchant, id, secret, origin:base.origin,
    endpoint:'https://api.orange.com/orange-money-webpay/'+(sandbox?'dev':'mg')+'/v1/'};
}

async function post(url,authorization,body,type='application/json'){
  const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
    headers:{Authorization:authorization,'Content-Type':type,Accept:'application/json'},body});
  if(!res.ok)throw Error('Orange HTTP '+res.status);
  return res.json();
}

export async function accessToken(c){
  const credentials=Buffer.from(c.id+':'+c.secret).toString('base64');
  const data=await post('https://api.orange.com/oauth/v3/token','Basic '+credentials,
    'grant_type=client_credentials','application/x-www-form-urlencoded');
  if(!data.access_token)throw Error('OAuth');
  return data.access_token;
}
async function request(c,path,data){
  return post(c.endpoint+path,'Bearer '+await accessToken(c),JSON.stringify(data));
}
export function newOrder(user,plan,sandbox){
  if(!Object.hasOwn(prices,plan))throw Error('plan');
  return {id:randomBytes(12).toString('hex'),user_id:user,plan,amount:prices[plan],sandbox};
}
export async function checkout(c,order){
  const back=c.origin+'/connexion?order='+order.id;
  const result=await request(c,'webpayment',{
    merchant_key:c.merchant,currency:c.sandbox?'OUV':'MGA',order_id:order.id,amount:order.amount,
    return_url:back,cancel_url:back+'&cancel=1',notif_url:c.origin+'/api/orange?action=notify',
    lang:'fr',reference:'Woosensi '+order.plan
  });
  const url=new URL(result.payment_url);
  if(url.protocol!=='https:' || !['mpayment.orange-money.com','webpayment.orange-money.com'].includes(url.hostname) || !result.pay_token || !result.notif_token)throw Error('WebPay');
  return {url:url.href,pay_token:result.pay_token,notif_token:result.notif_token};
}
export async function verify(c,order){
  if(c.sandbox!==order.sandbox || !order.pay_token)throw Error('order');
  const result=await request(c,'transactionstatus',{
    order_id:order.id,amount:order.amount,pay_token:order.pay_token
  });
  if(result.status!=='SUCCESS')return {status:['FAILED','EXPIRED','CANCELLED'].includes(result.status)?'failed':'pending'};
  if(!result.txnid || (result.order_id!=null && result.order_id!==order.id) ||
    (result.amount!=null && Number(result.amount)!==order.amount) ||
    (result.pay_token!=null && result.pay_token!==order.pay_token) ||
    (result.currency!=null && result.currency!==(order.sandbox?'OUV':'MGA')))throw Error('mismatch');
  return {status:'paid',txn:String(result.txnid)};
}
