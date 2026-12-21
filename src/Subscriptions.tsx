import CloseRounded from '@mui/icons-material/CloseRounded';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Chip,IconButton,Dialog,DialogContent,DialogTitle,DialogActions,TextField} from '@mui/material';
import {supabase} from './supabase';
import Brand from './Brand';
import './subscriptions.css';

export const plans = [
  {id:'free',name:'Free',price:0,limit:10,simulations:10,intro:'Pour tes premiers achats en Chine.'},
  {id:'standard',name:'Standard',price:10000,limit:60,simulations:90,intro:'Pour tes commandes régulières.'},
  {id:'pro',name:'Pro',price:30000,limit:300,simulations:500,intro:'Pour gérer un stock important.'},
];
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
  if(!res.ok)throw Error(data.error||'Vérification impossible.');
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
  const [message,setMessage]=useState('');
  const [issue,setIssue]=useState('');
  const key='woosensi-order-'+p.id;
  const [order,setOrder]=useState(params.get('order')||localStorage.getItem(key));
  const [retry,setRetry]=useState(0);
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
      try{
        const data=await payment('status',token,{id:order});
        if(!active)return;
        if(data.status==='pending'){
          setMessage(cancelled?'Paiement interrompu. Aucun règlement confirmé.':'Confirmation Orange Money en attente.');
        }else if(data.status==='paid'||data.status==='failed'){
          if(data.status==='paid'){reload();setMessage('Paiement confirmé. Abonnement actualisé.');}
          else setMessage('Paiement non validé.');
          localStorage.removeItem(key);setOrder(null);setCheckout(null);setShowFrame(false);
          history.replaceState(null,'',location.pathname);
          return;
        }
      }catch(e){if(active)setMessage((e as Error).message)}
      if(active&&!cancelled&&++attempts<(showFrame?30:5))timer=window.setTimeout(check,showFrame?10000:6000);
    }
    void check();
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
    }catch(e){setIssue((e as Error).message);setBusy(false)}
  }
  return <>
    <section className="glass sub-bar">
      <div><strong>{label(p)} {p.test_access&&'· TEST'}</strong>
        <small>{p.expires_at?'Fin le '+date(p.expires_at):p.role==='admin'?'Sans échéance':'Cycle de 30 jours'}</small></div>
      {p.role!=='admin'&&<>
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
        {plans.filter(a=>a.price&&!(p.plan==='pro'&&a.id==='standard')).map(a=>
          <div key={a.id} className="sub-option">
            <div><strong>{a.name} · {a.price.toLocaleString('fr-FR')} MGA</strong><small>{a.limit} colis · {a.simulations} simulations</small></div>
            <Button disabled={busy||sandbox===undefined} onClick={()=>buy(a.id)} variant="contained">{sandbox===undefined?'Chargement…':(sandbox?'Tester':a.id===p.plan?'Renouveler':'Payer')+' '+a.name}</Button>
          </div>)}
        <small>Un renouvellement de la même formule ajoute 30 jours à sa date de fin. Les quotas restent sur des cycles de 30 jours.</small>
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={()=>setOpen(false)}>Fermer</Button></DialogActions>
    </Dialog>
  </>;
}

export function Admin({profile}:{profile:Profile}){
  const [users,setUsers]=useState<Profile[]>([]);
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function load(){
    const {data,error}=await supabase!.rpc('wsn_users');
    setUsers(data??[]);setError(error?'Accès refusé ou chargement impossible.':'');
  }
  useEffect(()=>{if(profile.role==='admin')void load()},[profile.role]);
  async function manage(u:Profile,action:string){
    const title:Record<string,string>={free:'Retour à Free et remise à zéro des quotas',resume:'Réactivation',suspend:'Suspension',standard:'Attribution ou prolongation Standard de 30 jours',pro:'Attribution ou prolongation Pro de 30 jours'};
    if(!confirm(title[action]+' pour '+u.email+' ?'))return;
    setBusy(true);
    const {error}=await supabase!.rpc('wsn_manage',{target:u.id,action});
    if(error)setError(error.message);else await load();
    setBusy(false);
  }
  return <main className="ws-admin"><Brand/><Button href="/connexion">Retour à mon espace</Button>
    {profile.role!=='admin'?<Alert severity="error">Accès réservé aux administrateurs.</Alert>:<>
      <h1>Comptes et abonnements</h1>
      <TextField label="Rechercher par e-mail ou identifiant" value={query} onChange={e=>setQuery(e.target.value)}/>
      {error&&<Alert severity="error">{error}</Alert>}
      {users.filter(u=>(u.email+' '+u.id).toLowerCase().includes(query.toLowerCase())).map(u=>
        <article key={u.id} className="sub-bar glass">
          <div><strong>{u.email}</strong><small>{u.id}</small>
          <b>{label(u)} {u.test_access&&'· TEST'} {u.suspended&&'· Suspendu'}</b>
          <small>{usage(u)} {u.expires_at&&'· Fin le '+date(u.expires_at)}</small></div>
          {u.role!=='admin'&&<div>
            {plans.map(a=><Button disabled={busy} key={a.id} onClick={()=>manage(u,a.id)}>{a.name}{a.price?' +30 j':''}</Button>)}
            <Button disabled={busy} color="secondary" onClick={()=>manage(u,u.suspended?'resume':'suspend')}>{u.suspended?'Réactiver':'Suspendre'}</Button>
          </div>}
        </article>)}
    </>}
  </main>;
}
