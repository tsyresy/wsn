import { useState } from 'react';
import { Alert, Button, TextField } from '@mui/material';
import { departureRule, journeyInput, journeyTime, trackingNumber, validateParcel, type JourneyStep, type Parcel, type Settings } from './domain';

const prompts: Partial<Record<Parcel['status'], string>> = {
  'En livraison en Chine': 'Vérifie que le fournisseur a expédié le colis et indique son numéro de tracking.',
  'À l’entrepôt': 'Vérifie que le colis est bien arrivé à l’entrepôt chinois.',
  'Vers Madagascar': 'Vérifie que le colis a quitté l’entrepôt en direction de Madagascar.',
  'Arrivé à Madagascar': 'Confirme l’arrivée et indique le code de retrait si le transitaire te l’a déjà communiqué.',
  'Récupéré': 'Vérifie le code fourni par le transitaire et confirme uniquement après le retrait du colis.',
};

export default function JourneyConfirmation({p, step, settings, onSave, onCancel, due}: {
  p: Parcel; step: JourneyStep; settings: Settings;
  onSave: (p: Parcel) => Promise<void>; onCancel?: () => void; due: boolean;
}) {
  const [pickupCode,setPickupCode] = useState(p.pickupCode ?? '');
  const pickup = step.status === 'Récupéré';
  const showCode = pickup || step.status === 'Arrivé à Madagascar';
  const [tracking, setTracking] = useState(trackingNumber(p));
  const mode = settings.modes.find(m=>m.id===p.modeId)!;
  const flightDue = due && step.status==='Vers Madagascar' && mode.unit==='kg' && !p.departedAt;
  const [date, setDate] = useState(flightDue ? '' : journeyTime(step.at) > Date.now() ? journeyInput() : step.at);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const requiresTracking = step.status === 'En livraison en Chine';
  const dateField = ({
    'À l’entrepôt': 'warehouseAt',
    'Vers Madagascar': 'departedAt',
    'Arrivé à Madagascar': 'receivedAt',
  } as const)[step.status as 'À l’entrepôt' | 'Vers Madagascar' | 'Arrivé à Madagascar'];

  async function confirm() {
    const next = {...p, status:step.status};
    if (pickup && !pickupCode.trim()) {
      setError('Renseigne le code de retrait fourni par le transitaire.');
      return;
    }
    if (showCode) next.pickupCode = pickupCode.trim();
    if (requiresTracking) {
      if (!tracking.trim()) {
        setError('Renseigne le numéro de tracking.');
        return;
      }
      next.tracking = tracking.trim();
    }
    if (dateField && !date) {
      setError('Renseigne la date et l’heure réelles de cette étape.');
      return;
    }
    if (dateField) next[dateField] = date;
    const issue = validateParcel(next, settings);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="journey-confirmation">
    <Alert severity={due ? 'warning' : 'info'}>
      <strong>{due ? 'Étape à vérifier' : 'Confirmer une étape'} · {step.status}</strong>
      <div>{prompts[step.status]}</div>
      {step.status==='À l’entrepôt' && <div>{departureRule(mode)}</div>}
    </Alert>
    {requiresTracking && <TextField required label="Numéro de tracking" value={tracking} onChange={e=>setTracking(e.target.value)} disabled={busy}/>}
    {dateField && <TextField required label="Date et heure réelles (GMT+3)" type="datetime-local" value={date} disabled={busy} onChange={e=>setDate(e.target.value)} slotProps={{inputLabel:{shrink:true},htmlInput:{max:journeyInput()}}}/>}
    {showCode && <TextField label="Code de retrait" required={pickup} autoComplete="off"
      value={pickupCode} disabled={busy} onChange={e=>setPickupCode(e.target.value)}
      helperText={pickup?'Le retrait confirmé arrête les rappels.':'Tu pourras aussi le saisir au moment du retrait.'}/>}
    {error && <Alert severity="error">{error}</Alert>}
    <div className="journey-actions">
      {onCancel && <Button disabled={busy} onClick={onCancel}>Annuler</Button>}
      <Button variant="contained" disabled={busy} onClick={confirm}>{busy ? 'Enregistrement…' : 'Confirmer et enregistrer'}</Button>
    </div>
  </section>;
}
