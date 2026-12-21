import {useEffect,useState} from 'react';
import {allowed,startMeasurement} from './analytics';

export default function Audience(){
 const [open,setOpen]=useState(false);
 useEffect(()=>{
   try{setOpen(!localStorage.getItem('ws-audience'))}catch{/* Aucun suivi si le stockage est inaccessible. */}
 },[]);
 function choose(yes:boolean){
   const previous=allowed();
   try{localStorage.setItem('ws-audience',yes?'yes':'no')}catch{/* Choix non persistant. */}
   setOpen(false);
   if(yes)startMeasurement();
   else if(previous)location.reload();
 }
 return <>
   <button type="button" onClick={()=>setOpen(true)}>Gérer la mesure d’audience</button>
   {open&&<aside className="ws-consent" aria-label="Mesure d’audience">
     <strong>Mesure d’audience</strong>
     <p>Autorises-tu les outils Google à mesurer les visites et l’usage de Woosensi ? Tu peux changer d’avis en bas de page. <a href="/confidentialite">En savoir plus</a></p>
     <button type="button" onClick={()=>choose(false)}>Refuser</button>
     <button type="button" onClick={()=>choose(true)}>Accepter</button>
   </aside>}
 </>;
}
