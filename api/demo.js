import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {demoParcels} from '../server/demoData.mjs';

function address(req,env){
  const raw=env.VERCEL==='1'?req.headers['x-vercel-forwarded-for']:req.socket?.remoteAddress;
  if(typeof raw!=='string'||!isIP(raw)||raw.includes('%'))return null;
  if(isIP(raw)===4)return raw;
  const normalized=new URL('http://['+raw+']/').hostname.slice(1,-1);
  const mapped=normalized.match(/^::ffff:([0-9a-f]+):([0-9a-f]+)$/);
  if(!mapped)return normalized;
  return mapped.slice(1).flatMap(s=>[parseInt(s,16)>>8,parseInt(s,16)&255]).join('.');
}

export default function handler(req,res){
  return handleDemo(req,res,process.env);
}
export async function handleDemo(req,res,env,request=fetch,now=Date.now()){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  function send(status,body){
    res.statusCode=status;
    res.end(JSON.stringify(body));
  }
  if(req.method!=='POST')return send(405,{error:'POST requis.'});
  // Un formulaire tiers ne doit pas pouvoir consommer l’essai d’un visiteur.
  if(req.headers['x-woosensi-demo']!=='start' ||
    (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')){
    return send(403,{error:'Ouvre la démo depuis Woosensi.'});
  }
  try{
    const ip=address(req,env);
    const key=env.SUPABASE_SERVICE_ROLE_KEY?.trim()||env.SUPABASE_SECRET_KEY?.trim();
    const url=env.VITE_SUPABASE_URL?.trim()||env.SUPABASE_URL?.trim();
    if(!ip||!key||!url)throw Error();
    const day=new Date(now+3*3600000).toISOString().slice(0,10);
    const reset=Date.parse(day+'T21:00:00Z');
    const fingerprint=createHmac('sha256',key).update('woosensi:demo:'+day+':'+ip).digest('hex');
    const headers={'Content-Type':'application/json',apikey:key};
    if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
    const reply=await request(new URL('/rest/v1/rpc/wsn_claim_demo',url),{
      method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(8000),
      body:JSON.stringify({trial_day:day,fingerprint})
    });
    if(!reply.ok)throw Error();
    const allowed=await reply.json();
    if(allowed===false){
      res.setHeader('Retry-After',String(Math.ceil((reset-now)/1000)));
      return send(429,{error:'L’essai du jour a déjà été utilisé sur cette adresse IP.'});
    }
    if(allowed!==true)throw Error();
    return send(200,{examples:demoParcels(now),remainingMs:reset-now});
  }catch{
    return send(503,{error:'La démo est temporairement indisponible. Réessaie dans un instant.'});
  }
}
