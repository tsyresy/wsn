import Resources,{ToolLinks} from './seo/Resources';
import {track} from './analytics';
import {email,phone,telephone,whatsapp,city,networks} from './contact';
import Reviews from './Reviews';
import {PhoneOutlined,WhatsApp,LocationOnOutlined} from '@mui/icons-material';
import Audience from './Audience';
import {decimal} from './seo/tools';
import {MailOutlineRounded, FlightTakeoffRounded, WarehouseRounded, Inventory2Rounded, TuneRounded, VerifiedRounded} from '@mui/icons-material';
import {plans} from './plans';
import Brand from './Brand';
import {useEffect, useRef, useState} from 'react';
import {ArrowForwardRounded as Arrow, CheckRounded, CloseRounded, MenuRounded, PlayArrowRounded, PublicRounded, EastRounded, ContentCopyRounded} from '@mui/icons-material';
import {DEFAULT_MODES, transitLabel, money} from './domain';
import {RollingNumber} from './RollingNumber';
import './public.css';

const menu = [['/', 'Accueil'], ['/#outils', 'Fonctionnalités'], ['/guides','Guides'], ['/tarifs', 'Tarifs'], ['/a-propos', 'À propos'], ['/contact', 'Contact']];
const platforms = [['Pinduoduo','pinduoduo logo.jpg','https://www.pinduoduo.com/'],['Taobao','taobao logo.jpg','https://www.taobao.com/'],['1688','1688 logo.png','https://www.1688.com/'],['Alibaba','Alibaba logo.jpeg','https://www.alibaba.com/'],['Xianyu','Xianyu lo.png']];
const features = [
  ['Suivi des colis','Un client te demande où en est sa commande ? Retrouve sa référence, la dernière étape confirmée et la période d’arrivée prévue.','Voir le suivi','/demo'],
  ['Fret aérien','Un colis urgent ? Compare le coût et les délais de l’air standard et de l’express avant de payer plus cher.','Estimer par avion','#estimer'],
  ['Fret maritime','Saisis les dimensions de ton carton. Woosensi calcule son volume en m³ pour estimer le transport par bateau.','Estimer le fret','#estimer'],
  ['Prix de revente','Tiens compte du taux de change, du transport et des frais annexes avant d’annoncer ton prix à un client.','Voir un exemple','#revente'],
];
function ContactDetails(){
  return <address className="ws-details">
    <a href={'tel:'+telephone}><PhoneOutlined/>{phone}</a>
    <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={'WhatsApp au '+phone}><WhatsApp/>WhatsApp</a>
    <a href={'mailto:'+email}><MailOutlineRounded/>{email}</a>
    <span className="ws-location"><LocationOnOutlined/>{city}, Madagascar</span>
  </address>;
}


