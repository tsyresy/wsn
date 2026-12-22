import test from 'node:test';
import assert from 'node:assert/strict';
import {handleChatbot} from '../api/chatbot.js';

const image='data:image/jpeg;base64,'+Buffer.from([255,216,255,224,255,217]).toString('base64');
async function run(claim:string,body:object={image},content='{"poids_emballe_kg":1.2,"volume_emballe_m3":0.007,"note":"extra"}',authorization='Bearer session'){
  const calls:any[]=[];
  const req={method:'POST',headers:{authorization,'content-type':'application/json'},body};
  let result;
  const res={statusCode:0,setHeader(){},end(s:string){result=JSON.parse(s)}};
  await handleChatbot(req,res,{VITE_SUPABASE_URL:'https://test.invalid',VITE_SUPABASE_PUBLISHABLE_KEY:'public',DEEPSEEK_API_KEY:'private'},
    async (url:URL|string,options:RequestInit)=>{
      calls.push(options);
      if(url instanceof URL) {
        assert.equal(url.pathname,'/rest/v1/rpc/wsn_claim_chatbot');
        return Response.json(claim);
      }
      return Response.json({choices:[{finish_reason:'stop',message:{content}}]});
    });
  return {status:res.statusCode,result,calls};
}

test('Chatbot : contrôle des droits avant tout envoi à DeepSeek',async()=>{
  assert.equal((await run('allowed',{image},'','')).status,401);
  for(const [claim,expected] of [['denied',403],['limit',429],['unknown',503]] as const){
    const {status,calls}=await run(claim);
    assert.equal(status,expected);
    assert.equal(calls.length,1);
  }
});

test('Chatbot : trois mesures uniquement et volume converti avec le diviseur 5000',async()=>{
  const {result,status,calls}=await run('allowed');
  assert.equal(status,200);
  assert.deepEqual(result,{poids_emballe_kg:1.2,poids_volumetrique_kg:1.4,volume_emballe_m3:0.007});
  assert.equal(calls[0].headers.authorization,'Bearer session');
  assert.equal(JSON.parse(calls[1].body).response_format.type,'json_object');
});

test('Chatbot : lecture facultative et entrées invalides',async()=>{
  const {calls}=await run('allowed',{image,productUrl:'https://example.com/article'});
  const payload=JSON.parse(calls[1].body);
  assert.equal(payload.tools[0].type,'deepseek_read_url');
  assert.equal(payload.response_format,undefined);
  for(const body of [{},{image:'fake'},{image,productUrl:'file:///test'}]){
    const invalid=await run('allowed',body);
    assert.equal(invalid.status,400);
    assert.equal(invalid.calls.length,0);
  }
  assert.equal((await run('allowed',{image},'{}')).status,422);
  assert.equal((await run('allowed',{image},'{"poids_emballe_kg":-1,"volume_emballe_m3":1}')).status,422);
});
