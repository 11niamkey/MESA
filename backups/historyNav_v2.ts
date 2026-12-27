import { AppUser, ViewState } from '../types';
import { PersistedPersonalTab, resolvePersonalTab } from './navPersistence';

export type AdminTabKey =
  | 'orders'
  | 'accounting'
  | 'dishes'
  | 'reviews'
  | 'applications'
  | 'club-chefs'
  | 'users'
  | 'chefs'
  | 'cockpit'
  | 'qr-share';

export type MesaActiveModal =
  | 'cart'
  | 'booking'
  | 'auth'
  | 'review'
  | 'share'
  | 'pwa'
  | 'onboarding'
  | 'address-gate'
  | 'tour'
  | 'delete-orders'
  | `child:${string}`;

export interface MesaHistorySnapshot {
  view: ViewState;
  personalTab?: PersistedPersonalTab;
  adminTab?: AdminTabKey;
  selectedOrderId?: string | null;
  selectedChefId?: string | null;
  modal?: MesaActiveModal | null;
}

export type MesaHistoryRole = 'sentinel' | 'root' | 'nav';

export interface MesaHistoryEntryState {
  __mesa: true;
  role: MesaHistoryRole;
  seq: number;
  generation: number;
  snapshot: MesaHistorySnapshot;
}

export interface HistoryStackEntry {
  key: string;
  seq: number;
  generation: number;
  role: MesaHistoryRole;
  snapshot: MesaHistorySnapshot;
}

export const MESA_BACK_EXIT_WINDOW_MS = 2000;
export const MESA_BACK_EXIT_TOAST = 'Premi di nuovo indietro per uscire da MESA';

const TRANSIENT_REPLACEABLE_MODALS = new Set<string>(['auth', 'cart', 'booking', 'review']);

export const normalizeHistorySnapshot = (snapshot: MesaHistorySnapshot): MesaHistorySnapshot => {
  const normalized: MesaHistorySnapshot = {
    view: snapshot.view,
    modal: snapshot.modal || null,
  };

  if (snapshot.view === ViewState.PROFILE && snapshot.personalTab) {
    normalized.personalTab = snapshot.personalTab;
  }

  if (snapshot.view === ViewState.ADMIN_DASHBOARD && snapshot.adminTab) {
    normalized.adminTab = snapshot.adminTab;
  }

  if (snapshot.view === ViewState.ORDERS) {
    normalized.selectedOrderId = snapshot.selectedOrderId || null;
  }

  if (snapshot.view === ViewState.CHEF_PROFILE || snapshot.view === ViewState.PUBLIC_STOREFRONT) {
    normalized.selectedChefId = snapshot.selectedChefId || null;
  }

  return normalized;
};

export const serializeHistorySnapshot = (snapshot: MesaHistorySnapshot): string => {
  const n = normalizeHistorySnapshot(snapshot);
  return JSON.stringify([
    n.view,
    n.personalTab || '',
    n.adminTab || '',
    n.selectedOrderId || '',
    n.selectedChefId || '',
    n.modal || '',
  ]);
};

export const isRootHistorySnapshot = (snapshot: MesaHistorySnapshot): boolean => {
  const n = normalizeHistorySnapshot(snapshot);
  return (
    (n.view === ViewState.HOME || n.view === ViewState.LANDING) &&
    !n.modal &&
    !n.selectedChefId &&
    !n.selectedOrderId
  );
};

