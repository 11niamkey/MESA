import { auth } from '../firebase';
import {
  AppUser,
  Chef,
  ClubBillingInterval,
  ClubSettings,
  Order,
  PlanHistoryEntry,
  SubscriptionStatus,
  UserPlan,
} from '../types';

export const DEFAULT_TRIAL_MAX_DISHES_SOLD = 10;
export const DEFAULT_TRIAL_DURATION_DAYS = 30;
export const DEFAULT_TRIAL_COMMISSION_PCT = 0;
export const DEFAULT_CLUB_COMMISSION_PCT = 6;
export const DEFAULT_STANDARD_COMMISSION_PCT = 12;
export const DEFAULT_CLUB_MONTHLY_PRICE_EUR = 19.9;
export const DEFAULT_CLUB_ANNUAL_PRICE_EUR = 179.0;

export const DEFAULT_CLUB_SETTINGS: ClubSettings = {
  limitsEnabled: true,
  trialMaxDishesSold: DEFAULT_TRIAL_MAX_DISHES_SOLD,
  trialDurationDays: DEFAULT_TRIAL_DURATION_DAYS,
  trialCommissionPct: DEFAULT_TRIAL_COMMISSION_PCT,
  clubCommissionPct: DEFAULT_CLUB_COMMISSION_PCT,
  monthlyPriceEur: DEFAULT_CLUB_MONTHLY_PRICE_EUR,
  annualPriceEur: DEFAULT_CLUB_ANNUAL_PRICE_EUR,
  testActivationEnabled: true,
};

