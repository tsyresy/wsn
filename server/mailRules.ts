import {DEFAULT_MODES,STATUSES,arrivalRange,dateLabel,journeyInput,journeyTime,parcelJourney,type Mode,type Parcel} from '../src/domain.ts';

export type Tier='standard'|'pro'|'admin';
export type Account={
  owner:string; email:string; tier:Tier; expires:string|null;
  modes:Mode[]; parcels:Parcel[];
  changes:{id:string;parcel:string;status:Parcel['status']}[];
};
export type Notice={key:string;title:string;body:string};
const hour=3600000;
const clean=(name:string)=>name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,80);
const details:Record<Parcel['status'],string>={
 'À acheter':'',
 'Payé':'Paiement enregistré. Conserve la référence et vérifie l’expédition auprès du fournisseur.',
 'En livraison en Chine':'L’expédition en Chine est confirmée. Vérifie ensuite la réception à l’entrepôt.',
 'À l’entrepôt':'Réception en Chine confirmée. Demande au transitaire de confirmer le départ.',
 'Vers Madagascar':'Le départ est confirmé. Surveille les informations du transitaire.',
 'Arrivé à Madagascar':'Arrivée confirmée. Demande les modalités de retrait au transitaire.',
 'Récupéré':'Retrait enregistré. Le suivi de ce colis est terminé.',
};
export function notices(account:Account,now=Date.now()):Notice[]{
 const {tier,expires}=account;
 const expiry=Date.parse(expires||'');
 if(tier!=='admin'&&(!['standard','pro'].includes(tier)||!(expiry>now)))return [];
 const full=tier!=='standard';
 const items:Notice[]=[];
 const today=journeyInput(now).slice(0,10);
 const delta=(date:string)=>Math.round((journeyTime(today)-journeyTime(date))/(24*hour));
 if(tier!=='admin'&&expires){
   const end=journeyInput(expiry);
   const days=-delta(end.slice(0,10));
   if(days===7||(full&&days===1)){
     items.push({key:'plan:'+expires+':'+days,title:'Ton abonnement expire dans '+(days===1?'un jour':'7 jours'),
       body:`Ta formule ${tier==='pro'?'Pro':'Standard'} se termine le ${dateLabel(end)} à ${end.slice(11)} (Madagascar). Sans renouvellement, tu repasseras en Free. Tes colis resteront accessibles.`});
   }
 }
 for(const p of account.parcels){
   const stage=STATUSES.indexOf(p.status);
   if(stage<1)continue;
   const label='« '+clean(p.name)+' »';
   const add=(key:string,title:string,body:string)=>items.push({key:p.id+':'+key,title,body:label+' — '+body});
   const fallback=DEFAULT_MODES.find(m=>m.id===p.modeId);
   const configured=account.modes.find(m=>m?.id===p.modeId);
   const mode=configured&&Number.isSafeInteger(configured.days)&&configured.days>0&&configured.days<36500&&
     (configured.minDays==null||(Number.isInteger(configured.minDays)&&configured.minDays>0&&configured.minDays<=configured.days))
     ?configured:fallback;
   const shipment=mode?parcelJourney(p,mode,now):null;
   const range=shipment?.arrival?' Arrivée estimée à partir du '+arrivalRange(shipment)+'.':'';
   for(const event of account.changes){
     if(event.parcel!==p.id||!Object.hasOwn(details,event.status)||event.status==='À acheter')continue;
     if(!full&&event.status!=='Arrivé à Madagascar')continue;
     add('status:'+event.id,'Statut confirmé · '+event.status,details[event.status]+
       (event.status==='Vers Madagascar'||event.status==='Payé'?range:''));
   }
   if(stage===6)continue;
   const paid=journeyTime(p.paidAt);
   const elapsed=(now-paid)/hour;
   if(stage===5){
     const received=journeyTime(p.receivedAt);
     const days=Math.floor((now-received)/(24*hour));
     if(days>=1&&days<2||full&&days>=3&&days<4)
       add('pickup:'+days,'Pense à récupérer ton colis','Contacte ton transitaire pour le retrait. Si tu as déjà récupéré ce colis, confirme « Récupéré » dans ton espace.');
     continue;
   }
   if(!(elapsed>=0))continue;
   if(shipment?.arrival&&shipment.arrivalMax&&today>=shipment.arrival){
     const late=delta(shipment.arrivalMax);
     if(late>0){
       if(late<=2||full&&late===4)
         add('overdue:'+shipment.arrivalMax+':'+(late<=2?1:4),'Date maximale estimée dépassée',
           'La période prévue se terminait le '+dateLabel(shipment.arrivalMax)+'. Vérifie la disponibilité auprès du transitaire, organise le retrait et mets à jour le statut si nécessaire.');
     }else{
       add('arrival:'+shipment.arrival,'Arrivée à vérifier auprès du transitaire',
         'La période estimée a commencé.'+range+' Vérifie la disponibilité avant de te déplacer et confirme l’arrivée dans Woosensi.');
     }
     continue;
   }
   const departure=shipment?.departureAt?.slice(0,10);
   if(departure===today&&stage<4&&!p.departedAt){
     add('departure:'+departure,'Jour de départ prévu','Demande au transitaire si le colis a quitté la Chine. Confirme la date réelle dans ton espace.'+range);
   }
   if(stage>=4)continue;
   if(elapsed>=48&&elapsed<60){
     if(stage<3&&!p.warehouseAt)
       add('48h','Vérifie la livraison en Chine','48 h se sont écoulées depuis le paiement. Demande au fournisseur si le colis est arrivé à l’entrepôt. Si oui, confirme la réception dans Woosensi.');
     else if(full&&departure!==today)
       add('48h','Réception en Chine enregistrée','Le colis est déjà à l’entrepôt. Vérifie avec le transitaire la date de départ prévue'+(departure?' le '+dateLabel(departure):'')+'.');
   }else if(full&&stage<3&&!p.warehouseAt){
     if(stage===1&&elapsed>=24&&elapsed<48)add('24h','Expédition à vérifier','Demande le numéro de suivi au fournisseur et confirme l’expédition en Chine.');
     if(elapsed>=60&&elapsed<84&&departure!==today)add('60h','Réception à l’entrepôt à confirmer','La réception prévue en Chine reste à confirmer. Vérifie le suivi et saisis la date réelle si le colis a été livré.');
   }
 }
 return items;
}
