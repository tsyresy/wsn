import {guides} from './guides';

export const pages:Record<string,[string,string]>={
  '/':['Importation Chine–Madagascar et suivi de colis | Woosensi','Estime le fret aérien ou maritime, suis tes achats en Chine et prépare tes prix de revente à Madagascar en ariary avec Woosensi.'],
  '/tarifs':['Tarifs et abonnements Woosensi','Compare les formules Free, Standard et Pro pour gérer 10, 60 ou 300 colis par cycle de 30 jours.'],
  '/contact':['Contacter Woosensi | Aide et abonnements','Contacte l’équipe Woosensi pour une question sur ton compte, le suivi de colis, une simulation ou un abonnement.'],
  '/a-propos':['À propos de Woosensi | Waviloid Studio','Découvre comment préparer ta première importation depuis la Chine et gérer tes commandes à Madagascar avec Woosensi.'],

 '/guides':['Conseils et guides pour importer à Madagascar | Woosensi','Prépare tes achats sur les plateformes chinoises, compare les modes de fret et apprends à fixer ton prix avec des exemples en ariary.'],
 '/simulateur-fret':['Simulateur de fret Chine–Madagascar | Woosensi','Estime le coût de ton envoi en ariary par avion ou bateau à partir du poids en kg ou du volume en m³. Compare les délais indicatifs.'],
 '/calcul-cbm':['Calculateur CBM gratuit pour cartons en m³ | Woosensi','Entre les dimensions de ton carton en centimètres et le nombre de cartons identiques pour obtenir leur volume total en mètres cubes.'],
 '/convertisseur-rmb-ariary':['Convertisseur yuan chinois (RMB) en ariary | Woosensi','Convertis un montant en yuans en ariary avec le taux de ton intermédiaire. Le taux proposé est un exemple modifiable.'],
 '/faq':['Questions fréquentes sur les importations | Woosensi','Suivi de colis, transitaires, délais, simulations et crédits Woosensi pour importer de Chine à Madagascar.'],
 '/confidentialite':['Politique de confidentialité | Woosensi','Comprendre les données utilisées pour le compte, les colis, les paiements et la mesure d’audience de Woosensi.'],
 '/conditions':['Conditions générales d’utilisation | Woosensi','Fonctionnement des estimations, utilisation du compte, abonnements et politique de remboursement de Woosensi.'],
};
for(const [route,guide] of Object.entries(guides))pages[route]=[guide.title+' | Woosensi',guide.intro];
