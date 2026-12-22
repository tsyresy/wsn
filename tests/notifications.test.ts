import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {STATUSES} from '../src/domain.ts';
import {notices,type Account} from '../server/mailRules.ts';

test('Notifications : la fonction compilée démarre sous Node sans chargeur TypeScript',()=>{
  mkdirSync('.cache',{recursive:true});
  const out=mkdtempSync(join('.cache','wsn-mail-'));
  try{
    execFileSync(process.execPath,['node_modules/typescript/bin/tsc','api/notifications.ts','server/mailer.mjs',
      '--module','NodeNext','--target','ES2022','--skipLibCheck','--allowJs','--outDir',out],{stdio:'inherit'});
    execFileSync(process.execPath,['--input-type=module','-e',`
      import handler from './api/notifications.js';
      import assert from 'node:assert/strict';
      for(const [method,expected] of [['GET',405],['POST',401]]){
        const res={setHeader(){},end(){}};
        await handler({method,headers:{}},res);
        assert.equal(res.statusCode,expected);
      }
    `],{cwd:out,stdio:'inherit',env:{...process.env,NODE_OPTIONS:''}});
  }finally{rmSync(out,{recursive:true,force:true});}
});

test('Notifications : les six statuts confirmés sont réservés à Pro et admin',()=>{
  const changes=STATUSES.slice(1).map((status,i)=>({parcel:'p',status,id:String(i)}));
  for(const tier of ['pro','admin','standard'] as const){
    const account:Account={tier,owner:'a',email:'test@example.test',expires:'2099-01-01',modes:[],changes,
      parcels:[{id:'p',name:'Article',status:'Récupéré'} as Account['parcels'][number]]};
    const titles=notices(account).map(item=>item.title);
    assert.deepEqual(titles,(tier==='standard'?['Arrivé à Madagascar']:STATUSES.slice(1)).map(s=>'Statut confirmé · '+s));
  }
});
