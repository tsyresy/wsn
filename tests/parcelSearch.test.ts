import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newParcel,DEFAULT_SETTINGS} from '../src/domain.ts';
import {parcelSearch} from '../src/parcelSearch.ts';

const parcel={...newParcel(DEFAULT_SETTINGS),name:'Écouteurs',details:'Boîtier bleu',
  supplier:'深圳',customer:'Anaïs',tracking:'CN-924',internationalTracking:'MG-713',
  pickupCode:'0042',orderReference:'REF-180'};

test('recherche multi-mots dans un même colis, sans accents ni ordre imposé',()=>{
  assert.ok(parcelSearch('  ANAIS   bleu ecouteurs 深圳 ')(parcel));
  assert.ok(!parcelSearch('ecouteurs rouge')(parcel));
  assert.ok(parcelSearch('  ')(parcel));
});
test('recherche par code de retrait, référence et anciens numéros de suivi',()=>{
  for(const term of ['0042','ref-180','CN-924','mg-713'])assert.ok(parcelSearch(term)(parcel));
  assert.ok(!parcelSearch('0042')({...parcel,pickupCode:undefined}));
});
