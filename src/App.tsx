import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import {parcelSearch} from './parcelSearch';
import Chatbot from './Chatbot';
import {track} from './analytics';
import {download,salesSummary} from './reports';
import Brand from './Brand';
import {lazy,Suspense,useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {Alert,Avatar,Button,CircularProgress,IconButton,InputAdornment,MenuItem,Snackbar,TextField,Tooltip} from '@mui/material';
import {AddRounded,AllInboxRounded,ArrowOutwardRounded,CalculateRounded,Inventory2Outlined,NotificationsActiveOutlined,LogoutRounded,CloseRounded,SearchRounded,SettingsOutlined,LocalShippingOutlined} from '@mui/icons-material';
import {supabase} from './supabase';
import {arrivalRange,transitLabel,calculate,dateLabel,DEFAULT_SETTINGS,journeyInput,money,newParcel,STATUSES,trackingNumber,type Parcel,type Settings} from './domain';
import DemoGate from './DemoGate';
import StatusBadge, {StatusIcon} from './StatusBadge';
import JourneyTrack from './JourneyTrack';
import Auth from './Auth';import ParcelForm from './ParcelForm';import ParcelDetail from './ParcelDetail';import SettingsDialog from './SettingsDialog';
import {SubscriptionBar, useSubscription} from './Subscriptions';

const Admin=lazy(()=>import('./Admin'));
const path = location.pathname.replace('/index.html', '/').replace(/\/+$/, '') || '/';

export default function App(){
 const [pdfProgress,setPdfProgress]=useState('');
 const [leaving,setLeaving]=useState(false);
 const [offers,setOffers]=useState(0);
 const [session,setSession]=useState<Session|null>(null);const [authLoading,setAuthLoading]=useState(!!supabase);const [recovery,setRecovery]=useState(false);const demo=path==='/demo';
 const [demoUntil,setDemoUntil]=useState(0);
 const [parcels,setParcels]=useState<Parcel[]>([]);const [settings,setSettings]=useState<Settings>(structuredClone(DEFAULT_SETTINGS));const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [query,setQuery]=useState('');const [filter,setFilter]=useState('Tous');const [purpose,setPurpose]=useState('all');const [editor,setEditor]=useState<Parcel|null>(null);const [simulation,setSimulation]=useState(false);const [selectedId,setSelected]=useState<string|null>(null);const selected=parcels.find(p=>p.id===selectedId);const [now,setNow]=useState(Date.now);const [showSettings,setShowSettings]=useState(false);const [retry,setRetry]=useState(0);
 useEffect(()=>{if(!supabase)return;const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{setSession(next);setAuthLoading(false);if(event==='PASSWORD_RECOVERY')setRecovery(true);if(event==='SIGNED_OUT'){setParcels([]);setSelected(null);setEditor(null);setSettings(structuredClone(DEFAULT_SETTINGS));}});return()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
  const refresh=()=>setNow(Date.now());
  const timer=window.setInterval(refresh,1000*30);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[]);
 const userId=session?.user.id;
 useEffect(()=>{
   if(authLoading || recovery || leaving || path==='/admin')return;
   // Conserver les paramètres de formule et de retour WebPay sans recharger la session.
   const target=demo?'/demo':userId?'/dashboard':location.pathname==='/inscription'?'/inscription':'/connexion';
   if(location.pathname!==target)history.replaceState(history.state,'',target+(demo?'':location.search));
 },[authLoading,userId,recovery,leaving,demo]);
 const {profile,failed,reload}=useSubscription(!demo?userId:undefined,now);
 useEffect(()=>{if(demo||!userId||!supabase||!profile||profile.suspended||path==="/admin")return;let active=true;setLoading(true);setError('');setParcels([]);setSettings(structuredClone(DEFAULT_SETTINGS));Promise.all([supabase.from('parcels').select('id,data').eq('user_id',userId).order('created_at',{ascending:false}),supabase.from('user_settings').select('data').eq('user_id',userId).maybeSingle()]).then(([p,s])=>{if(!active)return;if(p.error||s.error){setError(`Chargement impossible : ${(p.error||s.error)?.message}. Vérifie que le schéma Supabase est installé.`);return;}setParcels((p.data??[]).map(row=>({...row.data,id:row.id} as Parcel)));if(s.data)setSettings(s.data.data as Settings);}).catch(err=>{if(active)setError(String(err));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[userId,demo,retry,profile?.id,profile?.suspended]);
 function startDemo(){location.assign('/demo');}
 useEffect(()=>{
   if(!demoUntil)return;
   const end=()=>location.replace('/demo');
   const check=()=>{if(Date.now()>=demoUntil)end();};
   const restore=(event:PageTransitionEvent)=>{if(event.persisted)end();};
   const timer=window.setTimeout(end,Math.max(0,demoUntil-Date.now()));
   window.addEventListener('pageshow',restore);
   document.addEventListener('visibilitychange',check);
   return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',restore);document.removeEventListener('visibilitychange',check);};
 },[demoUntil]);
 async function saveParcel(p:Parcel, confirmed=false){
   const previous=parcels.find(row=>row.id===p.id);
   const follow=!confirmed && p.status!=='À acheter' && (!previous||previous.status==='À acheter');
   if(!demo){
     if(!supabase||!userId)throw new Error('Reconnecte-toi pour enregistrer.');
     const table=supabase.from('parcels');
     // Un onglet périmé ne doit pas recréer une commande supprimée et facturer un crédit.
     const {error}=previous
       ?await table.update({data:p}).eq('user_id',userId).eq('id',p.id).eq('data->>status',previous.status).select('id').single()
       :await table.insert({id:p.id,user_id:userId,data:p});
     reload();
     if(error)throw new Error(['PGRST116','23505'].includes(error.code)?
       'Ce colis a déjà été enregistré, modifié ou supprimé. Actualise la page avant de continuer.':error.message);
   }
   if(!demo&&follow&&!parcels.some(row=>row.status!=='À acheter'))track('first_parcel');
   setParcels(old=>old.some(r=>r.id===p.id)?old.map(r=>r.id===p.id?p:r):[p,...old]);
   setNow(Date.now());
   if(!confirmed)setEditor(null);
   if(follow)setSelected(p.id);
   setNotice(confirmed?`Statut « ${p.status} » confirmé et enregistré.`:demo?'Colis enregistré dans la démonstration temporaire.':'Colis enregistré.');
 }
 async function saveSettings(s:Settings){if(demo)throw Error('Les tarifs de démonstration sont fixes. Connecte-toi pour les personnaliser.');if(!demo){if(!supabase||!userId)throw new Error('Reconnecte-toi pour enregistrer.');const {error}=await supabase.from('user_settings').upsert({user_id:userId,data:s});if(error)throw error;}setSettings(s);setShowSettings(false);setNotice('Paramètres enregistrés.');}
 async function deleteParcel(){if(!selected)return;if(!demo){if(!supabase||!userId)throw new Error('Reconnecte-toi.');const {error}=await supabase.from('parcels').delete().eq('id',selected.id).eq('user_id',userId);reload();if(error)throw new Error(error.message);}setParcels(old=>old.filter(p=>p.id!==selected.id));setSelected(null);setNotice('Colis supprimé.');}
 async function logout(){
  if(demo){location.replace('/');return;}
  setLeaving(true);
  try {
   const result=await supabase?.auth.signOut();
   if(result?.error)throw result.error;
   location.replace('/');
  } catch(err) {
   setLeaving(false);
   setError(err instanceof Error?err.message:'Déconnexion impossible. Réessaie.');
  }
 }
 const openNew=(sim=false)=>{setSimulation(sim);const parcel=demo?{...newParcel(settings),name:'Câble HDMI',priceRmb:15,measure:0.01,salePrice:75000}:newParcel(settings);setEditor(sim?parcel:{...parcel,status:'Payé',paidAt:journeyInput()});};
 if(demo&&!demoUntil)return <DemoGate onStart={(rows,ms)=>{setParcels(rows);setDemoUntil(Date.now()+ms);}}/>;
 if(leaving)return <main className="loading-screen"><CircularProgress aria-label="Déconnexion en cours"/></main>;
 if(authLoading)return <div className="loading-screen"><CircularProgress/><p>Ouverture de ton espace…</p></div>;
 if((!session&&!demo)||(recovery&&!demo))return <Auth onDemo={startDemo} recovery={recovery} onRecovered={()=>{setRecovery(false);setNotice('Mot de passe modifié.');}}/>;
 if(!demo&&(!profile||profile.suspended))return <main className="loading-screen"><Brand/>
   {profile?.suspended?<Alert severity="warning">Compte suspendu. Contacte l’équipe Woosensi.</Alert>:failed?<Alert severity="error" action={<Button onClick={reload}>Réessayer</Button>}>Profil indisponible. Vérifie la migration des abonnements.</Alert>:<CircularProgress/>}
   <Button onClick={logout}>Se déconnecter</Button></main>;
 if(!demo&&path==='/admin'&&profile)return <Suspense fallback={<main className="loading-screen"><CircularProgress/></main>}><Admin profile={profile} email={session?.user.email} logout={logout} logoutError={error}/></Suspense>;
 const journeys=parcels.map(p=>{
  const c=calculate(p,settings,now);
  return {p,c,journey:c.journey};
 });
 const matches=parcelSearch(query);
 const filtered=!!query.trim()||filter!=='Tous'||purpose!=='all';
 function resetFilters(){setFilter('Tous');setPurpose('all');setQuery('');}
 const visible=journeys.filter(({p,journey})=>(filter==='Tous'||journey.status===filter)&&(purpose==='all'||p.purpose===purpose)&&matches(p));
 const paidTools=!demo&&profile&&(profile.role==='admin'||profile.plan!=='free');
 const sales=paidTools&&(profile.role==='admin'||profile.plan==='pro')?salesSummary(visible):null;
 const canExportPdf=!!profile && !demo && !profile.suspended && (profile.role==='admin'||(profile.plan==='pro'&&Date.parse(profile.expires_at||'')>now));
 async function exportPdf(){
   if(!canExportPdf||!visible.length||pdfProgress)return;
   setPdfProgress('Préparation du PDF…');
   try{
     const {downloadPdf}=await import('./parcelPdf');
     await downloadPdf(visible,settings,now,n=>setPdfProgress('PDF · '+n+' / '+visible.length));
   }catch(err){
     setNotice(err instanceof Error && err.message==='Fiche trop longue pour une page A4'?
       'Une fiche est trop longue pour une page A4. Réduis son contenu avant l’export.':
       'Création du PDF impossible. Réessaie avec une sélection plus petite.');
   }finally{setPdfProgress('');}
 }
 const totals=journeys.map(({c})=>c);
 const total=totals.reduce((s,c)=>s+(c.total??0),0);
 const missing=totals.filter(c=>c.total===null).length;
 const transit=journeys.filter(({journey})=>['En livraison en Chine','Vers Madagascar'].includes(journey.status)).length;
 const potential=journeys.reduce((s,{p,c})=>s+(c.total!==null&&!p.sold?(p.salePrice??c.suggested??0)-c.total:0),0);
 const notifications=journeys.filter(({journey})=>journey.pending);
 const dueCount=notifications.reduce((count,{journey})=>count+journey.pendingSteps.length,0);

 return <div className="app-shell"><aside className="sidebar"><Brand/><span className="nav-caption">MON ESPACE</span><button className="nav-item active" onClick={resetFilters}><AllInboxRounded/>Mes colis<span>{parcels.length}</span></button><button className="nav-item" onClick={()=>openNew(true)}><CalculateRounded/>Simulateur</button>
 {!demo && session && profile && !profile.suspended &&
   (profile.role==='admin' || (profile.plan==='pro' && Date.parse(profile.expires_at||'')>now)) &&
   <Chatbot key={profile.id} token={session.access_token} admin={profile.role==='admin'}/>}
 <button className="nav-item" onClick={()=>setShowSettings(true)}><SettingsOutlined/>Paramètres</button><div className="sidebar-bottom"><div className="route-card"><span className="eyebrow">UNE ROUTE, MILLE PROJETS</span><div>Chine <span>······</span> Madagascar</div><p>Tes achats avancent.<br/>Garde une longueur d’avance.</p><LocalShippingOutlined/></div><button className="nav-item" onClick={logout}><LogoutRounded/>{demo?'Quitter la démo':'Se déconnecter'}</button></div></aside><main className="main-content"><header className="topbar"><Brand mobile/><span className="breadcrumb">Mon espace <span>/</span> Mes colis</span><div className="profile"><span>{demo?'Espace de démonstration':session?.user.email}</span><Avatar sx={{width:36,height:36,bgcolor:'#2a8796',fontSize:14}}>{demo?'W':session?.user.email?.slice(0,2).toUpperCase()}</Avatar><Tooltip title="Paramètres"><IconButton onClick={()=>setShowSettings(true)} aria-label="Paramètres"><SettingsOutlined/></IconButton></Tooltip><Tooltip title={demo?'Quitter la démo':'Se déconnecter'}><IconButton className="mobile-logout" onClick={logout} aria-label={demo?'Quitter la démo':'Se déconnecter'}><LogoutRounded/></IconButton></Tooltip></div></header>
 {!demo&&profile&&session&&<SubscriptionBar offers={offers} p={profile} token={session.access_token} reload={reload}/>}
 {demo&&<Alert severity="info" className="demo-banner">Démo · données fictives. Quitter ou actualiser termine ton essai du jour.</Alert>}
 <section className="page-heading"><div><span className="eyebrow">CHINE → MADAGASCAR</span><h1>Mes colis<span className="orange">.</span></h1><p>De l’achat à l’arrivée, tout est à sa place.</p></div><div className="heading-actions"><Button variant="outlined" color="secondary" startIcon={<CalculateRounded/>} onClick={()=>openNew(true)}>Simuler un achat</Button><Button variant="contained" startIcon={<AddRounded/>} onClick={()=>openNew()}>Nouveau colis</Button></div></section>
 <section className="stats-grid"><div className="glass stat"><span>Colis en cours <Inventory2Outlined/></span><strong>{parcels.filter(p=>p.status!=='Récupéré').length.toString().padStart(2,'0')}</strong><small>{parcels.length} colis au total</small></div><div className="glass stat"><span>En transit <LocalShippingOutlined/></span><strong>{transit.toString().padStart(2,'0')}</strong><small>En Chine ou vers Madagascar</small></div><div className="glass stat"><span>Total dépensé <span className="stat-symbol">Ar</span></span><strong>{money(total)}</strong><small>{missing?`${missing} colis incomplet(s) exclus`:'Coûts indicatifs, achats prévus inclus'}</small></div><div className="glass stat accent"><span>Bénéfice possible <ArrowOutwardRounded/></span><strong>{money(potential)}</strong><small>Colis non vendus · coûts estimés</small></div></section>
 {error&&<Alert severity="error" action={<Button onClick={()=>setRetry(r=>r+1)}>Réessayer</Button>}>{error}</Alert>}{notifications.length>0&&<section className="glass journey-notifications" aria-label="Notifications de suivi" aria-live="polite">
 <div className="notification-heading"><NotificationsActiveOutlined/><div><h2>Suivi à vérifier <span className="notification-count">{dueCount}</span></h2><p>Les échéances de ces colis sont atteintes.</p></div></div>
 <div className="notification-list">{notifications.map(({p,journey})=><div className="notification-row" key={p.id}>
 <div><strong>{p.name}</strong><span>{journey.pending?.status==='En livraison en Chine'?'Ajoute le numéro de tracking et confirme l’expédition.':`Confirme l’étape « ${journey.pending?.status} ».`}{journey.pendingSteps.slice(1).map(step=><span key={step.status}>Puis confirmer « {step.status} ».</span>)}</span>
 {journey.arrivalDue&&<span className="arrival-warning">Arrivée estimée à partir du {arrivalRange(journey)}</span>}</div>
 <Button variant="outlined" size="small" color="secondary" onClick={()=>setSelected(p.id)}>Vérifier</Button>
 </div>)}</div></section>}

 <section className="collection"><div className="collection-title"><h2 aria-live="polite" aria-atomic="true">{filtered?'Résultats':'Tous tes colis'} <span>{filtered?visible.length+' sur ':''}{parcels.length}</span></h2>
 {filtered&&visible.length>0?<Button size="small" onClick={resetFilters}>Réinitialiser</Button>:<span className="subtext">Un colis, toutes ses informations.</span>}</div><div className="filters"><TextField className="search" placeholder="Colis, client, fournisseur, code…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setQuery("");}} slotProps={{htmlInput:{'aria-label':'Rechercher un colis'},input:{startAdornment:<InputAdornment position="start"><SearchRounded/></InputAdornment>,
 endAdornment:query&&<InputAdornment position="end"><IconButton edge="end" size="small" aria-label="Effacer la recherche" onMouseDown={e=>e.preventDefault()} onClick={()=>setQuery('')}><CloseRounded fontSize="small"/></IconButton></InputAdornment>}}}/><TextField select label="Statut" value={filter} onChange={e=>setFilter(e.target.value)}><MenuItem value="Tous">Tous les statuts</MenuItem>{STATUSES.map(s=><MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField><TextField select label="Type d’achat" value={purpose} onChange={e=>setPurpose(e.target.value)}><MenuItem value="all">Tous les achats</MenuItem><MenuItem value="stock">Mon stock</MenuItem><MenuItem value="client">Commandes clients</MenuItem></TextField></div>
 {paidTools&&<section className="sub-bar glass">
   {sales&&<div><b>Bilan des ventes · {sales.count} vente(s) complète(s)</b>
     <small>Chiffre d’affaires {money(sales.revenue)} · Bénéfice {money(sales.profit)}</small>
     {sales.missing>0&&<small>{sales.missing} vente(s) sans coût ou prix exclue(s)</small>}</div>}
   {canExportPdf&&<Button variant="contained" startIcon={<PictureAsPdfOutlined/>} disabled={loading||!visible.length||!!pdfProgress} onClick={exportPdf}>{pdfProgress||'Exporter en PDF ('+visible.length+')'}</Button>}
   <Button variant="outlined" disabled={!visible.length} onClick={()=>download(visible)}>Exporter la sélection CSV ({visible.length})</Button>
 </section>}
 {loading?<div className="loading-screen compact"><CircularProgress/><p>Chargement des colis…</p></div>:visible.length===0?<div className="glass empty-state"><Inventory2Outlined/><h2>{parcels.length?'Aucun colis ne correspond':'Ton prochain projet commence ici.'}</h2><p>{parcels.length?'Essaie un autre nom ou modifie les filtres.':'Ajoute ton premier colis pour calculer son coût et suivre son trajet.'}</p><Button variant="contained" onClick={()=>parcels.length?resetFilters():openNew()}>{parcels.length?'Réinitialiser les filtres':'Créer mon premier colis'}</Button></div>:<div className="parcel-grid">{visible.map(({p,c,journey})=>{return <button className="glass parcel-card" key={p.id} onClick={()=>setSelected(p.id)}><div className="card-top"><div className={`transport-icon ${c.mode.unit==='kg'?'air':''}`}><StatusIcon status={journey.status} mode={c.mode}/></div><StatusBadge status={journey.status} mode={c.mode} withIcon={false}/></div><span className="parcel-purpose">{p.purpose==='stock'?'MON STOCK':'COMMANDE CLIENT'}{p.sold?' · VENDU':''}</span><h3>{p.name}</h3><p className="parcel-description">{p.details||p.supplier||'Ajoute des détails à ce colis'}</p><div className="card-tracking">{trackingNumber(p)||p.orderReference||'Référence à renseigner'}</div><JourneyTrack compact status={journey.status} confirmedStatus={p.status} mode={c.mode}/>{journey.pending&&<span className="card-pending"><NotificationsActiveOutlined/>{journey.arrivalDue?'Arrivée à vérifier':'Étape à confirmer'}</span>}<div className="card-cost"><span>Total dépensé{p.status==='À acheter'?<small> (coût prévisionnel)</small>:null}</span><strong>{money(c.total)}</strong></div><div className="card-footer"><span>{c.mode.name.split(' ·')[0]}<small>{p.measure===null?'Mesure à compléter':`${p.measure} ${c.mode.unit}`}</small></span><span>{p.receivedAt?'Arrivée réelle':c.arrival?'Arrivée estimée à partir du':'Délai après départ'}<small className={p.receivedAt||c.arrival?'date-highlight':''}>{p.receivedAt?dateLabel(p.receivedAt):c.arrival?arrivalRange(c.journey):transitLabel(c.mode)}</small></span></div></button>})}<button className="add-card" onClick={()=>openNew()}><span><AddRounded/></span><strong>Un nouveau colis ?</strong><small>Prépare la suite de ton activité</small></button></div>}</section><footer className="page-footer">Woosensi · Un peu d’ordre, beaucoup de possibilités.<span>Estimations indicatives en ariary</span></footer></main>
 {editor&&<ParcelForm profile={profile} reload={reload} demo={demo} onOffers={()=>{setEditor(null);setOffers(n=>n+1)}} key={editor.id} initial={editor} settings={settings} simulation={simulation} creating={!parcels.some(p=>p.id===editor.id)} onClose={()=>setEditor(null)} onSave={saveParcel}/>}{selected&&<ParcelDetail key={selected.id} p={selected} settings={settings} now={now} onConfirm={p=>saveParcel(p,true)} onClose={()=>setSelected(null)} onEdit={()=>{setSimulation(false);setEditor(selected);setSelected(null);}} onDelete={deleteParcel}/>}{showSettings&&<SettingsDialog mailTier={!paidTools?undefined:profile?.role==='admin'||profile?.plan==='pro'?'full':'standard'} initial={settings} onClose={()=>setShowSettings(false)} onSave={saveSettings}/>}<Snackbar open={!!notice} autoHideDuration={4000} message={notice} onClose={()=>setNotice('')}/></div>;
}
