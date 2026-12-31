import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Crash } from './components/Crash';
import { hasMoved, HOME, OLD_ADDRESS } from './config/address';
import { inviteLink } from './config/invitation';
import { getData } from './state/store';
import { newDay } from './sync/round';
import { isInstalled, PREVIEW } from './utils/platform';
import { startUpdates } from './utils/updates';
import './index.css';

// Har 30 dagar passerat sedan sist fortsätter nästa omgång direkt. Är gruppens dag 1 här nollställs provperioden.
newDay();

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Crash><App /></Crash>
    </StrictMode>,
  );

  if (import.meta.env.PROD && !PREVIEW && 'serviceWorker' in navigator) {
    void startUpdates();
    // Ber webbläsaren att inte rensa uppgifterna när utrymmet tar slut.
    if (isInstalled()) void navigator.storage?.persist?.().catch(() => {});
  }
}

// Startsidan ligger färdig i index.html och behöver inte appen. De gamla länkarna skickades som inbjudningar.
// En gammal länk leder direkt till den nya adressen. Den som har appen eller ett konto här får se hur man byter, se components/Moved.tsx.
if (document.documentElement.dataset.entry === 'start') { /* Appen startar inte. */ }
else if (OLD_ADDRESS && !isInstalled() && !getData().account) void hasMoved().then((moved) => (moved ? location.replace(inviteLink(HOME)) : start()));
else start();
