# Woosensi

Première version locale React + TypeScript + MUI + Supabase. Gestion de colis Chine–Madagascar, calculs indicatifs, simulation, prix de revente et suivi prévisionnel avec confirmation.

## Démarrer

Prérequis : Node.js 26.x et npm. La version majeure est définie dans `.nvmrc` et `package.json`, identique pour Vercel.

```sh
nvm install
nvm use
npm ci
npm run dev
```

L'adresse locale est affichée dans le terminal. Si NVM est absent, utiliser directement une installation Node.js 26.x. La démonstration requiert la configuration serveur Supabase. Les modifications des exemples restent en mémoire dans le navigateur.

### Démonstration limitée

Sur le projet existant, exécuter uniquement [supabase/demo.sql](supabase/demo.sql) une fois avant de publier ce changement. Pour une base neuve, appliquer cette migration après les abonnements. Le serveur réutilise VITE_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY. Ne jamais exposer cette clé dans les variables VITE_.

Le clic sur « Démarrer la démo » envoie un POST à /api/demo. Sur Vercel, la fonction utilise l’adresse fournie dans x-vercel-forwarded-for. En développement, elle lit la socket locale. Supabase reçoit la date GMT+3 et une empreinte HMAC quotidienne, sans IP brute. Une contrainte unique protège les requêtes simultanées. Les lignes des journées précédentes sont supprimées à la prochaine demande. Seul le rôle service_role peut appeler la fonction SQL. Si le contrôle échoue, la démo reste fermée.

Un essai par IP publique et par jour à Madagascar. Actualiser ou quitter la page termine l’essai. Le changement de jour ferme la démo ouverte. Une IP partagée donne un essai collectif et une autre IP est comptée séparément. En local, si la configuration pointe sur la production, la démo écrit dans cette même base.

## Configurer Supabase

1. Créer un projet Supabase.
2. Exécuter `supabase/schema.sql` une fois dans le SQL Editor. Il crée les tables et les politiques RLS : chaque utilisateur ne peut accéder qu'à ses propres données.
3. Renseigner le fichier `.env` présent à la racine avec `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (clé publique publishable, ou ancienne clé anon). Ne jamais utiliser une clé secret ou service_role côté navigateur.
4. Dans Authentication → URL Configuration, définir l'URL du site et autoriser l'URL locale affichée par Vite pour les redirections. Ajouter l'URL finale lors du déploiement.
5. Exécuter `supabase/signup-otp.sql` dans le SQL Editor (pgcrypto dans le schéma extensions). Configurer côté serveur uniquement `SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_SECRET_KEY`, `GOOGLE_USERNAME` et `GOOGLE_APP_PASSWORD`.
6. Garder la connexion e-mail/mot de passe active et la confirmation native désactivée. Au déploiement de l’API et du formulaire, désactiver les inscriptions publiques dans Supabase Auth (« Allow new users to sign up »), sinon une inscription directe contournerait le code. La création passe par l’API administrateur après validation. La récupération de mot de passe reste gérée par Supabase.
7. Redémarrer Vite ou redéployer, puis vérifier sur une adresse neuve la réception, le rejet d’un code erroné, la connexion automatique et le refus des inscriptions directes. Après actualisation de la page, reprendre l’inscription : le mot de passe et le défi restent uniquement en mémoire.

Inscription, connexion, déconnexion et réinitialisation du mot de passe sont implémentées. Leur validation réelle exige un projet Supabase configuré. Vérifier avec deux comptes que les colis et paramètres sont bien isolés avant mise en production.

### Soutien Orange Money et choix d’audience

Avant publication, exécuter `supabase/support.sql` dans le SQL Editor. Cette table est indépendante des abonnements. Le règlement unique de 5 000 Ar est accessible sans compte en production. En sandbox seuls les comptes de test autorisés par `OM_TEST_USER_IDS` peuvent lancer une commande. Les identifiants et le domaine de retour sont ceux du WebPay existant.

Le serveur vérifie le statut auprès d’Orange. Le navigateur conserve la référence en attente puis mémorise le refus localement, sans synchronisation entre appareils. Une fermeture ne vaut jamais accord. Tester l’annulation, la confirmation différée et le retour sur la page avant toute mise en service.

## Hébergement Vercel

Vercel sert directement les fichiers statiques générés par Vite. Le fichier `vercel.json` configure l'installation reproductible, la compilation et le routage de l'application.

| Paramètre | Valeur |
| --- | --- |
| Framework | Vite |
| Root Directory | Racine du projet |
| Node.js | 26.x |
| Install Command | `npm ci --include=dev` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

1. Importer manuellement le dépôt [tsyresy/wsn](https://github.com/tsyresy/wsn) dans Vercel.
2. Dans Project Settings → Environment Variables, renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` pour l'environnement Production. Pour Preview, renseigner les valeurs correspondant au projet Supabase prévu pour les essais.
3. Une fois le site déployé, dans Supabase → Authentication → URL Configuration, mettre son adresse HTTPS de production dans Site URL et ajouter les origines locales et les URL Preview autorisées dans Redirect URLs. Utiliser les URL exactes en production ; pour des Preview répétées, utiliser au besoin un motif limité au compte ou à l'équipe Vercel.
4. Après un changement de variable Vercel, reconstruire/redéployer le site, car Vite intègre ces variables au bundle pendant la compilation.

