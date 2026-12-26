import { auth } from '../firebase';
import {
  AppUser,
  ClubBillingInterval,
  ClubSettings,
  SubscriptionStatus,
  UserPlan,
} from '../types';

export const DEFAULT_FREE_MONTHLY_LIMIT = 3;

export const DEFAULT_CLUB_SETTINGS: ClubSettings = {
  limitsEnabled: true,
  freeMonthlyLimit: DEFAULT_FREE_MONTHLY_LIMIT,
  monthlyPriceEur: 4.99,
  annualPriceEur: 39.9,
  testActivationEnabled: true,
};

export const normalizeClubSettings = (
  raw?: Partial<ClubSettings> | Record<string, unknown> | null
): ClubSettings => {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CLUB_SETTINGS };
  }
  const candidate = raw as Partial<ClubSettings>;
  const rawLimit = Number(candidate.freeMonthlyLimit);
  const rawMonthly = Number(candidate.monthlyPriceEur);
  const rawAnnual = Number(candidate.annualPriceEur);

  return {
    limitsEnabled:
      typeof candidate.limitsEnabled === 'boolean'
        ? candidate.limitsEnabled
        : DEFAULT_CLUB_SETTINGS.limitsEnabled,
    freeMonthlyLimit:
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(100, Math.floor(rawLimit))
        : DEFAULT_CLUB_SETTINGS.freeMonthlyLimit,
    monthlyPriceEur:
      Number.isFinite(rawMonthly) && rawMonthly >= 0.5
        ? Math.round(rawMonthly * 100) / 100
        : DEFAULT_CLUB_SETTINGS.monthlyPriceEur,
    annualPriceEur:
      Number.isFinite(rawAnnual) && rawAnnual >= 1
        ? Math.round(rawAnnual * 100) / 100
        : DEFAULT_CLUB_SETTINGS.annualPriceEur,
    testActivationEnabled:
      typeof candidate.testActivationEnabled === 'boolean'
        ? candidate.testActivationEnabled
        : DEFAULT_CLUB_SETTINGS.testActivationEnabled,
    ...(typeof candidate.stripeMonthlyPriceId === 'string' && candidate.stripeMonthlyPriceId.trim()
      ? { stripeMonthlyPriceId: candidate.stripeMonthlyPriceId.trim() }
      : {}),
    ...(typeof candidate.stripeAnnualPriceId === 'string' && candidate.stripeAnnualPriceId.trim()
      ? { stripeAnnualPriceId: candidate.stripeAnnualPriceId.trim() }
      : {}),
    ...(typeof candidate.updatedAt === 'string' ? { updatedAt: candidate.updatedAt } : {}),
  };
};

export const getCurrentMonthKey = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

export const getCurrentMonthLabelIt = (date: Date = new Date()): string => {
  try {
    return date.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  } catch {
    return getCurrentMonthKey(date);
  }
};

export const getUserPlan = (user?: AppUser | null): UserPlan => {
  return user?.plan === 'club' ? 'club' : 'free';
};

export const getUserSubscriptionStatus = (
  user?: AppUser | null,
  now: Date = new Date()
): SubscriptionStatus => {
  if (!user) return 'inactive';
  const rawStatus = user.subscriptionStatus;
  if (rawStatus !== 'active' && rawStatus !== 'trial') {
    return 'inactive';
  }
  if (user.subscriptionEndDate) {
    const endMs = new Date(user.subscriptionEndDate).getTime();
    if (!Number.isNaN(endMs) && endMs < now.getTime()) {
      return 'inactive';
    }
  }
  return rawStatus;
};

export const isMesaClubActive = (user?: AppUser | null, now: Date = new Date()): boolean => {
  if (!user) return false;
  if (user.plan !== 'club') return false;
  const effectiveStatus = getUserSubscriptionStatus(user, now);
  return effectiveStatus === 'active' || effectiveStatus === 'trial';
};

export const getUserFreeMonthlyLimit = (
  user?: AppUser | null,
  settings?: ClubSettings | null
): number => {
  const cfg = normalizeClubSettings(settings);
  if (
    typeof user?.freeMonthlyLimit === 'number' &&
    Number.isFinite(user.freeMonthlyLimit) &&
    user.freeMonthlyLimit >= 1
  ) {
    return Math.floor(user.freeMonthlyLimit);
  }
  return cfg.freeMonthlyLimit;
};

