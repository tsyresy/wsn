import {useState} from 'react';
import {ArrowForwardRounded as Arrow, CheckRounded, CloseRounded, MenuRounded, PlayArrowRounded, PublicRounded, EastRounded, ContentCopyRounded} from '@mui/icons-material';
import {DEFAULT_MODES, money} from './domain';
import './public.css';

const menu = [['/', 'Accueil'], ['/#outils', 'Fonctionnalités'], ['/tarifs', 'Tarifs'], ['/a-propos', 'À propos'], ['/contact', 'Contact']];
const platforms = [['Pinduoduo','pinduoduo logo.jpg'],['Taobao','taobao logo.jpg'],['1688','1688 logo.png'],['Alibaba','Alibaba logo.jpeg'],['Xianyu','Xianyu lo.png']];
const features = [
  ['Suivi des colis','Retrouve chaque commande et confirme les étapes du trajet, du paiement au retrait.'],
  ['Fret aérien','Compare les délais et les frais au kilo pour les envois standard, express ou sensibles.'],
  ['Fret maritime','Calcule le volume de tes cartons et estime le coût du transport par bateau.'],
  ['Prix de revente','Convertis tes achats en ariary et fixe ton prix selon le bénéfice souhaité.'],
];
const plans = [
  {name:'Gratuit', price:0, limit:10, intro:'Pour tes premiers achats en Chine.'},
  {name:'Standard', price:10000, limit:60, intro:'Pour tes commandes régulières.'},
  {name:'Pro', price:30000, limit:300, intro:'Pour gérer un stock important.'},
];
const contact = import.meta.env.VITE_CONTACT_EMAIL?.trim() || 'contact.woosensi@waviloidstudio.com';
const route = location.pathname.replace(/\/+$/, '') || '/';