Le fichier `.env` local reste privé et ne doit pas être téléversé. Les deux variables `VITE_` ci-dessus sont publiques par conception : utiliser exclusivement la clé publishable (ou anon historique), jamais une clé secrète. Les fichiers de référence Excel et images ainsi que le journal local `historique.md` sont exclus du dépôt et des téléversements Vercel ; le logo utilisé par l'application est dans `public/`.

Documentation : [Vite sur Vercel](https://vercel.com/docs/frameworks/frontend/vite), [versions Node.js sur Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [redirections Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls).

## Référencement et partage

Les métadonnées SEO et sociales sont définies dans `index.html`. Le build Vite ajoute l'URL canonique, les URL absolues de partage et le sitemap XML avec `https://www.woosensi.com/` comme domaine canonique, y compris sur `woosensi.waviloidstudio.com`. La variable facultative `VITE_SITE_URL` permet de remplacer ce domaine. Les déploiements Preview ne sont pas indexables. L'accueil public explique l'application, sans publier les données privées des comptes.

Variables facultatives dans Vercel → Environment Variables :

| Variable | Valeur attendue |
| --- | --- |
| `VITE_SITE_URL` | Adresse HTTPS de production, si un domaine précis doit être choisi |
| `VITE_GOOGLE_SITE_VERIFICATION` | Valeur `content` de la balise Google Search Console |
| `VITE_META_DOMAIN_VERIFICATION` | Jeton de vérification de domaine Meta |
| `VITE_BING_SITE_VERIFICATION` | Jeton Microsoft Bing Webmaster Tools |

Vite génère le sitemap et pré-rend le contenu de chaque route publique depuis `src/seo/pages.ts` et `src/seo/guides.ts`. Les écrans privés utilisent `espace.html` et un en-tête noindex. Les contrôles d’accès restent assurés par Supabase. Voir [le suivi SEO](SEO.md) pour les vérifications et la mesure d’audience.

Après configuration, redéployer et soumettre `https://www.woosensi.com/sitemap.xml` depuis Google Search Console. Le modèle de code Meta Pixel est commenté dans `index.html`, avec l'emplacement de l'ID à renseigner. Il n'envoie aucune donnée actuellement ; prévoir son activation sur les pages publiques autorisées avec le consentement adéquat. Le favicon et l'image de partage dérivent du logo existant.

## Règles métier

- Une commande = un colis ; achat stock ou client.
- Prix d'achat en RMB converti avec le taux mémorisé du colis.
- Transport calculé au poids ou volume exact ; saisie g/kg et dimensions en cm.
- Surplus initial : 0,2 % des frais de transport, configurable.
- Total dépensé = achat converti + transport + surplus + livraison Chine + autres frais.
- Simulation : « Total dépensé (coût prévisionnel) ». Aucun indicateur « reste à payer ».
- Les montants sont affichés à l'ariary ; le calcul du transport conserve les décimales. Le prix suggéré est arrondi à l'ariary supérieur pour atteindre au moins l'objectif.
- Prix suggéré = total × (1 + objectif), objectif minimum 50 %. Prix de revente réel libre, avec avertissement s'il est inférieur au seuil.
- Dès le paiement, la période d’arrivée estimée va du délai moyen au délai maximal, à compter du départ prévu ou confirmé de Chine. Bateau 40 à 60 j (50 j), Air 7 à 10 j (8,5 j), Express 3 à 7 j (5 j), Batterie et Sensible & cosmétique 12 à 15 j (13,5 j). Les demi-journées ajoutent 12 heures avant de déterminer la date en GMT+3.
- Les paramètres appartiennent au compte. Modifier les tarifs/délais actualise les estimations. Modifier le taux global ne change pas le taux des anciens colis.
- Les totaux du tableau de bord incluent les achats prévus ; les colis dont le transport est inconnu sont explicitement exclus des sommes.

## Suivi externe

À la création, le statut est « Payé » : saisir la référence de commande et la date/heure du paiement en GMT+3. Le simulateur permet de garder un achat à prévoir.

- Paiement + 24 h : livraison en Chine, demande du numéro de tracking unique.
- Paiement + 60 h : arrivée estimée à l'entrepôt.
- Les départs sont calculés dès la réception prévue à l’entrepôt, puis actualisés à la réception confirmée. Un départ renseigné manuellement est toujours prioritaire.
- Bateau 1 et 2 : départ prévu 48 heures après réception.
- Express : départ lundi si réception avant samedi midi en Chine, jeudi si réception avant mercredi midi. Le premier départ encore accessible est retenu.
- Air standard, batterie et sensible & cosmétique : vendredi si réception avant jeudi midi en Chine.
- Midi en Chine correspond à 7 h à Madagascar. À 7 h précises, la clôture est passée. Sans heure de vol connue, le jour prévu sert de référence à partir de minuit GMT+3, sans confirmation automatique.
- Au début de la période d’arrivée estimée : alerte pour vérifier la réception.

Les statuts estimés s'actualisent à l'ouverture de l'application, au retour au premier plan et toutes les 30 secondes tant qu'elle est ouverte. Chaque étape est confirmée dans l'ordre et enregistrée dans Supabase. Les dates effectives peuvent être corrigées lors de la confirmation, ce qui actualise les échéances. Les notifications sont internes à l'application. Les anciens colis conservent leurs dates (une date sans heure est interprétée à minuit GMT+3). Le suivi utilise une seule référence de tracking avec liens externes. L'ancien champ de tracking international est conservé pour compatibilité des données. Aucune API de suivi connectée à ce stade.

## Vérifications

```sh
npm test
npm run build
```

Tests métier : poids exact, seuil maritime, surplus, frais, change mémorisé, marge minimum, dates et données manquantes. Consulter `historique.md` pour les vérifications effectivement réalisées et les limites connues.

## Structure

- `src/domain.ts` : calculs et règles métier.
- `src/App.tsx` : accueil, gestion et persistance.
- `src/ParcelForm.tsx`, `src/ParcelDetail.tsx`, `src/SettingsDialog.tsx` : écrans métier.
- `src/Auth.tsx`, `src/supabase.ts` : connexion Supabase.
- `supabase/schema.sql` : schéma et accès par utilisateur.
- `historique.md` : journal du projet à lire en début de session.

Références techniques : [MUI](https://mui.com/material-ui/getting-started/installation/) et [Supabase React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs).

### Pages publiques

Les pages `/`, `/tarifs`, `/a-propos` et `/contact` sont publiques. Le tableau de bord connecté est accessible via `/dashboard`. La connexion, l’inscription et la démonstration sont accessibles via `/connexion`, `/inscription` et `/demo`.

- `VITE_CONTACT_EMAIL` est l’adresse publique proposée dans la messagerie du visiteur. Par défaut, les demandes sont adressées à contact.woosensi@waviloidstudio.com. Le visiteur peut aussi copier son message.

Les formules sont affichées dans `src/Subscriptions.tsx`. Voir [la procédure d’activation Supabase et Orange Money](ABONNEMENTS.md) avant tout déploiement de cette version.

### Chatbot d’estimation

Renseigner `DEEPSEEK_API_KEY` côté serveur dans .env et dans les environnements Vercel concernés. Redémarrer Vite ou redéployer après modification. Ne jamais préfixer cette clé par VITE_. La fonction POST /api/chatbot utilise la session Supabase et la fonction wsn_claim_chatbot. Exécuter uniquement `supabase/chatbot.sql` une fois sur la base existante avant publication. Accès réservé aux administrateurs et abonnés Pro actifs.

Le navigateur réencode une image en JPEG. DeepSeek Flash reçoit cette image et, si fourni, le lien public à consulter. Certaines fiches sont inaccessibles. Le poids volumétrique en kg vaut le volume en m³ multiplié par 200 (diviseur 5 000 en cm³/kg). Les estimations restent indicatives. Aucun historique de photos en base et aucun débit des quotas de simulation. Chaque requête Pro validée consomme un des cinq appels quotidiens juste avant envoi à DeepSeek, même si le fournisseur échoue. Remise à zéro à minuit à Madagascar. Les administrateurs sont exemptés.
