import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleSignup} from '../api/signup.js';

const challenge='11111111-1111-4111-8111-111111111111';
const email='signup@example.org';
const password='Sample123';

async function run(body:object,reply:unknown){
  const calls:string[]=[];
  const db={
    rpc:async(name:string)=>{calls.push(name);return {data:reply}},
    auth:{admin:{createUser:async(data:object)=>{
      assert.deepEqual(data,{email,password,email_confirm:true});
      calls.push('create');return {error:null};
    }}}
  };
  const req={method:'POST',headers:{'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'},body:{email,...body}};
  const res={statusCode:0,setHeader(){},end(value:string){calls.push(value)}};
  const transport=()=>({sendMail:async(mail:{subject:string;text:string;html:string})=>{
    assert.equal(mail.subject,'8H24QA est ton code de vérification Woosensi');
    for(const content of [mail.text,mail.html.replace(/<[^>]+>/g,'')]){
      assert.match(content,/8H24QA/);
      assert.doesNotMatch(content.slice(0,200),/8H24QA/);
    }
    calls.push('mail');
  }});
  await handleSignup(req,res,{},()=>db,transport);
  return {status:res.statusCode,calls};
}

test('Inscription : seul le mail reçoit le code',async()=>{
  const result=await run({action:'send'},{challenge,code:'8H24QA'});
  assert.deepEqual(result.calls,['issue_signup_otp','mail',JSON.stringify({challenge})]);
  const limited=await run({action:'send'},null);
  assert.equal(limited.status,429);
  assert.ok(!limited.calls.includes('mail'));
});

test('Inscription : aucune création sans consommation du code',async()=>{
  const body={action:'verify',password,challenge,code:'8H24QA'};
  const invalid=await run(body,false);
  assert.equal(invalid.status,400);
  assert.ok(!invalid.calls.includes('create'));
  const valid=await run(body,true);
  assert.equal(valid.status,200);
  assert.deepEqual(valid.calls.slice(0,2),['consume_signup_otp','create']);
});
