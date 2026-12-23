import {pages} from './seo/pages';

type Referral='referral_chatgpt'|'referral_gemini'|'referral_perplexity';
const referrals=new Map<string,Referral>([
 ['https://chatgpt.com','referral_chatgpt'],
 ['https://chat.openai.com','referral_chatgpt'],
 ['https://gemini.google.com','referral_gemini'],
 ['https://www.perplexity.ai','referral_perplexity'],
 ['https://perplexity.ai','referral_perplexity'],
] as const);

export function referralEvent(path:string,referrer:string){
 if(!Object.hasOwn(pages,path)||!referrer)return;
 try{
   const {origin,protocol}=new URL(referrer);
   if(protocol==='https:')return referrals.get(origin);
 }catch{return;}
}

type Action=Referral|'freight_used'|'cbm_used'|'currency_used'|'demo_start'|'sign_up'|'first_parcel'|'subscription_paid';
const sent=new Set<Action>();
export function track(event:Action){
 startMeasurement();
 if(!started||sent.has(event)||!allowed())return;
 sent.add(event);
 // GTM configure la destination. Une seule commande GA4, sans seconde balise de page.
 const browser=window as Window & {gtag?:(type:'event',action:Action,options:{send_to:string})=>void};
 browser.gtag?.('event',event,{send_to:'G-Y2KV3DXLRG'});
}
export function allowed(){
 try{return localStorage.getItem('ws-audience')==='yes'}catch{return false}
}

// Ne jamais charger de balise sur les retours d’authentification ou de paiement.
let started=false;
export function startMeasurement(){
 if(started||!allowed()||window.self!==window.top||location.search||
   /[=?&]/.test(location.hash)||/^\/(admin|connexion|espace)(?:[/.]|$)/.test(location.pathname))return;
 const script=document.createElement('script');
 script.async=true;
 const src=document.querySelector<HTMLMetaElement>('meta[name=ws-gtm]')?.content;
 if(!src)return;
 script.src=src;
 const browser=window as Window & {dataLayer?:unknown[]};
 const queue=browser.dataLayer??=[];
 queue.push({'gtm.start':Date.now(),event:'gtm.js'});
 document.head.append(script);
 started=true;
 const referral=referralEvent(location.pathname,document.referrer);
 if(referral)track(referral);
}
