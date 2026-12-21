import {supabase} from './supabase';
import type {Profile} from './Subscriptions';
import {costInputs,changedCosts,type Estimate} from './estimate';
import { useRef,useState } from 'react';
import StatusBadge from './StatusBadge';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import { departureRule, calculate, arrivalRange, transitLabel, parcelJourney, dateLabel, journeyInput, money, STATUSES, toKg, trackingNumber, validateParcel, volumeFromCm, type Parcel, type Settings } from './domain';
const SUPPLIERS = ['Pinduoduo', 'Taobao', '1688', 'Alibaba', 'Xianyu'];

export default function ParcelForm({profile,reload,demo,onOffers,initial,settings,onClose,onSave,simulation=false,creating=false}:{profile?:Profile;reload:()=>void;demo:boolean;onOffers:()=>void;initial:Parcel;settings:Settings;onClose:()=>void;onSave:(p:Parcel)=>Promise<void>;simulation?:boolean;creating?:boolean}) {
 const [p,setP]=useState({...initial, tracking:trackingNumber(initial)}); const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const [unit,setUnit]=useState('kg'); const [dims,setDims]=useState(['','','']); const [budget,setBudget]=useState('');
 const [supplierChoice,setSupplierChoice]=useState(initial.supplier && !SUPPLIERS.includes(initial.supplier) ? 'Autres' : initial.supplier);
 const set=<K extends keyof Parcel>(key:K,value:Parcel[K])=>setP(old=>({...old,[key]:value}));
 const mode=settings.modes.find(m=>m.id===p.modeId)!;
 const [quote,setQuote]=useState<{key:string;id:string;result:Estimate}>();
 const [justRevealed,setJustRevealed]=useState(false);
 const [confirmation,setConfirmation]=useState(false);
 const pending=useRef(false);
 const request=useRef<{key:string;id:string} | null>(null);
 const panel=useRef<HTMLElement>(null);
 const key=JSON.stringify(costInputs(p));
 const planned=p.status==='À acheter';
 const current=planned && quote?.key===key ? quote : undefined;
 const liveAdmin=!demo && profile?.role==='admin';
 const locked=!liveAdmin && (creating || changedCosts(initial,p));
 const needsQuote=planned && locked && !current;
 const correction=!creating && initial.status!=='À acheter' && changedCosts(initial,p,false);
 const unlimited=demo||liveAdmin;
 const limit=profile?(planned?profile.simulation_limit:profile.parcel_limit):0;
 const remaining=Math.max(0,limit-(profile?(planned?profile.simulations:profile.parcels):0));
 const result=current?.result ?? (!locked ? calculate(p,settings) : null);
 const c=result && {...result, mode, journey:parcelJourney(p,mode)};

 const stage=STATUSES.indexOf(p.status);
 const recordingPayment=!simulation && p.status==='Payé' && (creating || initial.status==='À acheter');
 const dateField=(key:'paidAt'|'warehouseAt'|'departedAt'|'receivedAt',label:string)=><TextField label={label} type="datetime-local" required value={p[key].length===10?p[key]+'T00:00':p[key]} onChange={e=>set(key,e.target.value)} slotProps={{inputLabel:{shrink:true},htmlInput:{max:journeyInput()}}}/>;
 const field=(key:keyof Parcel,label:string,type='text')=><TextField label={label} type={type} value={p[key] ?? ''} onChange={e=>set(key,(type==='number' ? e.target.value==='' && key==='salePrice' ? null : Number(e.target.value) : e.target.value) as never)} slotProps={{inputLabel:{shrink:type==='date' || undefined},htmlInput:type==='number'?{min:0,step:'any'}:{}}}/>;
 const charge=needsQuote||recordingPayment;
 const exhausted=charge&&!unlimited&&remaining===0;
 async function perform(){
   if(pending.current)return;
   pending.current=true;setBusy(true);setError('');setConfirmation(false);
   try{
     if(needsQuote){
       if(request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
       const id=request.current.id;
       let result:Estimate;
       if(demo) result=calculate(p,settings) as Estimate;
       else {
         if(!supabase)throw Error('Reconnecte-toi pour simuler.');
         const {data,error}=await supabase.rpc('wsn_estimate',{request_id:id,parcel_id:p.id,inputs:costInputs(p)});
         reload();
         if(error||!data)throw Error(error?.code==='PGRST202'?'Le service de simulation doit être mis à jour.':error?.message||'Simulation indisponible.');
         result=data;
       }
       setQuote({key,id,result});
       setJustRevealed(true);
       window.setTimeout(()=>setJustRevealed(false),600);
       requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'nearest'}));
       return;
     }
     await onSave({...p,...(current?{estimateId:current.id}:{}),supplier:p.supplier.trim()||(supplierChoice==='Autres'?'Autres':''),
       orderReference:initial.status!=='À acheter'&&!creating&&initial.orderReference?.trim()?initial.orderReference:p.orderReference?.trim(),tracking:p.tracking.trim()});
   }catch(err){setError(err instanceof Error?err.message:'Enregistrement impossible.');}
   finally{pending.current=false;setBusy(false);}
 }
 function submit(e:React.FormEvent){
   e.preventDefault();
   if(pending.current||exhausted||justRevealed)return;
   const issue=recordingPayment&&!p.orderReference?.trim()?'Renseigne le numéro ou la référence de commande.':
     planned&&p.measure===null&&(needsQuote||liveAdmin)?'Ajoute le poids ou le volume pour compléter la simulation.':validateParcel(p,settings);
   setError(issue||'');
   if(issue)return;
   if(recordingPayment||correction)setConfirmation(true);
   else void perform();
 }
 return <Dialog open onClose={busy?undefined:onClose} maxWidth="md" fullWidth><form onSubmit={submit}><DialogTitle>{simulation?'Anticiper un achat':creating?'Nouveau colis':'Modifier le colis'}<div className="subtext">Une commande, un colis. {liveAdmin?'L’estimation s’actualise à chaque modification.':planned?'Toute modification des montants nécessite une nouvelle simulation.':'Vérifie les informations avant de confirmer.'}</div></DialogTitle><DialogContent>
 <div className="form-layout" inert={busy}><div className="form-fields"><h3>Le colis</h3><div className="field-grid">{field('name','Nom du colis')}<TextField select label="Plateforme / fournisseur" value={supplierChoice} onChange={e=>{
  setSupplierChoice(e.target.value);
  set('supplier',e.target.value);
 }}>
  <MenuItem value="">Sélectionner une plateforme</MenuItem>
  {SUPPLIERS.map(supplier=><MenuItem key={supplier} value={supplier}>{supplier}</MenuItem>)}
  <MenuItem value="Autres">Autres</MenuItem>
 </TextField></div>
 {supplierChoice==='Autres'&&<TextField label="Nom de l’autre fournisseur (facultatif)" value={p.supplier==='Autres'?'':p.supplier} onChange={e=>set('supplier',e.target.value||'Autres')}/>}
 {field('details','Détails et contenu')}<div className="field-grid"><TextField select label="Destination de l’achat" value={p.purpose} onChange={e=>set('purpose',e.target.value as Parcel['purpose'])}><MenuItem value="stock">Mon stock</MenuItem><MenuItem value="client">Commande client</MenuItem></TextField>{p.purpose==='client'?field('customer','Nom / référence du client'):<TextField disabled label="Organisation" value="Une commande = un colis"/>}</div>
 <fieldset className="cost-fields" disabled={demo}><h3>Achat & frais</h3><div className="field-grid">{field('priceRmb','Prix d’achat (RMB)','number')}{field('exchangeRate','Taux appliqué (Ar / RMB)','number')}{field('chinaFees','Livraison en Chine (Ar)','number')}{field('otherFees','Autres frais (Ar)','number')}</div>
 <h3>Transport</h3><TextField disabled={demo} select label="Mode d’expédition" value={p.modeId} onChange={e=>{setP(old=>({...old,modeId:e.target.value,measure:null}));setDims(['','','']);setUnit('kg');}}>{settings.modes.map(m=><MenuItem key={m.id} value={m.id}>{m.name} · {money(m.rate)} / {m.unit}</MenuItem>)}</TextField>
 {!p.departedAt&&<div className="subtext">{departureRule(mode)}</div>}
 <div className="field-grid"><TextField label={mode.unit==='kg'?`Poids (${unit})`:'Volume (m³)'} type="number" value={p.measure===null?'':mode.unit==='kg'&&unit==='g'?Number((p.measure*1000).toPrecision(12)):p.measure} onChange={e=>set('measure',e.target.value===''?null:mode.unit==='kg'?toKg(Number(e.target.value),unit):Number(e.target.value))} slotProps={{htmlInput:{min:0,step:'any'}}}/>{mode.unit==='kg'?<TextField disabled={demo} select label="Unité de saisie" value={unit} onChange={e=>setUnit(e.target.value)}><MenuItem value="kg">Kilogrammes</MenuItem><MenuItem value="g">Grammes</MenuItem></TextField>:<div className="subtext">Volume exact, sans minimum ni arrondi de facturation.</div>}</div>
 {mode.unit==='m³'&&<><div className="subtext">Ou calcule le volume à partir des dimensions :</div><div className="dimensions">{['Longueur (cm)','Largeur (cm)','Hauteur (cm)'].map((label,i)=><TextField key={label} label={label} type="number" value={dims[i]} slotProps={{htmlInput:{min:0,step:'any'}}} onChange={e=>{const next=[...dims];next[i]=e.target.value;setDims(next);set('measure',next.every(v=>v!==''&&Number(v)>0)?volumeFromCm(...next.map(Number) as [number,number,number]):null);}}/>)}</div></>}
 </fieldset>
 {!simulation&&<>
 <h3>Suivi du trajet</h3>
 <div className="form-status"><StatusBadge status={p.status} mode={mode}/></div>
 {p.status==='À acheter' ? <Button type="button" variant="outlined" onClick={()=>setP(old=>({...old,status:'Payé',paidAt:journeyInput()}))}>Enregistrer le paiement</Button> : <>
 <div className="field-grid">
 <TextField disabled={!creating&&initial.status!=='À acheter'&&!!initial.orderReference?.trim()} label="N° ou référence de commande" value={p.orderReference??''} onChange={e=>set('orderReference',e.target.value)} required={recordingPayment}/>
 {dateField('paidAt','Date et heure du paiement (GMT+3)')}
 </div>
 {stage>=2&&field('tracking','Numéro de tracking')}
 {stage>=3&&dateField('warehouseAt','Arrivée à l’entrepôt (GMT+3)')}
 {stage>=4&&dateField('departedAt','Départ vers Madagascar (GMT+3)')}
 {stage>=5&&dateField('receivedAt','Arrivée réelle à Madagascar (GMT+3)')}
 {stage===1&&<div className="subtext">Le suivi sera demandé 24 h après le paiement.</div>}
 </>}
 </>}
 <h3>Revente</h3><fieldset className="cost-fields" disabled={demo}>{field('salePrice','Ton prix de revente (Ar)','number')}</fieldset>
 {!planned&&!demo&&c&&c.suggested!==null&&<Button type="button" size="small" onClick={()=>set('salePrice',c.suggested)}>Utiliser le prix suggéré</Button>}
 {!simulation&&<FormControlLabel control={<Switch checked={p.sold} onChange={e=>set('sold',e.target.checked)}/>} label="Colis vendu"/>}
 {simulation&&<><h3>Mon budget</h3><TextField label="Budget disponible pour cet achat (Ar)" type="number" value={budget} onChange={e=>setBudget(e.target.value)} slotProps={{htmlInput:{min:0,step:'any'}}}/>{budget!==''&&c&&c.total!==null&&<Alert severity={Number(budget)>=c.total?'success':'warning'}>{Number(budget)>=c.total?`Après cet achat : ${money(Number(budget)-c.total)} disponibles.`:`Budget insuffisant : il manque ${money(c.total-Number(budget))}.`}</Alert>}</>}
 </div><aside ref={panel} className="estimate-panel"><span className="eyebrow">ESTIMATION EN DIRECT</span><h3>{simulation?'Total dépensé (coût prévisionnel)':'Total dépensé'}</h3>{!c?<LockedEstimate planned={planned} busy={busy}/>:<div className="estimate-reveal"><RollingTotal total={c.total}/><p className="subtext">Montant indicatif · transport estimé</p><dl><div><dt>Achat converti</dt><dd>{money(c.purchase)}</dd></div><div className="transport-cost"><dt>Transport</dt><dd>{money(c.transport)}</dd></div><div><dt>Surplus +{settings.bufferPercent} %</dt><dd>{money(c.buffer)}</dd></div><div><dt>Autres frais & livraison</dt><dd>{money(p.chinaFees+p.otherFees)}</dd></div></dl><div className="suggestion"><span>Prix de revente suggéré</span><strong>{money(c.suggested)}</strong><small>Objectif : +{settings.profitPercent} % du coût total</small></div>{c.profit!==null&&<p>Bénéfice {p.sold?'réalisé sur coût estimé':'possible'} : <strong>{money(c.profit)}</strong></p>}{c.total!==null&&p.salePrice!==null&&p.salePrice<c.total*1.5&&<Alert severity="warning">Ce prix est inférieur à l’objectif de 50 %.</Alert>}<p className="subtext">{p.receivedAt?<>Arrivée réelle le {dateLabel(p.receivedAt)}<br/></>:c.journey.arrival&&<>Arrivée estimée à partir du {arrivalRange(c.journey)}<br/></>}{transitLabel(mode)} après le départ de Chine.</p>{c.total===null&&<Alert severity="info">Ajoute le poids ou le volume pour obtenir le total.</Alert>}</div>}</aside></div>
 </DialogContent>
 <DialogActions>
   {error&&<Alert severity="error" sx={{width:'100%'}}>{error}</Alert>}
   <div className="credit-note" role="status">
     {demo?'Démo · montants fictifs fixes, aucun crédit utilisé.':unlimited?'Administrateur · accès illimité':
      exhausted?<>Quota de {planned?'simulations':'colis'} atteint. Renouvellement le {new Date(profile!.reset_at).toLocaleDateString('fr-FR',{timeZone:'Indian/Antananarivo'})}.</>:
      charge?<><b>{remaining}/{limit} crédits {planned?'simulation':'colis'} disponibles</b> · {planned?'Visualiser utilise 1 crédit, même sans enregistrer.':'Confirmer le suivi utilise 1 crédit colis.'}</>:
      current?'Simulation débloquée · enregistrement sans crédit supplémentaire.':'Modification sans débit de crédit.'}
   </div>
   <Button type="button" onClick={onClose} disabled={busy}>Annuler</Button>
   {exhausted?<Button type="button" variant="contained" onClick={onOffers}>Découvrir les offres</Button>:
   <Button key={needsQuote?'estimate':'save'} variant="contained" type={needsQuote?'button':'submit'}
     onClick={needsQuote?e=>e.currentTarget.form?.requestSubmit():undefined} disabled={busy||justRevealed}>
     {busy?'Validation…':needsQuote?'Visualiser la simulation':recordingPayment?'Enregistrer et suivre':simulation?'Enregistrer comme achat à prévoir':'Enregistrer les modifications'}
   </Button>}
 </DialogActions></form>
 <Dialog open={confirmation} maxWidth="xs" fullWidth onClose={()=>setConfirmation(false)}>
   <DialogTitle>{recordingPayment?'Confirmer l’ajout du colis ?':'Confirmer la correction ?'}</DialogTitle>
   <DialogContent>
     <strong>{p.name}</strong>
     {recordingPayment?<><p>Le suivi de la commande {p.orderReference} démarrera dès la confirmation.</p>
       {!unlimited&&<p>1 crédit colis sera utilisé. Solde après validation : <strong>{remaining-1}/{limit}</strong>.</p>}</>:
       <p>Les coûts seront recalculés après enregistrement. {!unlimited&&'Une nouvelle correction du même type (achat ou transport) sera possible après 10 minutes.'}</p>}
   </DialogContent>
   <DialogActions><Button autoFocus onClick={()=>setConfirmation(false)}>Retour</Button>
     <Button variant="contained" disabled={busy||exhausted} onClick={perform}>{recordingPayment?'Confirmer et suivre':'Confirmer la correction'}</Button></DialogActions>
 </Dialog></Dialog>;
}