export const normalizeClubSettings = (
  raw?: Partial<ClubSettings> | Record<string, unknown> | null
): ClubSettings => {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CLUB_SETTINGS };
  }
  const candidate = raw as Partial<ClubSettings>;
  const rawMaxDishes = Number(candidate.trialMaxDishesSold);
  const rawTrialDays = Number(candidate.trialDurationDays);
  const rawTrialComm = Number(candidate.trialCommissionPct);
  const rawClubComm = Number(candidate.clubCommissionPct);
  const rawMonthly = Number(candidate.monthlyPriceEur);
  const rawAnnual = Number(candidate.annualPriceEur);

  return {
    limitsEnabled:
      typeof candidate.limitsEnabled === 'boolean'
        ? candidate.limitsEnabled
        : DEFAULT_CLUB_SETTINGS.limitsEnabled,
    trialMaxDishesSold:
      Number.isFinite(rawMaxDishes) && rawMaxDishes >= 1
        ? Math.min(500, Math.floor(rawMaxDishes))
        : DEFAULT_CLUB_SETTINGS.trialMaxDishesSold,
    trialDurationDays:
      Number.isFinite(rawTrialDays) && rawTrialDays >= 1
        ? Math.min(365, Math.floor(rawTrialDays))
        : DEFAULT_CLUB_SETTINGS.trialDurationDays,
    trialCommissionPct:
      Number.isFinite(rawTrialComm) && rawTrialComm >= 0
        ? Math.min(100, Math.round(rawTrialComm * 100) / 100)
        : DEFAULT_CLUB_SETTINGS.trialCommissionPct,
    clubCommissionPct:
      Number.isFinite(rawClubComm) && rawClubComm >= 0
        ? Math.min(100, Math.round(rawClubComm * 100) / 100)
        : DEFAULT_CLUB_SETTINGS.clubCommissionPct,
    monthlyPriceEur:
      Number.isFinite(rawMonthly) && rawMonthly >= 1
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

export const parseUserStartDate = (user?: AppUser | null): Date => {
  if (user?.trialStartedAt) {
    const parsedIso = new Date(user.trialStartedAt);
    if (!Number.isNaN(parsedIso.getTime())) return parsedIso;
  }
  if (user?.createdAt) {
    const raw = user.createdAt.trim();
    // Formato italiano dd/mm/yyyy
    const itMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (itMatch) {
      const day = Number(itMatch[1]);
      const month = Number(itMatch[2]) - 1;
      const year = Number(itMatch[3]);
      const d = new Date(year, month, day);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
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

export interface ChefTrialStatus {
  isClubActive: boolean;
  trialStartDate: Date;
  trialEndDate: Date;
  daysRemaining: number;
  isTimeExpired: boolean;
  dishesSold: number;
  maxDishesAllowed: number;
  dishesRemaining: number;
  isDishesLimitReached: boolean;
  isTrialExhausted: boolean;
  isBlockedForNewOrders: boolean;
  effectiveCommissionPct: number;
}

/**
 * Conta quanti piatti totali ha venduto il cuoco sugli ordini non annullati e non rifiutati.
 */
export const countChefDishesSold = (
  orders: Order[],
  chef?: Chef | null,
  user?: AppUser | null
): number => {
  const chefIds = new Set<string>();
  if (chef?.id) chefIds.add(chef.id);
  if (user?.id) {
    chefIds.add(user.id);
    chefIds.add(`chef-${user.id}`);
  }
  if (user?.authUid) {
    chefIds.add(user.authUid);
    chefIds.add(`chef-${user.authUid}`);
  }
  if (chefIds.size === 0) return 0;

  return orders.reduce((totalDishes, order) => {
    if (order.status === 'CANCELLED' || order.status === 'REJECTED') {
      return totalDishes;
    }
    const matches =
      chefIds.has(order.chefId) ||
      (order.chefAuthUid ? chefIds.has(order.chefAuthUid) : false);
    if (!matches) return totalDishes;

    const orderQty = Array.isArray(order.items)
      ? order.items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0)
      : 1;
    return totalDishes + orderQty;
  }, 0);
};

export const evaluateChefTrialStatus = (
  chefUser?: AppUser | null,
  dishesSold = 0,
  settings?: ClubSettings | null,
  standardCommissionPct = DEFAULT_STANDARD_COMMISSION_PCT,
  now: Date = new Date()
): ChefTrialStatus => {
  const cfg = normalizeClubSettings(settings);
  const clubActive = isMesaClubActive(chefUser, now);
  const startDate = parseUserStartDate(chefUser);
  const endDate = new Date(startDate.getTime() + cfg.trialDurationDays * 24 * 60 * 60 * 1000);
  const msRemaining = endDate.getTime() - now.getTime();
  const daysRemaining = Math.max(0, Math.ceil(msRemaining / (24 * 60 * 60 * 1000)));
  const isTimeExpired = msRemaining <= 0;

  const maxDishesAllowed =
    typeof chefUser?.trialMaxDishesSold === 'number' && chefUser.trialMaxDishesSold >= 1
      ? Math.floor(chefUser.trialMaxDishesSold)
      : cfg.trialMaxDishesSold;

  const safeSold = Math.max(0, Math.floor(dishesSold));
  const dishesRemaining = Math.max(0, maxDishesAllowed - safeSold);
  const isDishesLimitReached = safeSold >= maxDishesAllowed;
  const isTrialExhausted = !clubActive && (isTimeExpired || isDishesLimitReached);
  const isBlockedForNewOrders = cfg.limitsEnabled && isTrialExhausted;

  let effectiveCommissionPct = standardCommissionPct;
  if (clubActive) {
    effectiveCommissionPct = cfg.clubCommissionPct;
  } else if (!isTrialExhausted) {
    effectiveCommissionPct = cfg.trialCommissionPct;
  }

  return {
    isClubActive: clubActive,
    trialStartDate: startDate,
    trialEndDate: endDate,
    daysRemaining,
    isTimeExpired,
    dishesSold: safeSold,
    maxDishesAllowed,
    dishesRemaining,
    isDishesLimitReached,
    isTrialExhausted,
    isBlockedForNewOrders,
    effectiveCommissionPct,
  };
};

export const findChefUserAccount = (
  chef: Chef | null | undefined,
  users: AppUser[]
): AppUser | null => {
  if (!chef) return null;
  const cleanEmail = (chef.email || '').trim().toLowerCase();
  return (
    users.find(
      (u) =>
        (chef.userId && u.id === chef.userId) ||
        (chef.authUid && (u.authUid === chef.authUid || u.id === chef.authUid)) ||
        u.id === chef.id ||
        `chef-${u.id}` === chef.id ||
        (cleanEmail && u.email.trim().toLowerCase() === cleanEmail)
    ) || null
  );
};

export const buildTestClubActivationPatch = (
  interval: ClubBillingInterval = 'monthly',
  asTrial = false
): Pick<
  AppUser,
  | 'plan'
  | 'subscriptionStatus'
  | 'subscriptionStartedAt'
  | 'subscriptionEndDate'
  | 'planUpdatedAt'
  | 'billingInterval'
> => {
  const now = new Date();
  const endDate = new Date(now.getTime());
  if (asTrial) {
    endDate.setDate(endDate.getDate() + 14);
  } else if (interval === 'annual') {
    endDate.setFullYear(endDate.getFullYear() + 1);
  } else {
    endDate.setMonth(endDate.getMonth() + 1);
  }
  const nowIso = now.toISOString();

  return {
    plan: 'club',
    subscriptionStatus: asTrial ? 'trial' : 'active',
    billingInterval: interval,
    subscriptionStartedAt: nowIso,
    planUpdatedAt: nowIso,
    subscriptionEndDate: endDate.toISOString(),
  };
};

export const buildClubDeactivationPatch = (): Pick<
  AppUser,
  'plan' | 'subscriptionStatus' | 'subscriptionEndDate' | 'planUpdatedAt'
> => ({
  plan: 'free',
  subscriptionStatus: 'inactive',
  subscriptionEndDate: '',
  planUpdatedAt: new Date().toISOString(),
});

export const appendPlanHistoryEntry = (
  user: AppUser,
  entry: Omit<PlanHistoryEntry, 'id' | 'timestamp'> & { timestamp?: string }
): PlanHistoryEntry[] => {
  const existing = Array.isArray(user.planHistory) ? user.planHistory : [];
  const nextEntry: PlanHistoryEntry = {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    action: entry.action,
    plan: entry.plan,
    ...(entry.billingInterval ? { billingInterval: entry.billingInterval } : {}),
    source: entry.source,
    ...(entry.note ? { note: entry.note } : {}),
  };
  return [nextEntry, ...existing].slice(0, 20);
};

export const formatDateTimeIt = (isoDate?: string): string => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  try {
    return parsed.toLocaleString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoDate.slice(0, 16).replace('T', ' ');
  }
};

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
      error: 'Sessione Cuoco non attiva. Effettua nuovamente l\'accesso per abbonarti.',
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
      error: 'Sessione Cuoco non attiva. Effettua nuovamente l\'accesso.',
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
