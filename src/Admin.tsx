import {useEffect,useRef,useState} from 'react';
import {Alert,Dialog,DialogContent,DialogTitle,Snackbar} from '@mui/material';
import {
  GridViewRounded,PeopleOutlineRounded,LayersOutlined,EventOutlined,DonutSmallOutlined,
  PersonOffOutlined,LogoutRounded,Inventory2Outlined,NotificationsNoneRounded,
  RefreshRounded,SearchRounded,ContentCopyRounded,MoreHorizRounded,CloseRounded,
  ArrowOutwardRounded,KeyboardArrowDownRounded,ChevronLeftRounded,ChevronRightRounded,
  ManageAccountsOutlined,AdminPanelSettingsOutlined,ScheduleRounded,CheckRounded,
  TuneRounded,AutoAwesomeRounded,CalendarTodayOutlined,ArrowForwardRounded
} from '@mui/icons-material';
import Brand from './Brand';
import {supabase} from './supabase';
import {plans,type Profile} from './Subscriptions';
import {sections,matches,operation,expiry,due,pressure,type Action,type Section} from './adminModel';
import './admin.css';

const icons=[GridViewRounded,PeopleOutlineRounded,LayersOutlined,EventOutlined,DonutSmallOutlined,PersonOffOutlined];
const calendar=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Indian/Antananarivo'});
const fmt=(iso:string|null)=>iso?calendar.format(new Date(iso)):'—';
const display=(u:Profile)=>u.email||u.id;
const planName=(u:Profile)=>u.role==='admin'?'Admin':plans.find(p=>p.id===u.plan)?.name;
const percentage=(value:number)=>Math.round(value*100)+' %';
const groups=[...plans.map(p=>p.name),'Admin'];
const tones=['#6387ff','#88e3eb','#bf9cff','#ffb777'];

const intro:Record<Section,string>={
 'Vue d’ensemble':'Gère les comptes, les abonnements et les limites d’utilisation.',
 'Comptes':'Recherche un profil par adresse e-mail ou identifiant.',
 'Abonnements':'Comptes Standard et Pro, y compris les abonnements de test.',
 'Échéances':'Abonnements arrivant à échéance dans les 7 prochains jours.',
 'Quotas':'Comptes ayant utilisé au moins 80 % de leur quota de colis ou de simulations.',
 'Suspendus':'Comptes dont l’accès à Woosensi est suspendu.'
};
function Meter({title,used,limit}:{title:string;used:number;limit:number}){
 return <div className="ad-meter"><div>{title}<b>{used} / {limit}</b></div>
   <div className="ad-track"><i style={{width:Math.min(100,100*used/limit)+'%'}}/></div></div>;
}
function Identity({u}:{u:Profile}){
 return <span className={'ad-identity tone-'+groups.indexOf(planName(u)??'')}>
  {u.role==='admin'?<AdminPanelSettingsOutlined/>:display(u).slice(0,2).toUpperCase()}</span>;
}
function Picker({label,value,choices,onChange}:{label:string;value:string;choices:string[];onChange:(s:string)=>void}){
 return <label className="ad-pick"><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
   {choices.map(c=><option key={c}>{c}</option>)}</select><KeyboardArrowDownRounded/></label>;
}

