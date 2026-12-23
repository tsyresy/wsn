import type {Parcel} from './domain';

function normalize(value:string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe');
}

export function parcelSearch(query:string) {
  const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
  return (p:Parcel)=>{
    if(!terms.length)return true;
    const text=normalize([p.name,p.details,p.customer,p.supplier,p.orderReference,
      p.tracking,p.internationalTracking,p.pickupCode].join(' '));
    return terms.every(term=>text.includes(term));
  };
}
