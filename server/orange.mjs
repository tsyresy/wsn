import { randomBytes } from 'node:crypto';

export const prices = {standard:10000, pro:30000};
export function mode(env) {
  const online = ['production','preview'].includes(env.VERCEL_ENV) || (!env.VERCEL_ENV && env.NODE_ENV==='production');
  const sandbox = !online || env.VERCEL_ENV==='preview' || env.OM_SANDBOX?.trim()!=='false';
  return {sandbox, online};
}
export function config(env) {
  const {sandbox,online}=mode(env);
  const fields=['CLIENT_ID','CLIENT_SECRET','MERCHANT_KEY'];
  const read=prefix=>fields.map(name=>env[prefix+name]?.trim());
  let prefix=online?'OM_PROD_':'OM_DEV_';
  // Accepter un jeu DEV complet en sandbox uniquement, sans mélanger les identifiants.
  if(online&&sandbox&&!read(prefix).some(Boolean)&&read('OM_DEV_').every(Boolean))prefix='OM_DEV_';
  const [id,secret,merchant]=read(prefix);
  const missing=fields.filter(name=>!env[prefix+name]?.trim()).map(name=>prefix+name);
  if(missing.length)throw Error('config:'+missing.join(', '));
  const origin=env.OM_BASE_URL?.trim()||env.VITE_SITE_URL?.trim()||'https://www.woosensi.com';
  let base;
  try {base=new URL(origin)}catch{throw Error('config:OM_BASE_URL')}
  if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)
    throw Error('config:OM_BASE_URL');
  // Le domaine nu redirige en 308. Orange doit joindre directement la destination du POST.
  if(base.origin==='https://woosensi.com')base.hostname='www.woosensi.com';
  return {sandbox, merchant, id, secret, origin:base.origin,
    endpoint:'https://api.orange.com/orange-money-webpay/'+(sandbox?'dev':'mg')+'/v1/'};
}

async function post(url,authorization,body,type='application/json'){
  const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
    headers:{Authorization:authorization,'Content-Type':type,Accept:'application/json'},body});
  if(res.status===429){
    const header=res.headers.get('retry-after')?.trim();
    const seconds=header && /^\d+$/.test(header)?Number(header):(Date.parse(header)-Date.now())/1000;
    const retryAfter=Number.isFinite(seconds)?Math.max(1,Math.ceil(seconds)):null;
    throw Object.assign(Error('Orange HTTP 429'),{retryAfter,service:url.includes('/oauth/')?'oauth':'webpay'});
  }
  if(!res.ok)throw Error('Orange HTTP '+res.status);
  return res.json();
}

// Cache privé par instance serveur. Les appels simultanés partagent la même demande.
let cached;
export async function accessToken(c){
  if(cached?.id===c.id && cached.secret===c.secret && cached.endpoint===c.endpoint &&
    (cached.pending || cached.until>Date.now()))return cached.pending || cached.token;
  const entry={id:c.id,secret:c.secret,endpoint:c.endpoint};
  cached=entry;
  const credentials=Buffer.from(c.id+':'+c.secret).toString('base64');
  const start=Date.now();
  const response=post('https://api.orange.com/oauth/v3/token','Basic '+credentials,
    'grant_type=client_credentials','application/x-www-form-urlencoded');
  // Ne jamais exposer la réponse OAuth complète aux appelants concurrents.
  entry.pending=response.then(data=>{
    if(!data.access_token)throw Error('OAuth');
    entry.until=start+Math.max(0,Number(data.expires_in||0)-60)*1000;
    entry.token=data.access_token;
    return entry.token;
  }).finally(()=>{entry.pending=null});
  return entry.pending;
}
async function request(c,path,data){
  const body=JSON.stringify(data);
  for(let attempt=0;;attempt++){
    let token;
    try{
      token=await accessToken(c);
      return await post(c.endpoint+path,'Bearer '+token,body);
    }catch(error){
      if(error.message==='Orange HTTP 401' && cached?.token===token)cached=undefined;
      // Un seul nouvel essai après refus explicite, jamais après une réponse incertaine.
      if(attempt===0 && error.message==='Orange HTTP 429' && (error.retryAfter??2)<=3){
        await new Promise(resolve=>setTimeout(resolve,(error.retryAfter??2)*1000));
        continue;
      }
      throw error;
    }
  }
}
export function newOrder(user,plan,sandbox){
  if(!Object.hasOwn(prices,plan))throw Error('plan');
  return {id:randomBytes(12).toString('hex'),user_id:user,plan,amount:prices[plan],sandbox};
}
export async function checkout(c,order){
  const back=c.origin+'/connexion?order='+order.id;
  const notification=order.plan==='soutien'?'support-notify':'notify';
  const result=await request(c,'webpayment',{
    merchant_key:c.merchant,currency:c.sandbox?'OUV':'MGA',order_id:order.id,amount:order.amount,
    return_url:back,cancel_url:back+'&cancel=1',notif_url:c.origin+'/api/orange?action='+notification,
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
