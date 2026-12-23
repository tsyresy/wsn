import {useState} from 'react';
import {guides} from './guides';
import {pages} from './pages';
import {toolResult} from './tools';
import {RollingNumber,fmtX,fmtMoney} from '../RollingNumber';
import {track} from '../analytics';

export const networks=[
 ['Instagram','https://www.instagram.com/woosensi.app/'],
 ['Facebook · en validation','https://www.facebook.com/woosensi'],
];
const tools=[
 ['/simulateur-fret','Simuler le fret','Estime le trajet Chine–Madagascar en avion ou en bateau.',1],
 ['/calcul-cbm','Calculer le volume CBM','Passe des centimètres aux mètres cubes pour tes cartons.',2],
 ['/convertisseur-rmb-ariary','Convertir les RMB','Retrouve le coût en ariary au taux de ton intermédiaire.',3],
] as const;
const faq=[
 ['Woosensi transporte-t-il mes colis ?','Woosensi est un outil de gestion de Waviloid Studio. Tu choisis ton fournisseur et ton transitaire. Les achats, le dédouanement et la livraison se font auprès de ces prestataires.'],
 ['Comment suivre un colis Manahoana Importation ou Importation Express ?','Conserve la référence de commande et le numéro de suivi. Consulte ton transitaire, puis confirme les étapes dans Woosensi. Il n’y a pas de synchronisation automatique. Tu peux adapter les tarifs et les délais à un autre transitaire.'],
 ['Quand mon colis arrivera-t-il à Madagascar ?','La période prévue dépend du départ estimé ou confirmé en Chine et du mode choisi. Une alerte dans le tableau de bord t’invite à vérifier le statut. Seul ton transitaire peut confirmer la disponibilité au retrait.'],
 ['Pourquoi le simulateur et la facture peuvent-ils différer ?','Le simulateur public calcule le fret seul. Vérifie le poids ou le volume final, les frais locaux et les conditions de facturation. Dans ton espace, tu peux régler le surplus et ajouter les autres frais.'],
 ['Le taux du yuan est-il actualisé en direct ?','Non. Saisis le taux demandé par ton intermédiaire. Dans ton compte, un changement de taux global ne modifie pas le taux mémorisé sur les anciens colis.'],
 ['Quand un crédit est-il utilisé ?','Les calculateurs publics sont gratuits. Dans ton compte, afficher une simulation complète consomme un crédit de simulation, même sans sauvegarde. Confirmer le suivi utilise un crédit colis. Une suppression ne rend pas le crédit.'],
 ['Quels rappels puis-je recevoir par e-mail ?','Standard couvre le renouvellement à 7 jours, le contrôle fournisseur après 48 h, le départ, l’arrivée et le retrait. Pro ajoute chaque statut confirmé, les contrôles à 24 h et 60 h, des relances et une dernière alerte la veille de l’échéance. Désactive les e-mails dans Mes paramètres pour conserver seulement les alertes à l’écran.'],
 ['Pourquoi ma démo est-elle déjà utilisée ?','Un essai est partagé par adresse IP publique et par jour. Si plusieurs appareils utilisent le même réseau, un autre appareil a pu démarrer la démo. Le quota revient à minuit à Madagascar.'],
 ['Que se passe-t-il à la fin d’un abonnement ?','Sans renouvellement, ton compte revient à la formule Free. Tu conserves l’accès à tes colis. Les limites de la formule gratuite s’appliquent aux nouvelles opérations.'],
];
const privacy=[
 ['Qui propose Woosensi ?','Woosensi est un outil de Waviloid Studio, à Antananarivo, Madagascar. Pour toute question sur tes données, utilise le lien de contact ci-dessous.'],
 ['Compte et commandes','L’adresse e-mail sert à gérer la connexion. Les paramètres, références, dates, montants et éventuels repères clients servent à afficher tes commandes et calculer les estimations. Préfère un identifiant court aux coordonnées complètes d’un client.'],
 ['Accès et prestataires','Supabase gère l’authentification et la base de données. Des règles d’accès par compte limitent la lecture et la modification des colis. Vercel assure l’hébergement. Les fonctions d’administration servent à gérer les comptes, les quotas et les abonnements.'],
 ['Chatbot Pro','Pour estimer un colis, Woosensi envoie à DeepSeek la photo et le lien facultatif que tu soumets. Woosensi ne les enregistre pas en base. Retire les données personnelles de tes captures et utilise uniquement des liens publics.'],
 ['Notifications par e-mail','Pour les comptes Standard, Pro et administrateurs, les rappels de suivi et d’échéance passent par le service SMTP de Google. Ils peuvent contenir le nom du colis, un statut et les dates de suivi. Évite les données sensibles dans le nom de tes colis. Tu peux couper ces envois dans tes paramètres. Les changements en attente sont nettoyés après deux jours et les traces de dédoublonnage après 90 jours, lors du traitement suivant.'],
 ['Paiements et démo','Orange Money traite le paiement lorsqu’il est disponible. Des références de transaction, le montant et le statut sont utilisés pour vérifier le règlement et appliquer la formule. Ne communique jamais ton code secret. Pour limiter les essais, la démo utilise une empreinte quotidienne de l’adresse IP publique. Les anciennes empreintes sont nettoyées lors des demandes suivantes.'],
 ['Mesure d’audience','Le stockage du navigateur conserve notamment la session et le choix de mesure d’audience. Si tu acceptes, Google Tag Manager peut charger des balises de mesure Google pour compter les visites et les actions, comme le démarrage de la démo. Les événements Woosensi ne contiennent ni nom, ni adresse e-mail, ni contenu de colis. Tu peux retirer ton accord gratuitement au bas de la page.'],
 ['Soutien sans mesure d’audience','Un versement unique de 5 000 Ar par Orange Money soutient le projet sans abonnement. Ce navigateur conserve la référence en attente puis le refus après confirmation. Effacer ses données efface ce choix. Quitter le paiement ne vaut jamais acceptation. Pour limiter les demandes, une empreinte quotidienne de l’adresse IP est supprimée après 24 h lors des demandes suivantes.'],
 ['Gestion de tes données','Tu peux corriger tes paramètres, modifier tes fiches et supprimer un colis depuis ton espace. Pour demander l’accès, la correction ou la suppression de ton compte, contacte Waviloid Studio depuis ton adresse de connexion. Certaines traces de paiement peuvent devoir être conservées pour répondre aux obligations applicables.'],
];
const terms=[
 ['Service proposé','Woosensi est un outil de Waviloid Studio, à Antananarivo, Madagascar. Il aide à organiser les importations et à estimer des coûts. L’achat, le transport, les formalités et la revente restent sous ta responsabilité.'],
 ['Compte et utilisation','Utilise des informations exactes et protège tes accès. Enregistre uniquement les données que tu es autorisé à traiter. N’essaie pas de contourner les limites ou d’accéder aux données d’un autre compte. La démo est limitée à un essai par adresse IP publique et par jour à Madagascar.'],
 ['Estimations','Les montants, délais et prix de revente sont indicatifs. Vérifie les devis et les conditions auprès de tes prestataires avant de payer ou de promettre une livraison. Aucun bénéfice ni délai de livraison n’est garanti.'],
 ['Crédits et renouvellement','Consulte les prix et limites sur la page Tarifs. Une simulation affichée compte même sans sauvegarde. Un suivi confirmé utilise un crédit colis. La suppression ne restitue pas de crédit. Un paiement couvre 30 jours. Le renouvellement de la même formule ajoute 30 jours. Passer de Standard à Pro remplace immédiatement la période restante par un nouveau cycle. Sans renouvellement, le compte revient en Free.'],
 ['Paiements et remboursements','Tu es libre de souscrire ou de rester en Free. Vérifie la formule, sa durée et le montant avant de confirmer. Un paiement valide et volontaire n’est pas remboursable, sous réserve des droits impératifs applicables. En cas d’erreur, de double débit ou de paiement non reconnu, contacte le support avec la date et la référence de transaction, sans code secret.'],
];
export function ToolLinks(){
 return <div className="ws-tool-links">{tools.map(([url,title,copy,art])=>
  <a key={url} className="ws-panel" href={url}><div className={'ws-art art-'+art}/><strong>{title} →</strong><p>{copy}</p></a>)}</div>;
}
function Calculator({volume}:{volume:boolean}){
 const labels=volume?['Longueur (cm)','Largeur (cm)','Hauteur (cm)','Cartons identiques']:['Montant en yuans (RMB)','Taux appliqué (Ar pour 1 RMB)'];
 const [fields,set]=useState(volume?['60','40','50','1']:['100','750']);
 const result=toolResult(volume,fields);
 return <section className="ws-split">
  <div><span className="ws-label">Outil gratuit</span>
   <h1>{volume?'Calculateur CBM':'Convertisseur RMB en ariary'}</h1>
   <p>{volume?'Mesure le carton fermé. Multiplie sa longueur, sa largeur et sa hauteur en centimètres, puis divise par 1 000 000 pour obtenir des m³.':'Multiplie le prix chinois par le taux de ton intermédiaire. Le taux de 750 Ar est un exemple modifiable, sans actualisation automatique. Les commissions ne sont pas incluses.'}</p>
   <a className="ws-link" onClick={()=>{
     if(volume){
       try{sessionStorage.setItem('ws-cbm',result===null?'':result.toLocaleString('fr-FR',{useGrouping:false,maximumSignificantDigits:15}))}
       catch{/* La saisie manuelle reste possible. */}
     }
   }} href={volume?'/simulateur-fret#maritime':'/guides/prix-de-revient'}>{volume?'Estimer le fret maritime':'Calculer mon prix de revient'} →</a>
  </div>
  <div className="ws-panel ws-fields">{labels.map((label,i)=><label key={label}>{label}
   <input inputMode={i===3?'numeric':'decimal'} value={fields[i]} onChange={e=>{
    const next=fields.map((x,k)=>i===k?e.target.value:x);
    set(next);
    if(toolResult(volume,next)!==null)track(volume?'cbm_used':'currency_used');
   }}/></label>)}
   <output aria-live="polite">{result===null?'À vérifier':<RollingNumber value={result} className="ws-rolling" format={volume?n=>fmtX(n)+' m³':fmtMoney}/>}</output>
   <small>{result===null?'Saisis des nombres positifs.'+(volume?' Le nombre de cartons doit être entier.':''):volume?'Volume total des cartons identiques.':'Conversion indicative, arrondie à l’ariary.'}</small>
  </div>
 </section>;
}
export default function Resources({route,signedIn}:{route:string;signedIn:boolean}){
 const article=guides[route];
 const mg=article?.lang==='mg';
 const legal=route==='/conditions'||route==='/confidentialite';
 const tool=route==='/calcul-cbm'||route==='/convertisseur-rmb-ariary';
 return <>
  {tool?<Calculator key={route} volume={route==='/calcul-cbm'}/>:route==='/guides'?
   <section className="ws-library">
    <span className="ws-label">Chine → Madagascar</span>
    <h1>Conseils <em>et guides.</em></h1>
    <p>Du premier devis au retrait, retrouve les calculs utiles à chaque étape de ton achat.</p>
    <ToolLinks/>
    {['fr','mg'].map(lang=><section key={lang} lang={lang}>
     <h2>{lang==='fr'?'Préparer et suivre ses achats':'Torohevitra amin’ny teny malagasy'}</h2>
     <div className="ws-readings">{Object.entries(guides).filter(([,g])=>(g.lang||'fr')===lang).map(([url,g])=>
      <a key={url} href={url}><h3>{g.title} <em>→</em></h3><p>{g.intro}</p></a>)}</div>
    </section>)}
   </section>:
   <article className="ws-reading">
    <a href={legal?'/':'/guides'} className="ws-link">← {legal?'Accueil':'Conseils et guides'}</a>
    <div lang={mg?'mg':'fr'}>
     <h1>{article?.title||pages[route][0].split(' | ')[0]}</h1>
     {article&&<p className="ws-lead">{article.intro}</p>}
     {route==='/faq'?faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>):
      (article?.sections||(route==='/conditions'?terms:privacy)).map(([heading,copy])=><section key={heading}><h2>{heading}</h2><p>{copy}</p></section>)}
     {article&&<a className="ws-link" href={article.next}>{pages[article.next][0].split(' | ')[0]} →</a>}
    </div>
    {route==='/guides/commandes-clients'&&<figure><img loading="lazy" src="/apercu-colis.png" width="1116" height="963" alt="Cartes de suivi Woosensi pour le stock et les commandes clients"/><figcaption>Tableau de bord Woosensi · données fictives</figcaption></figure>}
    {legal&&<p>Waviloid Studio · Antananarivo, Madagascar<br/><a href="/contact">Contacter l’équipe</a> · <a href="/tarifs">Tarifs</a></p>}
   </article>}
  {!legal&&<div className="ws-panel ws-start" lang="fr"><h2>Prêt à <em>simuler un achat ?</em></h2>
   <p>Regroupe le prix, la livraison et le fret dans ton espace pour vérifier ton budget avant de commander.</p>
   <div className="ws-actions"><a className="ws-btn" href={signedIn?'/dashboard':'/inscription'}>{signedIn?'Mon espace':'Créer un compte gratuit'} →</a><a className="ws-link" href="/demo">Voir la démo →</a></div></div>}
 </>;
}