function Estimator({dedicated=false}:{dedicated?:boolean}={}){
  const [modeId,setMode]=useState('air');
  const [quantity,setQuantity]=useState('2');
  const mode=DEFAULT_MODES.find(m=>m.id===modeId)!;
  const applied=useRef(false);
  const value=decimal(quantity);
  const valid=Number.isFinite(value*mode.rate)&&value>0&&(mode.id!=='sea-small'||value<.25);
  useEffect(()=>{
    if(!dedicated||location.hash!=='#maritime')return;
    setMode('sea');
    if(applied.current)return;
    applied.current=true;
    try{
      const volume=sessionStorage.getItem('ws-cbm');
      if(volume!==null){
        setQuantity(volume);
        sessionStorage.removeItem('ws-cbm');
      }else setQuantity('');
    }catch{setQuantity('')}
  },[dedicated]);
  const [touched,touch]=useState(false);
  useEffect(()=>{if(touched&&valid)track('freight_used')},[touched,valid]);
  return <section className="ws-split ws-section" id={dedicated?"maritime":"estimer"}>
    <div><span className="ws-label">Simulateur de transport</span><h2>Combien coûtera<br/> <em>le trajet ?</em></h2>
    <p>Choisis le mode d’expédition et indique le poids ou le volume de ton colis. Dans ton espace, tu peux ajuster les tarifs selon ton transitaire.</p>
    <a className="ws-link" href={dedicated?'/guide-importation-chine-madagascar':'/simulateur-fret'}>{dedicated?'Préparer ma première importation':'Ouvrir le simulateur de fret'} <Arrow/></a></div>
    <div className="ws-panel ws-fields">
      <label>Transport<select value={modeId} onChange={e=>{touch(true);setMode(e.target.value);setQuantity(e.target.value.startsWith('sea')?'0,1':'2')}}>{DEFAULT_MODES.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>{mode.unit==='kg'?'Poids':'Volume'} ({mode.unit})<input inputMode="decimal" value={quantity} onChange={e=>{touch(true);setQuantity(e.target.value)}}/></label>
      <output aria-live="polite">{valid?<RollingNumber value={value*mode.rate} className="ws-rolling"/>:mode.id==='sea-small'?'Indique un volume entre 0 et 0,25 m³ exclus.':'Indique une mesure positive.'}</output>
      <small>{money(mode.rate)}/{mode.unit} · {transitLabel(mode)} après le départ<br/>Transport seul, hors surplus et autres frais.</small>
    </div>
  </section>;
}
function Forwarders(){
  return <section id="transitaires" className="ws-split ws-forwarders">
    <div>
      <span className="ws-label">Tes transitaires</span>
      <h2>Le transitaire, <em>c’est toi qui le choisis.</em></h2>
      <p>Woosensi est <strong>100 % compatible avec Manahoana Importation et Importation Express</strong> pour le suivi manuel et l’estimation des frais.</p>
      <p><strong>Tu passes par un autre transitaire ?</strong> Dans tes paramètres, adapte les tarifs au kilo ou au m³ et les délais de chaque mode de transport à ses conditions.</p>
      <p>Woosensi ne transporte pas tes colis. Tu confirmes les étapes à partir des messages du transitaire, sans synchronisation automatique.</p>
      <a className="ws-link" href="/demo">Explorer le suivi en démo <Arrow/></a>
    </div>
    <div className="ws-panel ws-journey">
      {['Manahoana Importation','Importation Express'].map(name=><div className="ws-forwarder" key={name}><VerifiedRounded/>{name}</div>)}
      <div className="ws-forwarder ws-forwarder-custom"><TuneRounded/>Autre transitaire · tarifs et délais personnalisables</div>
      <ol>
        <li><WarehouseRounded/>Entrepôt en Chine</li>
        <li><FlightTakeoffRounded/>En transit</li>
        <li><Inventory2Rounded/>Madagascar</li>
      </ol>
      <small>Exemple de trajet aérien · arrivée estimée {transitLabel(DEFAULT_MODES.find(m=>m.id==='air')!)} après le départ</small>
    </div>
  </section>;
}

function ResaleExample(){
  return <section id="revente" className="ws-split ws-resale">
    <div>
      <span className="ws-label">Pourquoi Woosensi ?</span>
      <h2>Revendre au double, <em>est-ce rentable ?</em></h2>
      <p>Tu achètes un sac à 100 RMB, soit 75 000 Ar. Tu le revends 150 000 Ar. Une fois le fret aérien et le surplus déduits, tu perds <strong>2 154 Ar</strong>.</p>
      <p>Woosensi additionne tes dépenses et te propose un prix de revente selon le bénéfice que tu vises.</p>
      <div className="ws-reference-links">
        <a href="/guides/rentabilite-colis">Comparer 800 g et 1 kg →</a>
        <a href="#estimer">Estimer mon transport →</a>
      </div>
    </div>
    <figure className="ws-panel ws-receipt">
      <figcaption>Exemple de calcul · Sac de 1 kg</figcaption>
      <dl>
        <div><dt>Achat · 100 RMB × 750 Ar</dt><dd>{money(75000)}</dd></div>
        <div><dt>Transport aérien</dt><dd>{money(77000)}</dd></div>
        <div><dt>Surplus · 0,2 % du fret</dt><dd>{money(154)}</dd></div>
        <div><dt>Coût prévisionnel</dt><dd>{money(152154)}</dd></div>
      </dl>
      <div className="ws-breakdown"><span>Coût</span><span>Bénéfice</span></div>
      <small>Prix suggéré pour un bénéfice de 50 % du coût</small>
      <strong>{money(228231)}</strong>
    </figure>
  </section>;
}

function Home({signedIn}:{signedIn:boolean}){
  const account = <a className="ws-btn" href={signedIn?'/dashboard':'/inscription'}>{signedIn?'Mon espace':'M’inscrire gratuitement'} <Arrow/></a>;
  return <>
    <section className="ws-hero">
      <div className="ws-route"><PublicRounded/> Chine <EastRounded/> Madagascar</div>
      <h1>Tes importations,<br/><em>sous contrôle.</em></h1>
      <p>Avant de commander en Chine, estime ce que ton colis te coûtera à Madagascar. Fixe ton prix de revente en ariary et suis le trajet jusqu’au retrait.</p>
      <div className="ws-actions">{account}<a className="ws-demo" href="/demo"><PlayArrowRounded/>Voir la démo</a></div>
    </section>
    <div className="ws-platforms">{platforms.map(([name,file,url])=>{
      const item=<span key={name}><img alt="" width="40" height="40" src={'/Assets/'+file}/>{name}</span>;
      return url?<a key={name} href={url} target="_blank" rel="noopener noreferrer">{item}</a>:item;
    })}</div>
    <a className="ws-compat" href="#transitaires"><VerifiedRounded/><span>100 % compatible avec <b>Manahoana Importation</b> et <b>Importation Express</b> pour le suivi manuel et les estimations. <b>Autre transitaire ?</b></span><Arrow/></a>
    <section id="outils" className="ws-section">
      <span className="ws-label">Fonctionnalités</span>
      <div className="ws-row"><h2>De l’achat <em>à la revente.</em></h2><a href="#estimer" className="ws-link">Estimer mes frais <Arrow/></a></div>
      <div className="ws-grid">{features.map(([title,copy,action,url],i)=><article className="ws-panel" key={title}><div className={'ws-art art-'+i}/><h3>{title}</h3><p>{copy}</p><a className="ws-link" href={url}>{action} <Arrow/></a></article>)}</div>
    </section>
    <Reviews/>
    <ResaleExample/>
    <Forwarders/>
    <Estimator/>
    <section><span className="ws-label">Outils gratuits</span><div className="ws-row">
      <h2>Prépare ton <em>importation.</em></h2><a className="ws-link" href="/guides">Tous les guides <Arrow/></a>
    </div><ToolLinks/></section>
    <section className="ws-panel ws-start">
      <h2>Ton prochain colis <em>part de Chine ?</em></h2>
      <p>Commence gratuitement avec {plans[0].limit} colis et {plans[0].simulations} simulations par cycle de 30 jours.</p>
      <div className="ws-actions">{account}<a href="/tarifs" className="ws-link">Comparer les formules <Arrow/></a></div>
    </section>
  </>;
}
function Pricing(){
  return <section className="ws-pricing ws-inner">
    <span className="ws-label">Abonnements mensuels</span><h1>Choisis ta <em>formule.</em></h1>
    <p>Choisis les outils et le nombre de colis qui correspondent à ton activité.</p>
    <div className="ws-plans">{plans.map(({id,name,price,limit,simulations,intro})=><article key={name} className="ws-panel">
      <h2>{name}</h2>
      <strong>{new Intl.NumberFormat('fr-FR').format(price)} MGA <small>/ 30 jours</small></strong>
      <p>{intro}</p>
      <ul>{[limit+' colis par cycle',simulations+' simulations par cycle','Suivi prévisionnel et alertes','Simulation des frais de transport','Calcul des prix de revente',...(price?['Export CSV des colis',id==='pro'?'E-mails détaillés à chaque statut et rappels':'E-mails essentiels de suivi et d’échéance']:[]),...(id==='pro'?['Bilan des ventes et bénéfices','Accès au Chatbot Pro, ton agent IA pour estimer un colis en photo']:[])].map(item=><li key={item}><CheckRounded/>{item}</li>)}</ul>
      <a className="ws-btn" href={price?'/connexion?plan='+id:'/inscription'}>{price?'Choisir '+name:'Créer mon compte'} <Arrow/></a>
    </article>)}</div>
    <p>Chaque cycle dure 30 jours. Sans renouvellement via Orange Money, ton compte repasse en Free.</p>
    <p>Tu choisis librement ta formule. Tout paiement valide est non remboursable, sous réserve des droits impératifs applicables. <a className="ws-text-link" href="/conditions">Lire les conditions</a></p>
    <a className="ws-link" href="/demo">Essayer la démo sans compte <Arrow/></a>
  </section>;
}
function About({signedIn}:{signedIn:boolean}){
  return <div className="ws-about">
    <section className="ws-split ws-intro">
      <div>
        <span className="ws-label">À propos de Woosensi</span>
        <h1>De la Chine à Madagascar, <em>à ton compte.</em></h1>
        <p>Tu as repéré un sac chez un fournisseur en Chine. À quel prix le vendre à Madagascar pour que l’achat en vaille la peine ? Et quelle date annoncer à ta cliente ?</p>
        <p>Woosensi est une application web de Waviloid Studio, à Antananarivo, Madagascar. Elle réunit tes achats en Chine, les frais de transport et le suivi de tes colis pour calculer un prix de revente en ariary.</p>
        <div className="ws-actions">
          <a className="ws-btn" href="#debuter">Je me lance <Arrow/></a>
          <a className="ws-link" href="#gerer">J’importe déjà <Arrow/></a>
        </div>
      </div>
      <article className="ws-panel ws-person"><img width="300" height="300" src={`/Assets/Mahay%20Tsy%20Resy.jpg?v=${import.meta.env.VITE_PORTRAIT_VERSION}`} alt="Mahay Tsy Resy"/><h2>Mahay Tsy Resy</h2><p>Développeur de Woosensi</p><span>Une application créée par <b>Waviloid Studio</b></span></article>
    </section>

    <section className="ws-paths">
      <article id="debuter" className="ws-panel">
        <div className="ws-art art-3"/>
        <span className="ws-label">Ma première commande</span>
        <h2>Teste ton idée <em>avant d’acheter.</em></h2>
        <ol>
          <li><strong>Demande le poids du colis emballé.</strong> Pour un envoi par bateau, demande plutôt les dimensions du carton. Tu pourras ainsi estimer le fret.</li>
          <li><strong>Calcule ton budget en ariary.</strong> Saisis le prix en RMB, ton taux de change et les frais annexes. Woosensi ajoute le transport pour estimer le coût total.</li>
          <li><strong>Compare avec le marché local.</strong> Si le prix suggéré dépasse ce que tes clients sont prêts à payer, essaie un autre fournisseur ou un autre mode de transport.</li>
        </ol>
        <a href="/#estimer" className="ws-link">Estimer mon premier envoi <Arrow/></a>
      </article>
      <article id="gerer" className="ws-panel">
        <div className="ws-art art-0"/>
        <span className="ws-label">Mes commandes régulières</span>
        <h2>Gère tes colis <em>à ta façon.</em></h2>
        <ol>
          <li><strong>Distingue ton stock des commandes clients.</strong> Quand une cliente te relance, retrouve son colis par son nom ou son numéro de suivi.</li>
          <li><strong>Garde ton transitaire.</strong> Règle les tarifs et les délais selon ses conditions. Confirme les étapes à partir de ses messages pour affiner la période d’arrivée.</li>
          <li><strong>Vérifie ce que tu as gagné.</strong> Renseigne le prix de vente réel pour le comparer à tes dépenses. Avec la formule Pro, consulte le bilan de tes ventes et bénéfices.</li>
        </ol>
        <a href="/demo" className="ws-link">Explorer le tableau de bord <Arrow/></a>
      </article>
    </section>

    <section className="ws-split ws-reminders">
      <div>
        <span className="ws-label">Suivi des commandes</span>
        <h2>Quand relancer <em>ton transitaire ?</em></h2>
        <p>Quand une étape est à vérifier, Woosensi te le signale dans ton tableau de bord. Dès le début de la période d’arrivée prévue, tu sais quels colis vérifier en priorité.</p>
        <p>Standard te rappelle les étapes clés par e-mail. Avec Pro, tu reçois aussi les confirmations de chaque statut et des rappels supplémentaires. Tu peux désactiver ces e-mails dans tes paramètres.</p>
        <a className="ws-link" href="/#transitaires">Découvrir les options de suivi <Arrow/></a>
      </div>
      <figure className="ws-panel ws-mail">
        <figcaption><MailOutlineRounded/>Notification par e-mail <span>Standard et Pro</span></figcaption>
        <div>
          <small>Aperçu du message · Woosensi</small>
          <h3>Ton colis « Sacs » est à vérifier</h3>
          <p>Son arrivée à Madagascar est estimée entre le 12 et le 15 juin. Contacte ton transitaire pour savoir si le colis est disponible.</p>
          <p>Une fois la réception confirmée, mets à jour son statut dans ton espace.</p>
        </div>
      </figure>
    </section>

    <section className="ws-panel ws-start">
      <span className="ws-label">Dans l’application</span><h2>Tes commandes <em>en un coup d’œil.</em></h2>
      <p>Exemple de tableau de bord avec les données fictives de la démo.</p>
      <a href="/guides/commandes-clients"><img className="ws-preview" width="1116" height="159" loading="lazy" src="/apercu-bilan.png" alt="Voir comment suivre ses commandes, ses dépenses et le bénéfice possible"/></a>
    </section>
    <section className="ws-split ws-maker">
      <img loading="lazy" className="ws-shop" src="/commercante.webp" alt="À Antananarivo, une commerçante vérifie sa commande de sacs sur son téléphone."/>
      <div>
        <span className="ws-label">Pourquoi Woosensi existe</span>
        <h2>Ton activité, <em>tes décisions.</em></h2>
        <p>Le prix d’achat est dans une conversation, le tarif du fret dans une autre et le numéro de suivi sur une capture d’écran. Woosensi a été conçu pour réunir ces informations dans une fiche par colis.</p>
        <p>Tu choisis tes fournisseurs, ton transitaire et ton prix de vente. Woosensi t’aide à faire tes calculs et à suivre tes commandes de Chine à Madagascar.</p>
        <div className="ws-actions">
          <a className="ws-btn" href={signedIn?'/dashboard':'/inscription'}>{signedIn?'Mon espace':'Créer mon compte gratuit'} <Arrow/></a>
          <a className="ws-link" href="/contact">Nous contacter <Arrow/></a>
        </div>
      </div>
    </section>
  </div>;
}
function Contact(){
  const plan = typeof location==='undefined'?undefined:plans.find(p=>p.name===new URLSearchParams(location.search).get('objet'));
  const [subject,setSubject]=useState(plan?'Abonnement '+plan.name:'Suivi de colis');
  const [message,setMessage]=useState('');
  const [status,setStatus]=useState('');
  const title='Woosensi – '+subject;
  function prepare(e:React.FormEvent){
    e.preventDefault();
    if(!message.trim())return setStatus('Écris ton message avant de continuer.');

      location.href='mailto:'+email+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(message);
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
      <ContactDetails/>
      <div className="ws-actions">{networks.map(([name,url])=><a className="ws-link" key={url} href={url} target="_blank" rel="noopener noreferrer">{name} <Arrow/></a>)}</div>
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
export default function PublicSite({signedIn,route}:{signedIn:boolean;route:string}){
  const [open,toggle]=useState(false);
  const home=route==='/';
  useEffect(()=>{
    // La cible du lien peut apparaître après le chargement initial de React.
    if(location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  },[]);
  return <div className={'ws-site '+(home?'ws-home':'ws-sub')}>
    <div className="ws-container">
      <header lang="fr"><Brand/><nav id="ws-nav" className={open?'open':''}>{menu.map(([url,name])=><a key={url} href={url} aria-current={route===url?'page':undefined} onClick={()=>toggle(false)}>{name}</a>)}</nav>
        <a className="ws-btn" href={signedIn?'/dashboard':'/connexion'}>{signedIn?'Mon espace':'Connexion'} <Arrow/></a>
        <button className="ws-menu" aria-label="Menu" aria-expanded={open} aria-controls="ws-nav" onClick={()=>toggle(!open)}>{open?<CloseRounded/>:<MenuRounded/>}</button>
      </header>
      <main>{route==='/tarifs'?<Pricing/>:route==='/contact'?<Contact/>:route==='/a-propos'?<About signedIn={signedIn}/>:home?<Home signedIn={signedIn}/>:route==='/simulateur-fret'?<>
        <section className="ws-tool-intro"><span className="ws-label">Outil gratuit</span><h1>Simulateur de fret <em>Chine–Madagascar</em></h1></section>
        <Estimator dedicated/>
        <section className="ws-panel ws-start"><h2>Avion <em>ou bateau ?</em></h2><p>Compare les délais et les frais sur un exemple de carton de 4 kg. Demande ensuite un devis à ton transitaire pour confirmer les conditions.</p>
        <div className="ws-actions"><a className="ws-btn" href="/fret-aerien-maritime">Comparer les deux modes <Arrow/></a><a className="ws-link" href="/calcul-cbm">Calculer mon volume <Arrow/></a></div></section>
      </>:<Resources route={route} signedIn={signedIn}/>}</main>
      <footer lang="fr"><Brand/><span>Créée par Waviloid Studio · Développée par Mahay Tsy Resy</span><a href="/a-propos">À propos</a><a href="/tarifs">Tarifs</a><a href="/contact">Contact</a>
        <ContactDetails/>
        <div className="ws-footer-links"><a href="/guides">Conseils et guides</a><a href="/#avis">Avis clients</a><a href="/faq">FAQ</a>
          <a href="/conditions">Conditions d’utilisation</a><a href="/confidentialite">Confidentialité</a>
          {networks.map(([name,url])=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}
          <Audience/>
        </div>
      </footer>
    </div>
  </div>;
}
