import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalDate,arrivalRange,calculate,DEFAULT_SETTINGS,newParcel,toKg,validateParcel,volumeFromCm} from '../src/domain.ts';
test('100 grammes sont facturés exactement, sans minimum ni arrondi',()=>{
 const p={...newParcel(DEFAULT_SETTINGS),priceRmb:9.8,modeId:'air-express',measure:toKg(100,'g')};const c=calculate(p,DEFAULT_SETTINGS);
 assert.equal(c.transport,8750);assert.equal(c.buffer,17.5);assert.equal(c.total,16117.5);assert.equal(c.suggested,24177);
});
test('conversion des dimensions et estimation maritime avec surplus de 0,2 %',()=>{
 assert.equal(volumeFromCm(100,50,22),0.11);const c=calculate({...newParcel(DEFAULT_SETTINGS),priceRmb:600,measure:0.11},DEFAULT_SETTINGS);assert.equal(c.transport,229405);assert.equal(c.total,679863.81);assert.equal(c.suggested,1019796);
});
test('volume inconnu ne produit pas un faux total complet',()=>{const c=calculate(newParcel(DEFAULT_SETTINGS),DEFAULT_SETTINGS);assert.equal(c.total,null);assert.equal(c.suggested,null);});
test('date prévue calculée au passage d’année et année bissextile',()=>{assert.equal(arrivalDate('2026-11-11',60),'2027-01-10');assert.equal(arrivalDate('2028-02-28',1),'2028-02-29');assert.equal(arrivalDate('',60),null);});
test('seuil maritime et chronologie sont validés',()=>{const p={...newParcel(DEFAULT_SETTINGS),name:'Test',measure:0.25};assert.match(validateParcel(p,DEFAULT_SETTINGS)!,/0,25/);assert.equal(validateParcel({...p,modeId:'sea'},DEFAULT_SETTINGS),null);assert.match(validateParcel({...p,modeId:'sea',paidAt:'2026-12-19',warehouseAt:'2026-12-18'},DEFAULT_SETTINGS)!,/ordre/);});
test('un nouveau taux global ne réécrit pas le taux mémorisé du colis',()=>{const p={...newParcel(DEFAULT_SETTINGS),priceRmb:100,measure:0.1};assert.equal(calculate(p,{...DEFAULT_SETTINGS,exchangeRate:900}).purchase,75000);});
test('objectif minimum de 50 %, frais additionnels et prix libre',()=>{const p={...newParcel(DEFAULT_SETTINGS),priceRmb:100,measure:0.1,chinaFees:2000,otherFees:3000,salePrice:100000};const c=calculate(p,{...DEFAULT_SETTINGS,profitPercent:20});assert.equal(c.suggested,Math.ceil(c.total!*1.5));assert.equal(c.profit,100000-c.total!);});

test('Départ confirmé du 20 décembre : arrivée moyenne de chaque mode, anciens et nouveaux paramètres',()=>{
 const expected:Record<string,string>={sea:'2027-02-08','sea-small':'2027-02-08',air:'2026-12-28',
   'air-express':'2026-12-25','air-battery':'2027-01-02','air-sensitive':'2027-01-02'};
 const legacy={...DEFAULT_SETTINGS,modes:DEFAULT_SETTINGS.modes.map(({minDays,...mode})=>mode)};
 for(const settings of [DEFAULT_SETTINGS,legacy]){
   for(const [modeId,date] of Object.entries(expected)){
     const p={...newParcel(settings),status:'Vers Madagascar' as const,modeId,paidAt:'2026-12-16T14:52',
       warehouseAt:'2026-12-18T14:52',departedAt:'2026-12-20T06:00'};
     const c=calculate(p,settings,Date.parse('2026-12-21T09:00+03:00'));
     assert.equal(c.arrival,date,modeId);
     assert.equal(c.journey.arrivalDue,false);
   }
 }
});

test('Prévision dès le paiement puis recalcul à chaque date confirmée, sans valider le trajet',()=>{
 const blank=newParcel(DEFAULT_SETTINGS);
 const now=Date.parse('2026-12-16T14:53+03:00');
 assert.equal(calculate(blank,DEFAULT_SETTINGS,now).arrival,null);
 const p={...blank,paidAt:'2026-12-16T14:52',status:'Payé' as const};
 const j=calculate(p,DEFAULT_SETTINGS,now).journey;
 assert.equal(j.departureAt,'2026-12-21T02:52');
 assert.equal(j.arrival,'2027-02-09');
 assert.equal(j.status,'Payé');
 assert.equal(j.pending,null);
 const atWarehouse={...p,warehouseAt:'2026-12-18T14:52',status:'À l’entrepôt' as const};
 assert.equal(calculate(atWarehouse,DEFAULT_SETTINGS,Date.parse('2026-12-19')).arrival,'2027-02-08');
});

