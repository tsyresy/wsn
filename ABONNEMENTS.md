# Activer les abonnements Woosensi

## Mise à jour des quotas sur le projet existant

Les abonnements et le rôle administrateur sont déjà installés. Sauvegarder la base, puis exécuter **uniquement** [supabase/estimates.sql](supabase/estimates.sql) une fois dans SQL Editor, juste avant de publier la nouvelle interface. Ne pas rejouer les scripts initiaux. Les compteurs existants sont conservés. L’ancienne interface ne peut plus enregistrer de simulation sans justificatif après migration. Faire actualiser les onglets ouverts.

Vérifier avec un compte de test que l’annulation avant visualisation est gratuite, que la visualisation consomme une simulation même sans sauvegarde et que l’enregistrement du résultat ne débite rien. Vérifier ensuite la conversion en colis, la confirmation et les deux compteurs dans un second onglet.

## 1. Installation initiale sur une base neuve

1. Sauvegarder la base. Sur le projet existant, ouvrir SQL Editor et exécuter **une seule fois** `supabase/subscriptions.sql`. Ne pas rejouer `schema.sql` sur la base existante. Sur une base neuve uniquement, exécuter d’abord `supabase/schema.sql`.
2. Dans Authentication → Users, contrôler l’identité du titulaire du compte administrateur et son UUID. Si le compte manque, le créer ou l’inviter puis confirmer l’adresse. Si la confirmation automatique est activée, vérifier indépendamment que le compte appartient au titulaire avant de lui donner les droits.
3. Exécuter `supabase/admin.local.sql` dans SQL Editor depuis le poste de travail. Ce fichier est volontairement exclu de Git. Il attribue les droits à un seul compte déjà confirmé. Sur un autre poste, utiliser la commande suivante après avoir remplacé le paramètre par l’UUID vérifié.

```sql
update wsn_private.profiles set role='admin', suspended=false
where id='UUID_DU_COMPTE_VERIFIE'::uuid returning id,role;
```

4. Exécuter ensuite `supabase/estimates.sql` une fois. Après déploiement, ouvrir `/admin` avec ce compte. La page ne figure ni dans le menu ni dans le sitemap. Les RPC vérifient le rôle côté base. L’administrateur peut suspendre ou réactiver l’accès aux données de l’application, attribuer une formule ou la prolonger. La suspension ne supprime ni le compte Auth ni ses données. Les autres administrateurs sont protégés. Le serveur ne lit jamais le rôle depuis les métadonnées modifiables du navigateur.

## 2. Configurer Vercel

Dans Settings → Environment Variables, conserver les variables publiques Supabase existantes. Créer les variables suivantes côté serveur, sans préfixe VITE_. Redéployer après chaque changement. Ne pas exposer les secrets de production aux branches ou aperçus non fiables.

| Variable | Valeur |
| --- | --- |
| SUPABASE_SERVICE_ROLE_KEY | Clé secrète serveur du projet Supabase, jamais la clé publique |
| OM_PROD_CLIENT_ID | Client ID DEV pendant les essais en ligne |
| OM_PROD_CLIENT_SECRET | Client secret DEV pendant les essais en ligne |
| OM_PROD_MERCHANT_KEY | Merchant Key DEV pendant les essais en ligne |
| OM_SANDBOX | true pendant les essais |
| OM_TEST_USER_IDS | UUID d’un compte **utilisateur** de test, ou plusieurs UUID séparés par des virgules |
| OM_BASE_URL | https://www.woosensi.com ou l’origine HTTPS publique du déploiement testé |

En local, ajouter aussi `SUPABASE_SERVICE_ROLE_KEY` et `OM_TEST_USER_IDS` au fichier .env ignoré. Les variables locales `OM_DEV_CLIENT_ID`, `OM_DEV_CLIENT_SECRET`, `OM_DEV_MERCHANT_KEY` sont utilisées par npm run dev. Les deux groupes de clés de ce poste sont initialisés avec les valeurs DEV. Seules les fonctions serveur accèdent à ces variables. Les clés en ligne doivent être renseignées manuellement sur Vercel. Pour tester un retour en local, utiliser une origine de test HTTPS accessible à Orange et reliée au même serveur et à la même base.

## 3. Orange Money WebPay

Le serveur indique les URL à Orange lors de chaque demande. Si Orange demande une URL à autoriser ou à enregistrer, fournir le point de notification public en POST :

`https://www.woosensi.com/api/orange?action=notify`

