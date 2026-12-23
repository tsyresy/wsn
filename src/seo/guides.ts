// Les exemples chiffrés sont pédagogiques, indépendants des barèmes du compte.
export type Guide={title:string;intro:string;sections:[string,string][];next:string;lang?:'mg'};
export const guides:Record<string,Guide>={
 '/guides/rentabilite-colis':{
  title:'Un sac acheté 100 RMB est-il rentable à 150 000 Ar ?',
  intro:'À 750 Ar le yuan, avec 1 kg de fret à 77 000 Ar et un surplus de 0,2 % sur le fret, ce sac coûte 152 154 Ar rendu à Madagascar. Le revendre 150 000 Ar entraîne une perte de 2 154 Ar.',
  sections:[
   ['Pourquoi le double du prix d’achat ne suffit-il pas ?', 'Dans cet exemple fictif, l’achat vaut 100 × 750 = 75 000 Ar. Le transport coûte 77 000 Ar et le surplus ajoute 154 Ar. Le calcul suppose que la livraison en Chine est offerte et qu’aucun autre frais ne s’ajoute. Remplace ces hypothèses par ton devis, y compris les éventuels frais de retrait.'],
   ['Quel poids vérifier avant de payer ?', 'Demande le poids du sac emballé. Si le transitaire facture exactement 800 g au même tarif, le fret passe à 61 600 Ar et le surplus à 123,20 Ar. Le coût total tombe à 136 723,20 Ar. La même vente à 150 000 Ar laisse alors 13 276,80 Ar. Vérifie les minimums de facturation avec ton transitaire.'],
   ['Quel prix viser pour gagner 50 % du coût ?', 'Pour le sac de 1 kg, Woosensi multiplie 152 154 Ar par 1,5. Le prix suggéré est de 228 231 Ar, pour un bénéfice de 76 077 Ar. Ce bénéfice représente la moitié du coût et un tiers du prix de vente.'],
   ['Que saisir dans Woosensi ?', 'Dans le simulateur de ton compte, saisis 100 RMB et 1 kg en mode Air. Vérifie le taux de change, le tarif et le surplus dans tes paramètres. Ajoute les frais de ton devis et compare le prix suggéré aux prix de vente observés à Madagascar. Le simulateur public de fret calcule uniquement le transport.'],
  ],next:'/guides/prix-de-revient'},
 '/guide-importation-chine-madagascar':{
  title:'Comment importer de Chine à Madagascar pour la première fois ?',
  intro:'Pars d’un produit que tu sais déjà à qui vendre. Pour une première commande, un petit lot permet de vérifier la qualité et les frais avant de mobiliser tout ton budget.',
  sections:[
   ['Avant de payer le fournisseur','Demande une photo du modèle choisi, la quantité par lot, le poids emballé et les dimensions extérieures du carton. Fais confirmer le prix de la livraison jusqu’à l’entrepôt chinois. Un prix affiché pour dix pièces peut être très différent du prix d’un échantillon.'],
   ['Avant de choisir le transport','Envoie la fiche du produit au transitaire. Demande si le produit est accepté, quels documents fournir et quels frais restent à ta charge à Madagascar. Pour une batterie, un liquide ou un cosmétique, fais confirmer le mode adapté avant l’achat.'],
   ['Du paiement au retrait','Garde la référence de commande puis le numéro de suivi. Vérifie la réception en Chine, le départ et enfin la disponibilité à Madagascar. Note la date réelle et rapproche les factures de ton estimation avant de recommander.'],
  ],next:'/simulateur-fret'},
 '/guides/petit-budget':{
  title:'Importer avec un petit budget sans immobiliser toute sa trésorerie',
  intro:'Avec 300 000 Ar disponibles, quelle somme peux-tu réellement consacrer à la marchandise ? Commence par réserver le coût des étapes qui suivent l’achat.',
  sections:[
   ['Fixe un plafond avant de négocier','Exemple fictif pour un lot : tu réserves 80 000 Ar pour le fret, 20 000 Ar pour les livraisons et 30 000 Ar pour les imprévus. Il reste 170 000 Ar pour les produits. À 750 Ar par RMB, cela représente environ 226 RMB en arrondissant vers le bas.'],
   ['Compare deux tailles de lot','Demande un devis pour cinq pièces et un autre pour dix. Compare le poids, le volume et le montant à avancer dans chaque cas. Si le tarif unitaire baisse mais que le deuxième lot dépasse ton plafond, garde le plus petit.'],
   ['Décide quand renouveler le stock','Note les quantités réellement vendues et le délai de réapprovisionnement observé. Garde une réserve pour les retraits en cours avant de financer le lot suivant.'],
  ],next:'/convertisseur-rmb-ariary'},
 '/guides/pinduoduo-taobao-1688':{
  title:'Pinduoduo, Taobao ou 1688 pour revendre à Madagascar ?',
  intro:'Pour choisir entre trois offres, compare le même modèle, la même quantité et la même destination en Chine. Une capture du prix affiché ne suffit pas.',
  sections:[
   ['Pinduoduo et Taobao : vérifie la variante','Sélectionne la bonne taille, la couleur et la quantité sur chaque fiche. Sur Pinduoduo, vérifie les conditions de l’offre affichée. Sur Taobao, vérifie que le prix correspond au produit et non à un accessoire. Note le total du panier livré à l’entrepôt.'],
   ['1688 : ramène le lot à une pièce','Demande la quantité minimale et les paliers de prix. Un lot de 20 pièces à 8 RMB engage 160 RMB, contre 100 RMB pour 10 pièces à 10 RMB. L’économie par pièce a un coût de trésorerie.'],
   ['Garde une trace de ton choix','Compare les dimensions emballées, la qualité de l’échantillon et les conditions de retour avant le départ de Chine. Dans ta fiche Woosensi, indique la plateforme et la référence exacte pour retrouver la variante à la prochaine commande.'],
  ],next:'/guides/prix-de-revient'},
 '/guides/prix-de-revient':{
  title:'Comment calculer le prix de revient d’un produit importé ?',
  intro:'Pour un lot homogène, additionne les dépenses du lot en ariary et divise par le nombre de pièces vendables. Une pièce abîmée modifie le résultat.',
  sections:[
   ['Convertis une seule fois les achats','Supposons dix sacs achetés pour 400 RMB au total. Au taux d’exemple de 750 Ar par RMB, la marchandise coûte 300 000 Ar. Si ton intermédiaire a déjà inclus sa commission dans le taux, ne la rajoute pas.'],
   ['Ajoute les frais facturés','Avec 15 000 Ar de livraison chinoise, 150 000 Ar de fret et 35 000 Ar d’autres frais, le lot revient à 500 000 Ar. Contrôle ce qui est inclus dans la facture du transitaire pour éviter les doublons.'],
   ['Compte les pièces vendables','Dix sacs vendables reviennent à 50 000 Ar chacun. Si un sac est inutilisable, les neuf autres doivent couvrir environ 55 556 Ar chacun. Pour un lot mixte, répartis le fret selon le poids ou le volume de chaque référence.'],
  ],next:'/guides/eviter-vente-a-perte'},
 '/guides/eviter-vente-a-perte':{
  title:'Comment fixer son prix de revente sans vendre à perte ?',
  intro:'Un prix qui couvre juste la marchandise et le fret peut laisser la livraison locale, les emballages ou les remises à ta charge.',
  sections:[
   ['Pars du coût complet','Si un article te revient à 60 000 Ar et que l’emballage et la livraison te coûtent 4 000 Ar, ton seuil de rentabilité sur ces dépenses est de 64 000 Ar. Ajoute aussi les éventuelles commissions de vente.'],
   ['Distingue bénéfice sur coût et marge sur vente','Avec un objectif de 50 % du coût, un article à 64 000 Ar donne un prix suggéré de 96 000 Ar. Les 32 000 Ar de bénéfice représentent un tiers du prix de vente. Ce résultat reste prévisionnel tant que les frais ne sont pas définitifs.'],
   ['Teste une remise avant de la proposer','Une remise de 10 % ramène 96 000 Ar à 86 400 Ar. Il reste 22 400 Ar sur les dépenses retenues. Vérifie si cela suffit avant de confirmer ton offre à la cliente.'],
  ],next:'/guides/petit-budget'},
 '/guides/commandes-clients':{
  title:'Comment gérer plusieurs commandes clients en même temps ?',
  intro:'Quand deux clients commandent le même article, la couleur et le numéro de commande peuvent éviter une inversion au retrait.',
  sections:[
   ['Une commande, une fiche','Crée une fiche par commande et distingue les achats de stock des achats clients. Utilise un repère court, par exemple « C12 – sac bleu », au lieu de recopier les coordonnées personnelles du client.'],
   ['À chaque étape, confirme la bonne référence','Cherche le numéro de suivi avant de mettre à jour le colis. Une date prévue sert à décider quand relancer le transitaire. Attends une confirmation de disponibilité avant de donner rendez-vous.'],
   ['Au retrait, ferme la boucle','Vérifie le contenu et les frais réellement facturés. Enregistre le retrait puis la vente avec le prix convenu. Pour ton prochain achat, compare le délai annoncé et le délai observé.'],
  ],next:'/faq'},
 '/fret-aerien-maritime':{
  title:'Fret aérien ou maritime entre la Chine et Madagascar ?',
  intro:'Un même colis peut être léger et encombrant. Demande le poids emballé et les trois dimensions pour comparer deux devis sur une base identique.',
  sections:[
   ['Exemple pour un carton de 4 kg','Un carton de 40 × 30 × 25 cm occupe 0,03 m³. À titre d’exemple, à 77 000 Ar/kg, le transport aérien représente 308 000 Ar. À 2 085 500 Ar/m³, le transport maritime représente 62 565 Ar. Ces montants excluent le surplus et les autres frais.'],
   ['Quel est le coût du délai ?','Si tu dois livrer avant une fête, demande la date de clôture et celle du prochain départ. Compare ensuite le délai de trajet et le temps de retrait. Pour un réassort sans urgence, le bateau peut préserver ton bénéfice.'],
   ['Vérifie la base de facturation','Fais confirmer les minimums, les arrondis, le poids volumétrique et les restrictions du transitaire. Le calcul public de Woosensi utilise la mesure saisie, sans minimum ni arrondi de facturation.'],
  ],next:'/calcul-cbm'},
 '/guides/calcul-volume-carton':{
  title:'Comment mesurer un carton pour calculer son CBM ?',
  intro:'CBM désigne le volume en mètres cubes. Le transporteur mesure le colis emballé, y compris les protections et les parties qui dépassent.',
  sections:[
   ['Prends les dimensions extérieures','Pose le carton fermé sur une surface plane. Mesure la longueur, la largeur et la hauteur en centimètres, au point le plus large de chaque côté. Ne mélange pas mètres et centimètres.'],
   ['Convertis les centimètres cubes','Multiplie les trois mesures et divise par un million. Un carton de 60 × 40 × 50 cm donne 120 000 cm³, soit 0,12 m³. Trois cartons identiques occupent 0,36 m³.'],
   ['Si les colis sont regroupés','Pour des cartons différents, additionne les volumes calculés séparément. Si l’entrepôt les reconditionne dans un carton commun, redemande les dimensions finales avant de valider le devis.'],
  ],next:'/calcul-cbm'},
 '/mg/manafatra-entana-avy-any-chine':{
  title:'Ahoana ny fanafarana entana avy any Chine ho eto Madagasikara ?',lang:'mg',
  intro:'Te hanomboka hivarotra ve ianao ? Andramo amin’ny entana vitsivitsy aloha ny tsena. Kajio ny fandaniana rehetra alohan’ny handoavana ny vidin’entana.',
  sections:[
   ['Anontanio ny mpivarotra','Hamarino ny isan’ny entana sy ny vidiny amin’ny yuan. Angataho ny lanjan’ny entana efa voafono sy ny halavany, ny sakany ary ny haavon’ny baoritra.'],
   ['Ampitahao ny saran’ny fitaterana','Anontanio ny mpitatitra ny sarany sy ny fotoana hahatongavan’ny entana. Raha 100 yuan ny vidiny ary 750 Ar ny sandan’ny yuan iray, dia 75 000 Ar ny vidin’entana. Mbola ampiana ny saram-pitaterana sy ny fandaniana hafa izany.'],
   ['Araho ny dian’ny entana','Tehirizo ao amin’ny Woosensi ny laharan’ny kaomandy sy ny laharana fanaraha-maso. Andraso ny fanamafisan’ny mpitatitra alohan’ny hilazana amin’ny mpanjifa fa azo alaina ny entana.'],
  ],next:'/guide-importation-chine-madagascar'},
 '/mg/kajy-vidim-pivarotana':{
  title:'Ahoana no hamaritana ny vidim-pivarotana ?',lang:'mg',
  intro:'Mba hahafantarana ny tombony dia atambaro aloha ny vidin’entana sy ny sarany rehetra mandra-pahatongany eny aminao.',
  sections:[
   ['Kajio ny lany isaky ny entana','Raha 300 000 Ar ny lany tamin’ny entana folo mitovy ary azo amidy avokoa izy ireo, dia 30 000 Ar ny lany amin’ny entana iray.'],
   ['Farito ny tombony kendrena','Raha 50 % amin’ny vola lany no tombony tianao ho azo, dia 15 000 Ar izany isaky ny entana. Noho izany dia 45 000 Ar ny vidim-pivarotana kendrena.'],
   ['Jereo ny tena tombony','Raha ianao no mandoa ny saran’ny fanaterana dia ampidiro ao amin’ny kajy izany. Soraty ny tena vidiny nivarotanao ilay entana mba hahitanao ny tombony azonao.'],
  ],next:'/mg/manafatra-entana-avy-any-chine'},
};
