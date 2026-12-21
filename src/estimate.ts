import type { Parcel } from './domain';

export function costInputs({priceRmb,exchangeRate,chinaFees,otherFees,modeId,measure,salePrice}:Parcel) {
  return {priceRmb,exchangeRate,chinaFees,otherFees,modeId,measure,salePrice};
}
export function changedCosts(a:Parcel,b:Parcel,includeSale=true) {
  const before=costInputs(a), after=costInputs(b);
  return (Object.keys(before) as Array<keyof typeof before>).some(key=>
    (includeSale || key!=='salePrice') && before[key]!==after[key]);
}
export type Estimate = {
  purchase:number; transport:number; buffer:number; total:number;
  suggested:number; profit:number|null;
};
