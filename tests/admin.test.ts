import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matches,operation,pressure} from '../src/adminModel.ts';
import type {Profile} from '../src/Subscriptions.tsx';

const now=Date.parse('2026-12-21T00:00:00+03:00');
const user:Profile={id:'example',role:'user',plan:'standard',suspended:false,test_access:false,
 expires_at:new Date(now+7*86400000).toISOString(),reset_at:'2027-01-01',
 parcel_limit:60,simulation_limit:90,parcels:48,simulations:0};
test('Admin : échéances incluses à sept jours, sans les comptes Free ou expirés',()=>{
 assert.ok(matches(user,'Échéances',now));
 assert.ok(!matches(user,'Échéances',now-1));
 assert.ok(!matches(user,'Échéances',now+7*86400000));
 assert.ok(!matches({...user,plan:'free'},'Échéances',now));
});
test('Admin : alerte dès 80 % sur une ressource, accès illimité exclu',()=>{
 assert.ok(matches(user,'Quotas',now));
 assert.equal(pressure({...user,role:'admin'}),0);
 assert.ok(!matches({...user,parcels:47},'Quotas',now));
 assert.ok(matches({...user,parcels:0,simulations:72},'Quotas',now));
 assert.ok(matches({...user,suspended:true},'Suspendus',now));
});
test('Admin : prolongation, attribution et remise à zéro sont distinguées',()=>{
 assert.match(operation(user,'standard')[0],/Prolonger/);
 assert.match(operation({...user,test_access:true},'standard')[0],/Attribuer/);
 assert.match(operation(user,'pro')[1],/remis à zéro/);
 assert.match(operation({...user,plan:'free'},'free')[0],/Réinitialiser/);
});
