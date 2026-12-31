import { AppUser, ViewState } from '../types';

export const MESA_NAV_STATE_KEY = 'mesa_nav_state_v1';

export type PersistedPersonalTab =
  | 'profile'
  | 'addresses'
  | 'orders'
  | 'mesa-club'
  | 'kitchen'
  | 'chef-orders'
  | 'chef-menu'
  | 'chef-reviews'
  | 'chef-wallet'
  | 'chef-qr'
  | 'client-payments';

export interface PersistedNavState {
  view: ViewState;
  activeRole: AppUser['role'] | 'guest';
  personalTab?: PersistedPersonalTab;
  selectedOrderId?: string | null;
  selectedChefId?: string | null;
}

const VALID_VIEWS = new Set<string>(Object.values(ViewState));

const PUBLIC_GUEST_VIEWS = new Set<ViewState>([
  ViewState.HOME,
  ViewState.CHEFS,
  ViewState.HERITAGE,
  ViewState.HERITAGE_JOURNEY,
  ViewState.EXPERIENCES,
  ViewState.ABOUT,
  ViewState.SAFETY,
  ViewState.TERMS,
  ViewState.PRIVACY,
  ViewState.HELP,
  ViewState.CHEF_PROFILE,
  ViewState.PUBLIC_STOREFRONT,
]);

const CHEF_TABS = new Set<PersistedPersonalTab>([
  'profile',
  'addresses',
  'mesa-club',
  'kitchen',
  'chef-orders',
  'chef-menu',
  'chef-reviews',
  'chef-wallet',
  'chef-qr',
]);

const CLIENT_TABS = new Set<PersistedPersonalTab>([
  'profile',
  'addresses',
  'orders',
  'client-payments',
]);

const ADMIN_TABS = new Set<PersistedPersonalTab>(['profile', 'addresses']);

export const resolvePersonalTab = (
  role: AppUser['role'],
  candidate?: string | null
): PersistedPersonalTab => {
  const tab = candidate as PersistedPersonalTab;
  if (role === 'chef') {
    return CHEF_TABS.has(tab) ? tab : 'chef-orders';
  }
  if (role === 'admin') {
    return ADMIN_TABS.has(tab) ? tab : 'profile';
  }
  return CLIENT_TABS.has(tab) ? tab : 'profile';
};

export const resolveInitialNavState = (
  rawJson: string | null,
  savedUser: AppUser | null,
  isAdminPath = false,
  urlChefId: string | null = null
): PersistedNavState => {
  const fallbackRole: AppUser['role'] | 'guest' = savedUser?.role || 'guest';
  const cleanUrlChefId = (urlChefId || '').trim();
  if (!isAdminPath && cleanUrlChefId) {
    return {
      view: ViewState.PUBLIC_STOREFRONT,
      activeRole: fallbackRole,
      ...(savedUser ? { personalTab: resolvePersonalTab(savedUser.role) } : {}),
      selectedOrderId: null,
      selectedChefId: cleanUrlChefId,
    };
  }

  let savedPersonalTab: PersistedPersonalTab | undefined = savedUser
    ? resolvePersonalTab(savedUser.role)
    : undefined;

  if (!isAdminPath && rawJson && savedUser) {
    try {
      const parsed = JSON.parse(rawJson) as Partial<PersistedNavState> | null;
      if (parsed && typeof parsed === 'object') {
        savedPersonalTab = resolvePersonalTab(savedUser.role, parsed.personalTab);
      }
    } catch {
      // Ignora eventuali dati non validi nello storage
    }
  }

  // Ad ogni apertura di MESA mostra sempre la pagina iniziale (LandingPage)
  // per scegliere Cliente/Cuoco e capire come funziona MESA.
  return {
    view: ViewState.LANDING,
    activeRole: fallbackRole,
    ...(savedPersonalTab ? { personalTab: savedPersonalTab } : {}),
    selectedOrderId: null,
    selectedChefId: null,
  };
};

export const saveNavStateToStorage = (state: PersistedNavState): void => {
  try {
    localStorage.setItem(MESA_NAV_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
};
