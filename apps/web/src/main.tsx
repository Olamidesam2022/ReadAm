import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ToastProvider } from './components/Toast';
import { wakeServer } from './lib/serverWake';
import { watchInstall } from './pwa/install';

watchInstall();
// Start waking the API while the reader is still choosing a file.
wakeServer();

// There is no service worker in dev. Remove one left behind by a production build on the same address.
if (import.meta.env.DEV) {
  void navigator.serviceWorker?.getRegistrations().then((all) => all.forEach((registration) => void registration.unregister()));
}

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

createRoot(container).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