export const getEffectiveMonthlyRequestsUsed = (
  user?: AppUser | null,
  now: Date = new Date()
): number => {
  if (!user) return 0;
  const currentKey = getCurrentMonthKey(now);
  if (user.monthlyRequestsPeriod !== currentKey) {
    return 0;
  }
  const count = Number(user.monthlyRequestsCount);
  if (!Number.isFinite(count) || count < 0) return 0;
  return Math.floor(count);
};

export const getRemainingFreeRequests = (
  user?: AppUser | null,
  settings?: ClubSettings | null,
  now: Date = new Date()
): number => {
  const limit = getUserFreeMonthlyLimit(user, settings);
  const used = getEffectiveMonthlyRequestsUsed(user, now);
  return Math.max(0, limit - used);
};

export const hasReachedFreeMonthlyLimit = (
  user?: AppUser | null,
  settings?: ClubSettings | null,
  now: Date = new Date()
): boolean => {
  if (!user) return false;
  if (user.role === 'admin') return false;
  const cfg = normalizeClubSettings(settings);
  if (!cfg.limitsEnabled) return false;
  if (isMesaClubActive(user, now)) return false;
  const used = getEffectiveMonthlyRequestsUsed(user, now);
  const limit = getUserFreeMonthlyLimit(user, cfg);
  return used >= limit;
};

export const buildMonthlyRequestIncrementPatch = (
  user: AppUser,
  settings?: ClubSettings | null,
  now: Date = new Date()
): Pick<
  AppUser,
  | 'monthlyRequestsCount'
  | 'monthlyRequestsPeriod'
  | 'freeMonthlyLimit'
  | 'plan'
  | 'subscriptionStatus'
> => {
  const currentKey = getCurrentMonthKey(now);
  const currentUsed = getEffectiveMonthlyRequestsUsed(user, now);
  return {
    monthlyRequestsPeriod: currentKey,
    monthlyRequestsCount: currentUsed + 1,
    freeMonthlyLimit: getUserFreeMonthlyLimit(user, settings),
    plan: user.plan || 'free',
    subscriptionStatus: user.subscriptionStatus || 'inactive',
  };
};

export const buildTestClubActivationPatch = (
  interval: ClubBillingInterval = 'monthly',
  asTrial = false
): Pick<AppUser, 'plan' | 'subscriptionStatus' | 'subscriptionEndDate' | 'billingInterval'> => {
  const endDate = new Date();
  if (asTrial) {
    endDate.setDate(endDate.getDate() + 14);
  } else if (interval === 'annual') {
    endDate.setFullYear(endDate.getFullYear() + 1);
  } else {
    endDate.setMonth(endDate.getMonth() + 1);
  }

  return {
    plan: 'club',
    subscriptionStatus: asTrial ? 'trial' : 'active',
    billingInterval: interval,
    subscriptionEndDate: endDate.toISOString(),
  };
};

export const buildClubDeactivationPatch = (): Pick<
  AppUser,
  'plan' | 'subscriptionStatus' | 'subscriptionEndDate'
> => ({
  plan: 'free',
  subscriptionStatus: 'inactive',
  subscriptionEndDate: '',
});

export const formatSubscriptionEndDateIt = (isoDate?: string): string => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  try {
    return parsed.toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return isoDate.slice(0, 10);
  }
};

export const getSubscriptionStatusLabelIt = (
  user?: AppUser | null,
  now: Date = new Date()
): string => {
  if (!user) return 'Piano Base';
  const active = isMesaClubActive(user, now);
  const status = getUserSubscriptionStatus(user, now);
  if (active && status === 'trial') return 'MESA Club (Prova attiva)';
  if (active) return 'MESA Club (Attivo)';
  if (user.plan === 'club' && status === 'inactive') return 'MESA Club (Scaduto)';
  return 'Piano Base (Gratuito)';
};

export interface ClubStripeReturnResult {
  status: 'success' | 'cancel';
  interval: ClubBillingInterval;
  sessionId: string | null;
}

