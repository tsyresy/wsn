export const DEFAULT_MODES = [
  { id: 'sea', name: 'Bateau 1', unit: 'm³', rate: 1843000, minDays: 40, days: 60 },
  { id: 'sea-small', name: 'Bateau 2 · moins de 0,25 m³', unit: 'm³', rate: 2085500, minDays: 40, days: 60 },
  { id: 'air', name: 'Air', unit: 'kg', rate: 77000, minDays: 7, days: 10 },
  { id: 'air-sensitive', name: 'Air sensible & cosmétique', unit: 'kg', rate: 85000, minDays: 12, days: 15 },
  { id: 'air-express', name: 'Air express', unit: 'kg', rate: 87500, minDays: 3, days: 7 },
  { id: 'air-battery', name: 'Air batterie', unit: 'kg', rate: 130000, minDays: 12, days: 15 },
] as const;
export type Mode = {id: string; name: string; unit: string; rate: number; minDays?: number; days: number};

// Les paramètres historiques contiennent seulement le délai maximal "days".
export function minimumDays(mode: Mode) {
  const standard = DEFAULT_MODES.find(m => m.id === mode.id);
  return mode.minDays ?? Math.min(standard?.minDays ?? mode.days, mode.days);
}
export function averageDays(mode: Mode) {
  return (minimumDays(mode) + mode.days) / 2;
}
export function transitLabel(mode: Mode) {
  const min = minimumDays(mode);
  return min === mode.days ? `${min} jour${min===1?'':'s'}` : `${min} à ${mode.days} jours`;
}
export type Settings = { emailNotifications?: boolean; exchangeRate: number; profitPercent: number; bufferPercent: number; modes: Mode[] };
export const DEFAULT_SETTINGS: Settings = {exchangeRate: 750, profitPercent: 50, bufferPercent: 0.2, modes: DEFAULT_MODES.map(m => ({...m}))};
export const STATUSES = ['À acheter', 'Payé', 'En livraison en Chine', 'À l’entrepôt', 'Vers Madagascar', 'Arrivé à Madagascar', 'Récupéré'] as const;
export type Parcel = {
  id: string; name: string; details: string; supplier: string; orderReference?: string; pickupCode?: string; tracking: string; internationalTracking: string;
  status: typeof STATUSES[number]; purpose: 'stock' | 'client'; customer: string; priceRmb: number;
  exchangeRate: number; chinaFees: number; otherFees: number; modeId: string; measure: number | null;
  paidAt: string; warehouseAt: string; departedAt: string; receivedAt: string;
  salePrice: number | null; sold: boolean; createdAt: string;
};
export const money = (n: number | null) => n === null ? 'À compléter' : `${new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 0}).format(n)} Ar`;
const HOUR = 3600000;
const MADAGASCAR_OFFSET = 3 * HOUR;
// Dates sans heure (anciens colis) : minuit à Madagascar.
export function journeyTime(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(date)) return NaN;
  const local = date.length === 10 ? `${date}T00:00` : date;
  const time = Date.parse(`${local}+03:00`);
  return Number.isFinite(time) && journeyInput(time) === local ? time : NaN;
}
export function journeyInput(time = Date.now()): string {
  return new Date(time + MADAGASCAR_OFFSET).toISOString().slice(0, 16);
}
export function dateLabel(date: string | null): string {
  if (!date || !Number.isFinite(journeyTime(date))) return 'À renseigner';
  return new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short', year:'numeric', timeZone:'Indian/Antananarivo'}).format(journeyTime(date));
}
export function journeyDateLabel(date: string): string {
  return date.includes('T') ? `${dateLabel(date)} · ${date.slice(11,16)}` : dateLabel(date);
}
export function arrivalDate(departure: string, days: number): string | null {
  const time = journeyTime(departure);
  return Number.isFinite(time) ? journeyInput(time + days * 24 * HOUR).slice(0,10) : null;
}

