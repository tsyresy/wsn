import {useEffect, useRef, useState} from 'react';
import {Button, Dialog, IconButton} from '@mui/material';
import {AddPhotoAlternateOutlined, ArrowBackRounded, ArrowUpwardRounded, AutoAwesomeRounded, CloseRounded, LinkRounded, RestartAltRounded} from '@mui/icons-material';
import './chatbot.css';

const metrics = [
  ['poids_emballe_kg','Poids emballé','kg'],
  ['poids_volumetrique_kg','Poids volumétrique','kg'],
  ['volume_emballe_m3','Volume emballé','m³']
] as const;
const format = new Intl.NumberFormat('fr-FR',{maximumSignificantDigits:8});

async function prepare(file:File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 20*1024*1024) throw Error();
  const photo = await createImageBitmap(file);
  try {
    const scale = Math.min(1,1800/Math.max(photo.width,photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(photo.width*scale));
    canvas.height = Math.max(1,Math.round(photo.height*scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(photo,0,0,canvas.width,canvas.height);
    const jpeg = canvas.toDataURL('image/jpeg',0.88);
    return jpeg.length <= 4000000 ? jpeg : canvas.toDataURL('image/jpeg',0.65);
  } finally { photo.close(); }
}

export default function Chatbot({token,admin}:{token:string;admin:boolean}) {
  const [open,setOpen] = useState(false);
  return <>
    <button className="nav-item" title="Chatbot" onClick={()=>setOpen(true)}><AutoAwesomeRounded/>Chatbot</button>
    <Dialog fullScreen open={open} onClose={()=>setOpen(false)} aria-labelledby="bot-title">
      {open && <Estimator token={token} admin={admin} close={()=>setOpen(false)}/>}
    </Dialog>
  </>;
}

function Estimator({token,admin,close}:{token:string;admin:boolean;close:()=>void}) {
  const picker = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(()=>{panel.current?.focus();},[]);
  const [image,setImage] = useState('');
  const [link,setLink] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState('');
  const [result,setResult] = useState<Record<string,number>>();
  const controller = useRef<AbortController>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  function reset(){
    panel.current?.focus();
    setImage(''); setLink(''); setResult(undefined); setError('');
  }
  async function select(file?:File){
    if (!file || busy) return;
    setResult(undefined); setError(''); setImage(''); setBusy('Préparation…');
    try { setImage(await prepare(file)); }
    catch { setError('Choisis une image JPG, PNG ou WebP de 20 Mo maximum.'); }
    finally { setBusy(''); }
  }
  async function analyze(){
    if (!image || busy) return;
    setError(''); setResult(undefined); setBusy('Analyse en cours…');
    controller.current = new AbortController();
    try {
      const res = await fetch('/api/chatbot',{method:'POST',signal:controller.current.signal,
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({image,productUrl:link.trim()})});
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Analyse impossible.');
      else setResult(data);
    } catch { setError('Connexion interrompue. Réessaie dans un instant.'); }
    finally { setBusy(''); }
  }
  return <div className="ws-bot" ref={panel} tabIndex={-1} onPaste={e=>{
    const file=e.clipboardData.files[0];
    if(file){e.preventDefault();void select(file);}
  }}>
    <aside><b>woosensi<span>.</span></b>
      <Button startIcon={<ArrowBackRounded/>} onClick={close}>Tableau de bord</Button>
      <Button startIcon={<RestartAltRounded/>} disabled={!!busy} onClick={reset}>Nouvelle estimation</Button>
      <small>{admin?'Administrateur':'Abonnement Pro'}</small>
    </aside>
    <div className="bot-page">
      <div className="bot-top"><strong><AutoAwesomeRounded fontSize="small"/> Chatbot</strong>
        <IconButton onClick={close} aria-label="Retour au tableau de bord"><CloseRounded/></IconButton>
      </div>
      <div className="bot-center">
        <div className={'bot-orb'+(busy?' working':'')} aria-hidden="true"/>
        <h1 id="bot-title">Quel article veux-tu expédier&nbsp;?</h1>
        <p>Ajoute une photo ou colle une capture d’écran de l’article.</p>
        <form onSubmit={e=>{e.preventDefault();void analyze();}} onDragOver={e=>e.preventDefault()}
          onDrop={e=>{e.preventDefault();void select(e.dataTransfer.files[0]);}}>
          {image && <div className="bot-preview"><img src={image} alt="Article à analyser"/>
            <IconButton disabled={!!busy} aria-label="Retirer la photo" onClick={()=>{setImage('');setResult(undefined);setError('');}}><CloseRounded/></IconButton>
          </div>}
          <label><LinkRounded/><input type="url" aria-label="Lien de l’article" disabled={!!busy} value={link} maxLength={2048}
            placeholder="Lien de l’article (facultatif)" onChange={e=>{setLink(e.target.value);setResult(undefined);setError('');}}/></label>
          <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
            void select(e.target.files?.[0]); e.target.value='';
          }}/>
          <div className="bot-actions">
            <Button disabled={!!busy} onClick={()=>picker.current?.click()} startIcon={<AddPhotoAlternateOutlined/>}>{image?'Changer':'Ajouter une photo'}</Button>
            <Button type="submit" variant="contained" disabled={!image||!!busy} endIcon={<ArrowUpwardRounded/>}>{busy||'Analyser'}</Button>
          </div>
        </form>
        {error && <p role="alert">{error}</p>}
        <div className="bot-metrics" aria-live="polite">
          {metrics.map(([key,title,unit])=><div key={key}>{title}<strong>{result?format.format(result[key]):'—'} {unit}</strong></div>)}
        </div>
        {result && <Button onClick={reset} startIcon={<RestartAltRounded/>}>Nouvelle estimation</Button>}
        <small>Estimation indicative pour la paire ou le lot complet. Photo et lien transmis à DeepSeek. Masque tes données personnelles.</small>
      </div>
    </div>
  </div>;
}
