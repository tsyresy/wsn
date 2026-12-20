import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalDate,calculate,DEFAULT_SETTINGS,newParcel,toKg,validateParcel,volumeFromCm} from '../src/domain.ts';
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
