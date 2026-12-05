// =============================================================
// config.js – Supabase-forbindelse
// Skift SUPABASE_ANON ud med din rigtige anon-nøgle fra:
// Supabase Dashboard → Settings → API → Project API keys
// =============================================================

const SUPABASE_URL  = 'https://qmdqzdatlanyhewjwpzc.supabase.co';
const SUPABASE_ANON = 'sb_publishable_NHtkIMzpXk02rZA31usaPQ_mmHoAa0q';

// Eksporter så andre JS-filer kan importere
// (bruges som global når vi kører uden build-trin)

// Enable only after the Edge Function and sender have been configured.
const GPS_EMAIL_ACCESS_ENABLED = false;