function RollingTotal({total}:{total:number|null}){
 const amount=money(total);
 return <div className="estimate-total" role="status" aria-atomic="true">
   {total===null ? amount : <><span className="total-readable">{amount}</span>
     <span aria-hidden="true" className="total-reels">
       {Array.from(amount,(char,index)=>{
         if(!/\d/.test(char))return char;
         // Index depuis la droite pour conserver les unités quand le montant grandit.
         const digit=Number(char);
         return <span className="total-digit" key={amount.length-index}>
           <span key={digit} data-roll={[(digit+8)%10,(digit+9)%10].join('\n')}>{char}</span>
         </span>;
       })}
     </span>
   </>}
 </div>;
}

function LockedEstimate({planned,busy}:{planned:boolean;busy:boolean}){
 return <div className="locked-estimate">
   <div className="estimate-bar large" aria-hidden/>
   <dl>{['Achat converti','Transport','Surplus','Autres frais & livraison','Prix suggéré'].map(label=>
     <div key={label} className={label==="Transport"?"transport-cost":undefined}><dt>{label}</dt><dd className="estimate-bar" aria-hidden/></div>)}</dl>
   <div className="estimate-dots" aria-hidden><i/><i/><i/></div>
   <p>{busy?'Validation en cours…':planned?'Visualise la simulation pour découvrir les montants.':'Les montants seront visibles après enregistrement.'}</p>
 </div>
}
