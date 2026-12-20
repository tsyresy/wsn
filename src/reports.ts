import type {Parcel,calculate} from './domain';

type Row = {p:Parcel;c:ReturnType<typeof calculate>};
function cell(value:string|number|null|undefined){
  const raw=String(value??'').replace(/[\r\n\t]/g,' ');
  const safe=typeof value==='string'&&/^\s*[=+@-]/.test(raw)?"'"+raw:raw;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function salesSummary(rows:Row[]){
  const sold=rows.filter(({p})=>p.sold);
  const complete=sold.filter(({c})=>c.profit!==null);
  return {count:complete.length,missing:sold.length-complete.length,
    revenue:complete.reduce((s,{p})=>s+p.salePrice!,0),
    profit:complete.reduce((s,{c})=>s+c.profit!,0)};
}
export function csv(rows:Row[]){
  const data=[
    ['Colis','Fournisseur','Référence','Suivi','Statut confirmé','Coût (MGA)','Prix suggéré (MGA)','Vendu','Prix de vente (MGA)'],
    ...rows.map(({p,c})=>[p.name,p.supplier,p.orderReference,p.tracking||p.internationalTracking,p.status,c.total,c.suggested,p.sold?'Oui':'Non',p.salePrice])
  ];
  return '\uFEFF'+data.map(row=>row.map(cell).join(';')).join('\r\n');
}
export function download(rows:Row[]){
  const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='woosensi-colis.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
