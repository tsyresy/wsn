import {track} from './analytics';
import CloseRounded from '@mui/icons-material/CloseRounded';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Chip,IconButton,Dialog,DialogContent,DialogTitle,DialogActions} from '@mui/material';
import {supabase} from './supabase';
import './subscriptions.css';

import {plans} from './plans';
export {plans};
export type Profile={id:string;email?:string;role:'admin'|'user';plan:string;suspended:boolean;test_access:boolean;
  expires_at:string|null;reset_at:string;parcels:number;simulations:number;parcel_limit:number;simulation_limit:number};
const date=(value:string)=>new Date(value).toLocaleString('fr-FR',{timeZone:'Indian/Antananarivo',dateStyle:'medium',timeStyle:'short'});
const label=(p:Profile)=>p.role==='admin'?'Admin · illimité':plans.find(plan=>plan.id===p.plan)?.name;
const usage=(p:Profile)=>p.role==='admin'?'Accès illimité':`${p.parcels}/${p.parcel_limit} colis · ${p.simulations}/${p.simulation_limit} simulations`;

export function useSubscription(id:string|undefined,now:number){
  const [profile,setProfile]=useState<Profile>();
  const [failed,setFailed]=useState(false);
  const [version,refresh]=useState(0);
  useEffect(()=>{
    if(!id||!supabase)return;
    let active=true;
    supabase.rpc('my_subscription').then(({data,error})=>{
      if(!active)return;
      setFailed(!!error||!data);
      if(!error)setProfile(data);
    });
    return ()=>{active=false};
  },[id,version,Math.floor(now/60000)]);
  return {profile:profile?.id===id?profile:undefined,failed,reload:()=>refresh(n=>n+1)};
}

