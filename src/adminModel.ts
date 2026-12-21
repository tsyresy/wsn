import type {Profile} from './Subscriptions';

export const sections = ['Vue d’ensemble','Comptes','Abonnements','Échéances','Quotas','Suspendus'] as const;
export type Section = typeof sections[number];
export type Action = 'free'|'standard'|'pro'|'resume'|'suspend';
export const paid = (u:Profile)=>u.role==='user' && u.plan!=='free';
export const pressure = (u:Profile)=>u.role==='admin'?0:Math.max(u.parcels/u.parcel_limit,u.simulations/u.simulation_limit);
export const expiry = (u:Profile)=>paid(u)&&u.expires_at?Date.parse(u.expires_at):Infinity;
export const due = (u:Profile,now:number)=>expiry(u)>now && expiry(u)<=now+7*86400000;
export function matches(u:Profile,section:Section,now:number){
  switch(section){
    case 'Abonnements':return paid(u);
    case 'Échéances':return due(u,now);
    case 'Quotas':return pressure(u)>=.8;
    case 'Suspendus':return u.suspended;
    default:return true;
  }
}
export function operation(u:Profile,action:Action){
  if(action==='suspend')return ['Suspendre le compte','L’accès à Woosensi sera bloqué. Les données du compte seront conservées.'];
  if(action==='resume')return ['Réactiver le compte','Cette personne pourra de nouveau accéder à son espace.'];
  if(action==='free')return [u.plan==='free'?'Réinitialiser les quotas Free':'Repasser à Free','La formule Free prendra effet immédiatement. Les compteurs seront remis à zéro pour un nouveau cycle de 30 jours.'];
  const name=action==='standard'?'Standard':'Pro';
  return u.plan===action&&!u.test_access
    ? [`Prolonger ${name}`, '30 jours seront ajoutés à l’échéance actuelle. Les compteurs seront conservés.']
    : [`Attribuer ${name}`, 'La formule actuelle sera remplacée immédiatement pour 30 jours. Les compteurs seront remis à zéro. Aucun paiement ne sera déclenché.'];
}
