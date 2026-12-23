import {city,email,phone} from '../contact';
import {plans} from '../plans';

const prices=plans.map(p=>`${p.name} (${p.price?new Intl.NumberFormat('fr-FR').format(p.price)+' Ar':'gratuit'}) inclut ${p.limit} colis et ${p.simulations} simulations`).join('. ');

export const faq=[
 ['À quoi sert Woosensi pour importer de Chine à Madagascar ?','Woosensi est une application web créée par Waviloid Studio à Antananarivo. Elle permet de regrouper les commandes clients et le stock, de calculer un coût en ariary et de suivre chaque colis jusqu’au retrait.'],
 ['Combien coûte Woosensi à Madagascar ?',`Chaque formule couvre 30 jours. ${prices}. Les outils publics de calcul du fret, du volume et de conversion RMB–ariary sont gratuits.`],
 ['Comment calculer le bénéfice d’une commande en Chine ?','Convertis le prix d’achat en ariary, puis ajoute la livraison en Chine, le fret, le surplus éventuel et les autres frais. Soustrais ce coût total au prix de vente. Si tu vends à 150 000 Ar un sac qui te coûte 152 154 Ar, tu perds 2 154 Ar.'],
 ['Woosensi transporte-t-il mes colis ?','Woosensi est un outil de gestion de Waviloid Studio. Tu choisis ton fournisseur et ton transitaire. Les achats, le dédouanement et la livraison se font auprès de ces prestataires.'],
 ['Comment suivre un colis Manahoana Importation ou Importation Express ?','Conserve la référence de commande et le numéro de suivi. Consulte ton transitaire, puis confirme les étapes dans Woosensi. Il n’y a pas de synchronisation automatique. Tu peux adapter les tarifs et les délais à un autre transitaire.'],
 ['Quand mon colis arrivera-t-il à Madagascar ?','La période prévue dépend du départ estimé ou confirmé en Chine et du mode choisi. Une alerte dans le tableau de bord t’invite à vérifier le statut. Seul ton transitaire peut confirmer la disponibilité au retrait.'],
 ['Pourquoi le simulateur et la facture peuvent-ils différer ?','Le simulateur public calcule le fret seul. Vérifie le poids ou le volume final, les frais locaux et les conditions de facturation. Dans ton espace, tu peux régler le surplus et ajouter les autres frais.'],
 ['Le taux du yuan est-il actualisé en direct ?','Non. Saisis le taux demandé par ton intermédiaire. Dans ton compte, un changement de taux global ne modifie pas le taux mémorisé sur les anciens colis.'],
 ['Quand un crédit est-il utilisé ?','Les calculateurs publics sont gratuits. Dans ton compte, afficher une simulation complète consomme un crédit de simulation, même sans sauvegarde. Confirmer le suivi utilise un crédit colis. Une suppression ne rend pas le crédit.'],
 ['Quels rappels puis-je recevoir par e-mail ?','Standard couvre le renouvellement à 7 jours, le contrôle fournisseur après 48 h, le départ, l’arrivée et le retrait. Pro ajoute chaque statut confirmé, les contrôles à 24 h et 60 h, des relances et une dernière alerte la veille de l’échéance. Désactive les e-mails dans Mes paramètres pour conserver seulement les alertes à l’écran.'],
 ['Pourquoi ma démo est-elle déjà utilisée ?','Un essai est partagé par adresse IP publique et par jour. Si plusieurs appareils utilisent le même réseau, un autre appareil a pu démarrer la démo. Le quota revient à minuit à Madagascar.'],
 ['Que se passe-t-il à la fin d’un abonnement ?','Sans renouvellement, ton compte revient à la formule Free. Tu conserves l’accès à tes colis. Les limites de la formule gratuite s’appliquent aux nouvelles opérations.'],
 ['Comment contacter Woosensi à Madagascar ?',`L’équipe Woosensi est à ${city}, Madagascar. Appelle le ${phone}, écris sur WhatsApp au même numéro ou envoie un e-mail à ${email}. Pour confirmer un retrait, contacte directement ton transitaire.`],
 ['Que signifient les étoiles des avis Woosensi ?', 'Les étoiles reflètent la précision des témoignages selon l’équipe Woosensi. Elles ne représentent pas une note de satisfaction donnée par les clients.'],
] as const;
