import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { todayKey } from './logic/date';
import { actions } from './state/store';
import { isInstalled, PREVIEW } from './utils/platform';
import { startUpdates } from './utils/updates';
import './index.css';

// Har 30 dagar passerat sedan sist fortsätter nästa omgång direkt.
actions.continueSeason(todayKey());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && !PREVIEW && 'serviceWorker' in navigator) {
  void startUpdates();
  // Ber webbläsaren att inte rensa uppgifterna när utrymmet tar slut.
  if (isInstalled()) void navigator.storage?.persist?.().catch(() => {});
}
