import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decimal,toolResult} from '../src/seo/tools.ts';
import {pages} from '../src/seo/pages.ts';
import {guides} from '../src/seo/guides.ts';

test('CBM des cartons identiques et conversion au taux saisi',()=>{
 assert.equal(toolResult(true,['60','40','50','3']),0.36);
 assert.equal(toolResult(false,['100','712,50']),71250);
 assert.equal(decimal(' 0,05 '),0.05);
});
test('Aucun calcul sur des entrées incomplètes ou invalides',()=>{
 for(const bad of ['','-1','0','1,5','1e2','2 cartons','Infinity']){
  assert.equal(toolResult(true,['60','40','50',bad]),null);
 }
 assert.equal(toolResult(false,['1','']),null);
 assert.equal(toolResult(false,['0x20','3']),null);
});
test('Pages publiques distinctes, guides reliés, espace privé exclu',()=>{
 for(const route of ['/dashboard','/admin','/demo','/connexion','/inscription','/espace'])assert.ok(!pages[route]);
 for(const [route,guide] of Object.entries(guides)){
  assert.ok(pages[route]&&pages[guide.next]);
  assert.ok(guide.sections.length>=3);
 }
 for(const i of [0,1])assert.equal(new Set(Object.values(pages).map(p=>p[i])).size,Object.keys(pages).length);
});
