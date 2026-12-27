import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { getMessaging, getToken, deleteToken, isSupported, onMessage, Messaging } from 'firebase/messaging';
import { app, auth, db, isFirebaseConfigured } from '../firebase';
import { AppUser } from '../types';

const LOCAL_TOKEN_STORAGE_KEY = 'mesa_fcm_push_token_v1';
const LOCAL_TOKEN_DOC_ID_KEY = 'mesa_fcm_push_doc_id_v1';
// Chiave pubblica Web Push (VAPID) del progetto Firebase MESA Italia (mesa-app-59376)
const DEFAULT_MESA_VAPID_KEY =
  'BFESqAcuoAESmTKDGzEBhXJYL2aV5p04ail21lxyzDNrPXLFsvGH486Hs8_2_fOUMmQiG7K6x2RmCbh7-eTckLk';

export interface PushSupportInfo {
  supported: boolean;
  isIosSafariNotStandalone: boolean;
  permission: NotificationPermission | 'unsupported';
  hasSavedToken: boolean;
}

export interface EnablePushResult {
  ok: boolean;
  status: 'enabled' | 'missing_vapid' | 'permission_denied' | 'ios_install_required' | 'unsupported' | 'error';
  message: string;
  token?: string;
}

const detectDeviceLabel = (): string => {
  if (typeof navigator === 'undefined') return 'Dispositivo sconosciuto';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'PC Windows';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Browser Web';
};

export const isIosDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

export const isStandalonePwa = (): boolean => {
  if (typeof window === 'undefined') return false;
  const mediaMatch = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return Boolean(mediaMatch || iosStandalone);
};

export const getSavedLocalPushToken = (): string => {
  try {
    return localStorage.getItem(LOCAL_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const getPushSupportInfo = (): PushSupportInfo => {
  if (typeof window === 'undefined') {
    return { supported: false, isIosSafariNotStandalone: false, permission: 'unsupported', hasSavedToken: false };
  }
  const hasNotification = typeof Notification !== 'undefined';
  const hasSw = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const iosNotStandalone = isIosDevice() && !isStandalonePwa();

  return {
    supported: hasNotification && hasSw && hasPushManager,
    isIosSafariNotStandalone: iosNotStandalone,
    permission: hasNotification ? Notification.permission : 'unsupported',
    hasSavedToken: Boolean(getSavedLocalPushToken()),
  };
};

const hashTokenToDocId = (token: string): string => {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = token.slice(-10).replace(/[^a-zA-Z0-9]/g, '');
  return `tok_${(hash >>> 0).toString(36)}_${suffix}`;
};

export const loadPushVapidKey = async (): Promise<string> => {
  const envKey = (
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_FIREBASE_VAPID_KEY || ''
  ).trim();
  if (envKey) return envKey;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'settings', 'notifications'));
      if (snap.exists()) {
        const data = snap.data() as { vapidKey?: string };
        const saved = (data?.vapidKey || '').trim();
        if (saved) return saved;
      }
    } catch {
      // Fallback alla chiave pubblica predefinita se offline o regola non ancora attiva
    }
  }
  return DEFAULT_MESA_VAPID_KEY;
};

export const savePushVapidKey = async (vapidKey: string): Promise<{ ok: boolean; message: string }> => {
  const cleaned = vapidKey.trim();
  if (!cleaned || cleaned.length < 30) {
    return { ok: false, message: 'Inserisci una chiave Web Push (VAPID) valida presa dalla Console Firebase.' };
  }
  if (!isFirebaseConfigured || !db) {
    return { ok: false, message: 'Firebase non è configurato in questo ambiente.' };
  }
  try {
    await setDoc(
      doc(db, 'settings', 'notifications'),
      {
        vapidKey: cleaned,
        pushEnabled: true,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return { ok: true, message: 'Chiave Web Push (VAPID) salvata con successo! Ora puoi attivare le notifiche.' };
  } catch (err) {
    console.error('Errore salvataggio VAPID key:', err);
    return { ok: false, message: 'Impossibile salvare la chiave su Firestore. Verifica di essere connesso come Admin.' };
  }
};

let cachedMessaging: Messaging | null = null;

const getSafeMessaging = async (): Promise<Messaging | null> => {
  if (!isFirebaseConfigured || !app) return null;
  if (cachedMessaging) return cachedMessaging;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    cachedMessaging = getMessaging(app);
    return cachedMessaging;
  } catch {
    return null;
  }
};

const registerPushServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/firebase-cloud-messaging-push-scope',
      updateViaCache: 'none',
    });
    await navigator.serviceWorker.ready;
    return reg;
  } catch (err) {
    console.error('Errore registrazione Service Worker Push:', err);
    return null;
  }
};