export default function Admin({profile,email,logout,logoutError}:{profile:Profile;email?:string;logout:()=>Promise<void>;logoutError:string}){
 const [users,setUsers]=useState<Profile[]>([]);
 const [section,setSection]=useState<Section>(sections[0]);
 const [showAlerts,setShowAlerts]=useState(false);
 const [query,setQuery]=useState('');
 const [plan,setPlan]=useState('Formule');
 const [state,setState]=useState('Statut');
 const [sort,setSort]=useState('Par nom');
 const [selected,setSelected]=useState('');
 const [page,setPage]=useState(0);
 const [dialog,setDialog]=useState<Profile|null>(null);
 const [action,setAction]=useState<Action|null>(null);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [now,setNow]=useState(Date.now);
 const request=useRef(0);
 const savingRef=useRef(false);
 const search=useRef<HTMLInputElement>(null);
 async function load(){
   const id=++request.current;
   setLoading(true);setError('');
   try{
     const {data,error}=await supabase!.rpc('wsn_users');
     if(id!==request.current)return;
     if(error||!Array.isArray(data))throw Error();
     setUsers(data);setNow(Date.now());
   }catch{
     if(id===request.current){setUsers([]);setError('Chargement des comptes impossible. Vérifie tes droits et réessaie.');}
   }finally{if(id===request.current)setLoading(false);}
 }
 useEffect(()=>{
   if(profile.role==='admin')void load();
   return ()=>{request.current++};
 },[profile.id,profile.role]);
 function navigate(next:Section,filter='Formule'){
   setShowAlerts(false);setSection(next);setPage(0);setSelected('');setQuery('');setPlan(filter);setState('Statut');
   setSort(next==='Échéances'?'Échéance':next==='Quotas'?'Utilisation':'Par nom');
 }
 async function apply(){
   if(!dialog||!action||dialog.role==='admin'||savingRef.current)return;
   savingRef.current=true;setSaving(true);
   try{
     const {error}=await supabase!.rpc('wsn_manage',{target:dialog.id,action});
     if(error)throw Error();
     setNotice('Compte mis à jour · '+display(dialog));
     setDialog(null);setAction(null);
     await load();
   }catch{
     setNotice('Modification non confirmée. Actualise la liste avant de réessayer.');
     setDialog(null);setAction(null);await load();
   }finally{savingRef.current=false;setSaving(false);}
 }
 async function copy(u:Profile){
   try{await navigator.clipboard.writeText(u.id);setNotice('Identifiant copié.');}
   catch{setDialog(u);setNotice('Copie indisponible. Sélectionne l’identifiant dans la fiche.');}
 }
 if(profile.role!=='admin')return <main className="ad-denied"><Brand/><Alert severity="error">Accès réservé aux administrateurs.</Alert><a href="/dashboard">Retour à mon espace</a></main>;
 const needle=query.trim().toLowerCase();
 const filtered=users.filter(u=>(!showAlerts||due(u,now)||pressure(u)>=.8)&&matches(u,section,now)&&
   (plan==='Formule'||planName(u)===plan)&&
   (state==='Statut'||(state==='Test'?u.test_access:state==='Suspendu'?u.suspended:!u.suspended))&&
   (display(u)+' '+u.id).toLowerCase().includes(needle))
   .sort((a,b)=>(sort==='Échéance'?expiry(a)-expiry(b):sort==='Utilisation'?pressure(b)-pressure(a):0)||display(a).localeCompare(display(b),'fr'));
 const pageSize=section===sections[0]?3:6;
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
 const current=Math.min(page,pages-1);
 const visible=filtered.slice(current*pageSize,(current+1)*pageSize);
 const focused=visible.find(u=>u.id===selected)??(section===sections[0]&&visible.length===3?visible[1]:visible[0]);
 const soon=users.filter(u=>due(u,now)).sort((a,b)=>expiry(a)-expiry(b));
 const alerts=users.filter(u=>due(u,now)||pressure(u)>=.8);
 const members=users.filter(u=>u.role!=='admin');
 const counts=groups.map(g=>users.filter(u=>planName(u)===g).length);
 let angle=0;
 const stops=counts.map((count,i)=>{
   const from=angle;angle+=count/Math.max(users.length,1)*360;
   return tones[i]+' '+from+'deg '+angle+'deg';
 });
 const open=(u:Profile)=>{setSelected(u.id);setDialog(u);setAction(null);};
 const confirmation=dialog&&action?operation(dialog,action):null;
 const owner={...profile,email};
 return <main className="ad-sky">
  <div className="ad-window">
   <aside className="ad-side">
    <Brand/>
    <nav aria-label="Administration">{sections.map((s,i)=>{
      const Icon=icons[i];
      return <button key={s} title={s} aria-current={s===section?'page':undefined} onClick={()=>navigate(s)}>
       <span><Icon/></span>{s}</button>;
    })}</nav>
    <div className="ad-bottom"><a href="/dashboard"><span><Inventory2Outlined/></span>Mon espace</a>
      <button onClick={logout}><span><LogoutRounded/></span>Déconnexion</button></div>
   </aside>
   <div className="ad-body">
    <header className="ad-header">
     <div className="ad-crumb"><GridViewRounded/> Administration <em>/</em><CalendarTodayOutlined/> {calendar.format(now)}</div>
     <div className="ad-tools">
      <button className="ad-members" aria-label="Ouvrir la liste des comptes" onClick={()=>navigate('Comptes')}>
       <span>{users.slice(0,3).map(u=><Identity key={u.id} u={u}/>)}<b><PeopleOutlineRounded/></b></span>
       {users.length} {users.length===1?'compte':'comptes'}
      </button>
      <button className="ad-round" aria-label="Rechercher un compte" onClick={()=>search.current?.focus()}><SearchRounded/></button>
      <button className="ad-round" aria-label={alerts.length+' comptes à surveiller'} title="Échéances et quotas" onClick={()=>{navigate('Comptes');setShowAlerts(true)}}><NotificationsNoneRounded/>{alerts.length>0&&<i/>}</button>
      <button onClick={()=>open(owner)} aria-label="Mon profil administrateur"><Identity u={owner}/></button>
     </div>
    </header>
    {(error||logoutError)&&<Alert severity="error">{error||logoutError}</Alert>}
    <div className="ad-layout">
     <section className="ad-main">
      <div key={showAlerts?'alerts':section} className="ad-intro"><h1>{showAlerts?'À surveiller':section}<span>.</span></h1><p>{showAlerts?'Échéance dans les 7 prochains jours ou quota utilisé à 80 % ou plus.':intro[section]}</p></div>
      <div className="ad-filters">
       <label className="ad-search"><SearchRounded/><input ref={search} type="search" placeholder="E-mail ou identifiant" aria-label="Rechercher par e-mail ou identifiant" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>
       <Picker label="Formule" choices={['Formule',...groups]} value={plan} onChange={v=>{setPlan(v);setPage(0)}}/>
       <Picker label="Statut" choices={['Statut','Actif','Suspendu','Test']} value={state} onChange={v=>{setState(v);setPage(0)}}/>
       <button className="ad-round" title="Réinitialiser les filtres" aria-label="Réinitialiser les filtres" onClick={()=>navigate(section)}><TuneRounded/></button>
       <button className="ad-refresh" aria-label="Actualiser" title="Actualiser" disabled={loading||saving} onClick={load}><RefreshRounded className={loading?'ad-spin':''}/>Actualiser</button>
      </div>
      <div className="ad-list" key={section+current+showAlerts}>
       <div className="ad-listhead"><strong>Comptes <small>{filtered.length}</small></strong>
         <Picker label="Trier les comptes" choices={['Par nom','Échéance','Utilisation']} value={sort} onChange={v=>{setSort(v);setPage(0)}}/></div>
       {visible.map(u=>{
        const active=focused?.id===u.id;
        return <article key={u.id} className={active?'ad-row is-active':'ad-row'}>
         <div className="ad-line">
          <button className="ad-toggle" title={display(u)} aria-expanded={active} onClick={()=>active?open(u):setSelected(u.id)}>
           <Identity u={u}/><span><strong>{display(u)}</strong>
           <small><i className={u.suspended?'off':''}/>{u.suspended?'Suspendu':'Actif'}<em>·</em>{planName(u)} {u.test_access&&' · TEST'}</small></span>
          </button>
          <button className="ad-round" title="Copier l’identifiant" aria-label={'Copier l’identifiant de '+display(u)} onClick={()=>copy(u)}><ContentCopyRounded/></button>
          <button className="ad-round" aria-label={'Gérer '+display(u)} onClick={()=>open(u)}><MoreHorizRounded/></button>
         </div>
         {active&&<div className="ad-detail">
          {u.role==='admin'?<span><AutoAwesomeRounded/>Accès illimité</span>:<div className="ad-meters">
           <Meter title="Colis" used={u.parcels} limit={u.parcel_limit}/><Meter title="Simulations" used={u.simulations} limit={u.simulation_limit}/>
          </div>}
          <div className="ad-foot"><span><ScheduleRounded/>{u.role==='admin'?'Compte protégé':u.expires_at?'Fin le '+fmt(u.expires_at):'Nouveau cycle le '+fmt(u.reset_at)}</span>
           <button onClick={()=>open(u)}>{u.role==='admin'?'Voir le profil':'Gérer le compte'}<ArrowForwardRounded/></button>
          </div>
         </div>}
        </article>
       })}
       {!visible.length&&<div className="ad-empty"><PeopleOutlineRounded/>{loading?'Chargement des comptes…':error?'Liste indisponible':'Aucun compte trouvé'}
        {!loading&&!error&&<button onClick={()=>navigate('Comptes')}>Voir tous les comptes</button>}</div>}
       {pages>1&&<div className="ad-pages"><button aria-label="Page précédente" disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeftRounded/></button>
         {current+1} / {pages}<button aria-label="Page suivante" disabled={current===pages-1} onClick={()=>setPage(current+1)}><ChevronRightRounded/></button></div>}
      </div>
     </section>
     <aside className="ad-insights">
      <section className="ad-shine">
       <div className="ad-heading">Échéances proches<button className="ad-round" aria-label="Afficher les échéances" onClick={()=>navigate('Échéances')}><ArrowOutwardRounded/></button></div>
       <strong>{soon.length}</strong> <span>dans les 7 jours</span>
       <p>{soon.length?'Prochaine échéance le '+fmt(soon[0].expires_at):'Aucun abonnement à renouveler cette semaine.'}</p>
      </section>
      <section>
       <div className="ad-heading">Répartition des comptes<DonutSmallOutlined/></div>
       <div className="ad-donut" style={{background:users.length?'conic-gradient('+stops.join(',')+')':'#334064'}}><div><strong>{users.length}</strong>{users.length===1?'compte':'comptes'}</div></div>
       <div className="ad-legend">{groups.map((g,i)=><button key={g} onClick={()=>navigate('Comptes',g)}><i style={{background:tones[i]}}/>{g}<b>{counts[i]}</b></button>)}</div>
      </section>
      <section>
       <div className="ad-heading">Utilisation des quotas<button className="ad-round" aria-label="Afficher les quotas à surveiller" onClick={()=>navigate('Quotas')}><ArrowOutwardRounded/></button></div>
       {(['parcels','simulations'] as const).map(key=>{
          const used=members.reduce((a,u)=>a+u[key],0);
          const limit=members.reduce((a,u)=>a+u[key==='parcels'?'parcel_limit':'simulation_limit'],0);
          const ratio=limit?used/limit:0;
          return <div key={key} className="ad-total"><div>{key==='parcels'?'Colis':'Simulations'}<b>{limit?percentage(ratio):'—'}</b></div>
            <div className="ad-track"><i style={{width:Math.min(100,100*ratio)+"%"}}/></div></div>;
       })}
       <button className="ad-link" onClick={()=>navigate('Quotas')}>{members.filter(u=>pressure(u)>=.8).length} à surveiller · seuil de 80 % <ArrowForwardRounded/></button>
      </section>
     </aside>
    </div>
   </div>
  </div>
  <Dialog open={!!dialog} onClose={()=>!saving&&setDialog(null)} maxWidth="xs" fullWidth className="ad-modal">
   {dialog&&<><DialogTitle><ManageAccountsOutlined/>{confirmation?.[0]??'Fiche du compte'}<button disabled={saving} aria-label="Fermer" onClick={()=>setDialog(null)}><CloseRounded/></button></DialogTitle>
   <DialogContent>
    <strong>{display(dialog)}</strong>
    {confirmation?<><p>{confirmation[1]}</p><div className="ad-actions"><button disabled={saving} onClick={()=>setAction(null)}>Retour</button>
     <button className={action==='suspend'?'danger':'primary'} disabled={saving} onClick={apply}>{saving?'En cours…':'Confirmer'}</button></div></>:
    <><p>{planName(dialog)} {dialog.test_access&&' · TEST'} · {dialog.suspended?'Suspendu':'Actif'}</p>
    <button className="ad-copy" onClick={()=>copy(dialog)}>{dialog.id}<ContentCopyRounded/></button>
    {dialog.role==='admin'?<p>Accès illimité. Ce profil est protégé.</p>:<>
     <p>Renouvellement des quotas le {fmt(dialog.reset_at)}{dialog.expires_at&&' · Fin le '+fmt(dialog.expires_at)}</p>
     <Meter title="Colis" used={dialog.parcels} limit={dialog.parcel_limit}/><Meter title="Simulations" used={dialog.simulations} limit={dialog.simulation_limit}/>
     <div className="ad-actions">{(['free','standard','pro'] as const).map(id=><button key={id} onClick={()=>setAction(id)}>{id==='free'?'Free':id==='standard'?'Standard +30 j':'Pro +30 j'}</button>)}</div>
     <button className={'ad-status '+(dialog.suspended?'primary':'danger')} onClick={()=>setAction(dialog.suspended?'resume':'suspend')}>{dialog.suspended?<CheckRounded/>:<PersonOffOutlined/>}{dialog.suspended?'Réactiver':'Suspendre'}</button>
    </>}
    </>}
   </DialogContent></>}
  </Dialog>
  <Snackbar open={!!notice} message={notice} onClose={()=>setNotice('')} autoHideDuration={4000}/>
 </main>;
}