export const buildHistoryUrl = (
  snapshot: MesaHistorySnapshot,
  currentPathname: string,
  currentSearch: string,
  adminAccessPath: string
): string => {
  const n = normalizeHistorySnapshot(snapshot);
  const cleanPathname = currentPathname.replace(/\/+$/, '') || '/';
  const onAdminPath = cleanPathname === adminAccessPath;

  const targetPathname =
    onAdminPath && n.modal !== 'auth' && n.view !== ViewState.ADMIN_DASHBOARD
      ? '/'
      : currentPathname || '/';

  let targetSearch = '';
  if (currentSearch) {
    const params = new URLSearchParams(currentSearch);
    if (n.view !== ViewState.PUBLIC_STOREFRONT && n.view !== ViewState.CHEF_PROFILE) {
      params.delete('chef');
    }
    const qs = params.toString();
    if (qs) targetSearch = `?${qs}`;
  }

  let hash = '#/';
  switch (n.view) {
    case ViewState.LANDING:
      hash = '#/';
      break;
    case ViewState.HOME:
      hash = '#/home';
      break;
    case ViewState.CHEF_PROFILE:
      hash = n.selectedChefId ? `#/chef/${encodeURIComponent(n.selectedChefId)}` : '#/chefs';
      break;
    case ViewState.PUBLIC_STOREFRONT:
      hash = n.selectedChefId
        ? `#/storefront/${encodeURIComponent(n.selectedChefId)}`
        : '#/storefront';
      break;
    case ViewState.ORDERS:
      hash = n.selectedOrderId ? `#/orders/${encodeURIComponent(n.selectedOrderId)}` : '#/orders';
      break;
    case ViewState.PROFILE:
      hash = `#/profile/${encodeURIComponent(n.personalTab || 'profile')}`;
      break;
    case ViewState.ADMIN_DASHBOARD:
      hash = `#/admin/${encodeURIComponent(n.adminTab || 'orders')}`;
      break;
    default:
      hash = `#/${n.view.toLowerCase().replace(/_/g, '-')}`;
      break;
  }

  return `${targetPathname}${targetSearch}${hash}`;
};

export const isMesaHistoryEntryState = (raw: unknown): raw is MesaHistoryEntryState => {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<MesaHistoryEntryState>;
  return (
    candidate.__mesa === true &&
    typeof candidate.seq === 'number' &&
    typeof candidate.generation === 'number' &&
    Boolean(candidate.snapshot && typeof candidate.snapshot.view === 'string')
  );
};

export const canAccessHistorySnapshot = (
  snapshot: MesaHistorySnapshot,
  user: AppUser | null
): boolean => {
  if (snapshot.view === ViewState.ADMIN_DASHBOARD) {
    return user?.role === 'admin';
  }
  if (
    snapshot.view === ViewState.PROFILE ||
    snapshot.view === ViewState.ORDERS ||
    snapshot.view === ViewState.FAVORITES
  ) {
    return Boolean(user);
  }
  return true;
};

export const getStepBackFallbackSnapshot = (
  snapshot: MesaHistorySnapshot,
  user: AppUser | null
): MesaHistorySnapshot => {
  const n = normalizeHistorySnapshot(snapshot);
  if (n.modal) {
    return normalizeHistorySnapshot({ ...n, modal: null });
  }
  if (n.view === ViewState.ORDERS && n.selectedOrderId) {
    return normalizeHistorySnapshot({ ...n, selectedOrderId: null });
  }
  if (n.view === ViewState.ADMIN_DASHBOARD && n.adminTab && n.adminTab !== 'orders') {
    return normalizeHistorySnapshot({ ...n, adminTab: 'orders' });
  }
  if (n.view === ViewState.PROFILE) {
    const defaultTab = user ? resolvePersonalTab(user.role) : 'profile';
    if (n.personalTab && n.personalTab !== defaultTab) {
      return normalizeHistorySnapshot({ ...n, personalTab: defaultTab });
    }
  }
  return { view: ViewState.HOME, modal: null };
};

export const shouldReplaceHistoryOnTransition = (
  prev: MesaHistorySnapshot,
  next: MesaHistorySnapshot,
  isCartStillOpen: boolean
): boolean => {
  const p = normalizeHistorySnapshot(prev);
  const n = normalizeHistorySnapshot(next);

  // Entering HOME from LANDING promotes HOME to the main root screen
  if (p.view === ViewState.LANDING && n.view === ViewState.HOME && !n.modal) {
    return true;
  }

  // Logging out / deleting account resets root safely to LANDING
  if (p.view !== ViewState.LANDING && n.view === ViewState.LANDING && !n.modal) {
    return true;
  }

  // Stacking BookingModal over an open CartDrawer must push, not replace
  if (p.modal === 'cart' && n.modal === 'booking' && isCartStillOpen) {
    return false;
  }

  // Stacking ChefOnboarding over AuthModal must push, not replace
  if (p.modal === 'auth' && n.modal === 'onboarding') {
    return false;
  }

  // Completing AuthModal / BookingModal / CartDrawer into a new destination replaces the transient modal
  if (p.modal && TRANSIENT_REPLACEABLE_MODALS.has(p.modal) && p.view !== n.view) {
    return true;
  }

  // Direct booking -> cart (when Cart wasn't already open behind Booking)
  if (p.modal === 'booking' && n.modal === 'cart') {
    return true;
  }

  return false;
};
