type Action='freight_used'|'cbm_used'|'currency_used'|'demo_start'|'sign_up'|'first_parcel'|'subscription_paid';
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
}
