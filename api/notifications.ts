import type {IncomingMessage,ServerResponse} from 'node:http';
import {googleTransport,compose} from '../server/mailer.mjs';
import {runMail} from '../server/mailWorker.js';

export default async function handler(req:IncomingMessage,res:ServerResponse){
 res.setHeader('Cache-Control','private, no-store');
 res.setHeader('Content-Type','application/json');
 function finish(code:number,data:object={}){
  res.statusCode=code;
  res.end(JSON.stringify(data));
 }
 if(req.method!=='POST')return finish(405);
 const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/)?.[1];
 if(!token)return finish(401);
 const env=process.env;
 const url=env.VITE_SUPABASE_URL?.trim()||env.SUPABASE_URL?.trim();
 const key=env.SUPABASE_SERVICE_ROLE_KEY?.trim()||env.SUPABASE_SECRET_KEY?.trim();
 if(!url||!key||env.VERCEL_ENV!=='production')return finish(503);
 async function rpc(name:string,params:Record<string,unknown>={}){
  const response=await fetch(new URL('/rest/v1/rpc/'+name,url),{
    method:'POST',headers:{'Content-Type':'application/json',apikey:key!,
      ...(key!.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key})},
    body:JSON.stringify(params),redirect:'error',signal:AbortSignal.timeout(6000)
  });
  if(!response.ok)throw Error('database');
  return response.status===204?null:response.json();
 }
 try{
   if(await rpc('wsn_mail_start',{token})!==true)return finish(401);
   const transport=googleTransport(env);
   const report=await runMail(rpc,async(to,items)=>{
     const result=await transport.sendMail(compose(to,items));
     if(result.accepted?.length!==1)throw Error('rejected');
   },Date.now()+30000);
   return finish(report.failed?502:200,report);
 }catch{return finish(503,{error:'Service de notification indisponible.'})}
}
