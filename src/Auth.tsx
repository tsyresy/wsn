import SignupCode,{signupRequest} from './SignupCode';
import Brand from './Brand';
import {useEffect,useState} from 'react';
import {Alert,Button,IconButton,InputAdornment,LinearProgress,TextField} from '@mui/material';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import {supabase} from './supabase';
export default function Auth({onDemo,recovery,onRecovered}:{onDemo:()=>void;recovery:boolean;onRecovered:()=>void}) {
 const [showPassword,setShowPassword]=useState(false);
 const [mode,setMode]=useState<'login'|'signup'|'reset'>(location.pathname.startsWith('/inscription')?'signup':'login');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
 const checks=[password.length>=8,/[a-z]/.test(password)&&/[A-Z]/.test(password),/\d/.test(password),/[^A-Za-z0-9]/.test(password),password.length>=12];
 const strength=checks.filter(Boolean).length;const strengthLabel=!password?'En attente':strength<=1?'Faible':strength===2?'Moyen':strength<=4?'Fort':'Excellent';
 useEffect(()=>{setShowPassword(false);setPassword('');},[mode,recovery]);
 function switchMode(next:typeof mode){
  setMode(next);setError('');setMessage('');
  if(location.pathname!=='/admin')history.replaceState(history.state,'',(next==='signup'?'/inscription':'/connexion')+location.search);
 }
 const [pending,setPending]=useState<{email:string;password:string;challenge:string}|null>(null);
 async function submit(event:React.FormEvent){
  event.preventDefault();
  if(!supabase||busy)return;
  setBusy(true);setShowPassword(false);setError('');setMessage('');
  try{
   if(recovery){
    const {error}=await supabase.auth.updateUser({password});
    if(error)throw error;
    onRecovered();
   }else if(mode==='login'){
    const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)throw error;
   }else if(mode==='signup'){
    const address=email.trim().toLowerCase();
    const {challenge}=await signupRequest({action:'send',email:address});
    setPending({email:address,password,challenge});
    setPassword('');
   }else{
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});
    if(error)throw error;
    setMessage('Si ce compte existe, un lien de réinitialisation a été envoyé.');
   }
  }catch(err){setError(err instanceof Error?err.message:'Connexion impossible.');}
  finally{setBusy(false);}
 }
 if(pending&&!recovery)return <SignupCode {...pending} onExit={created=>{
  setPending(null);
  if(created){switchMode('login');setMessage('Adresse confirmée. Connecte-toi pour continuer.');}
 }}/>;
 return <main className="auth-page"><div className="auth-story"><Brand/><span className="eyebrow">DE LA CHINE À MADAGASCAR</span><h1>Importation Chine–Madagascar.<br/><em>Une vision claire.</em></h1><p>Gère tes commandes sur Pinduoduo, Taobao, 1688, Alibaba et Xianyu. Suis les étapes de tes colis vers Madagascar, estime tes frais de transport et prépare ta prochaine vente.</p><div className="journey"><span>Chine</span><i/><span>Madagascar</span></div></div><section className="glass auth-box"><span className="eyebrow">TON ESPACE WOOSENSI</span><h2>{recovery?'Nouveau mot de passe':mode==='signup'?'Bienvenue à bord.':mode==='reset'?'Retrouver ton compte':'Content de te revoir.'}</h2><p className="subtext">{mode==='signup'?'Crée ton compte pour organiser tes colis.':'Tes colis et tes estimations, au même endroit.'}</p>{!supabase&&<Alert severity="info">Supabase n’est pas encore configuré. L’aperçu de démonstration est disponible ci-dessous.</Alert>}<form onSubmit={submit}>{!recovery&&<TextField label="Adresse e-mail" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>} {(recovery||mode!=='reset')&&<><TextField label="Mot de passe" type={showPassword ? "text" : "password"} autoComplete={mode==='login'&&!recovery?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)} slotProps={{htmlInput:{minLength:mode==="login"&&!recovery?undefined:8},input:{endAdornment:<InputAdornment position="end"><IconButton type="button" edge="end" aria-label={showPassword?"Masquer le mot de passe":"Afficher le mot de passe"} aria-pressed={showPassword} onMouseDown={e=>e.preventDefault()} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<VisibilityOffOutlined/>:<VisibilityOutlined/>}</IconButton></InputAdornment>}}} helperText={mode==='signup'||recovery?'8 caractères minimum':undefined}/>{(mode==='signup'||recovery)&&<div className={`password-meter strength-${strength}`} aria-live="polite"><div className="password-meter-head"><span>Sécurité du mot de passe</span><strong>{strengthLabel}</strong></div><LinearProgress variant="buffer" value={strength*20} valueBuffer={Math.min(100,strength*20+20)} aria-label={`Force du mot de passe : ${strengthLabel}`} aria-valuetext={strengthLabel}/><small>12 caractères ou plus avec majuscules, chiffres et symbole : excellent</small></div>}</>} {error&&<Alert severity="error">{error}</Alert>}{message&&<Alert severity="success">{message}</Alert>}<Button fullWidth variant="contained" type="submit" disabled={!supabase||busy||(mode==='signup'&&strength<2)||((mode==='signup'||recovery)&&password.length<8)}>{busy?'Un instant…':recovery?'Enregistrer le mot de passe':mode==='signup'?'Créer mon compte':mode==='reset'?'Recevoir le lien':'Se connecter'}</Button>{mode==='signup'&&<small><a href="/conditions" style={{color:'#8ae4e2'}}>Conditions d’utilisation</a> · <a href="/confidentialite" style={{color:'#8ae4e2'}}>Confidentialité</a></small>}</form>{!recovery&&<div className="auth-links"><Button onClick={()=>{switchMode(mode==='signup'?'login':'signup');}}>{mode==='signup'?'J’ai déjà un compte':'Créer un compte'}</Button><Button onClick={()=>{switchMode(mode==='reset'?'login':'reset');}}>{mode==='reset'?'Se connecter':'Mot de passe oublié ?'}</Button></div>}<div className="demo-entry"><Button color="secondary" onClick={onDemo}>Explorer la démonstration</Button><small>Données fictives · aucune connexion nécessaire</small></div><p className="auth-credit">Woosensi, créée par <strong>Waviloid Studio</strong> et développée par <strong>Mahay Tsy Resy</strong>.</p></section></main>;
}
