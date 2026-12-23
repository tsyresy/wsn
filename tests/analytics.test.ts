import {test} from 'node:test';
import assert from 'node:assert/strict';
import {referralEvent,startMeasurement,track} from '../src/analytics.ts';

test('Mesure volontaire, sans jetons ni chiffres métier et sans doublon',()=>{
 let consent='no';
 const commands:unknown[][]=[];
 const browser={gtag:(...args:unknown[])=>commands.push(args),dataLayer:[] as Record<string,unknown>[],self:1,top:1};
 const location={pathname:'/',search:'',hash:''};
 const scripts:unknown[]=[];
 Object.assign(globalThis,{window:browser,location,localStorage:{getItem:()=>consent},document:{
  createElement:()=>({}),querySelector:()=>({content:'https://example.org/gtm.js'}),head:{append:(script:unknown)=>scripts.push(script)}
 }});
 track('freight_used');
 assert.equal(scripts.length,0);
 consent='yes';
 for(const path of ['/admin','/connexion','/espace']){
  location.pathname=path;
  startMeasurement();
 }
 location.pathname='/';
 location.hash='#access_token=example';
 startMeasurement();
 location.hash='';
 location.search='?order=example';
 startMeasurement();
 assert.equal(scripts.length,0);
 location.search='';
 track('cbm_used');track('cbm_used');
 assert.equal(scripts.length,1);
 assert.deepEqual(commands,[['event','cbm_used',{send_to:'G-Y2KV3DXLRG'}]]);
 consent='no';
 track('demo_start');
 assert.equal(commands.length,1);
});

test('Provenance IA limitée aux domaines connus et aux pages publiques',()=>{
 assert.equal(referralEvent('/faq','https://chatgpt.com/c/exemple'),'referral_chatgpt');
 assert.equal(referralEvent('/','https://gemini.google.com/app/exemple'),'referral_gemini');
 assert.equal(referralEvent('/guides/rentabilite-colis','https://www.perplexity.ai/search/exemple'),'referral_perplexity');
 for(const url of ['','invalide','https://chatgpt.com.example.org','https://google.com','http://chatgpt.com','https://chatgpt.com@example.org']){
  assert.equal(referralEvent('/',url),undefined);
 }
 for(const path of ['/dashboard','/connexion','/demo','/inconnu'])assert.equal(referralEvent(path,'https://chatgpt.com/'),undefined);
});
