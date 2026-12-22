import {parcelFacts} from './parcelFacts';
import { useState } from 'react';
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { departureRule, arrivalRange, calculate, averageDays, transitLabel, dateLabel, journeyInput, money, STATUSES, trackingNumber, type Parcel, type Settings } from './domain';
import StatusBadge from './StatusBadge';
import JourneyTrack from './JourneyTrack';
import JourneyConfirmation from './JourneyConfirmation';

export default function ParcelDetail({p, settings, now, onClose, onEdit, onDelete, onConfirm}: {
  p: Parcel; settings: Settings; now: number; onClose: () => void;
  onEdit: () => void; onDelete: () => Promise<void>; onConfirm: (p: Parcel) => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [manualStep, setManualStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const c = calculate(p, settings, now);
  const journey = c.journey;
  const confirmedIndex = STATUSES.indexOf(p.status);
  const currentIndex = STATUSES.indexOf(journey.status);
  const tracking = trackingNumber(p);
  const nextStatus = confirmedIndex >= 1 ? STATUSES[confirmedIndex + 1] : undefined;
  const action = journey.pending ?? (manualStep && nextStatus ? {status:nextStatus, at:journeyInput()} : null);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setError('Copie indisponible. Sélectionne le numéro pour le copier.');
    }
  }
  async function confirmStep(next: Parcel) {
    setBusy(true);
    try {
      await onConfirm(next);
      setManualStep(false);
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open onClose={busy ? undefined : onClose} maxWidth="md" fullWidth>
    <DialogTitle>{p.name}<div className="subtext">{p.details || 'Détails du colis'}</div></DialogTitle>
    <DialogContent>
      <div className="detail-chips">
        <StatusBadge status={journey.status} mode={c.mode}/>
        {journey.status !== p.status && <Chip variant="outlined" size="small" label="À confirmer" color="warning"/>}
        <Chip variant="outlined" label={p.purpose==='stock' ? 'Mon stock' : `Client : ${p.customer || 'non renseigné'}`}/>
        {p.sold && <Chip color="success" label="Vendu"/>}
      </div>
      <div className="detail-metrics">
        <div><span>Total dépensé{p.status==='À acheter' ? ' (coût prévisionnel)' : ''}</span><strong>{money(c.total)}</strong></div>
        <div><span>Revente suggérée</span><strong>{money(c.suggested)}</strong></div>
        <div><span>{p.receivedAt?'Arrivée réelle':c.arrival?'Arrivée estimée à partir du':'Délai après départ'}</span>
          <strong>{p.receivedAt ? dateLabel(p.receivedAt) : c.arrival ? arrivalRange(c.journey) : transitLabel(c.mode)}</strong></div>
      </div>
      <p className="subtext">Estimation indicative comprenant +{settings.bufferPercent} % sur le transport. {c.mode.name} · {p.measure ?? '—'} {c.mode.unit} · {transitLabel(c.mode)} après le départ (moyenne de {averageDays(c.mode).toLocaleString('fr-FR')} j).</p>
      {!p.departedAt && <p className="subtext">{departureRule(c.mode)}</p>}
      <JourneyTrack status={journey.status} confirmedStatus={p.status} mode={c.mode}/>
      {journey.arrivalDue && <Alert severity="warning" sx={{mb:2}}>Arrivée estimée à partir du {arrivalRange(c.journey)}. Vérifie la réception auprès du transitaire.</Alert>}
      {action ? <JourneyConfirmation key={`${p.id}-${action.status}`} p={p} step={action} settings={settings} due={!!journey.pending} onSave={confirmStep} onCancel={journey.pending ? undefined : ()=>setManualStep(false)}/>
        : nextStatus && <Button variant="outlined" sx={{mb:2}} onClick={()=>setManualStep(true)}>Confirmer l’étape suivante</Button>}
      {journey.status !== p.status && <p className="subtext">Dernière étape confirmée · {p.status}. Les étapes estimées restent à vérifier.</p>}
      <div className="tracking-box">
        <h3>Référence de commande</h3>
        <p className="tracking-number">{p.orderReference || 'Référence à renseigner'}</p>
        {p.orderReference && <Button onClick={()=>copy(p.orderReference!)}>{copied===p.orderReference ? 'Copié' : 'Copier la référence'}</Button>}
        {confirmedIndex >= 2 || currentIndex >= 2 ? <>
          <h3>Numéro de tracking</h3>
          <p className="tracking-number">{tracking || 'Numéro à renseigner'}</p>
          <div className="tracking-actions">
            <Button disabled={!tracking} onClick={()=>copy(tracking)}>{copied===tracking && tracking ? 'Copié' : 'Copier le numéro'}</Button>
            <Button component="a" href="https://www.aftership.com/track" target="_blank" rel="noopener noreferrer" color="secondary">AfterShip</Button>
            <Button component="a" href="https://importation-express.com/" target="_blank" rel="noopener noreferrer" color="secondary">Transitaire</Button>
          </div>
        </> : null}
      </div>
      <p className="subtext">Les statuts prévisionnels sont calculés en GMT+3. Vérifie chaque étape avant de la confirmer.</p>
      <dl className="detail-list">
        {parcelFacts(p,c).map(([label,value])=>
          <div key={label} className={label==='Transport + surplus'?'transport-cost':undefined}>
            <dt>{label}</dt><dd>{label==='Arrivée estimée à partir du'?<strong>{value}</strong>:value}</dd>
          </div>)}
        {confirmedIndex>=5&&<div className="transport-cost"><dt>Code de retrait</dt>
          <dd style={{overflowWrap:'anywhere'}}>{p.pickupCode||'Non renseigné'}</dd></div>}
      </dl>
      {error && <Alert severity="error">{error}</Alert>}
      {confirmDelete && <Alert severity="warning">Supprimer définitivement « {p.name} » ? Cette action effacera ce colis.</Alert>}
    </DialogContent>
    <DialogActions>
      <Button color="error" disabled={busy} onClick={async()=>{
        if (!confirmDelete) {setConfirmDelete(true);return;}
        setBusy(true);
        try {await onDelete();} catch (err) {setError(err instanceof Error ? err.message : 'Suppression impossible.');} finally {setBusy(false);}
      }}>{confirmDelete ? 'Confirmer la suppression' : 'Supprimer'}</Button>
      <Button onClick={()=>confirmDelete ? setConfirmDelete(false) : onClose()} disabled={busy}>{confirmDelete ? 'Annuler' : 'Fermer'}</Button>
      <Button variant="contained" onClick={onEdit} disabled={busy}>Modifier le colis</Button>
    </DialogActions>
  </Dialog>;
}
