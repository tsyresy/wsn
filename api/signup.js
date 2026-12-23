import {createClient} from '@supabase/supabase-js';
import {isIP} from 'node:net';
import {googleTransport,sender} from '../server/mailer.mjs';

function invitation(email,code){
  const preview='Ouvre ce message pour consulter ton code de vérification Woosensi. Il expire dans 10 minutes. Ne communique jamais ce code à une autre personne. Si tu n’as pas demandé cette inscription, aucune action n’est nécessaire.';
  const intro='Saisis ce code sur la page d’inscription Woosensi pour confirmer ton adresse e-mail.';
  const note='Ce code est valable 10 minutes. Ne le partage avec personne. Si tu n’as pas demandé cette inscription, ignore cet e-mail.';
  return {from:sender,replyTo:sender.address,to:{address:email,name:''},subject:'Woosensi · Confirme ton adresse e-mail',
    text:[intro,note,code].join('\n\n'),
    html:`<!doctype html><html lang="fr"><body style="margin:0;background:#edf3f6;font:16px/1.6 Arial,sans-serif;color:#122337">
    <div aria-hidden="true" style="display:none!important;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${preview}${'&zwnj;&nbsp;'.repeat(80)}</div>
    <div style="padding:32px 14px;max-width:520px;margin:auto">
    <div style="background:#101b32;color:white;padding:24px 30px;border-radius:20px 20px 0 0;font-size:25px"><b>woosensi<span style="color:#ff802f">.</span></b></div>
    <div style="background:white;padding:28px;border-radius:0 0 20px 20px">
    <h1 style="font-size:24px;margin:0">Bienvenue à bord !</h1><p>${intro}</p>
    <div style="text-align:center;background:#e8f6f6;color:#104356;font:bold 30px monospace;letter-spacing:5px;padding:20px 0;border-radius:14px">${code}</div>
    <p style="color:#506177;font-size:14px;margin:24px 0 0">${note}</p></div></div></body></html>`};
}

export default function handler(req,res){
  return handleSignup(req,res,process.env);
}

export async function handleSignup(req,res,env,client=createClient,transport=googleTransport){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  function send(status,body){
    res.statusCode=status;
    res.end(JSON.stringify(body));
  }
  if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')
    return send(400,{error:'Requête invalide.'});
  try{
    let body=req.body;
    if(body===undefined){
      let raw='';
      for await(const chunk of req){
        raw+=chunk;
        if(raw.length>4096)return send(413,{error:'Requête trop longue.'});
      }
      body=JSON.parse(raw);
    }
    const {action,challenge,code,password}=body||{};
    const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
    if(email.length>254||! /^[a-z0-9._%+\-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))
      return send(400,{error:'Adresse e-mail invalide.'});
    const db=client(env.VITE_SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY||env.SUPABASE_SECRET_KEY,
      {auth:{persistSession:false,autoRefreshToken:false}});
    if(action==='send'){
      const ip=env.VERCEL==='1'?req.headers['x-vercel-forwarded-for']:req.socket?.remoteAddress;
      if(!isIP(ip))throw Error();
      const {data,error}=await db.rpc('issue_signup_otp',{mail:email,client_ip:ip});
      if(error)throw error;
      if(!data)return send(429,{error:'Trop de demandes. Patiente avant de demander un nouveau code.'});
      await transport(env).sendMail(invitation(email,data.code));
      return send(200,{challenge:data.challenge});
    }
    if(action!=='verify'||typeof challenge!=='string'||! /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(challenge)
      ||typeof code!=='string'||! /^[A-Z0-9]{6}$/.test(code)||typeof password!=='string'||password.length<8||password.length>256
      ||!(password.length>=12||/\d|[^a-zA-Z0-9]/.test(password)||(/[a-z]/.test(password)&&/[A-Z]/.test(password))))
      return send(400,{error:'Vérifie le code et la robustesse du mot de passe.'});
    const {data,error}=await db.rpc('consume_signup_otp',{mail:email,token:challenge,answer:code});
    if(error)throw error;
    if(data!==true)return send(400,{error:'Code incorrect, expiré ou bloqué après 5 essais.'});
    const result=await db.auth.admin.createUser({email,password,email_confirm:true});
    if(result.error){
      if(result.error.code==='email_exists'||result.error.status===422)
        return send(409,{error:'Création impossible. Vérifie ton mot de passe ou connecte-toi si tu as déjà un compte.'});
      throw result.error;
    }
    return send(200,{created:true});
  }catch{
    return send(503,{error:'Inscription indisponible. Réessaie avec un nouveau code dans quelques instants.'});
  }
}
