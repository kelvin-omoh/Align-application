import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';

// Capture the browser's install prompt as early as possible (before React mounts)
// so the "Install App" button works instantly on Chrome, Edge, Samsung Internet, Opera, etc.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as Window & { __alignInstallPrompt?: Event }).__alignInstallPrompt = e;
  window.dispatchEvent(new Event('align-install-ready'));
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register PWA Service Worker for full offline app shell & instant repeat loads
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Unable to register the ALIGN service worker:', error);
    });
  });
}
