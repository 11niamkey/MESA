import { auth } from '../firebase';
import { AppUser, CartItem } from '../types';

const PENDING_STRIPE_CART_KEY = 'mesa_pending_stripe_cart_v1';

export interface StripeReturnResult {
  status: 'success' | 'cancel';
  orderId: string | null;
  sessionId: string | null;
}

/**
 * Salva il carrello prima del reindirizzamento a Stripe Checkout, così in caso
 * di annullamento (?payment=cancel) o tasto indietro il cliente ritrova tutto intatto.
 */
export const savePendingStripeCart = (items: CartItem[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      PENDING_STRIPE_CART_KEY,
      JSON.stringify({ savedAt: Date.now(), items })
    );
  } catch {
    // Ignora errori di quota storage
  }
};

export const restorePendingStripeCart = (): CartItem[] | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PENDING_STRIPE_CART_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; items?: CartItem[] };
    // Scarta backup più vecchi di 24 ore
    if (parsed?.savedAt && Date.now() - parsed.savedAt > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(PENDING_STRIPE_CART_KEY);
      return null;
    }
    if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
      return parsed.items;
    }
  } catch {
    // Ignora JSON non valido
  }
  return null;
};

export const clearPendingStripeCart = (): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_STRIPE_CART_KEY);
  } catch {
    // Ignora
  }
};

/**
 * Legge e rimuove in modo pulito i parametri ?payment=success|cancel dall'URL.
 */
export const consumeStripeReturnParams = (): StripeReturnResult | null => {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const payment = (url.searchParams.get('payment') || '').trim().toLowerCase();
    if (payment !== 'success' && payment !== 'cancel') {
      return null;
    }
    const orderId = (url.searchParams.get('orderId') || '').trim() || null;
    const sessionId = (url.searchParams.get('session_id') || '').trim() || null;

    url.searchParams.delete('payment');
    url.searchParams.delete('orderId');
    url.searchParams.delete('session_id');

    const cleanSearch = url.searchParams.toString();
    const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', cleanUrl);

    return {
      status: payment,
      orderId,
      sessionId,
    };
  } catch {
    return null;
  }
};

export interface StartStripeCheckoutParams {
  items: CartItem[];
  user: AppUser;
  deliveryAddress?: string;
}

export interface StartStripeCheckoutResponse {
  ok: boolean;
  url?: string;
  orderId?: string;
  error?: string;
  notConfigured?: boolean;
}

/**
 * Chiama la Firebase Cloud Function `createStripeCheckoutSession` passando
 * il token Firebase Auth del cliente. I prezzi vengono ricalcolati lato server da Firestore.
 */
export const startStripeCheckoutSession = async ({
  items,
  user,
  deliveryAddress,
}: StartStripeCheckoutParams): Promise<StartStripeCheckoutResponse> => {
  if (!items.length) {
    return { ok: false, error: 'Il carrello è vuoto.' };
  }

  const fbUser = auth?.currentUser;
  if (!fbUser) {
    return {
      ok: false,
      error: 'Sessione di autenticazione non attiva. Esci e accedi nuovamente per pagare online.',
    };
  }

  let idToken: string;
  try {
    idToken = await fbUser.getIdToken();
  } catch {
    return {
      ok: false,
      error: 'Impossibile verificare la sessione utente. Controlla la connessione e riprova.',
    };
  }

  const chefId = items[0].chefId;
  const payload = {
    chefId,
    userId: user.id,
    customerName: `${user.name} ${user.lastName}`.trim() || user.email,
    customerEmail: user.email,
    ...(deliveryAddress ? { deliveryAddress } : {}),
    returnOrigin: typeof window !== 'undefined' ? window.location.origin : 'https://mesa-food.web.app',
    items: items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      scheduledDate: item.scheduledDate,
      scheduledTime: item.scheduledTime,
      deliveryMode: item.deliveryMode,
      preferences: item.preferences,
    })),
  };

  try {
    const res = await fetch('/api/stripe/create-checkout-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        notConfigured: true,
        error:
          'Il servizio di pagamento Stripe è pronto ma la Cloud Function non è ancora stata pubblicata su Firebase (esegui il deploy delle functions e configura STRIPE_SECRET_KEY in Secret Manager).',
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      url?: string;
      orderId?: string;
      error?: string;
      code?: string;
    };

    if (!res.ok || !data?.ok || !data?.url) {
      return {
        ok: false,
        notConfigured:
          res.status === 503 ||
          data?.code === 'STRIPE_NOT_CONFIGURED' ||
          data?.code === 'STRIPE_CLOUD_FUNCTIONS_REQUIRED',
        error:
          data?.error ||
          'Impossibile avviare la sessione di pagamento Stripe in questo momento. Riprova o usa il pagamento diretto.',
      };
    }

    return {
      ok: true,
      url: data.url,
      orderId: data.orderId,
    };
  } catch {
    return {
      ok: false,
      error: 'Errore di connessione durante il collegamento a Stripe. Verifica internet e riprova.',
    };
  }
};
