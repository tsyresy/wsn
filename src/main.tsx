import React from 'react';
import ReactDOM from 'react-dom/client';
import {startMeasurement} from './analytics';
import {pages} from './seo/pages';
import './styles.css';

startMeasurement();
const root=ReactDOM.createRoot(document.getElementById('root')!);
const route=location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
// Lors du retour WebPay intégré, laisser le tableau de bord parent vérifier la commande.
const callback = new URLSearchParams(location.search);
if (window.parent !== window && location.pathname === '/connexion' && /^[a-f0-9]{24}$/.test(callback.get('order') || '')) {
  document.getElementById('root')!.textContent = 'Retour à Woosensi…';
  // Signal sans jeton, identifiant ou résultat de paiement.
  window.parent.postMessage({type:'woosensi-webpay-return',cancel:callback.get('cancel')==='1'}, '*');
} else if(Object.hasOwn(pages,route) && !location.hash.includes('type=recovery') && !callback.has('code')){
  void import('./PublicSite').then(({default:PublicSite})=>{
    const render=(signedIn:boolean)=>root.render(<React.StrictMode><PublicSite signedIn={signedIn} route={route}/></React.StrictMode>);
    render(false);
    // Une visite anonyme ne nécessite pas de télécharger le client Supabase.
    let listening=false;
    const connect=()=>{
      if(listening)return;
      listening=true;
      window.removeEventListener('storage',onStorage);
      void import('./supabase').then(({supabase})=>{
        supabase?.auth.onAuthStateChange((_event,session)=>render(!!session));
      });
    };
    const sessionKey=(key:string)=>key.startsWith('sb-')&&key.endsWith('-auth-token');
    function onStorage(event:StorageEvent){if(event.key&&sessionKey(event.key))connect()}
    try{
      if(location.hash.includes('access_token=')||Object.keys(localStorage).some(sessionKey))connect();
      else window.addEventListener('storage',onStorage);
    }catch{connect()}

  });
} else {
  void import('./Workspace').then(({default:Workspace})=>root.render(<React.StrictMode><Workspace/></React.StrictMode>));
}
