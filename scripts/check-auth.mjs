// Diagnostic en lecture seule : aucune clé ni donnée de compte n'est affichée.
import { loadEnv } from 'vite';
const env = loadEnv('development', process.cwd(), 'VITE_');
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Configuration Supabase manquante.');
const base = new URL(url);
if (base.protocol !== 'https:') throw new Error('URL Supabase HTTPS attendue.');
if (!base.hostname.endsWith('.supabase.co')) throw new Error('Ce diagnostic attend un projet hébergé sur supabase.co.');
const headers = { apikey: key };
try {
  const settings = await fetch(new URL('/auth/v1/settings', base), { headers, signal: AbortSignal.timeout(15000) });
  const data = await settings.json();
  console.log(JSON.stringify({
    check: 'Configuration publique Auth', status: settings.status,
    emailEnabled: data.external?.email,
    signupDisabled: data.disable_signup,
    emailAutoConfirm: data.mailer_autoconfirm,
  }));
  if (!settings.ok) process.exitCode = 1;
  for (const table of ['parcels', 'user_settings']) {
    const response = await fetch(new URL(`/rest/v1/${table}?select=user_id&limit=0`, base), { headers, signal: AbortSignal.timeout(15000) });
    const body = await response.json();
    console.log(JSON.stringify({check:`Accès sans connexion : ${table}`,status:response.status,code:body.code??null,denied:response.status===401||response.status===403}));
    if (response.ok || !['42501'].includes(body.code)) process.exitCode = 1;
  }
} catch {
  console.error('Diagnostic réseau impossible : connexion ou résolution DNS indisponible.');
  process.exitCode = 1;
}
