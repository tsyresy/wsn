import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleDemo} from '../api/demo.js';

function fixture(){
 const seen=new Set<string>();
 const env={VERCEL:'1',VITE_SUPABASE_URL:'https://example.org',SUPABASE_SERVICE_ROLE_KEY:'fake-service-key'};
 const database=async (_url:URL,opts:RequestInit)=>{
   const body=String(opts.body);
   const allowed=!seen.has(body);
   seen.add(body);
   return Response.json(allowed);
 };
 async function start(ip:string,now='2026-12-21T20:59:59Z',custom={},backend=database){
   const headers:Record<string,string>={};
   let data:any;
   const res={statusCode:0,setHeader:(k:string,v:string)=>{headers[k]=v},end:(v:string)=>{data=JSON.parse(v)}};
   const req={method:'POST',headers:{'x-woosensi-demo':'start','x-vercel-forwarded-for':ip,'x-forwarded-for':'203.0.113.22'},...custom};
   await handleDemo(req,res,env,backend,Date.parse(now));
   return {status:res.statusCode,headers,data};
 }
 return {start,seen};
}
test('Démo : un seul accès par IP, avec rotation à minuit GMT+3',async()=>{
 const {start,seen}=fixture();
 const a=await start('192.0.2.1');
 assert.equal(a.status,200);assert.equal(a.data.examples.length,5);assert.equal(a.data.remainingMs,1000);
 const b=await start('::ffff:192.0.2.1');
 assert.equal(b.status,429);assert.equal(b.headers['Retry-After'],'1');assert.ok(!b.data.examples);
 assert.equal((await start('192.0.2.2')).status,200);
 assert.equal((await start('192.0.2.1','2026-12-21T21:00:00Z')).status,200);
 assert.equal(seen.size,3);
 const requests=Array.from(seen,v=>JSON.parse(v));
 assert.equal(requests[2].trial_day,'2026-12-22');
 assert.notEqual(requests[0].fingerprint,requests[2].fingerprint);
 for(const payload of seen)assert.doesNotMatch(payload,/192\.0|fake-service/);
});
test('Démo : IPv6 normalisée, IP absente, requêtes tierces et panne',async()=>{
 const {start,seen}=fixture();
 assert.equal((await start('2001:db8::1')).status,200);
 assert.equal((await start('2001:0db8:0:0:0:0:0:1')).status,429);
 assert.equal((await start('')).status,503);
 assert.equal((await start('192.0.2.1',undefined,{method:'GET'})).status,405);
 assert.equal((await start('192.0.2.1',undefined,{headers:{'sec-fetch-site':'cross-site','x-woosensi-demo':'start'}})).status,403);
 assert.equal((await start('192.0.2.1',undefined,{},async()=>Response.error())).status,503);
 assert.equal(seen.size,1);
});
