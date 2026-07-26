// Sync local .env + service account JSON to a Render web service.
// Usage:
//   set RENDER_API_KEY=rnd_...
//   set RENDER_SERVICE_ID=srv_...
//   node scripts/sync-render-env.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const apiKey = process.env.RENDER_API_KEY;
const serviceId = process.env.RENDER_SERVICE_ID;
if (!apiKey || !serviceId) {
  console.error('Set RENDER_API_KEY and RENDER_SERVICE_ID before running.');
  process.exit(1);
}

function required(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name} in .env`);
  return v;
}

let serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!serviceAccountJson) {
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || './firebase-service-account.json';
  const abs = path.isAbsolute(credPath) ? credPath : path.join(root, credPath);
  if (!fs.existsSync(abs)) {
    throw new Error('No FIREBASE_SERVICE_ACCOUNT_JSON or firebase-service-account.json found');
  }
  serviceAccountJson = fs.readFileSync(abs, 'utf8').replace(/\s+/g, ' ').trim();
}

const envVars = [
  { key: 'NODE_ENV', value: 'production' },
  { key: 'APP_URL', value: process.env.APP_URL || 'https://hidijobs.com' },
  { key: 'FRONTEND_URL', value: process.env.FRONTEND_URL || process.env.APP_URL || 'https://hidijobs.com' },
  { key: 'FROM_EMAIL', value: process.env.FROM_EMAIL || 'noreply@hidijobs.com' },
  { key: 'FROM_NAME', value: process.env.FROM_NAME || 'HIDI' },
  { key: 'ALLOW_SANDBOX_CHECKOUT', value: process.env.ALLOW_SANDBOX_CHECKOUT || 'false' },
  { key: 'VITE_PAYMENT_PROVIDER', value: process.env.VITE_PAYMENT_PROVIDER || 'stripe' },
  { key: 'ADMIN_EMAILS', value: required('ADMIN_EMAILS') },
  { key: 'GEMINI_API_KEY', value: required('GEMINI_API_KEY') },
  { key: 'FIREBASE_SERVICE_ACCOUNT_JSON', value: serviceAccountJson },
  { key: 'STRIPE_SECRET_KEY', value: required('STRIPE_SECRET_KEY') },
  { key: 'STRIPE_WEBHOOK_SECRET', value: required('STRIPE_WEBHOOK_SECRET') },
];

if (process.env.SENDGRID_API_KEY) {
  envVars.push({ key: 'SENDGRID_API_KEY', value: process.env.SENDGRID_API_KEY });
}
if (process.env.CALENDLY_PERSONAL_ACCESS_TOKEN) {
  envVars.push({ key: 'CALENDLY_PERSONAL_ACCESS_TOKEN', value: process.env.CALENDLY_PERSONAL_ACCESS_TOKEN });
}
if (process.env.CALENDLY_WEBHOOK_SIGNING_KEY) {
  envVars.push({ key: 'CALENDLY_WEBHOOK_SIGNING_KEY', value: process.env.CALENDLY_WEBHOOK_SIGNING_KEY });
}

const res = await fetch(`https://api.render.com/v1/services/${serviceId}/env-vars`, {
  method: 'PUT',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  body: JSON.stringify(envVars),
});

const text = await res.text();
if (!res.ok) {
  console.error('Render env update failed:', res.status, text.slice(0, 500));
  process.exit(1);
}

console.log('Updated env vars on Render:', envVars.map((e) => e.key).join(', '));
console.log('Trigger a manual deploy in the Render dashboard so the new env takes effect.');
