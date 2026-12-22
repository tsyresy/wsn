import test from 'node:test';
import assert from 'node:assert/strict';
import {PageSizes,PDFDocument} from 'pdf-lib';
import {newParcel,calculate,DEFAULT_SETTINGS as settings} from '../src/domain.ts';
import {parcelPdf} from '../src/parcelPdf.ts';
import {parcelFacts} from '../src/parcelFacts.ts';

test('PDF : une page A4 par colis de la sélection et deux liens pour le suivi',async()=>{
  const now=Date.parse('2026-12-22T10:00:00Z');
  const paid={...newParcel(settings),name:'Adhésif',modeId:'air-express',measure:.15,priceRmb:2.8,
    paidAt:'2026-12-20T09:00',warehouseAt:'2026-12-22T09:29',status:'À l’entrepôt' as const,
    orderReference:'EXEMPLE',tracking:'TEST-01',salePrice:25000};
  const rows=[paid,{...newParcel(settings),name:'Projet',details:'Note longue '.repeat(80)}]
    .map(p=>({p,c:calculate(p,settings,now)}));
  const progress:number[]=[];
  const pdf=await PDFDocument.load(await parcelPdf(rows,settings,now,n=>progress.push(n)));
  assert.deepEqual(progress,[1,2]);
  assert.equal(pdf.getPageCount(),2);
  for(const page of pdf.getPages())assert.deepEqual([page.getWidth(),page.getHeight()],PageSizes.A4);
  assert.equal(pdf.getPage(0).node.Annots()?.size(),2);
  assert.equal(pdf.getPage(1).node.Annots()?.size()??0,0);
  const facts=Object.fromEntries(parcelFacts(paid,rows[0].c));
  assert.equal(facts['Transport + surplus'].replace(/\s/g,''),'13151Ar');
  assert.equal(facts['Bénéfice possible'].replace(/\s/g,''),'9749Ar');
  assert.match(facts['Arrivée estimée à partir du'],/29 déc. 2026 jusqu’au 31 déc. 2026/);
});
