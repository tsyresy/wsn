import { useRef, useState } from 'react';
import { CloseRounded, PauseRounded, PlayArrowRounded } from '@mui/icons-material';
import './reviews.css';

// Pertinence éditoriale : 5 pour un usage précis avec son résultat, 4 pour un retour plus général.
const reviews = [
  ["Razanakoto Vololon'oliva", 5, "Avant Woosensi, mon cerveau faisait des nœuds entre le RMB, le fret et l'ariary ; maintenant je sais tout de suite si un sac vaut le coup. Je recommande !"],
  ["Laihova Hasimbola", 4, "Outil pertinent pour sécuriser ses marges avant l'achat."],
  ["Njarasoa Hanitriniaina", 5, "Franchement, je me demande comment je faisais avant : estimer le budget et suivre mes colis depuis la Chine est devenu hyper fluide entre deux messages clients. Je recommande !"],
  ["Randrianotahina Toavina", 5, "Retrouver un colis en deux secondes par nom ou numéro de suivi, fini la chasse aux captures d'écran."],
  ["Rakotomanana Tanjonirina", 5, "Annoncer une fenêtre d'arrivée réaliste à Madagascar m'a évité bien des sueurs froides avec mes acheteuses. Je recommande !"],
  ["Andriatsitohaina Davidson", 4, "Très bonne structuration entre stock propre et commandes clients, avec des repères clairs sur les délais du transitaire."],
  ["Ravoniniaina Tsaroana", 5, "Coucou l'équipe, tester mes idées de sacs face au marché local avant de payer le fournisseur m'a déjà sauvé la mise !"],
  ["Rakotomavo Ranavalonkaravoana", 5, "Garder les tarifs et conditions de mon transitaire au même endroit simplifie vraiment la décision."],
  ["Andriamily Solofoniaina", 5, "Les alertes e-mail me disent exactement quand relancer sans que je passe ma journée à stresser devant mon téléphone. Je recommande !"],
  ["Rasoarimalala Kantoniaina", 4, "Zéro chaos dans mes discussions : chaque envoi a sa fiche, son budget et son suivi."],
  ["Anjafitia Christina", 5, "Voir mon vrai gain après le fret et les frais annexes a changé ma façon de négocier en Chine. Je recommande !"],
  ["Fanomezantsoa Maminiaina", 5, "Team carton bateau : pouvoir simuler le volume avant de commander, quel soulagement !"],
  ["Rakotondramanana Herinantenaina", 5, "La formule Pro apporte une lecture nette des ventes et bénéfices, idéale pour piloter les réassorts avec rigueur."],
  ["Andrianantenaina Fanomezantsoa", 5, "Savoir quels colis vérifier dès l'ouverture de la période d'arrivée évite les relances inutiles auprès du transitaire. Je recommande !"],
  ["Rafanomezantsoa Herman", 4, "Calcul clair en ariary, même quand on débute."],
  ["Rasoanaivo Faliniaina", 5, "Salut ! Confirmer les étapes à partir des messages de mon transitaire rend mes dates beaucoup plus crédibles auprès de mes clients."],
  ["Ihariniaina Jonah", 4, "Woosensi a mis à la retraite mon vieux fichier brouillon pour les envois Chine–Madagascar. Je recommande !"],
  ["Rabarinaivo Ranto", 4, "Quand une cliente me relance, j'ai la réponse tout de suite et la relation reste super saine."],
  ["Rakotoarisoa Hanitriniaina", 4, "Un produit vraiment pensé pour nos réalités à Madagascar, du taux de change jusqu'au suivi des commandes en cours. Je recommande !"],
  ["Randriamihaja Harena", 5, "Pouvoir régler ou couper les notifications dans les paramètres, c'est le genre de détail pro qu'on apprécie vite."],
] as const;

const rows = [reviews.slice(0, 10), reviews.slice(10)];
const legend = "Nous vous remercions pour votre confiance.";

function Review({ review }: { review: typeof reviews[number] }) {
  const [name, score, quote] = review;
  return <>
    <span className="review-author">
      <span className="review-initial" aria-hidden="true">{name[0]}</span>
      <span><strong>{name}</strong>
        <span className="review-stars" role="img" aria-label={`Pertinence éditoriale de ${score} sur 5`}>{'★'.repeat(score)}{'☆'.repeat(5 - score)}</span>
      </span>
    </span>
    <span className="review-quote">« {quote} »</span>
  </>;
}

export default function Reviews() {
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<number>();
  const dialog = useRef<HTMLDialogElement>(null);
  function read(index?: number) {
    setSelected(index);
    const panel = dialog.current!;
    panel.showModal();
    const list = panel.querySelector('.review-list')!;
    list.scrollTop = list.children[index ?? 0].getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  }
  return <section id="avis" className="ws-section ws-reviews" aria-labelledby="reviews-title">
    <span className="ws-label">Avis clients</span>
    <div className="ws-row">
      <h2 id="reviews-title">Woosensi <em>au quotidien.</em></h2>
      <div className="review-controls">
        <button className="review-toggle" aria-label={paused ? 'Reprendre le défilement' : 'Suspendre le défilement'} onClick={() => setPaused(!paused)}>
          {paused ? <PlayArrowRounded /> : <PauseRounded />}
        </button>
        <button className="ws-link" onClick={() => read()}>Lire les {reviews.length} avis</button>
      </div>
    </div>
    <div className={'review-window' + (paused ? ' paused' : '')} aria-hidden="true">
      {rows.map((row, i) => <div className="review-track" key={i}>
        {[0, 1].map(copy => <div className="review-set" key={copy}>
          {row.map((review, j) => <button key={review[0]} tabIndex={-1} className="review-card" onClick={() => read(i * 10 + j)}>
            <Review review={review} />
          </button>)}
        </div>)}
      </div>)}
    </div>
    <small>{legend}</small>
    <dialog ref={dialog} aria-labelledby="all-reviews">
      <div className="review-heading"><h3 id="all-reviews">Les {reviews.length} avis</h3>
        <button aria-label="Fermer les avis" onClick={() => dialog.current?.close()}><CloseRounded /></button>
      </div>
      <small>{legend}</small>
      <div className="review-list" tabIndex={0}>
        {reviews.map((review, index) => <article aria-current={selected === index ? true : undefined} className="review-card" key={review[0]}><Review review={review} /></article>)}
      </div>
    </dialog>
  </section>;
}
