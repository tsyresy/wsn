import {randomUUID} from 'node:crypto';
import {notices,type Account,type Notice} from './mailRules.ts';

type Rpc=(name:string,params?:Record<string,unknown>)=>Promise<unknown>;
type Send=(recipient:string,items:Notice[])=>Promise<void>;
export async function deliver(account:Account,rpc:Rpc,send:Send,now=Date.now()){
 const items=notices(account,now);
 if(!items.length)return false;
 const batch_id=randomUUID();
 const keys=await rpc('wsn_mail_claim',{account_id:account.owner,recipient:account.email,
   expected_tier:account.tier,expected_expiry:account.expires,batch_id,event_keys:items.map(i=>i.key)});
 if(!Array.isArray(keys))throw Error('claim');
 const reserved=items.filter(item=>keys.includes(item.key));
 if(!reserved.length)return false;
 await send(account.email,reserved);
 await rpc('wsn_mail_done',{batch_id});
 return true;
}

export async function runMail(rpc:Rpc,send:Send,deadline:number){
 const report={checked:0,sent:0,failed:0};
 while(Date.now()<deadline&&report.checked<200){
   const accounts=await rpc('wsn_mail_batch') as Account[];
   if(!Array.isArray(accounts)||!accounts.length)break;
   for(const account of accounts){
     if(Date.now()>=deadline)return report;
     report.checked++;
     try{
       if(await deliver(account,rpc,send))report.sent++;
     }catch(error){
       report.failed++;
       if((error as {code?:string})?.code==='EAUTH')return report;
     }
   }
   if(accounts.length<10)break;
 }
 return report;
}
