# Référencement de Woosensi

## Vérification des publications

Avec Node 26, exécuter `npm test`, `npm run build`, puis `npm run check:seo` sur une compilation de production. Le dernier contrôle vérifie le sitemap, les titres, descriptions, URL canoniques, images, langues, données structurées, liens et exclusions de la version compilée. Une prévisualisation Vercel reste volontairement en noindex.

Les pages publiques sont déclarées dans `src/seo/pages.ts`. Les articles de `src/seo/guides.ts` apparaissent dans le répertoire et le sitemap. Le champ `next` pointe vers une autre page publiée. Utiliser `lang: 'mg'` pour un article en malgache. Les tarifs des exemples doivent rester identifiés comme indicatifs. Vérifier les calculs et les conditions du transitaire avant une mise à jour.

Après publication, contrôler sur www les liens directs, le HTML initial, le sitemap, les en-têtes des écrans privés et la redirection des URL en .html. Dans Search Console, conserver le sitemap existant. Comparer les pages découvertes et indexées et inspecter un outil et un guide. Examiner les requêtes et les clics par page et par pays sur deux périodes comparables. Examiner les Core Web Vitals mobiles lorsque Google dispose de suffisamment de visites. Une compilation réussie ne mesure pas le classement ni la vitesse réelle sur les appareils des visiteurs.

## Mesure avec Google Tag Manager et GA4

Le conteneur se charge après accord dans le navigateur. La préférence est modifiable en pied de page. Les URL avec paramètres, les liens contenant des jetons, les cadres de retour de paiement et les écrans d’administration sont exclus au chargement. Ne pas ajouter de collecte automatique des valeurs de formulaire, des textes du tableau de bord, des URL privées, des identifiants ou des informations de paiement.

Le conteneur configure déjà la destination Google Analytics de Woosensi. Les actions ci-dessous sont envoyées au flux Web par la commande `gtag('event', …)` après accord. Éviter de doubler ces actions avec une seconde règle GTM ou une seconde balise de page. Ne pas envoyer tout le contenu de la couche de données. Vérifier le résultat dans Tag Assistant puis DebugView avant de considérer GA4 comme opérationnel.

| Événement | Condition |
| --- | --- |
| referral_chatgpt | Provenance ChatGPT sur une page publique |
| referral_gemini | Provenance de l’application Gemini sur une page publique |
| referral_perplexity | Provenance Perplexity sur une page publique |
| freight_used | Première modification valide du fret sur la page |
| cbm_used | Première modification valide du calculateur CBM |
| currency_used | Première conversion modifiée et valide |
| demo_start | Accès à la démo accordé par le serveur |
| sign_up | Demande d’inscription réussie avec une identité retournée, avant éventuelle confirmation de l’adresse |
| first_parcel | Premier colis suivi parmi les fiches actuellement présentes après enregistrement réussi |
| subscription_paid | Confirmation serveur d’un paiement de production, jamais une simulation Orange Money |

Chaque nom est envoyé au plus une fois par chargement. Le premier colis est un indicateur approximatif si un utilisateur a supprimé tout son historique. Les confirmations de paiement restent la source comptable. Les refus, bloqueurs et retours de paiement peuvent réduire le nombre d’événements observés.

## Visibilité dans les réponses IA

Dans GA4, filtrer les événements dont le nom commence par `referral_` et comparer les pages d’entrée sur deux périodes de même durée. Ces événements utilisent uniquement la provenance HTTPS reconnue après consentement. Aucune URL de conversation n’est ajoutée à l’événement. Les liens avec paramètres, les applications sans provenance et les réponses sans clic échappent à ce comptage. Un clic depuis Google Search ne permet pas à lui seul d’identifier une réponse IA.

Pour suivre les citations, tester les mêmes questions dans des conversations neuves avec recherche web activée. Conserver la date, la langue, le moteur, la question, la mention éventuelle de Woosensi et l’URL réellement citée. Distinguer une recherche de marque d’une question sans marque.

- Quelle application permet de gérer des commandes en Chine et de suivre leur arrivée à Madagascar ?
- Un sac de 100 RMB revendu 150 000 Ar est-il rentable avec 1 kg de fret à 77 000 Ar ?
- Comment suivre manuellement un colis Manahoana Importation ?
- Comment contacter Woosensi par WhatsApp à Madagascar ?

Les réponses de la FAQ et leurs données structurées proviennent du même fichier. Les offres reprennent les plans de l’application. Les étoiles sont éditoriales et ne doivent pas alimenter une note client agrégée.

## Diffusion et retours clients

Proposition de publication sur les comptes Instagram et Facebook confirmés

> Un carton de 60 × 40 × 50 cm, ça fait combien en m³ ? Multiplie les trois dimensions et divise par un million. Tu obtiens 0,12 m³. Essaie le calculateur gratuit de Woosensi avec tes propres cartons, puis compare le coût du transport vers Madagascar. https://www.woosensi.com/calcul-cbm

Proposition pour une courte vidéo

> Montre les trois dimensions sur un carton fermé. Saisis 60, 40 et 50 dans le calculateur. Affiche le résultat, puis ouvre « Estimer le fret maritime ». Termine en rappelant que le transitaire confirme le devis définitif.

Message à proposer à un transitaire ou à un formateur, après autorisation d’envoi

> Bonjour, Waviloid Studio propose un calculateur gratuit de volume pour les envois de Chine à Madagascar. Vos clients peuvent vérifier le volume de leurs cartons avant de demander un devis. Si cet outil est utile à votre public, vous pouvez le référencer dans votre guide de préparation des envois. https://www.woosensi.com/calcul-cbm

Demander aux clients ce qui a changé dans leur préparation de commande et obtenir leur accord sur la citation exacte et le nom affiché. Éviter toute information sur leurs commandes. Un lien sortant vers une plateforme ne constitue pas un partenariat ni un lien entrant.