async function payment(action:string,token:string,body:object={}){
  const res=await fetch('/api/orange?action='+action,{method:'POST',headers:{
    Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Service Orange Money indisponible.');
  const data=await res.json();
  if(!res.ok)throw Object.assign(Error(data.error||'Vérification impossible.'),{retryAfter:Number(data.retryAfter)||0});
  return data;
}
type Checkout={id:string;url:string;sandbox:boolean;amount:number;returnOrigin:string;name:string};
function PaymentMode({sandbox}:{sandbox:boolean}){
  return <Chip className={sandbox?'om-test':'om-live'} size="small"
    icon={sandbox?<ScienceOutlined/>:<LockOutlined/>}
    label={sandbox?'Test · Aucun débit':'Paiement réel'}/>;
}
const params=new URLSearchParams(location.search);
export function SubscriptionBar({p,token,reload,offers}:{offers:number;p:Profile;token:string;reload:()=>void}){
  const [open,setOpen]=useState(params.has('plan')&&p.role!=='admin');
  useEffect(()=>{if(offers)setOpen(true)},[offers]);
  const [sandbox,setSandbox]=useState<boolean>();
  const [optionsRetry,retryOptions]=useState(0);
  const [checkout,setCheckout]=useState<Checkout|null>(null);
  const [showFrame,setShowFrame]=useState(false);
  const frame=useRef<HTMLIFrameElement>(null);
  const [cancelled,setCancelled]=useState(params.has('cancel'));
  const [busy,setBusy]=useState(false);
  const [waitUntil,setWaitUntil]=useState(0);
  const [remaining,setRemaining]=useState(0);
  useEffect(()=>{
    if(!waitUntil)return;
    const tick=()=>{
      const left=Math.max(0,Math.ceil((waitUntil-Date.now())/1000));
      setRemaining(left);
      if(!left){setWaitUntil(0);setIssue('')}
    };
    tick();
    const timer=window.setInterval(tick,1000);
    return ()=>clearInterval(timer);
  },[waitUntil]);
  const [message,setMessage]=useState('');
  const [issue,setIssue]=useState('');
  const key='woosensi-order-'+p.id;
  const [order,setOrder]=useState(params.get('order')||localStorage.getItem(key));
  const [retry,setRetry]=useState(0);
  const lastCheckedOrder=useRef<string|null>(null);
  useEffect(()=>{
    if(!open)return;
    setIssue('');
    setSandbox(undefined);
    let active=true;
    payment('options',token).then(d=>{if(active)setSandbox(d.sandbox)}).catch(e=>{if(active)setIssue(e.message)});
    return ()=>{active=false};
  },[open,token,optionsRetry]);
  useEffect(()=>{
    if(!checkout||!showFrame)return;
    function receive(event:MessageEvent){
      if(!checkout||event.source!==frame.current?.contentWindow||event.origin!==checkout.returnOrigin||
        event.data?.type!=='woosensi-webpay-return')return;
      setCancelled(event.data.cancel===true);
      setShowFrame(false);
      setCheckout(null);
      setRetry(n=>n+1);
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[checkout,showFrame]);
  useEffect(()=>{
    if(!order)return;
    let active=true, timer:number, attempts=0;
    async function check(){
      let delay=showFrame?10000:6000;
      try{
        const data=await payment('status',token,{id:order});
        if(!active)return;
        if(data.status==='pending'){
          setMessage(cancelled?'Paiement interrompu. Aucun règlement confirmé.':'Confirmation Orange Money en attente.');
        }else if(data.status==='paid'||data.status==='failed'){
          if(data.status==='paid'){if(data.sandbox===false)track('subscription_paid');reload();setMessage('Paiement confirmé. Abonnement actualisé.');}
          else setMessage('Paiement non validé.');
          localStorage.removeItem(key);setOrder(null);setCheckout(null);setShowFrame(false);
          history.replaceState(null,'',location.pathname);
          return;
        }
      }catch(e){
        if(active)setMessage((e as Error).message);
        delay=Math.max(delay,((e as {retryAfter?:number}).retryAfter||0)*1000);
      }
      if(active&&!cancelled&&++attempts<(showFrame?30:5))timer=window.setTimeout(check,delay);
    }
    const firstCheck=lastCheckedOrder.current!==order;
    lastCheckedOrder.current=order;
    if(showFrame&&firstCheck)timer=window.setTimeout(check,10000);
    else void check();
    return ()=>{active=false;clearTimeout(timer)};
  },[order,retry,token,showFrame,cancelled]);
  async function buy(plan:string){
    setBusy(true);setIssue('');
    try{
      const result=await payment('create',token,{plan,sandbox});
      if(result.sandbox!==sandbox||typeof result.sandbox!=='boolean')throw Error('Mode de paiement modifié. Recharge les offres.');
      localStorage.setItem(key,result.id);
      setCheckout({...result,name:plans.find(a=>a.id===plan)?.name});
      setOrder(result.id);setCancelled(false);setBusy(false);setOpen(false);
      setMessage('En attente de confirmation Orange Money.');setShowFrame(true);
    }catch(e){
      const seconds=(e as {retryAfter?:number}).retryAfter;
      if(seconds)setWaitUntil(Date.now()+seconds*1000);
      setIssue((e as Error).message);setBusy(false);
    }
  }
  return <>
    <section className="glass sub-bar">
      <div><strong>{label(p)} {p.test_access&&'· TEST'}</strong>
        <small>{p.expires_at?'Fin le '+date(p.expires_at):p.role==='admin'?'Sans échéance':'Cycle de 30 jours'}</small></div>
      {p.role==='admin' ? (
        <Button href="/admin" variant="contained" startIcon={<AdminPanelSettingsOutlined/>}>Admin tools</Button>
      ) : <>
        <div><b>{usage(p)}</b><small>Renouvellement des quotas le {date(p.reset_at)}</small></div>
        <Button variant="contained" onClick={()=>checkout?setShowFrame(true):setOpen(true)}>{checkout?'Reprendre le paiement':p.plan==='pro'?'Renouveler':'Changer de formule'}</Button>
      </>}
    </section>
    {checkout&&<Dialog open={showFrame} onClose={()=>setShowFrame(false)} fullWidth maxWidth="sm"
      aria-labelledby="om-title" className="om-dialog">
      <div className="om-head">
        <div><h2 id="om-title">Orange Money</h2>
          <small>{checkout.name} · {checkout.amount.toLocaleString('fr-FR')} MGA · 30 jours</small></div>
        <PaymentMode sandbox={checkout.sandbox}/>
        <IconButton onClick={()=>setShowFrame(false)} aria-label="Fermer le paiement"><CloseRounded/></IconButton>
      </div>
      <iframe ref={frame} className="om-frame" title="Paiement sécurisé Orange Money" src={checkout.url}
        referrerPolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin"/>
      <div className="om-footer">
        <span role="status">{message}</span>
        <Button color="secondary" onClick={()=>setRetry(n=>n+1)}>Vérifier</Button>
        <Button onClick={()=>{setShowFrame(false);setCheckout(null)}}>Quitter</Button>
      </div>
    </Dialog>}
    {message&&<Alert severity="info" action={order?<Button onClick={()=>setRetry(n=>n+1)}>Vérifier</Button>:undefined}>{message}</Alert>}
    <Dialog open={open} onClose={()=>!busy&&setOpen(false)} fullWidth maxWidth="sm">
      <DialogTitle className="om-offer-title">Abonnement Orange Money {sandbox!==undefined&&<PaymentMode sandbox={sandbox}/>}</DialogTitle>
      <DialogContent>
        <p>Visualiser une simulation utilise un crédit, même sans enregistrement. Enregistrer le résultat est gratuit. Le passage à un achat payé compte comme un colis. Supprimer une entrée ne restitue pas de crédit.</p>
        {sandbox&&<Alert severity="warning">Mode test Orange Money. Aucun paiement réel. Accès réservé aux comptes de test.</Alert>}
        {issue&&<Alert severity="error" action={sandbox===undefined?<Button onClick={()=>retryOptions(n=>n+1)}>Réessayer</Button>:undefined}>{issue}</Alert>}
        <p>Chaque paiement couvre 30 jours. Sans renouvellement, tu repasses en Free. Tes colis restent accessibles.</p>
        {p.plan==='standard'&&<p>Le passage à Pro démarre immédiatement un nouveau cycle de 30 jours et remplace la période Standard restante.</p>}
        <p>Tu choisis librement de souscrire. Un paiement valide n’est pas remboursable, sous réserve des droits impératifs applicables. <a style={{color:'#8ae4e2'}} href="/conditions" target="_blank" rel="noopener noreferrer">Lire les conditions</a></p>
        {plans.filter(a=>a.price&&!(p.plan==='pro'&&a.id==='standard')).map(a=>
          <div key={a.id} className="sub-option">
            <div><strong>{a.name} · {a.price.toLocaleString('fr-FR')} MGA</strong><small>{a.limit} colis · {a.simulations} simulations</small>{a.id==='pro'&&<small>Chatbot Pro · Agent IA pour estimer tes colis en photo</small>}</div>
            <Button disabled={busy||remaining>0||sandbox===undefined} onClick={()=>buy(a.id)} variant="contained">{remaining>0?'Réessayer dans '+remaining+' s':sandbox===undefined?'Chargement…':(sandbox?'Tester':a.id===p.plan?'Renouveler':'Payer')+' '+a.name}</Button>
          </div>)}
        <small>Un renouvellement de la même formule ajoute 30 jours à sa date de fin. Les quotas restent sur des cycles de 30 jours.</small>
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setOpen(false)}>Fermer</Button></DialogActions>
    </Dialog>
  </>;
}
