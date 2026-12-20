import {createClient} from '@supabase/supabase-js';
import {config, checkout, newOrder, verify, prices} from '../server/orange.mjs';

async function value(query){
  const {data,error}=await query;
  if(error)throw Error('database');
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
  const env=process.env;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  const send=(code,data)=>{res.statusCode=code;res.end(JSON.stringify(data));};
  const fail=(status,error)=>send(status,{error});
  if(req.method!=='POST')return fail(405,'POST requis.');
  try {
    const c=config(env);
    const action=new URL(req.url,c.origin).searchParams.get('action');
    const db=createClient(env.VITE_SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,
      {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const body=await jsonBody(req);
    let order;
    if(action==='notify'){
      // Le jeton identifie la commande mais ne prouve jamais le paiement.
      if(typeof body?.notif_token!=='string'||!body.notif_token)return fail(400,'Notification incorrecte.');
      order=await value(db.from('om_orders').select('*').eq('notif_token',body.notif_token).maybeSingle());
    }else{
      const bearer=req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
      if(!bearer)return fail(401,'Connexion requise.');
      const {data:{user},error}=await db.auth.getUser(bearer);
      if(error||!user)return fail(401,'Session expirée.');
      const client=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,
        {global:{headers:{Authorization:'Bearer '+bearer}},auth:{persistSession:false,autoRefreshToken:false}});
      const profile=await value(client.rpc('my_subscription'));
      if(!profile||profile.suspended||profile.role==='admin')return fail(403,'Abonnement indisponible.');
      if(action==='options')return send(200,{sandbox:c.sandbox});
      if(action==='create'){
        if(!Object.hasOwn(prices,body?.plan)||typeof body.plan!=='string')return fail(400,'Formule invalide.');
        if(profile.plan==='pro'&&body.plan==='standard')return fail(409,'Attends la fin de ton abonnement Pro.');
        if(c.sandbox&&!env.OM_TEST_USER_IDS?.split(',').map(id=>id.trim()).includes(user.id))
          return fail(403,'Orange Money est en test. Seuls les comptes de test autorisés peuvent payer.');
        if(c.sandbox&&profile.plan!=='free'&&!profile.test_access)return fail(409,'Abonnement réel actif.');
        if(body.sandbox!==c.sandbox)return fail(409,'Mode de paiement modifié. Recharge la page.');
        const recent=await value(db.from('om_orders').select('id').eq('user_id',user.id)
          .gte('created_at',new Date(Date.now()-60000).toISOString()).limit(4));
        if(recent.length>=4)return fail(429,'Patiente une minute avant de réessayer.');
        order=newOrder(user.id,body.plan,c.sandbox);
        await value(db.from('om_orders').insert(order));
        const {url,pay_token,notif_token}=await checkout(c,order);
        await value(db.from('om_orders').update({pay_token,notif_token}).eq('id',order.id).select('id').single());
        return send(200,{url,id:order.id});
      }
      if(action!=='status'||typeof body?.id!=='string'||!/^[a-f0-9]{24}$/.test(body.id))return fail(400,'Commande invalide.');
      order=await value(db.from('om_orders').select('*').eq('id',body.id).eq('user_id',user.id).maybeSingle());
    }
    if(!order)return fail(404,'Commande introuvable.');
    if(order.paid_at)return send(200,{status:'paid'});
    const result=await verify(c,order);
    if(result.status==='paid')await value(db.rpc('wsn_settle',{order_ref:order.id,txn:result.txn}));
    // Demander une nouvelle notification en cas de décalage entre les deux API.
    return send(action==='notify'&&result.status==='pending'?503:200,{status:result.status});
  }catch{
    return fail(503,'Paiement indisponible. Vérifie le statut avant toute nouvelle tentative.');
  }
}
