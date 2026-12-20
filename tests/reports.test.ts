import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculate,DEFAULT_SETTINGS,newParcel} from '../src/domain';
import {csv,salesSummary} from '../src/reports';

test('Export CSV sécurisé et bilan limité aux ventes renseignées',()=>{
  const p={...newParcel(DEFAULT_SETTINGS),name:'=1+2',sold:true,salePrice:100000,measure:1,modeId:'air'};
  const rows=[p,{...p,measure:null},{...p,sold:false}].map(p=>({p,c:calculate(p,DEFAULT_SETTINGS)}));
  assert.ok(csv(rows).includes("'=1+2"));
  assert.deepEqual(salesSummary(rows),{count:1,missing:1,revenue:100000,profit:22846});
});
