import {arrivalRange,dateLabel,journeyDateLabel,money,type Parcel,type calculate} from './domain';

export function parcelFacts(p:Parcel,c:ReturnType<typeof calculate>){
  const rows = [
    ['Achat fournisseur',p.priceRmb+' RMB · '+money(c.purchase)],
    ['Taux enregistré',p.exchangeRate+' Ar / RMB'],
    ['Transport + surplus',money(c.transport===null?null:c.transport+(c.buffer??0))],
    ['Livraison Chine + autres frais',money(p.chinaFees+p.otherFees)],
    ['Prix de revente choisi',money(p.salePrice)],
    [p.sold?'Bénéfice réalisé sur coût estimé':'Bénéfice possible',money(c.profit)],
    ['Paiement fournisseur',journeyDateLabel(p.paidAt)],
    ['Arrivée à l’entrepôt confirmée',journeyDateLabel(p.warehouseAt)],
  ];
  const departure=c.journey.departureAt;
  if(departure)rows.push(['Départ vers Madagascar '+(p.departedAt?'confirmé':'estimé'),
    p.departedAt?journeyDateLabel(p.departedAt):c.mode.unit==='m³'?journeyDateLabel(departure):dateLabel(departure)]);
  if(c.arrival)rows.push(['Arrivée estimée à partir du',arrivalRange(c.journey)]);
  if(p.receivedAt)rows.push(['Arrivée réelle',journeyDateLabel(p.receivedAt)]);
  return rows;
}
