import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LanguageProvider } from './utils/i18n';

declare const __MESA_BUILD_ID__: string | undefined;
const CURRENT_BUILD_ID = typeof __MESA_BUILD_ID__ === 'string' ? __MESA_BUILD_ID__ : 'dev';

// Global fallback: swap any broken/blocked remote image with a local placeholder
// so a failed Unsplash (or other remote) request never leaves an empty slot.
document.addEventListener(
  'error',
  (event) => {
    const target = event.target as HTMLElement | null;
    if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
      target.dataset.fallbackApplied = 'true';
      (target as HTMLImageElement).src = '/icons/icon-512.png';
    }
  },
  true
);

// Pulisce una tantum eventuali vecchi database IndexedDB di Firestore (enableIndexedDbPersistence deprecato)
// che causavano ritardi e differenze tra schede o dispositivi.
if (typeof window !== 'undefined' && 'indexedDB' in window) {
  try {
    const CLEANUP_FLAG = 'mesa_firestore_idb_cleaned_v1';
    if (!localStorage.getItem(CLEANUP_FLAG) && typeof indexedDB.databases === 'function') {
      localStorage.setItem(CLEANUP_FLAG, '1');
      void indexedDB.databases().then((dbs) => {
        dbs.forEach((info) => {
          if (info?.name && info.name.startsWith('firestore/')) {
            try {
              indexedDB.deleteDatabase(info.name);
            } catch {
              // Ignora se bloccato
            }
          }
        });
      }).catch(() => {});
    }
  } catch {
    // Ignora in navigazione privata ristretta
  }
}

// Controllo automatico nuova pubblicazione (su produzione, non su localhost dev):
// appena esce un nuovo deploy su Firebase Hosting ricarica subito la versione aggiornata senza ritardi.
const checkRemoteBuildVersion = async () => {
  if (typeof window === 'undefined' || CURRENT_BUILD_ID === 'dev') return;
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') return;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: string };
    const remoteId = (data?.buildId || '').trim();
    if (!remoteId || remoteId === CURRENT_BUILD_ID) return;

    // Evita loop infiniti: ricarica una sola volta per ciascun nuovo buildId
    const lastReloadedFor = sessionStorage.getItem('mesa_reloaded_for_build');
    if (lastReloadedFor === remoteId) return;
    sessionStorage.setItem('mesa_reloaded_for_build', remoteId);

    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    window.location.reload();
  } catch {
    // Ignora in assenza temporanea di rete
  }
};

// Register minimal PWA Service Worker with immediate update check so mobile browsers never get stuck on old cached versions
if (typeof window !== 'undefined') {
  let hasReloadedForSw = false;
  const hadControllerAtBoot = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerAtBoot || hasReloadedForSw) return;
      hasReloadedForSw = true;
      window.location.reload();
    });
  }

  window.addEventListener('load', () => {
    void checkRemoteBuildVersion();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          void reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              void reg.update().catch(() => {});
              void checkRemoteBuildVersion();
            }
          });
        })
        .catch(() => {});
    }

    window.addEventListener('focus', () => {
      void checkRemoteBuildVersion();
    });

    window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkRemoteBuildVersion();
      }
    }, 45000);
  });
}

// Intercetta errori di caricamento moduli Vite (tipici su mobile quando arriva un nuovo deploy mentre l'app è aperta)
const recoverFromModuleLoadError = async () => {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const lastReload = Number(sessionStorage.getItem('mesa_chunk_reload_at') || '0');
    if (lastReload && now - lastReload < 15000) return;
    sessionStorage.setItem('mesa_chunk_reload_at', String(now));
  } catch {
    // Ignora errori sessionStorage in browser restrittivi
  }
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {
    // Ignora errori pulizia cache
  }
  window.location.reload();
};

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void recoverFromModuleLoadError();
  });
}

const isChunkOrModuleError = (error?: Error | null) => {
  const msg = `${error?.name || ''} ${error?.message || ''}`.toLowerCase();
  return (
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk') ||
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('mime type')
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage?: string;
  errorWhere?: string;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: undefined, errorWhere: undefined };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const rawMsg = `${error?.name || 'Error'}: ${error?.message || 'Errore sconosciuto'}`;
    return { hasError: true, errorMessage: rawMsg.slice(0, 260) };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('MESA UI ErrorBoundary:', error, info);
    const firstStackLine = (info?.componentStack || '')
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.length > 0);
    if (firstStackLine) {
      this.setState({ errorWhere: firstStackLine.slice(0, 140) });
    }
    if (isChunkOrModuleError(error)) {
      void recoverFromModuleLoadError();
    }
  }

  handleHardReset = async () => {
    try {
      // Pulisce eventuali cache locali corrotte senza toccare i dati su Firebase
      try {
        localStorage.removeItem('mesa_nav_state_v1');
        localStorage.removeItem('mesa_live_chefs_cache_v1');
        localStorage.removeItem('mesa_live_chefs_cache');
        localStorage.removeItem('mesa_current_user');
        sessionStorage.clear();
      } catch {
        // Ignora errori storage
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
      }
    } catch {
      // Ignora errori pulizia
    }
    window.location.replace(`/?reset=${Date.now()}`);
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6 text-center font-sans">
          <div className="max-w-md w-full bg-gray-50 border border-gray-200 rounded-3xl p-8 space-y-4 shadow-lg">
            <h1 className="text-2xl font-black text-orange-600">Aggiornamento in corso</h1>
            <p className="text-sm text-gray-600 font-medium">
              Si è verificato un imprevisto durante il caricamento dell&apos;applicazione. Premi &quot;Svuota cache e riprova&quot; per ripristinare MESA.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-orange-600 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
              >
                Ricarica MESA
              </button>
              <button
                type="button"
                onClick={() => void this.handleHardReset()}
                className="px-5 py-3 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 rounded-2xl text-xs font-black uppercase tracking-widest transition-all"
              >
                Svuota cache e riprova
              </button>
            </div>
            {(this.state.errorMessage || this.state.errorWhere) && (
              <div className="mt-3 p-3 bg-white border border-gray-200 rounded-2xl text-left text-[11px] font-mono text-gray-600 break-words space-y-1">
                <p className="font-bold text-gray-800 uppercase text-[10px] tracking-wider">Dettaglio tecnico</p>
                {this.state.errorMessage && <p>{this.state.errorMessage}</p>}
                {this.state.errorWhere && <p className="text-gray-400">{this.state.errorWhere}</p>}
              </div>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