function Brand(){
  return <a className="brand" href="/"><span className="logo-crop"><img src="/woosensi-logo.png" alt=""/></span>woosensi<span className="brand-dot">.</span></a>;
}
function Estimator(){
  const [modeId,setMode]=useState('air');
  const [quantity,setQuantity]=useState('2');
  const mode=DEFAULT_MODES.find(m=>m.id===modeId)!;
  const value=Number(quantity.replace(',','.'));
  const valid=Number.isFinite(value*mode.rate)&&value>0&&(mode.id!=='sea-small'||value<.25);
  return <section className="ws-split ws-section" id="estimer">
    <div><span className="ws-label">Simulateur de transport</span><h2>Combien coûtera<br/> <em>le trajet ?</em></h2>
    <p>Choisis le mode d’expédition et indique le poids ou le volume de ton colis. Dans ton espace, tu peux ajuster les tarifs selon ton transitaire.</p>
    <a className="ws-link" href="/tarifs">Voir les tarifs de Woosensi <Arrow/></a></div>
    <div className="ws-panel ws-fields">
      <label>Transport<select value={modeId} onChange={e=>{setMode(e.target.value);setQuantity(e.target.value.startsWith('sea')?'0,1':'2')}}>{DEFAULT_MODES.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>{mode.unit==='kg'?'Poids':'Volume'} ({mode.unit})<input inputMode="decimal" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
      <output aria-live="polite">{valid?money(value*mode.rate):mode.id==='sea-small'?'Indique un volume entre 0 et 0,25 m³ exclus.':'Indique une mesure positive.'}</output>
      <small>{money(mode.rate)}/{mode.unit} · {mode.days} jours après le départ estimé<br/>Transport seul, hors surplus et autres frais.</small>
    </div>
  </section>;
}
function Home(){
  return <>
    <section className="ws-hero">
      <div className="ws-route"><PublicRounded/> Chine <EastRounded/> Madagascar</div>
      <h1>Tes importations,<br/><em>sous contrôle.</em></h1>
      <p>Suis tes colis de Chine à Madagascar, estime tes frais de transport et calcule tes prix de revente en ariary.</p>
      <div className="ws-actions"><a className="ws-btn" href="/inscription">Créer mon compte <Arrow/></a><a className="ws-demo" href="/demo"><PlayArrowRounded/>Voir la démo</a></div>
    </section>
    <div className="ws-platforms">{platforms.map(([name,file])=><span key={name}><img alt="" src={'/Assets/'+file}/>{name}</span>)}</div>
    <section id="outils" className="ws-section">
      <span className="ws-label">Fonctionnalités</span>
      <div className="ws-row"><h2>De l’achat <em>à la revente.</em></h2><a href="#estimer" className="ws-link">Estimer mes frais <Arrow/></a></div>
      <div className="ws-grid">{features.map(([title,copy],i)=><article className="ws-panel" key={title}><div className={'ws-art art-'+i}/><h3>{title}</h3><p>{copy}</p></article>)}</div>
    </section>
    <Estimator/>
  </>;
}
function Pricing(){
  return <section className="ws-pricing ws-inner">
    <span className="ws-label">Abonnements mensuels</span><h1>Choisis ta <em>formule.</em></h1>
    <p>Les mêmes outils, selon le nombre de colis que tu gères chaque mois.</p>
    <div className="ws-plans">{plans.map(({name,price,limit,intro})=><article key={name} className="ws-panel">
      <h2>{name}</h2>
      <strong>{new Intl.NumberFormat('fr-FR').format(price)} MGA <small>/ mois</small></strong>
      <p>{intro}</p>
      <ul>{[limit+' colis par mois','Suivi prévisionnel et alertes','Simulation des frais de transport','Calcul des prix de revente'].map(item=><li key={item}><CheckRounded/>{item}</li>)}</ul>
      <a className="ws-btn" href={price?'/contact?objet='+name:'/inscription'}>{price?'Contacter l’équipe':'Créer mon compte'} <Arrow/></a>
    </article>)}</div>
    <p>Ces formules s’appliqueront aux comptes non administrateurs. Les quotas et les paiements ne sont pas encore actifs.</p>
    <a className="ws-link" href="/demo">Essayer la démo sans compte <Arrow/></a>
  </section>;
}
function About(){
  return <section className="ws-inner ws-split">
    <div><span className="ws-label">À propos de Woosensi</span><h1>De la Chine à <em>Madagascar.</em></h1>
    <p>Quand tes commandes sont réparties entre plusieurs fournisseurs, combien te coûte vraiment chaque colis une fois arrivé à Madagascar ?</p>
    <p>Woosensi réunit tes références, les frais de ton transitaire et ton taux de change. Tu peux préparer ton prix de revente avant même de passer commande.</p>
    <p>Les dates du trajet sont des estimations. Vérifie les étapes auprès du transporteur, puis confirme-les dans ton espace.</p>
    <a className="ws-btn" href="/demo">Explorer la démo <Arrow/></a></div>
    <article className="ws-panel ws-person"><img src="/Assets/Mahay Tsy Resy.jpg" alt="Mahay Tsy Resy"/><h2>Mahay Tsy Resy</h2><p>Développeur de Woosensi</p><span>Une application créée par <b>Waviloid Studio</b></span></article>
  </section>;
}
function Contact(){
  const plan = plans.find(p=>p.name===new URLSearchParams(location.search).get('objet'));
  const [subject,setSubject]=useState(plan?'Abonnement '+plan.name:'Suivi de colis');
  const [message,setMessage]=useState('');
  const [status,setStatus]=useState('');
  const title='Woosensi – '+subject;
  function prepare(e:React.FormEvent){
    e.preventDefault();
    if(!message.trim())return setStatus('Écris ton message avant de continuer.');

      location.href='mailto:'+contact+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(message);
      setStatus('Confirme l’envoi dans ta messagerie.');
  }
  async function copy(){
    if(!message.trim())return setStatus('Écris ton message avant de continuer.');
    try{await navigator.clipboard.writeText(title+'\n'+message);setStatus('Message copié. Aucun envoi effectué.')}
    catch{setStatus('Sélectionne ton texte pour le copier manuellement.')}
  }
  return <section className="ws-inner ws-split">
    <div><span className="ws-label">Contact</span><h1>Une question <em>sur Woosensi ?</em></h1>
      <p>Précise ce que tu souhaites savoir sur le suivi, les calculs ou l’abonnement. Garde tes mots de passe et tes numéros de colis confidentiels.</p>
      <a className="ws-link" href={'mailto:'+contact}>{contact} <Arrow/></a>
    </div>
    <form className="ws-panel ws-fields" onSubmit={prepare}>
      <label>Sujet<select value={subject} onChange={e=>setSubject(e.target.value)}>{['Suivi de colis','Simulation',...plans.map(p=>'Abonnement '+p.name),'Mon compte','Autre'].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Message<textarea rows={6} required maxLength={1200} placeholder="Comment pouvons-nous t’aider ?" value={message} onChange={e=>{setMessage(e.target.value);setStatus('')}}/></label>
      <button className="ws-btn">Ouvrir ma messagerie <Arrow/></button>
      <button className="ws-link" type="button" onClick={copy}>Copier ma demande <ContentCopyRounded/></button>
      <small role="status">{status}</small>
    </form>
  </section>;
}
export default function PublicSite({signedIn}:{signedIn:boolean}){
  const [open,toggle]=useState(false);
  const home=route==='/';
  return <div className={'ws-site '+(home?'ws-home':'ws-sub')}>
    <div className="ws-container">
      <header><Brand/><nav id="ws-nav" className={open?'open':''}>{menu.map(([url,name])=><a key={url} href={url} aria-current={route===url?'page':undefined} onClick={()=>toggle(false)}>{name}</a>)}</nav>
        <a className="ws-btn" href="/connexion">{signedIn?'Mon espace':'Connexion'} <Arrow/></a>
        <button className="ws-menu" aria-label="Menu" aria-expanded={open} aria-controls="ws-nav" onClick={()=>toggle(!open)}>{open?<CloseRounded/>:<MenuRounded/>}</button>
      </header>
      <main>{route==='/tarifs'?<Pricing/>:route==='/contact'?<Contact/>:route==='/a-propos'?<About/>:<Home/>}</main>
      <footer><Brand/><span>Créée par Waviloid Studio · Développée par Mahay Tsy Resy</span><a href="/a-propos">À propos</a><a href="/tarifs">Tarifs</a><a href="/contact">Contact</a></footer>
    </div>
  </div>;
}
