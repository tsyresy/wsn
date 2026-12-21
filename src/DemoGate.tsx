import {track} from './analytics';
import {useRef,useState} from 'react';
import {Alert,Button} from '@mui/material';
import Brand from './Brand';
import {newParcel,DEFAULT_SETTINGS,type Parcel} from './domain';

export default function DemoGate({onStart}:{onStart:(rows:Parcel[],duration:number)=>void}){
 const [status,setStatus]=useState<'ready'|'pending'|'used'|'error'>('ready');
 const pending=useRef(false);
 async function start(){
   if(pending.current)return;
   pending.current=true;setStatus('pending');
   try{
     const result=await fetch('/api/demo',{method:'POST',headers:{'X-Woosensi-Demo':'start'},cache:'no-store'});
     if(result.status===429){setStatus('used');return;}
     if(!result.ok)throw Error();
     const {examples,remainingMs}=await result.json();
     if(!Array.isArray(examples)||!examples.length||!Number.isFinite(remainingMs)||remainingMs<=0)throw Error();
     track('demo_start');
     onStart(examples.map(row=>({...newParcel(DEFAULT_SETTINGS),...row})),remainingMs);
   }catch{setStatus('error');}
   finally{pending.current=false;}
 }
 return <main className="loading-screen"><section className="glass demo-gate">
  <Brand/><h1>{status==='used'?'Essai déjà utilisé':'Découvrir Woosensi'}</h1>
  {status==='used'?<p>Cette adresse IP publique a déjà utilisé son essai. Un nouvel essai sera disponible à minuit, heure de Madagascar.</p>:
   <><p>Explore le suivi de colis avec des exemples fictifs et des montants fixes.</p>
    <p><strong>Un essai par adresse IP publique et par jour.</strong> Les appareils du même réseau peuvent partager cette limite. Fermer ou actualiser la page termine l’essai.</p>
    <p className="subtext">Le serveur utilise une empreinte quotidienne de l’adresse IP. La limite est renouvelée à minuit à Madagascar.</p>
    {status==='error'&&<Alert severity="warning">La démo est temporairement indisponible. Réessaie dans un instant.</Alert>}
    <Button fullWidth disabled={status==='pending'} variant="contained" onClick={start}>{status==='pending'?'Vérification…':status==='error'?'Réessayer':'Démarrer la démo'}</Button></>}
  <Button fullWidth variant={status==='used'?'contained':'outlined'} href="/inscription">Créer un compte gratuit</Button>
  <Button href="/connexion">Connexion</Button><Button href="/">Accueil</Button>
 </section></main>;
}
