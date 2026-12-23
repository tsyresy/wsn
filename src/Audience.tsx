import {useEffect,useRef,useState} from 'react';
import {allowed,startMeasurement} from './analytics';

type Checkout={id:string;url:string;returnOrigin:string;sandbox:boolean};
const pendingKey='ws-support-pending';
const paidKey='ws-support-paid';

async function payment(id?:string){
 const headers:Record<string,string>={'Content-Type':'application/json','X-Woosensi-Support':'1'};
 if(!id&&Object.keys(localStorage).some(key=>key.startsWith('sb-')&&key.endsWith('-auth-token'))){
   const {supabase}=await import('./supabase');
   const session=(await supabase?.auth.getSession())?.data.session;
   if(session)headers.Authorization='Bearer '+session.access_token;
 }
 const response=await fetch('/api/orange?action='+(id?'support-status':'support'),{
   method:'POST',headers,body:JSON.stringify({id})
 });
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Orange Money indisponible.');
 return result;
}

export default function Audience(){
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [checkout,setCheckout]=useState<Checkout|null>(null);
 const lastCheckout=useRef<Checkout|null>(null);
 const [refused,setRefused]=useState(false);
 const [paid,setPaid]=useState(false);
 const [order,setOrder]=useState('');
 const [retry,setRetry]=useState(0);
 const immediate=useRef(false);
 function verifyNow(){
   immediate.current=true;
   setRetry(value=>value+1);
 }
 const dialog=useRef<HTMLDialogElement>(null);
 const frame=useRef<HTMLIFrameElement>(null);
 useEffect(()=>{
   try{
     const pending=localStorage.getItem(pendingKey)||'';
     setRefused(localStorage.getItem('ws-audience')==='no');
     setPaid(localStorage.getItem(paidKey)==='yes');
     setOrder(pending);
     setOpen(!!pending||!localStorage.getItem('ws-audience'));
   }catch{setOpen(true)}
 },[]);
 useEffect(()=>{
   if(!checkout)return;
   dialog.current?.showModal();
   function receive(event:MessageEvent){
     if(event.origin===checkout?.returnOrigin&&event.source===frame.current?.contentWindow&&
        event.data?.type==='woosensi-webpay-return')setCheckout(null);
   }
   window.addEventListener('message',receive);
   return ()=>window.removeEventListener('message',receive);
 },[checkout]);
 useEffect(()=>{
   if(!order)return;
   let active=true,attempts=0,timer:number;
   async function check(){
     try{
       const result=await payment(order);
       if(!active)return;
       if(result.status==='paid'){
         setCheckout(null);
         confirmSupport();
         return;
       }
       if(result.status==='failed'){
         setCheckout(null);
         setOrder('');
         localStorage.removeItem(pendingKey);
         setMessage('Paiement non validé. La mesure reste désactivée.');
         return;
       }
       setMessage('Paiement en attente. Vérifie son statut avant de payer à nouveau.');
       if(++attempts<(checkout?30:5))timer=window.setTimeout(check,10000);
     }catch{
       if(active)setMessage('Confirmation indisponible. Vérifie le statut avant de payer à nouveau.');
     }
   }
   timer=window.setTimeout(check,checkout&&!immediate.current?10000:0);
   immediate.current=false;
   return ()=>{active=false;clearTimeout(timer)};
 },[order,checkout,retry]);
 async function support(){
   if(busy)return;
   if(order&&lastCheckout.current?.id===order){
     setCheckout(lastCheckout.current);
     return;
   }
   setBusy(true);setMessage('');
   try{
     if(order){
       const current=await payment(order);
       if(current.status==='paid'){confirmSupport();return}
       if(current.status==='pending'&&!window.confirm('Le paiement précédent est toujours en attente. Si tu as déjà payé, annule et vérifie son statut. Créer un nouveau paiement de 5 000 Ar ?'))return;
     }
     const result=await payment();
     localStorage.setItem(pendingKey,result.id);
     lastCheckout.current=result;
     setOrder(result.id);setCheckout(result);
   }catch(error){
     setMessage(error instanceof Error?error.message:'Paiement indisponible.');
   }finally{setBusy(false)}
 }
 function confirmSupport(){
   localStorage.setItem(paidKey,'yes');
   setPaid(true);
   choose(false);
 }
 function choose(yes:boolean){
   const previous=allowed();
   try{
     localStorage.setItem('ws-audience',yes?'yes':'no');
     localStorage.removeItem(pendingKey);
   }catch{/* Choix non persistant. */}
   setOrder('');setMessage('');
   setRefused(!yes);
   setOpen(false);
   if(yes)startMeasurement();
   else if(previous)location.reload();
 }
 return <>
   <button type="button" onClick={()=>setOpen(true)}>Gérer la mesure d’audience</button>
   {open&&!checkout&&<aside className="ws-consent" aria-label="Mesure d’audience">
     <div className="ws-consent-head">
       <strong>Mesure d’audience</strong>
       {allowed()?<button type="button" onClick={()=>choose(false)}>Retirer mon accord</button>:
        refused&&!order?<button type="button" disabled={busy} onClick={()=>setOpen(false)}>Garder mon refus</button>:
        <button type="button" disabled={busy} onClick={support}>{busy?'Ouverture…':order?'Reprendre le paiement':'Refuser et payer 5 000 Ar'}</button>}
     </div>
     <p>{refused?'La mesure d’audience est désactivée sur ce navigateur. ':'Autorises-tu les outils Google à mesurer les visites et l’usage de Woosensi ? '}{!allowed()&&(paid?'Merci pour ton soutien ! ':'Le paiement unique via Orange Money soutient Woosensi sans activer la mesure sur ce navigateur. ')}<a href="/confidentialite">En savoir plus</a></p>
     {message&&<p role="status">{message}</p>}
     <button type="button" disabled={busy} onClick={()=>choose(true)}>Accepter</button>
     {refused&&!paid&&!order&&<button type="button" disabled={busy} onClick={support}>{busy?'Ouverture…':'Soutenir · 5 000 Ar'}</button>}
     {order&&<button type="button" disabled={busy} onClick={verifyNow}>Vérifier le paiement</button>}
   </aside>}
   {checkout&&<dialog className="ws-support" ref={dialog} aria-label="Soutien Orange Money" onCancel={()=>setCheckout(null)}>
     <div><strong>Orange Money · 5 000 Ar{checkout.sandbox?' · Test':''}</strong>
       <button type="button" onClick={()=>setCheckout(null)}>Quitter</button></div>
     <iframe ref={frame} src={checkout.url} title="Paiement sécurisé Orange Money"
       referrerPolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin"/>
     <div><span role="status">{message||'Soutien unique, sans abonnement.'}</span>
       <button type="button" onClick={verifyNow}>Vérifier</button></div>
   </dialog>}
 </>;
}