export const trackingNumber = (p: Parcel) => p.tracking || p.internationalTracking || '';

const DAY = 24 * HOUR;
const CHINA_OFFSET = 8 * HOUR;
// Numéros de jour UTC : dimanche = 0. Chaque limite est à midi en Chine.
const expressCutoffs = [
  {weekday: 6, daysToDeparture: 2}, // samedi → lundi
  {weekday: 3, daysToDeparture: 1}, // mercredi → jeudi
];
const airCutoffs = [{weekday: 4, daysToDeparture: 1}]; // jeudi → vendredi

export function departureRule(mode: Mode) {
  if (mode.unit === 'm³') return 'Départ estimé 48 h après réception à l’entrepôt.';
  const schedule = mode.id === 'air-express'
    ? 'Départ lundi pour une réception avant samedi midi, ou jeudi pour une réception avant mercredi midi.'
    : 'Départ vendredi pour une réception avant jeudi midi.';
  return schedule + ' Midi en Chine correspond à 7 h à Madagascar.';
}

export function estimatedDeparture(warehouse: number, mode: Mode): number {
  if (!Number.isFinite(warehouse)) return NaN;
  if (mode.unit === 'm³') return warehouse + 2 * DAY;
  const cutoffs = mode.id === 'air-express' ? expressCutoffs : airCutoffs;
  // Calcul calendaire en Chine indépendant du fuseau horaire du navigateur.
  const local = warehouse + CHINA_OFFSET;
  const midnight = Math.floor(local / DAY) * DAY;
  const weekday = new Date(local).getUTCDay();
  return Math.min(...cutoffs.map(cutoff => {
    let offset = (cutoff.weekday - weekday + 7) % 7;
    if (offset === 0 && local >= midnight + 12 * HOUR) offset = 7;
    // Seul le jour de vol est connu. Le rappel commence ce jour en GMT+3.
    return midnight + (offset + cutoff.daysToDeparture) * DAY - MADAGASCAR_OFFSET;
  }));
}

export type JourneyStep = {status: Parcel['status']; at: string};

// Le statut enregistré représente la dernière étape vérifiée par l'utilisateur.
// Le statut affiché avance avec le calendrier, même après une absence prolongée.
export function parcelJourney(p: Parcel, mode: Mode, now = Date.now()) {
  const days = averageDays(mode);
  const confirmed = STATUSES.indexOf(p.status);
  const paid = journeyTime(p.paidAt);
  const warehouse = Number.isFinite(journeyTime(p.warehouseAt))
    ? journeyTime(p.warehouseAt) : paid + 60 * HOUR;
  const departure = Number.isFinite(journeyTime(p.departedAt))
    ? journeyTime(p.departedAt) : estimatedDeparture(warehouse, mode);
  const schedule = [paid + 24 * HOUR, warehouse, departure];
  const steps: JourneyStep[] = [];
  let status = p.status;
  if (confirmed >= 1) {
    schedule.forEach((time, index) => {
      if (index + 2 > confirmed && Number.isFinite(time) && time <= now) {
        status = STATUSES[index + 2];
        steps.push({status, at: journeyInput(time)});
      }
    });
  }
  const departureAt = confirmed >= 1 && Number.isFinite(departure) ? journeyInput(departure) : null;
  const arrival = departureAt ? arrivalDate(departureAt, days) : null;
  const arrivalMax = departureAt ? arrivalDate(departureAt, mode.days) : null;
  const arrivalDue = status === 'Vers Madagascar' && arrival !== null && arrival <= journeyInput(now).slice(0,10);
  if (arrivalDue) steps.push({status:'Arrivé à Madagascar', at:journeyInput(departure + days * 24 * HOUR)});
  return {status, pending:steps[0] ?? null, pendingSteps:steps, departureAt, arrival, arrivalMax, arrivalDue};
}
export function arrivalRange({arrival,arrivalMax}:ReturnType<typeof parcelJourney>) {
  if (!arrival || !arrivalMax) return '';
  return arrival === arrivalMax ? dateLabel(arrival) : `${dateLabel(arrival)} jusqu’au ${dateLabel(arrivalMax)}`;
}