Le retour et l’annulation utilisent `/connexion?order=...` et `/connexion?order=...&cancel=1`. Ne pas placer de protection Vercel exigeant une connexion sur l’URL de notification. Aucun webhook de base de données Supabase n’est requis. Les notifications sont corrélées par notif_token, puis le serveur interroge transactionstatus avec la référence, le montant et le jeton conservés en base. Seule une réponse SUCCESS avec identifiant de transaction déclenche l’attribution. Le retour navigateur seul n’accorde rien. En cas de statut en attente, utiliser Vérifier avant de relancer un paiement.

Tester avec le compte Free autorisé, les données de test Orange et le mode sandbox (dev, OUV). Vérifier la réussite, l’annulation et le retour différé depuis un autre appareil. Les paiements de test confèrent de vrais quotas aux seuls comptes de test autorisés, signalés par TEST. Utiliser des comptes dédiés. Les administrateurs sont illimités et ne passent pas par le paiement.

## 4. Passer en production

Attendre les identifiants marchands Madagascar et l’accord d’Orange. Terminer les tests en attente. Repasser les comptes TEST en Free via /admin. Remplacer les trois OM_PROD_* par les valeurs de production, vider OM_TEST_USER_IDS, passer OM_SANDBOX à false en production uniquement et redéployer. Le serveur utilise alors mg et MGA. Conserver les clés DEV et le mode test sur les environnements de développement. Pour un aperçu Vercel, fournir les identifiants de test dans OM_PROD_* pour cet environnement, avec une base de test et une origine de test. L’aperçu reste en sandbox.

## Règles de décompte

Chaque cycle dure 30 × 24 heures. Free donne 10 colis et 10 simulations, Standard 60 et 90 pour 10 000 MGA, Pro 300 et 500 pour 30 000 MGA. Chaque visualisation d’une nouvelle estimation consomme une simulation. Une nouvelle demande portant sur des valeurs financières modifiées nécessite un crédit. Le résultat peut être enregistré une seule fois sans nouveau débit. Leur conversion en achat payé compte un colis. Les modifications, suppressions et consultations ne rendent aucun crédit. La démo utilise des montants fixes. Le calcul rapide public reste limité au transport. La référence d’un colis payé est verrouillée. Les corrections sont gratuites avec un délai de 10 minutes entre deux corrections du même type par colis (achat ou transport). Les administrateurs sont exemptés des quotas et du délai. À la migration, les entrées existantes créées au cours des 30 derniers jours comptent dans le premier cycle selon leur état actuel.

Un renouvellement de même formule ajoute 30 jours sans remettre les compteurs à zéro avant la fin du cycle en cours. Un passage de Standard à Pro remplace immédiatement la période restante, sans prorata. Le retour Free est calculé en base dès l’échéance, sans tâche cron, même après une longue absence. Les données existantes restent consultables. Pas de prélèvement automatique.

Standard et Pro permettent l’export CSV de la sélection filtrée. Pro ajoute le chiffre d’affaires et le bénéfice des ventes dont le coût et le prix sont renseignés. Les administrateurs ont aussi ces outils. Les rapports sont calculés localement à partir des données accessibles au compte.

## Contrôle après installation

Avec SQL Editor, vérifier les commandes sans afficher les jetons :

```sql
select id, plan, amount, sandbox, created_at, paid_at
from public.om_orders order by created_at desc limit 20;
```

Une date paid_at non nulle confirme l’attribution atomique de l’abonnement. Une commande sans date de paiement peut être en attente, abandonnée ou en échec. En cas de doute, rapprocher le règlement du relevé marchand avant de donner des droits manuellement. Ne jamais exécuter le fichier tests/subscriptions.sql sur le projet Supabase réel. Ce test utilise un schéma Auth simulé.

### Diagnostic en local

- L’ouverture des offres lit seulement le mode du serveur. Avec npm run dev, la réponse à POST /api/orange?action=options doit être HTTP 200 avec sandbox à true.
- Pour créer une commande, compléter dans .env SUPABASE_SERVICE_ROLE_KEY (ou la clé serveur SUPABASE_SECRET_KEY) et OM_TEST_USER_IDS avec l’UUID du compte utilisateur connecté. Relancer Vite après modification si nécessaire. Ne jamais préfixer ces deux variables par VITE_.
- Choisir une formule dans Woosensi. WebPay s’ouvre dans un cadre intégré avec la pastille Test ou Paiement réel, selon le mode de la commande côté serveur. Le montant reste affiché en MGA. La croix permet de reprendre la commande depuis le tableau de bord, tant que la page reste ouverte. Après le test, cliquer sur Vérifier si nécessaire. La vérification interroge Orange côté serveur et ne dépend pas de la réception du webhook.
- Orange ne peut pas joindre localhost. Pour un test du webhook, configurer OM_BASE_URL avec une origine HTTPS publique desservant cette version de l’API et reliée à la même base. Le chemin de notification est transmis par la requête WebPay, sans Database Webhook Supabase.
