import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.tsx';
import { AuthProvider } from './hooks/useAuth.tsx';
import { initSentry } from './lib/sentry';
import './index.css';

initSentry();

function SentryFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F9FA]">
      <p className="text-sm text-gray-700">Something went wrong. Refresh and try again.</p>
    </div>
  );
}

// Intercept and handle sandbox storage quota / IndexedDB browser restrictions & Firestore offline warnings gracefully
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.message || String(event.reason || '');
    if (
      reason.includes('IndexedDB') ||
      reason.includes('QuotaExceededError') ||
      reason.includes('backing store') ||
      reason.includes('update time that is in the future') ||
      reason.includes('AbortError') ||
      reason.includes('Could not reach Cloud Firestore') ||
      reason.includes('unavailable') ||
      reason.includes('FirebaseError')
    ) {
      console.warn('[Storage / Persistence / Network Rejection Handled]:', reason);
      event.preventDefault();
    }
  });

  window.addEventListener('error', (event) => {
    const msg = event.message || '';
    if (
      msg.includes('IndexedDB') ||
      msg.includes('QuotaExceededError') ||
      msg.includes('backing store') ||
      msg.includes('update time that is in the future') ||
      msg.includes('Could not reach Cloud Firestore') ||
      msg.includes('unavailable') ||
      msg.includes('FirebaseError')
    ) {
      console.warn('[Storage / Persistence / Network Error Handled]:', msg);
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<SentryFallback />}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);

// Installable web app + offline shell (production only)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[HIDI PWA] Service worker registration skipped:', err);
    });
  });
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });
}