export const consumeClubReturnParams = (): ClubStripeReturnResult | null => {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const club = (url.searchParams.get('club') || '').trim().toLowerCase();
    if (club !== 'success' && club !== 'cancel') {
      return null;
    }
    const rawInterval = (url.searchParams.get('interval') || '').trim().toLowerCase();
    const interval: ClubBillingInterval = rawInterval === 'annual' ? 'annual' : 'monthly';
    const sessionId = (url.searchParams.get('session_id') || '').trim() || null;

    url.searchParams.delete('club');
    url.searchParams.delete('interval');
    url.searchParams.delete('session_id');

    const cleanSearch = url.searchParams.toString();
    const cleanUrl = `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`;
    window.history.replaceState(window.history.state, '', cleanUrl);

    return {
      status: club,
      interval,
      sessionId,
    };
  } catch {
    return null;
  }
};

export interface StripeClubBillingResponse {
  ok: boolean;
  url?: string;
  error?: string;
  notConfigured?: boolean;
}

export const startStripeClubSubscriptionCheckout = async (
  user: AppUser,
  interval: ClubBillingInterval
): Promise<StripeClubBillingResponse> => {
  const fbUser = auth?.currentUser;
  if (!fbUser) {
    return {
      ok: false,
      error: 'Sessione utente non attiva. Effettua nuovamente l\'accesso per abbonarti.',
    };
  }

  let idToken: string;
  try {
    idToken = await fbUser.getIdToken();
  } catch {
    return {
      ok: false,
      error: 'Impossibile verificare la sessione. Controlla la connessione e riprova.',
    };
  }

  try {
    const res = await fetch('/api/stripe/create-club-checkout-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        userId: user.id,
        customerEmail: user.email,
        customerName: `${user.name} ${user.lastName}`.trim() || user.email,
        billingInterval: interval,
        returnOrigin:
          typeof window !== 'undefined' ? window.location.origin : 'https://mesa-food.web.app',
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        notConfigured: true,
        error:
          'Stripe Billing è predisposto ma la Cloud Function non è ancora attiva con STRIPE_SECRET_KEY su Secret Manager.',
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      url?: string;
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
          'Impossibile avviare Stripe Billing in questo momento. Puoi usare l\'attivazione Test se abilitata.',
      };
    }

    return { ok: true, url: data.url };
  } catch {
    return {
      ok: false,
      error: 'Errore di rete durante il collegamento a Stripe Billing.',
    };
  }
};

export const openStripeClubBillingPortal = async (
  user: AppUser
): Promise<StripeClubBillingResponse> => {
  const fbUser = auth?.currentUser;
  if (!fbUser) {
    return {
      ok: false,
      error: 'Sessione utente non attiva. Effettua nuovamente l\'accesso.',
    };
  }

  let idToken: string;
  try {
    idToken = await fbUser.getIdToken();
  } catch {
    return {
      ok: false,
      error: 'Impossibile verificare la sessione. Controlla la connessione e riprova.',
    };
  }

  try {
    const res = await fetch('/api/stripe/create-billing-portal-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        userId: user.id,
        returnOrigin:
          typeof window !== 'undefined' ? window.location.origin : 'https://mesa-food.web.app',
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        notConfigured: true,
        error:
          'Il portale Stripe Billing richiede il deploy delle Cloud Functions con STRIPE_SECRET_KEY.',
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      url?: string;
      error?: string;
      code?: string;
    };

    if (!res.ok || !data?.ok || !data?.url) {
      return {
        ok: false,
        notConfigured:
          res.status === 503 ||
          data?.code === 'STRIPE_NOT_CONFIGURED' ||
          data?.code === 'STRIPE_CLOUD_FUNCTIONS_REQUIRED' ||
          data?.code === 'STRIPE_CUSTOMER_NOT_FOUND',
        error:
          data?.error ||
          'Portale Stripe Billing non disponibile per abbonamenti attivati in simulazione Test.',
      };
    }

    return { ok: true, url: data.url };
  } catch {
    return {
      ok: false,
      error: 'Errore di connessione al portale Stripe Billing.',
    };
  }
};
