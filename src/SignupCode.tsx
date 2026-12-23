import {useEffect,useRef,useState} from 'react';
import {track} from './analytics';
import {supabase} from './supabase';
import './signup-code.css';

export async function signupRequest(payload:Record<string,string>){
  const response=await fetch('/api/signup',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!(payload.action==='send'?data?.challenge:data?.created))
    throw Error(data?.error||'Impossible de vérifier la demande. Réessaie.');
  return data;
}

type Props={email:string;password:string;challenge:string;onExit:(created:boolean)=>void};

export default function SignupCode({email,password,challenge,onExit}:Props){
  const [token,setToken]=useState(challenge);
  const [code,setCode]=useState('');
  const [seconds,setSeconds]=useState(30);
  const [state,setState]=useState<'idle'|'sending'|'checking'|'success'>('idle');
  const [error,setError]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const busy=state!=='idle';
  useEffect(()=>{
    if(!seconds)return;
    const timer=setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>clearTimeout(timer);
  },[seconds]);
  useEffect(()=>{if(!busy)input.current?.focus()},[busy]);

  async function resend(){
    setState('sending');setError('');setCode('');
    try{
      const result=await signupRequest({action:'send',email});
      setToken(result.challenge);setSeconds(30);
    }catch(reason){setError(reason instanceof Error?reason.message:'Envoi impossible.');}
    finally{setState('idle');}
  }
  async function enter(value:string){
    if(busy)return;
    const answer=value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
    setCode(answer);setError('');
    if(answer.length!==6)return;
    setState('checking');
    try{
      await signupRequest({action:'verify',email,password,challenge:token,code:answer});
    }catch(reason){
      setError(reason instanceof Error?reason.message:'Vérification impossible.');
      setCode('');setState('idle');return;
    }
    setState('success');
    track('sign_up');
    await new Promise(resolve=>setTimeout(resolve,850));
    try{
      const result=await supabase?.auth.signInWithPassword({email,password});
      if(!result?.data.session)onExit(true);
    }catch{onExit(true);}
  }

  return <main className="otp-page">
    <section className={'otp-panel '+state}>
      <div className="otp-lock" aria-hidden="true"><div/><b>{state==='success'?'✓':'W'}</b></div>
      <h1>{state==='success'?'Adresse confirmée !':'Code à 6 caractères'}</h1>
      <p>Entre le code envoyé à<br/><strong>{email}</strong></p>
      <label className={'otp-digits'+(error?' invalid':'')}>
        <input ref={input} aria-label="Code de vérification" autoComplete="one-time-code" autoCapitalize="characters"
          spellCheck={false} value={code} readOnly={busy} onChange={event=>enter(event.target.value)}/>
        {Array.from({length:6},(_,index)=><span aria-hidden="true" key={index}
          className={index===code.length?'active':''}>{code[index]}</span>)}
      </label>
      <div role="status">{error?<p className="otp-error">{error}</p>:state==='checking'?'Vérification…':state==='success'?'Ouverture de ton espace…':state==='sending'?'Envoi…':null}</div>
      <button disabled={busy||seconds>0} onClick={resend}>Renvoyer le code{seconds>0?' dans '+seconds+' s':''}</button>
      <button disabled={busy} onClick={()=>onExit(false)}>Retour à l’inscription</button>
    </section>
  </main>;
}
