import {createClient} from '@supabase/supabase-js';
import {createHmac,randomBytes} from 'node:crypto';
import {isIP} from 'node:net';
import {mode, config, checkout, newOrder, verify, prices} from '../server/orange.mjs';

// WebPay n'utilise que Auth et REST. Éviter l'initialisation WebSocket de Realtime sous Node 20.
class NoRealtime {
  constructor(){throw Error('Realtime disabled for WebPay');}
}
function supabaseClient(url,key,headers={}){
  return createClient(url,key,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{headers},realtime:{transport:NoRealtime}
  });
}
async function value(query){
  const {data,error}=await query;
  if(error)throw Error('database:'+String(error.code||'unknown'));
  return data;
}
async function jsonBody(req){
  if(req.body!==undefined)return typeof req.body==='string'?JSON.parse(req.body):req.body;
  let body='';
  for await(const part of req){
    body+=part;
    if(body.length>8192)throw Error('body');
  }
  return JSON.parse(body);
}
export default async function handler(req,res){
  return handlePayment(req,res,process.env);
}
export async function handlePayment(req,res,env){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  const send=(code,data)=>{res.statusCode=code;res.end(JSON.stringify(data));};
  const fail=(status,error)=>send(status,{error});
  if(req.method!=='POST')return fail(405,'POST requis.');
  const action=new URL(req.url,'http://localhost').searchParams.get('action');
  if(!['options','notify','create','status','support','support-status','support-notify'].includes(action))return fail(400,'Action inconnue.');
  // Le mode est public. Aucun identifiant ni opération de paiement pour afficher les offres.
  if(action==='options')return send(200,{sandbox:mode(env).sandbox});
  let stage='request';
  try {
    const body=await jsonBody(req);
    const url=env.VITE_SUPABASE_URL?.trim()||env.SUPABASE_URL?.trim();
    const serviceKey=env.SUPABASE_SERVICE_ROLE_KEY?.trim()||env.SUPABASE_SECRET_KEY?.trim();
    const publicKey=env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
    if(action.startsWith('support')){
      const callback=action==='support-notify';
      if(!callback&&(req.headers['x-woosensi-support']!=='1'||
        (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')))
        return fail(403,'Ouvre le paiement depuis Woosensi.');
      stage='configuration';
      const settings=config(env);
      const database=supabaseClient(url,serviceKey);
      const orders=()=>database.from('om_support_orders');
      if(action==='support'){
        if(settings.sandbox){
          const token=req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
          const user=token&&(await supabaseClient(url,publicKey).auth.getUser(token)).data.user;
          if(!user||!env.OM_TEST_USER_IDS?.split(',').map(id=>id.trim()).includes(user.id))
            return fail(403,'Orange Money est en test. Un compte de test autorisé est requis.');
        }
        const ip=env.VERCEL==='1'?req.headers['x-vercel-forwarded-for']:req.socket?.remoteAddress;
        if(!isIP(ip))return fail(400,'Adresse réseau indisponible.');
        const fingerprint=createHmac('sha256',serviceKey).update('support:'+new Date().toISOString().slice(0,10)+':'+ip).digest('hex');
        const support={id:randomBytes(12).toString('hex'),plan:'soutien',amount:5000,sandbox:settings.sandbox};
        stage='orders';
        const reserved=await value(database.rpc('wsn_reserve_support',{
          order_ref:support.id,ip_hash:fingerprint,test_mode:settings.sandbox
        }));
        if(reserved!==true)return fail(429,'Trop de demandes. Patiente une minute.');
        stage='webpayment';
        const payment=await checkout(settings,support);
        stage='save';
        await value(orders().update({pay_token:payment.pay_token,notif_token:payment.notif_token})
          .eq('id',support.id).select('id').single());
        return send(200,{id:support.id,amount:support.amount,sandbox:support.sandbox,url:payment.url,returnOrigin:settings.origin});
      }
      const reference=callback?body?.notif_token:body?.id;
      if(typeof reference!=='string'||!reference||reference.length>512||(!callback&&!/^[a-f0-9]{24}$/.test(reference)))
        return fail(400,'Référence invalide.');
      stage='orders';
      const support=await value(orders().select('*').eq(callback?'notif_token':'id',reference)
        .eq('sandbox',settings.sandbox).maybeSingle());
      if(!support||support.amount!==5000)return fail(404,'Paiement introuvable.');
      if(support.paid_at)return send(200,{status:'paid'});
      if(!callback){
        const claimed=await value(orders().update({checked_at:new Date().toISOString()}).eq('id',support.id)
          .lt('checked_at',new Date(Date.now()-5000).toISOString()).select('id').maybeSingle());
        if(!claimed)return send(200,{status:'pending'});
      }
      stage='transactionstatus';
      const result=await verify(settings,support);
      if(result.status==='paid'){
        stage='settlement';
        await value(orders().update({txn:result.txn,paid_at:new Date().toISOString()})
          .eq('id',support.id).is('paid_at',null));
      }
      return send(callback&&result.status==='pending'?503:200,{status:result.status});
    }
    let user,profile,order;
    if(action==='notify'){
      if(typeof body?.notif_token!=='string'||!body.notif_token)return fail(400,'Notification incorrecte.');
    }else{
      const bearer=req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
      if(!bearer)return fail(401,'Connexion requise.');
      stage='auth';
      if(!url||!publicKey)throw Error('config:VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY');
      const client=supabaseClient(url,publicKey,{Authorization:'Bearer '+bearer});
      const result=await client.auth.getUser(bearer);
      user=result.data.user;
      if(result.error||!user)return fail(401,'Session expirée. Reconnecte-toi.');
      stage='profile';
      profile=await value(client.rpc('my_subscription'));
      if(!profile||profile.id!==user.id||profile.suspended||profile.role==='admin')return fail(403,'Abonnement indisponible.');
    }
    stage='configuration';
    if(!url)throw Error('config:VITE_SUPABASE_URL');
    if(!serviceKey)throw Error('config:SUPABASE_SERVICE_ROLE_KEY');
    const c=config(env);
    const db=supabaseClient(url,serviceKey);
    stage='orders';
    if(action==='notify'){
      // Le jeton identifie la commande mais ne prouve jamais le paiement.
      order=await value(db.from('om_orders').select('*').eq('notif_token',body.notif_token).maybeSingle());
    }else{
      if(action==='create'){
        if(!Object.hasOwn(prices,body?.plan)||typeof body.plan!=='string')return fail(400,'Formule invalide.');
        if(profile.plan==='pro'&&body.plan==='standard')return fail(409,'Attends la fin de ton abonnement Pro.');
        if(c.sandbox&&!env.OM_TEST_USER_IDS?.trim())throw Error('config:OM_TEST_USER_IDS');
        if(c.sandbox&&!env.OM_TEST_USER_IDS?.split(',').map(id=>id.trim()).includes(user.id))
          return fail(403,'Orange Money est en test. Seuls les comptes de test autorisés peuvent payer.');
        if(c.sandbox&&profile.plan!=='free'&&!profile.test_access)return fail(409,'Abonnement réel actif.');
        if(body.sandbox!==c.sandbox)return fail(409,'Mode de paiement modifié. Recharge la page.');
        const recent=await value(db.from('om_orders').select('id').eq('user_id',user.id)
          .gte('created_at',new Date(Date.now()-60000).toISOString()).limit(4));
        if(recent.length>=4)return fail(429,'Patiente une minute avant de réessayer.');
        order=newOrder(user.id,body.plan,c.sandbox);
        await value(db.from('om_orders').insert(order));
        stage='webpayment';
        const {url,pay_token,notif_token}=await checkout(c,order);
        stage='save';
        await value(db.from('om_orders').update({pay_token,notif_token}).eq('id',order.id).select('id').single());
        return send(200,{url,id:order.id,sandbox:order.sandbox,amount:order.amount,returnOrigin:c.origin});
      }
      if(action!=='status'||typeof body?.id!=='string'||!/^[a-f0-9]{24}$/.test(body.id))return fail(400,'Commande invalide.');
      order=await value(db.from('om_orders').select('*').eq('id',body.id).eq('user_id',user.id).maybeSingle());
    }
    if(!order)return fail(404,'Commande introuvable.');
    if(order.paid_at)return send(200,{status:'paid',sandbox:order.sandbox});
    stage='transactionstatus';
    const result=await verify(c,order);
    stage='settlement';
    if(result.status==='paid')await value(db.rpc('wsn_settle',{order_ref:order.id,txn:result.txn}));
    // Demander une nouvelle notification en cas de décalage entre les deux API.
    return send(action==='notify'&&result.status==='pending'?503:200,{status:result.status,...(action==='status'?{sandbox:order.sandbox}:{})});
  }catch(error){
    const reason=error instanceof Error?error.message:'';
    // Aucun corps de requête, jeton, URL privée ni réponse brute dans les journaux.
    const code=/^(config:[A-Z_, ]+|database:[A-Z0-9_]+|Orange HTTP [0-9]{3})$/.test(reason)?reason:'unavailable';
    if(code==='Orange HTTP 429'){
      const retryAfter=error.retryAfter??60;
      console.error('[WebPay]',action,stage,code,error.service,retryAfter);
      res.setHeader('Retry-After',String(retryAfter));
      if(stage==='webpayment')return send(429,{retryAfter,error:'Orange Money limite temporairement les demandes de paiement.'});
      return send(503,{retryAfter,error:'Confirmation Orange Money en attente. La vérification reprendra après le délai indiqué par Orange.'});
    }
    console.error('[WebPay]',action,stage,code);
    if(stage==='request')return fail(400,'Requête invalide.');
    if(code.startsWith('config:'))return fail(503,'Configuration serveur à vérifier ('+code.slice(7)+').');
    if(stage==='webpayment')return fail(502,'Orange Money n’a pas fourni de lien de paiement. Réessaie plus tard.');
    if(stage==='orders'||stage==='save')return fail(503,'Accès aux commandes de paiement indisponible. Contacte l’équipe Woosensi.');
    if(stage==='profile'||stage==='auth')return fail(503,'Impossible de vérifier ton compte. Réessaie dans un instant.');
    return fail(503,'Confirmation en attente. Vérifie le statut avant toute nouvelle tentative.');
  }
}