export const enableBackgroundPushForUser = async (
  user: AppUser,
  chefId?: string
): Promise<EnablePushResult> => {
  const support = getPushSupportInfo();
  if (support.isIosSafariNotStandalone) {
    return {
      ok: false,
      status: 'ios_install_required',
      message:
        'Su iPhone/iPad devi prima aggiungere MESA alla schermata Home (Condividi → "Aggiungi alla schermata Home"), poi aprire MESA da quell\'icona e premere "Attiva Notifiche".',
    };
  }
  if (!support.supported) {
    return {
      ok: false,
      status: 'unsupported',
      message: 'Questo browser non supporta le notifiche push in background.',
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        status: 'permission_denied',
        message: 'Permesso notifiche negato. Sblocca le notifiche dalle impostazioni del browser per questo sito.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 'error',
      message: 'Impossibile richiedere il permesso notifiche al browser.',
    };
  }

  const vapidKey = await loadPushVapidKey();
  if (!vapidKey) {
    return {
      ok: false,
      status: 'missing_vapid',
      message:
        'Permesso browser attivo! Per ricevere notifiche anche ad app chiusa manca solo la chiave Web Push (VAPID) di Firebase nell\'Area Admin.',
    };
  }

  const messaging = await getSafeMessaging();
  if (!messaging) {
    return {
      ok: false,
      status: 'unsupported',
      message: 'Firebase Cloud Messaging non è supportato su questo dispositivo/browser.',
    };
  }

  const swReg = await registerPushServiceWorker();
  if (!swReg) {
    return {
      ok: false,
      status: 'error',
      message: 'Impossibile attivare il servizio di ricezione notifiche in background.',
    };
  }

  try {
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swReg,
    });

    if (!token) {
      return {
        ok: false,
        status: 'error',
        message: 'Nessun token push ricevuto da Firebase. Riprova tra qualche secondo.',
      };
    }

    const docId = hashTokenToDocId(token);
    const authUid = auth?.currentUser?.uid || user.authUid || user.id;

    if (isFirebaseConfigured && db) {
      await setDoc(
        doc(db, 'pushTokens', docId),
        {
          token,
          userId: user.id,
          authUid,
          email: (user.email || '').trim().toLowerCase(),
          role: user.role,
          ...(chefId ? { chefId } : {}),
          deviceLabel: detectDeviceLabel(),
          enabled: true,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    try {
      localStorage.setItem(LOCAL_TOKEN_STORAGE_KEY, token);
      localStorage.setItem(LOCAL_TOKEN_DOC_ID_KEY, docId);
    } catch {
      // Ignora errori storage in navigazione privata
    }

    // Mostra una conferma immediata tramite Service Worker
    await sendLocalTestPushNotification(user.role, true);

    return {
      ok: true,
      status: 'enabled',
      token,
      message: 'Notifiche Push attive! Riceverai gli avvisi MESA anche a schermo spento o con l\'app chiusa.',
    };
  } catch (err) {
    console.error('Errore registrazione token FCM:', err);
    return {
      ok: false,
      status: 'error',
      message: 'Errore durante l\'attivazione delle notifiche Firebase. Verifica la chiave VAPID e riprova.',
    };
  }
};

export const disableBackgroundPushForUser = async (): Promise<void> => {
  try {
    const docId = localStorage.getItem(LOCAL_TOKEN_DOC_ID_KEY) || '';
    if (docId && isFirebaseConfigured && db) {
      await deleteDoc(doc(db, 'pushTokens', docId)).catch(() => {});
    }
    const messaging = await getSafeMessaging();
    if (messaging) {
      await deleteToken(messaging).catch(() => {});
    }
    localStorage.removeItem(LOCAL_TOKEN_STORAGE_KEY);
    localStorage.removeItem(LOCAL_TOKEN_DOC_ID_KEY);
  } catch {
    // Ignora errori durante la disattivazione
  }
};

export const sendLocalTestPushNotification = async (
  role: 'admin' | 'chef' | 'client',
  isActivationConfirm = false
): Promise<boolean> => {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;

  const title = isActivationConfirm
    ? 'MESA — Notifiche Push Attive!'
    : 'MESA — Notifica di Prova';
  const body =
    role === 'admin'
      ? 'Riceverai avvisi immediati su nuovi ordini, candidature cuochi e abbonamenti MESA Club.'
      : role === 'chef'
        ? 'Riceverai subito un avviso sul dispositivo appena un cliente invia un nuovo ordine.'
        : 'Riceverai aggiornamenti sul dispositivo quando il cuoco conferma o prepara il tuo ordine.';

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration('/firebase-cloud-messaging-push-scope')) ||
        (await navigator.serviceWorker.getRegistration('/'));
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: 'mesa-push-test',
        });
        return true;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192.png' });
    return true;
  } catch {
    return false;
  }
};

export const subscribeToForegroundPush = (
  callback: (payload: { title: string; body: string; url?: string }) => void
): (() => void) => {
  let active = true;
  let unsub: (() => void) | null = null;

  void getSafeMessaging().then((messaging) => {
    if (!active || !messaging) return;
    unsub = onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'MESA';
      const body = payload.notification?.body || payload.data?.body || 'Nuovo aggiornamento disponibile.';
      const url = payload.data?.url;
      callback({ title, body, url });
    });
  });

  return () => {
    active = false;
    if (unsub) unsub();
  };
};