test('Rappel à minuit GMT+3 le jour estimé et arrêt après réception',()=>{
 const p={...newParcel(DEFAULT_SETTINGS),status:'Vers Madagascar' as const,departedAt:'2026-12-20T06:00'};
 const midnight=Date.parse('2027-02-08T00:00+03:00');
 assert.equal(calculate(p,DEFAULT_SETTINGS,midnight-1).journey.arrivalDue,false);
 assert.equal(calculate(p,DEFAULT_SETTINGS,midnight).journey.arrivalDue,true);
 const delivered={...p,status:'Arrivé à Madagascar' as const,receivedAt:'2027-02-08T15:15'};
 assert.equal(calculate(delivered,DEFAULT_SETTINGS,midnight+86400000).journey.arrivalDue,false);
});

test('Les demi-journées sont ajoutées avant de déterminer la date locale en GMT+3',()=>{
 for(const modeId of ['air','air-battery','air-sensitive']){
   const p={...newParcel(DEFAULT_SETTINGS),status:'Vers Madagascar' as const,modeId};
   const before=calculate({...p,departedAt:'2026-12-20T11:59'},DEFAULT_SETTINGS);
   const after=calculate({...p,departedAt:'2026-12-20T12:00'},DEFAULT_SETTINGS);
   assert.equal(before.arrival,modeId==='air'?'2026-12-28':'2027-01-02');
   assert.equal(after.arrival,modeId==='air'?'2026-12-29':'2027-01-03');
 }
});

test('Période d’arrivée du délai moyen au maximum pour chaque mode',()=>{
 const end:Record<string,string>={sea:'2027-02-18','sea-small':'2027-02-18',air:'2026-12-30',
   'air-express':'2026-12-27','air-battery':'2027-01-04','air-sensitive':'2027-01-04'};
 for(const [modeId,date] of Object.entries(end)){
   const p={...newParcel(DEFAULT_SETTINGS),modeId,status:'Vers Madagascar' as const,departedAt:'2026-12-20T06:00'};
   const j=calculate(p,DEFAULT_SETTINGS).journey;
   assert.equal(j.arrivalMax,date,modeId);
   if(modeId==='sea')assert.equal(arrivalRange(j),'8 févr. 2027 jusqu’au 18 févr. 2027');
 }
 assert.equal(arrivalRange(calculate(newParcel(DEFAULT_SETTINGS),DEFAULT_SETTINGS).journey),'');
});

function warehouseJourney(modeId:string,warehouseAt:string,departedAt='',now=Date.parse('2026-12-01')){
 const p={...newParcel(DEFAULT_SETTINGS),modeId,warehouseAt,departedAt,
   status:departedAt?'Vers Madagascar' as const:'À l’entrepôt' as const};
 return calculate(p,DEFAULT_SETTINGS,now).journey;
}

test('Bateau : 48 heures après réception, avec priorité au départ confirmé',()=>{
 for(const mode of ['sea','sea-small']){
   const j=warehouseJourney(mode,'2026-12-18T14:52');
   assert.equal(j.departureAt,'2026-12-20T14:52');
   const earlier=warehouseJourney(mode,'2026-12-18T14:52','2026-12-19T06:00');
   assert.equal(earlier.departureAt,'2026-12-19T06:00');
   assert.equal(earlier.arrival,'2027-02-07');
   assert.equal(earlier.arrivalMax,'2027-02-17');
 }
});

test('Express : deux départs par semaine, clôtures mercredi et samedi à midi en Chine',()=>{
 for(const [received,expected] of [
   ['16T06:59','17'],['16T07:00','21'],['17T02:00','21'],['18T12:00','21'],
   ['19T06:59','21'],['19T07:00','24'],['20T12:00','24'],['21T00:00','24'],
   ['22T23:30','24'],['23T07:00','28']
 ]){
   const j=warehouseJourney('air-express','2026-12-'+received);
   assert.equal(j.departureAt,'2026-12-'+expected+'T00:00',received);
 }
});

test('Air standard, batterie et sensible : départ vendredi, clôture jeudi à 7 h GMT+3',()=>{
 for(const id of ['air','air-battery','air-sensitive']){
   for(const [received,expected] of [
     ['2026-12-17T06:59','2026-12-18'],['2026-12-17T07:00','2026-12-25'],
     ['2026-12-18T06:00','2026-12-25'],['2026-12-30T21:00','2027-01-01'],
     ['2026-12-31T07:00','2027-01-08']
   ])assert.equal(warehouseJourney(id,received).departureAt,expected+'T00:00',id+' '+received);
 }
});

test('Le jour de vol déclenche une vérification, le départ réel remplace la prévision',()=>{
 const t=Date.parse('2026-12-17T00:00+03:00');
 const before=warehouseJourney('air-express','2026-12-16T05:30','',t-1);
 assert.equal(before.pending,null);
 assert.equal(before.arrival,'2026-12-22');
 assert.equal(before.arrivalMax,'2026-12-24');
 assert.equal(warehouseJourney('air-express','2026-12-16T05:30','',t).pending?.status,'Vers Madagascar');
 const actual=warehouseJourney('air-express','2026-12-16T05:30','2026-12-18T10:30');
 assert.equal(actual.arrival,'2026-12-23');
 assert.equal(actual.arrivalMax,'2026-12-25');
});