export const volumeFromCm = (l: number, w: number, h: number) => l * w * h / 1000000;
export const toKg = (weight: number, unit: string) => unit === 'g' ? weight / 1000 : weight;
export function calculate(parcel: Parcel, settings: Settings, now = Date.now()) {
  const mode = settings.modes.find(m => m.id === parcel.modeId)!;
  const purchase = parcel.priceRmb * parcel.exchangeRate;
  const transport = parcel.measure === null ? null : parcel.measure * mode.rate;
  const buffer = transport === null ? null : transport * settings.bufferPercent / 100;
  const total = transport === null || buffer === null ? null : purchase + transport + buffer + parcel.chinaFees + parcel.otherFees;
  const suggested = total === null ? null : Math.ceil(total * (1 + Math.max(50, settings.profitPercent) / 100));
  const profit = total === null || parcel.salePrice === null ? null : parcel.salePrice - total;
  const journey = parcelJourney(parcel, mode, now);
  return {purchase, transport, buffer, total, suggested, profit, arrival: journey.arrival, journey, mode};
}
export function newParcel(settings: Settings): Parcel {
  return {id: crypto.randomUUID(), name:'', details:'', supplier:'', orderReference:'', tracking:'', internationalTracking:'', status:'À acheter', purpose:'stock', customer:'', priceRmb:0, exchangeRate:settings.exchangeRate, chinaFees:0, otherFees:0, modeId:'sea-small', measure:null, paidAt:'', warehouseAt:'', departedAt:'', receivedAt:'', salePrice:null, sold:false, createdAt:new Date().toISOString()};
}
export function validateParcel(p: Parcel, s: Settings): string | null {
  if (!p.name.trim()) return 'Donne un nom à ce colis.';
  if (![p.priceRmb,p.chinaFees,p.otherFees].every(n => Number.isFinite(n) && n >= 0) || !Number.isFinite(p.exchangeRate) || p.exchangeRate <= 0) return 'Vérifie les montants et le taux de change.';
  if (p.measure !== null && (!Number.isFinite(p.measure) || p.measure <= 0)) return 'Le poids ou le volume doit être supérieur à zéro.';
  if (p.salePrice !== null && (!Number.isFinite(p.salePrice) || p.salePrice < 0)) return 'Le prix de revente doit être positif ou nul.';
  if (!s.modes.some(m => m.id === p.modeId)) return 'Choisis un mode de transport.';
  if (p.modeId === 'sea-small' && p.measure !== null && p.measure >= 0.25) return 'Bateau 2 est réservé aux volumes inférieurs à 0,25 m³. Choisis Bateau 1.';
  if (STATUSES.indexOf(p.status) >= 1 && !p.paidAt) return 'Renseigne la date de paiement.';
  if (STATUSES.indexOf(p.status) >= 3 && !p.warehouseAt) return 'Renseigne la date d’arrivée à l’entrepôt.';
  if (STATUSES.indexOf(p.status) >= 4 && !p.departedAt) return 'Renseigne la date de départ vers Madagascar.';
  if (STATUSES.indexOf(p.status) >= 5 && !p.receivedAt) return 'Renseigne la date d’arrivée réelle à Madagascar.';
  const dates = [p.paidAt,p.warehouseAt,p.departedAt,p.receivedAt].filter(Boolean).map(journeyTime);
  if (dates.some(d => !Number.isFinite(d))) return 'Vérifie les dates.';
  if (dates.some((d,i) => i > 0 && d < dates[i-1])) return 'Les dates doivent suivre l’ordre du trajet.';
  if (dates.some(d => d > Date.now())) return 'Les dates du trajet ne peuvent pas être dans le futur.';
  if (p.sold && p.salePrice === null) return 'Indique le prix de vente du colis vendu.';
  return null;
}
