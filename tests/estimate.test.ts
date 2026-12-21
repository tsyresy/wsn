import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changedCosts,costInputs} from '../src/estimate.ts';
import {DEFAULT_SETTINGS,newParcel} from '../src/domain.ts';

test('Une simulation reste liée aux entrées financières, sans les données descriptives',()=>{
  const p=newParcel(DEFAULT_SETTINGS);
  assert.equal(changedCosts(p,{...p,name:'Test',details:'Autre',tracking:'REF',customer:'Client'}),false);
  for(const key of Object.keys(costInputs(p))){
    assert.equal(changedCosts(p,{...p,[key]:key==='modeId'?'air':42}),true,key);
  }
  assert.equal(changedCosts(p,{...p,salePrice:100},false),false);
});
