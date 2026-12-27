
import React, { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { db, auth, isFirebaseConfigured, OperationType, handleFirestoreError } from './firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, getDocs, getDoc, arrayUnion, writeBatch, query, where } from 'firebase/firestore';
import { deleteUser, onAuthStateChanged, signOut } from 'firebase/auth';
import { Header } from './components/Header';
import { AddressGateModal } from './components/AddressGateModal';
import { ChefCard } from './components/ChefCard';
import { CartDrawer } from './components/CartDrawer';
import { FilterBar, nationalityNames } from './components/FilterBar';
import { ChefProfile } from './components/ChefProfile';
import { BookingModal } from './components/BookingModal';
import { DailySpecials } from './components/DailySpecials';
import { AuthModal } from './components/AuthModal';
// Caricamento resiliente dei moduli lazy: su mobile/PWA evita errori "Failed to fetch dynamically imported module"
// quando esce un nuovo aggiornamento o la rete cellulare ha un'interruzione momentanea.
const lazyWithRetry = <T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) =>
  lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      try {
        await new Promise((r) => window.setTimeout(r, 350));
        return await importer();
      } catch (secondErr) {
        if (typeof window !== 'undefined') {
          const now = Date.now();
          const lastReload = Number(sessionStorage.getItem('mesa_chunk_reload_at') || '0');
          if (!lastReload || now - lastReload > 15000) {
            sessionStorage.setItem('mesa_chunk_reload_at', String(now));
            if ('caches' in window) {
              try {
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              } catch {
                // Ignora errori pulizia cache
              }
            }
            window.location.reload();
            return new Promise<{ default: T }>(() => {});
          }
        }
        throw secondErr;
      }
    }
  });

const MesaChefs = lazyWithRetry(() => import('./components/MesaChefs').then((m) => ({ default: m.MesaChefs })));
const CultureSection = lazyWithRetry(() => import('./components/CultureSection').then((m) => ({ default: m.CultureSection })));
const ExperiencesSection = lazyWithRetry(() => import('./components/ExperiencesSection').then((m) => ({ default: m.ExperiencesSection })));
const FavoritesSection = lazyWithRetry(() => import('./components/FavoritesSection').then((m) => ({ default: m.FavoritesSection })));
import { Footer } from './components/Footer';
import { NotificationToast, ToastVariant } from './components/NotificationToast';
import { BottomNav } from './components/BottomNav';
const InfoPage = lazyWithRetry(() => import('./components/InfoPage').then((m) => ({ default: m.InfoPage })));
import { OrderTracking } from './components/OrderTracking';
import { OrderReviewModal, ReviewSubmissionPayload } from './components/OrderReviewModal';
import { ShareModal } from './components/ShareModal';
const AdminDashboard = lazyWithRetry(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
import { ADMIN_EMAIL } from './adminConfig';

// Hidden staff entry point. The admin login is NOT linked anywhere in the UI:
// it opens only when this exact path is visited (e.g. https://mesa-food.web.app/mesa-staff).
// Change it here to move the staff entrance.
const ADMIN_ACCESS_PATH = '/mesa-staff';
const isAdminAccessPath = () =>
  typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === ADMIN_ACCESS_PATH;
import { LaunchTour } from './components/LaunchTour';
const ChefOnboarding = lazyWithRetry(() => import('./components/ChefOnboarding').then((m) => ({ default: m.ChefOnboarding })));
import { ChefGroupSection } from './components/ChefGroupSection';
import { PublicStorefront } from './components/PublicStorefront';
const HeritageMenu = lazyWithRetry(() => import('./components/HeritageMenu').then((m) => ({ default: m.HeritageMenu })));
import { LandingPage } from './components/LandingPage';
const PersonalArea = lazyWithRetry(() => import('./components/PersonalArea').then((m) => ({ default: m.PersonalArea })));
import { DishCatalogByOrigin } from './components/DishCatalogByOrigin';
import { PwaInstallModal, BeforeInstallPromptEvent } from './components/PwaInstallModal';
import { CountryFlag } from './components/CountryFlag';
import { AllergensRow } from './components/Allergens';
import { ConfirmDeleteOrdersModal } from './components/ConfirmDeleteOrdersModal';
import { SwitchChefCartModal } from './components/SwitchChefCartModal';
import { PaymentModal } from './components/PaymentModal';
import { MesaClubLimitModal } from './components/MesaClubLimitModal';
import { ClubManageAction } from './components/MesaClubSection';
import {
  DEFAULT_CLUB_SETTINGS,
  appendPlanHistoryEntry,
  buildClubDeactivationPatch,
  buildTestClubActivationPatch,
  consumeClubReturnParams,
  countChefDishesSold,
  evaluateChefTrialStatus,
  findChefUserAccount,
  normalizeClubSettings,
  openStripeClubBillingPortal,
  startStripeClubSubscriptionCheckout,
} from './utils/mesaClubUtils';
import { isPordenoneLocation, normalizeLocationToPordenone, resolvePordenoneZip, findPordenoneComune } from './components/italianTerritoryData';
import { playNewOrderChime, unlockAudioContext } from './utils/soundAlert';
import { dispatchChefOrderEmail } from './utils/orderNotificationEmail';
import {
  isConcludedOrder,
  canClientCancelOrder,
  DEFAULT_PAYMENT_SETTINGS,
  formatOrderCode,
  formatOrderDeleteError,
  getBlockingOrdersForUser,
  getOrderPaymentInfo,
  matchesChefUser,
  normalizePaymentSettings,
  OrderDeleteResult,
  ProfileDeleteResult,
} from './utils/orderUtils';
import {
  clearPendingStripeCart,
  consumeStripeReturnParams,
  restorePendingStripeCart,
  savePendingStripeCart,
  startStripeCheckoutSession,
} from './utils/stripeClient';
import { isChefBookable, isDishBookable, getDishUnavailableLabel, validateBetaOrderSubmission, BetaOrderValidationResult } from './utils/chefUtils';
import { resolveAuthenticDishImage, DISH_IMAGE_PLACEHOLDER } from './utils/dishImage';
import { clampRating, computeOverallRating, getChefRatingSummary, isOrderEligibleForReview, MAX_REVIEW_COMMENT_LENGTH } from './utils/reviewUtils';
import { sanitizeText, stripSensitiveChefFields, TEXT_LIMITS } from './utils/sanitize';
import {
  MESA_NAV_STATE_KEY,
  PersistedPersonalTab,
  resolveInitialNavState,
  resolvePersonalTab,
  saveNavStateToStorage,
} from './utils/navPersistence';
import {
  AdminTabKey,
  HistoryStackEntry,
  MESA_BACK_EXIT_TOAST,
  MESA_BACK_EXIT_WINDOW_MS,
  MesaActiveModal,
  MesaHistoryEntryState,
  MesaHistorySnapshot,
  buildHistoryUrl,
  canAccessHistorySnapshot,
  getStepBackFallbackSnapshot,
  isMesaHistoryEntryState,
  isRootHistorySnapshot,
  normalizeHistorySnapshot,
  serializeHistorySnapshot,
  shouldReplaceHistoryOnTransition,
} from './utils/historyNav';
import { BackOverlayProvider, BackOverlayRegistry } from './utils/backOverlay';
import { resolveQueryChefId } from './utils/qrUtils';
import { MOCK_CHEFS } from './constants';
import { CartItem, Dish, ViewState, FilterState, Chef, Message, Order, OrderReview, OrderStatus, OrderTimelineEntry, ORDER_STATUS_LABELS, Continent, AppUser, UserAddress, ChefApplication, PaymentSettings, ClubSettings, ClubBillingInterval } from './types';
import { SearchX, ShoppingBag, X, Heart, Star, MapPin, Clock, Volume2, VolumeX, Trash2, BellRing, XCircle, Info, Sparkles, CreditCard, Banknote } from 'lucide-react';

const formatChefDisplayName = (name?: string) => {
  const trimmed = (name || 'MESA').trim();
  return /^chef\b/i.test(trimmed) ? trimmed : `Chef ${trimmed}`;
};

const DEFAULT_APPLICATIONS: ChefApplication[] = [
  {
    id: 'APP-CHEF-IV102',
    fullName: 'Amara Koffi',
    brandName: 'Amara - Cucina Ivoriana d\'Autore',
    email: 'amara.koffi@mesa.com',
    phone: '+39 347 889 0011',
    nationality: '🇨🇮',
    countryName: 'Costa d\'Avorio',
    continent: 'Africa',
    location: 'Pordenone (PN), Torre',
    bio: 'Cucino con orgoglio ricette tradizionali abidjanesi tramandatemi da mia nonna, specializzata in Garba (Attiéké con pesce fritto) e Alloco.',
    specialties: ['Attiéké', 'Pesce Fritto', 'Platani Fritti'],
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    kitchenPhotos: [
      'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80'
    ],
    documents: [
      {
        id: 'doc-1',
        type: 'id_card',
        title: 'Carta d\'Identità / Permesso di Soggiorno',
        fileName: 'amara_koffi_documento.pdf',
        fileSize: '1.4 MB',
        uploadedAt: '12/08/2026',
        isVerified: true
      },
      {
        id: 'doc-2',
        type: 'haccp_certificate',
        title: 'Attestato Igienico HACCP Valido',
        fileName: 'certificato_haccp_amara.pdf',
        fileSize: '920 KB',
        uploadedAt: '12/08/2026',
        isVerified: true
      }
    ],
    proposedDishName: 'Attiéké con Pesce Fritto Croccante (Garba)',
    proposedDishDesc: 'Semola di manioca fermentata (Attiéké) soffice e acidula, servita con trancio di tonno fritto, cipolle rosse e peperoncino ivoriano.',
    proposedDishPrice: 13.50,
    proposedDishAllergens: ['Pesce', 'Glutine'],
    status: 'pending',
    submittedAt: '12/08/2026 09:30'
  },
  {
    id: 'APP-CHEF-IT204',
    fullName: 'Marco Valenti',
    brandName: 'Nonna Rosa - Pasta Fresca Bolognese',
    email: 'marco.valenti@mesa.com',
    phone: '+39 335 123 4567',
    nationality: '🇮🇹',
    countryName: 'Italia',
    continent: 'Europa',
    location: 'Sacile (PN), Centro',
    bio: 'Pasta tirata al mattarello secondo la secolare tradizione bolognese con ragù cotto a fuoco lento per 6 ore.',
    specialties: ['Tagliatelle al Ragù', 'Tortellini', 'Lasagne'],
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    kitchenPhotos: [
      'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=600&q=80'
    ],
    documents: [
      {
        id: 'doc-3',
        type: 'id_card',
        title: 'Carta d\'Identità Italiana',
        fileName: 'marco_valenti_id.pdf',
        fileSize: '1.1 MB',
        uploadedAt: '11/08/2026',
        isVerified: true
      },
      {
        id: 'doc-4',
        type: 'haccp_certificate',
        title: 'Certificato HACCP Friuli-Venezia Giulia',
        fileName: 'haccp_valenti_2026.pdf',
        fileSize: '810 KB',
        uploadedAt: '11/08/2026',
        isVerified: true
      }
    ],
    proposedDishName: 'Tagliatelle d\'Anatra al Mattarello col Ragù di Mamma',
    proposedDishDesc: 'Uova di galline ruspanti e farina di grano tenero tipo 0, condite con ragù classico bolognese cotto 6 ore.',
    proposedDishPrice: 15.00,
    proposedDishAllergens: ['Glutine', 'Uova', 'Lattosio', 'Sedano'],
    status: 'pending',
    submittedAt: '11/08/2026 18:45'
  }
];

const DEFAULT_USERS: AppUser[] = [
  {
    id: 'usr-1',
    name: 'Luca',
    lastName: 'Rossi',
    email: 'luca@mesa.com',
    role: 'client',
    createdAt: '15/05/2026',
    addresses: []
  },
  {
    id: 'usr-2',
    name: 'Francesco',
    lastName: 'Neri',
    email: 'chef.francesco@mesa.com',
    role: 'chef',
    createdAt: '18/05/2026',
    addresses: []
  },
  {
    id: 'usr-3',
    name: 'Maria',
    lastName: 'Verdi',
    email: 'chef.maria@mesa.com',
    role: 'chef',
    createdAt: '22/05/2026',
    addresses: []
  },
  {
    id: 'usr-admin',
    name: 'Admin',
    lastName: 'MESA',
    email: ADMIN_EMAIL,
    role: 'admin',
    createdAt: '10/05/2026',
    addresses: []
  }
];

// ---------------------------------------------------------------------------
// Firestore helpers (gracefully no-op until Firebase is configured)
// ---------------------------------------------------------------------------
const MOCK_CHEF_BY_ID = new Map(MOCK_CHEFS.map(c => [c.id, c]));

const VALID_CHEF_PORTRAIT_FALLBACK =
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80';
// Nessuna foto generica di ripiego: senza foto autentica si mostra il segnaposto neutro.
const VALID_DISH_IMAGE_FALLBACK = '';

const normalizeChef = (chef: Chef): Chef => {
  const cleanName = chef.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const mappedCountry = nationalityNames[chef.nationality]?.[0];
  const resolvedCountry =
    chef.countryName && !(chef.countryName === 'Italia' && chef.nationality !== '🇮🇹')
      ? chef.countryName
      : mappedCountry || chef.countryName || 'Italia';
  const mockMatch = MOCK_CHEF_BY_ID.get(chef.id);
  const resolvedLocation = isPordenoneLocation(chef.location)
    ? chef.location
    : (mockMatch?.location || 'Pordenone (PN), Centro');

  const hadBrokenAvatar = typeof chef.avatar === 'string' && chef.avatar.includes('1583336137348');
  const resolvedAvatar = hadBrokenAvatar
    ? (mockMatch?.avatar && !mockMatch.avatar.includes('1583336137348') ? mockMatch.avatar : VALID_CHEF_PORTRAIT_FALLBACK)
    : (chef.avatar || mockMatch?.avatar || '');

  const hadOldCityText = /\b(Milano|Napoli|Genova|Prato|Trastevere)\b/i.test(`${chef.bio || ''} ${chef.fullBio || ''}`);
  const normalizedDishes = Array.isArray(chef.dishes)
    ? chef.dishes.map(dish => {
        const mockDish = mockMatch?.dishes.find(md => md.id === dish.id);
        const hadBrokenDishImage = typeof dish.image === 'string' && dish.image.includes('1583336137348');
        const candidateImage = hadBrokenDishImage
          ? (mockDish?.image && !mockDish.image.includes('1583336137348') ? mockDish.image : VALID_DISH_IMAGE_FALLBACK)
          : (dish.image || mockDish?.image || '');
        // Rimuove le foto che non corrispondono al piatto (o non raffigurano un piatto)
        const nextImage = resolveAuthenticDishImage({ id: dish.id, image: candidateImage });
        const imageChanged = nextImage !== (dish.image || '');
        const nextAllergens = dish.allergens !== undefined ? dish.allergens : mockDish?.allergens;
        if (!imageChanged && nextAllergens === dish.allergens) return dish;
        return {
          ...dish,
          ...(imageChanged ? { image: nextImage } : {}),
          ...(nextAllergens !== undefined ? { allergens: nextAllergens } : {})
        };
      })
    : [];

  return {
    ...chef,
    avatar: resolvedAvatar,
    dishes: normalizedDishes,
    email: chef.email || `chef.${cleanName}@mesa.com`,
    countryName: resolvedCountry,
    location: resolvedLocation,
    ...(mockMatch && hadOldCityText ? { bio: mockMatch.bio, fullBio: mockMatch.fullBio } : {})
  };
};

const stripUndefinedDeep = (value: any): any => {
  if (value === undefined) return undefined;
  if (value === null || value instanceof Date || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map(stripUndefinedDeep).filter((v) => v !== undefined);
  }
  const clean: Record<string, any> = {};
  Object.entries(value).forEach(([k, v]) => {
    const cleaned = stripUndefinedDeep(v);
    if (cleaned !== undefined) {
      clean[k] = cleaned;
    }
  });
  return clean;
};

const parseFirestoreTimestamp = (raw: any): Date => {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw;
  if (raw && typeof raw.toDate === 'function') {
    const d = raw.toDate();
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const parseOrderDocument = (id: string, data: Record<string, any>): Order => {
  const parsedTimeline = Array.isArray(data.timeline)
    ? data.timeline.map((entry: any) => ({
        ...entry,
        status: normalizeOrderStatus(entry.status),
        timestamp: parseFirestoreTimestamp(entry.timestamp),
      }))
    : undefined;
  const parsedMessages = Array.isArray(data.messages)
    ? data.messages.map((msg: any) => ({
        ...msg,
        timestamp: parseFirestoreTimestamp(msg.timestamp),
      }))
    : undefined;
  return {
    ...data,
    id: data.id || id,
    items: Array.isArray(data.items) ? data.items : [],
    total: Number(data.total) || 0,
    status: normalizeOrderStatus(data.status),
    timestamp: parseFirestoreTimestamp(data.timestamp),
    ...(parsedTimeline ? { timeline: parsedTimeline } : {}),
    ...(parsedMessages ? { messages: parsedMessages } : {}),
  } as Order;
};

const firestoreWrite = async (collectionName: string, id: string, data: any, merge = false, rethrow = false) => {
  if (!isFirebaseConfigured) return;
  try {
    const raw = stripUndefinedDeep(data);
    const payload =
      (collectionName === 'users' || collectionName === 'chefs') && raw && typeof raw === 'object'
        ? (() => {
            const { password: _removedPassword, ...rest } = raw;
            return rest;
          })()
        : raw;
    if (merge) {
      await setDoc(doc(db, collectionName, id), payload, { merge: true });
    } else {
      await setDoc(doc(db, collectionName, id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`, rethrow);
  }
};

const firestoreDelete = async (collectionName: string, id: string) => {
  if (!isFirebaseConfigured) return;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
  }
};

// Cuochi demo rimossi dal catalogo (c42–c51 e tutti i residui del vecchio dataset demo-seed-*):
// vengono esclusi subito dalla vetrina su tutti i dispositivi e cancellati da Firestore alla sincronizzazione Admin.
const RETIRED_MOCK_CHEF_IDS = new Set<string>(['c42', 'c43', 'c44', 'c45', 'c46', 'c47', 'c48', 'c49', 'c50', 'c51']);
const isRetiredDemoChef = (id: string, data?: Partial<Chef> & { isDemoSeed?: boolean }): boolean =>
  RETIRED_MOCK_CHEF_IDS.has(id) || id.startsWith('demo-seed-') || data?.isDemoSeed === true;

const seedFirestoreDefaults = async () => {
  if (!isFirebaseConfigured) return;
  try {
    const [chefsSnap, usersSnap, appsSnap, catalogSnap] = await Promise.all([
      getDocs(collection(db, 'chefs')),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'chefApplications')),
      getDoc(doc(db, 'settings', 'catalog'))
    ]);
    const catalogData = catalogSnap.exists() ? catalogSnap.data() : {};
    const deletedChefIds = new Set<string>(catalogData.deletedChefIds || []);
    const deletedUserIds = new Set<string>(catalogData.deletedUserIds || []);
    const deletedAppIds = new Set<string>(catalogData.deletedAppIds || []);

    const writes: Promise<void>[] = [];
    const existingChefIds = new Set(chefsSnap.docs.map(d => d.id));
    chefsSnap.docs.forEach(docSnap => {
      if (isRetiredDemoChef(docSnap.id, docSnap.data() as Chef)) {
        writes.push(deleteDoc(doc(db, 'chefs', docSnap.id)));
      }
    });
    MOCK_CHEFS.map(normalizeChef).forEach(c => {
      if (!existingChefIds.has(c.id) && !deletedChefIds.has(c.id)) {
        writes.push(setDoc(doc(db, 'chefs', c.id), c));
      }
    });

    // Enforce Provincia di Pordenone competence area, clean broken photo URLs, and backfill allergens on existing Firestore chef docs
    chefsSnap.docs.forEach(docSnap => {
      const data = docSnap.data() as Chef;
      if (isRetiredDemoChef(docSnap.id, data)) return;
      const normalized = normalizeChef(data);
      const dishesChanged = JSON.stringify(normalized.dishes) !== JSON.stringify(data.dishes || []);
      const avatarChanged = normalized.avatar !== data.avatar;
      if (
        normalized.location !== data.location ||
        normalized.bio !== data.bio ||
        normalized.fullBio !== data.fullBio ||
        avatarChanged ||
        dishesChanged
      ) {
        writes.push(
          setDoc(
            doc(db, 'chefs', docSnap.id),
            {
              location: normalized.location,
              ...(avatarChanged ? { avatar: normalized.avatar } : {}),
              ...(normalized.bio !== data.bio ? { bio: normalized.bio } : {}),
              ...(normalized.fullBio !== data.fullBio ? { fullBio: normalized.fullBio } : {}),
              ...(dishesChanged ? { dishes: normalized.dishes } : {})
            },
            { merge: true }
          )
        );
      }
    });

    const existingUserIds = new Set(usersSnap.docs.map(d => d.id));
    DEFAULT_USERS.forEach(u => {
      if (!existingUserIds.has(u.id) && (u.role === 'admin' || !deletedUserIds.has(u.id))) {
        writes.push(setDoc(doc(db, 'users', u.id), u));
      }
    });

    // Migrate existing chef user addresses outside Provincia di Pordenone
    usersSnap.docs.forEach(docSnap => {
      const u = docSnap.data() as AppUser;
      if (u.role === 'chef' && Array.isArray(u.addresses) && u.addresses.length > 0) {
        const hasOutOfProvince = u.addresses.some(a => !isPordenoneLocation(a.street || a.city, a.zip));
        if (hasOutOfProvince) {
          const nextAddresses = u.addresses.map(a =>
            isPordenoneLocation(a.street || a.city, a.zip)
              ? a
              : {
                  ...a,
                  street: 'Pordenone (PN), Centro',
                  city: 'Pordenone (PN)',
                  zip: '33170'
                }
          );
          writes.push(setDoc(doc(db, 'users', docSnap.id), { addresses: nextAddresses }, { merge: true }));
        }
      }
    });

    const existingAppIds = new Set(appsSnap.docs.map(d => d.id));
    const defaultAppById = new Map(DEFAULT_APPLICATIONS.map(a => [a.id, a]));
    DEFAULT_APPLICATIONS.forEach(a => {
      if (!existingAppIds.has(a.id) && !deletedAppIds.has(a.id)) {
        writes.push(setDoc(doc(db, 'chefApplications', a.id), a));
      }
    });

    // Migrate existing chef applications outside Provincia di Pordenone
    appsSnap.docs.forEach(docSnap => {
      const appData = docSnap.data() as ChefApplication;
      if (!isPordenoneLocation(appData.location)) {
        const defaultMatch = defaultAppById.get(docSnap.id);
        const resolvedLoc = defaultMatch?.location || 'Pordenone (PN), Centro';
        writes.push(setDoc(doc(db, 'chefApplications', docSnap.id), { location: resolvedLoc }, { merge: true }));
      }
    });

    if (writes.length > 0) {
      await Promise.all(writes);
    }
  } catch (err) {
    console.error('Seeding Firestore defaults failed', err);
  }
};

const normalizeOrderStatus = (rawStatus: unknown): OrderStatus => {
  const s = String(rawStatus || '').trim();
  const lower = s.toLowerCase();
  if (lower === 'pending' || lower === 'in_attesa' || lower === 'ricevuto') return 'PENDING_CONFIRMATION';
  if (lower === 'cancelled' || lower === 'canceled' || lower === 'annullato') return 'CANCELLED';
  if (
    s === 'PENDING_CONFIRMATION' ||
    s === 'CONFIRMED' ||
    s === 'REJECTED' ||
    s === 'CANCELLED' ||
    s === 'PLACED' ||
    s === 'PREPARING' ||
    s === 'READY' ||
    s === 'DELIVERING' ||
    s === 'COMPLETED'
  ) {
    return s;
  }
  return 'PENDING_CONFIRMATION';
};

const isPendingOrderStatus = (rawStatus: unknown): boolean => {
  const s = String(rawStatus || '').trim().toLowerCase();
  return s === 'pending' || s === 'pending_confirmation';
};

const isOrderForChefUser = (order: Order, user: AppUser | null, chefsList: Chef[]): boolean => {
  if (!user || user.role !== 'chef') return false;
  const matchedChef = chefsList.find(c =>
    (c.email && user.email && c.email.toLowerCase().trim() === user.email.toLowerCase().trim()) ||
    c.id === `chef-${user.id}` ||
    c.id === user.id ||
    `usr-${c.id}` === user.id ||
    `usr-${c.id.replace('chef-', '')}` === user.id
  );
  if (matchedChef) {
    if (order.chefId === matchedChef.id) return true;
    if (order.chefName?.trim().toLowerCase() === matchedChef.name.trim().toLowerCase()) return true;
  }
  const fullName = `${user.name} ${user.lastName}`.trim().toLowerCase();
  const brand = (user.brandName || '').trim().toLowerCase();
  const orderChefName = (order.chefName || '').trim().toLowerCase();
  return (
    order.chefId === user.id ||
    order.chefId === `chef-${user.id}` ||
    `usr-${order.chefId}` === user.id ||
    `usr-${String(order.chefId || '').replace('chef-', '')}` === user.id ||
    (Boolean(fullName) && orderChefName === fullName) ||
    (Boolean(brand) && orderChefName === brand)
  );
};

function App() {
  const initialStoredUser = useMemo<AppUser | null>(() => {
    try {
      const saved = localStorage.getItem('mesa_current_user');
      return saved ? (JSON.parse(saved) as AppUser) : null;
    } catch {
      return null;
    }
  }, []);

  const initialNavState = useMemo(() => {
    let rawNav: string | null = null;
    try {
      rawNav = typeof window !== 'undefined' ? localStorage.getItem(MESA_NAV_STATE_KEY) : null;
    } catch {
      rawNav = null;
    }
    return resolveInitialNavState(
      rawNav,
      initialStoredUser,
      typeof window !== 'undefined' ? isAdminAccessPath() : false,
      typeof window !== 'undefined' ? resolveQueryChefId(window.location.search) : null
    );
  }, [initialStoredUser]);

  // Restore active view, role context, chef/order selection cleanly across reload/PWA resume
  const [currentView, setCurrentView] = useState<ViewState>(() => initialNavState.view);
  const [personalTab, setPersonalTab] = useState<PersistedPersonalTab>(
    () => initialNavState.personalTab || (initialStoredUser ? resolvePersonalTab(initialStoredUser.role) : 'profile')
  );
  const [adminTab, setAdminTab] = useState<AdminTabKey>('orders');
  const [childOverlayKeys, setChildOverlayKeys] = useState<string[]>([]);
  const childOverlayCloseMapRef = useRef<Map<string, () => void>>(new Map());
  const backOverlayRegistry = useMemo<BackOverlayRegistry>(
    () => ({
      register: (key, onClose) => {
        childOverlayCloseMapRef.current.set(key, onClose);
        setChildOverlayKeys(prev => (prev.includes(key) ? prev : [...prev, key]));
        return () => {
          childOverlayCloseMapRef.current.delete(key);
          setChildOverlayKeys(prev => (prev.includes(key) ? prev.filter(k => k !== key) : prev));
        };
      },
    }),
    []
  );
  const [pendingRestoreOrderId, setPendingRestoreOrderId] = useState<string | null>(
    () => initialNavState.selectedOrderId || null
  );
  const [pendingRestoreChefId, setPendingRestoreChefId] = useState<string | null>(
    () => initialNavState.selectedChefId || null
  );
  const [verifiedAddress, setVerifiedAddress] = useState<string>(() => {
    const fallback = 'Pordenone (PN), Centro';
    try {
      const saved = localStorage.getItem('mesa_verified_address');
      if (saved && isPordenoneLocation(saved)) return saved;
      localStorage.setItem('mesa_verified_address', fallback);
    } catch {
      // Ignora errori storage (es. browser in-app Google / navigazione privata)
    }
    return fallback;
  });
  const [isAddressGateOpen, setIsAddressGateOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCartBarDismissed, setIsCartBarDismissed] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Catalogo cuochi: quando Firebase è attivo usa l'ultimo snapshot reale sincronizzato (mai i 37 MOCK_CHEFS con cuochi già cancellati)
  const LIVE_CHEFS_CACHE_KEY = 'mesa_live_chefs_snapshot_v1';
  const [chefs, setChefs] = useState<Chef[]>(() => {
    if (!isFirebaseConfigured) {
      return MOCK_CHEFS.map(normalizeChef);
    }
    try {
      const cached = localStorage.getItem(LIVE_CHEFS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return (parsed as Chef[])
            .filter(c => c?.id && !isRetiredDemoChef(c.id, c))
            .map(c => stripSensitiveChefFields(normalizeChef(c)));
        }
      }
    } catch {
      // Ignora eventuale cache corrotta e attende lo snapshot live da Firestore
    }
    return [];
  });
  const [selectedChef, setSelectedChef] = useState<Chef | null>(() => {
    if (!initialNavState.selectedChefId) return null;
    if (!isFirebaseConfigured) {
      return MOCK_CHEFS.map(normalizeChef).find(c => c.id === initialNavState.selectedChefId) || null;
    }
    try {
      const cached = localStorage.getItem(LIVE_CHEFS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Chef[];
        const found = parsed.find(c => c?.id === initialNavState.selectedChefId && !isRetiredDemoChef(c.id, c));
        if (found) return stripSensitiveChefFields(normalizeChef(found));
      }
    } catch {
      // Fallback a ripristino via pendingRestoreChefId appena arriva lo snapshot
    }
    return null;
  });

  // Synchronized registered users & current user session
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => initialStoredUser);

  const [registeredUsers, setRegisteredUsers] = useState<AppUser[]>(DEFAULT_USERS);

  const [chefApplications, setChefApplications] = useState<ChefApplication[]>(DEFAULT_APPLICATIONS);

  const [guestOrderIds, setGuestOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mesa_guest_order_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [unreadOrderAlertIds, setUnreadOrderAlertIds] = useState<string[]>([]);
  const [recentlyPlacedOrderId, setRecentlyPlacedOrderId] = useState<string | null>(null);
  const [ordersViewDeleteConfirm, setOrdersViewDeleteConfirm] = useState<{ mode: 'single' | 'bulk'; order?: Order } | null>(null);
  const [isDeletingOrdersView, setIsDeletingOrdersView] = useState(false);
  const [ordersViewDeleteError, setOrdersViewDeleteError] = useState<string | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [clubSettings, setClubSettings] = useState<ClubSettings>(DEFAULT_CLUB_SETTINGS);
  const [isClubLimitModalOpen, setIsClubLimitModalOpen] = useState(false);
  const [unreadClubAlerts, setUnreadClubAlerts] = useState<
    Array<{
      id: string;
      chefName: string;
      actionLabel: string;
      timestamp: string;
      source: string;
    }>
  >([]);
  const seenChefPlanMapRef = useRef<Record<string, string>>({});
  const hasLoadedInitialChefPlansRef = useRef(false);
  const [paymentModalContext, setPaymentModalContext] = useState<{
    items: CartItem[];
    total: number;
    source: 'cart' | 'direct';
    directPayload?: { dish: Dish; date: string; time: string; deliveryMode: 'delivery' | 'pickup'; preferences: any };
  } | null>(null);
  const [pendingStripeSuccessOrderId, setPendingStripeSuccessOrderId] = useState<string | null>(null);
  const [chefSoundEnabled, setChefSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mesa_chef_sound_alerts');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const [wakeLockEnabled, setWakeLockEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mesa_chef_wake_lock') === 'true';
    } catch {
      return false;
    }
  });
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const wakeLockSentinelRef = useRef<WakeLockSentinel | null>(null);
  const [silencedAlertOrderIds, setSilencedAlertOrderIds] = useState<string[]>([]);

  const prevOrderStatusesRef = useRef<Record<string, OrderStatus>>({});
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedInitialOrdersRef = useRef(false);
  const currentUserRef = useRef<AppUser | null>(currentUser);
  const chefsRef = useRef<Chef[]>(chefs);
  const registeredUsersRef = useRef<AppUser[]>(registeredUsers);
  const chefSoundEnabledRef = useRef<boolean>(chefSoundEnabled);
  const announcedChefSessionRef = useRef<string | null>(null);
  const hasSeededAdminRef = useRef(false);
  const [firebaseAuthUser, setFirebaseAuthUser] = useState<{ uid: string; email: string | null } | null>(null);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    registeredUsersRef.current = registeredUsers;
  }, [registeredUsers]);

  // Restore MESA user profile & track active Firebase Auth identity
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        setFirebaseAuthUser(null);
        return;
      }
      const normalized = fbUser.email?.trim().toLowerCase() || null;
      setFirebaseAuthUser({ uid: fbUser.uid, email: normalized });

      if (!normalized || currentUserRef.current) return;
      if (normalized === ADMIN_EMAIL) {
        const storedAdmin = registeredUsersRef.current.find(u => u.id === 'usr-admin');
        setCurrentUser({
          ...(storedAdmin || {
            id: 'usr-admin',
            name: 'Admin',
            lastName: 'MESA',
            email: ADMIN_EMAIL,
            role: 'admin' as const,
            createdAt: new Date().toLocaleDateString('it-IT'),
            addresses: [],
          }),
          authUid: fbUser.uid,
          email: ADMIN_EMAIL,
          role: 'admin',
        });
        return;
      }
      const matched = registeredUsersRef.current.find(
        u => u.email.trim().toLowerCase() === normalized
      );
      if (matched) {
        setCurrentUser(matched.authUid === fbUser.uid ? matched : { ...matched, authUid: fbUser.uid });
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    chefsRef.current = chefs;
  }, [chefs]);

  useEffect(() => {
    chefSoundEnabledRef.current = chefSoundEnabled;
    try {
      localStorage.setItem('mesa_chef_sound_alerts', String(chefSoundEnabled));
    } catch {
      // Ignora limiti storage
    }
    if (!chefSoundEnabled) {
      setAudioAutoplayBlocked(false);
    }
  }, [chefSoundEnabled]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'chef' || !chefSoundEnabled) return;
    const handleUnlockAttempt = () => {
      void unlockAudioContext().then((unlocked) => {
        if (unlocked) {
          setAudioAutoplayBlocked(false);
        }
      });
    };
    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible') {
        handleUnlockAttempt();
      }
    };
    window.addEventListener('pointerdown', handleUnlockAttempt, { passive: true });
    window.addEventListener('touchstart', handleUnlockAttempt, { passive: true });
    window.addEventListener('keydown', handleUnlockAttempt, { passive: true });
    window.addEventListener('focus', handleUnlockAttempt);
    document.addEventListener('visibilitychange', handleVisibilityResume);
    return () => {
      window.removeEventListener('pointerdown', handleUnlockAttempt);
      window.removeEventListener('touchstart', handleUnlockAttempt);
      window.removeEventListener('keydown', handleUnlockAttempt);
      window.removeEventListener('focus', handleUnlockAttempt);
      document.removeEventListener('visibilitychange', handleVisibilityResume);
    };
  }, [currentUser?.id, currentUser?.role, chefSoundEnabled]);

  // Screen Wake Lock management while Chef shift mode ("Turno attivo / Schermo acceso") is enabled
  useEffect(() => {
    try {
      localStorage.setItem('mesa_chef_wake_lock', String(wakeLockEnabled));
    } catch {}

    const releaseCurrentLock = async () => {
      const sentinel = wakeLockSentinelRef.current;
      wakeLockSentinelRef.current = null;
      if (sentinel) {
        try {
          await sentinel.release();
        } catch {}
      }
      setWakeLockActive(false);
    };

    if (!currentUser || currentUser.role !== 'chef' || !wakeLockEnabled || !wakeLockSupported) {
      void releaseCurrentLock();
      return;
    }

    let cancelled = false;
    const requestLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const navWithWakeLock = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> };
        };
        if (!navWithWakeLock.wakeLock) return;
        const sentinel = await navWithWakeLock.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        wakeLockSentinelRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener?.('release', () => {
          if (wakeLockSentinelRef.current === sentinel) {
            wakeLockSentinelRef.current = null;
            setWakeLockActive(false);
          }
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestLock();
      }
    };

    void requestLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseCurrentLock();
    };
  }, [currentUser?.id, currentUser?.role, wakeLockEnabled, wakeLockSupported]);

  // Public catalog & verified reviews listeners (always readable by guests & signed-in users)
  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsubChefs = onSnapshot(
      collection(db, 'chefs'),
      (snapshot) => {
        const chefsData: Chef[] = snapshot.docs
          .filter(d => !isRetiredDemoChef(d.id, d.data() as Chef))
          .map(d => stripSensitiveChefFields(normalizeChef(d.data() as Chef)));
        setChefs(chefsData);
        setSelectedChef(prev => (prev ? chefsData.find(c => c.id === prev.id) || prev : null));
        try {
          // Salva una copia leggera (senza foto base64 pesanti) per apertura istantanea coerente al prossimo avvio
          const lightSnapshot = chefsData.map(c => ({
            ...c,
            avatar: c.avatar && c.avatar.startsWith('data:') ? '' : c.avatar,
            dishes: (c.dishes || []).map(dish => ({
              ...dish,
              image: dish.image && dish.image.startsWith('data:') ? '' : dish.image,
            })),
          }));
          localStorage.setItem(LIVE_CHEFS_CACHE_KEY, JSON.stringify(lightSnapshot));
        } catch {
          // Ignora limiti di spazio localStorage
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'chefs')
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snapshot) => {
        const revs: OrderReview[] = snapshot.docs.map(d => {
          const data = d.data() as OrderReview;
          return {
            ...data,
            id: data.id || d.id,
            orderId: data.orderId || d.id,
            dishIds: Array.isArray(data.dishIds) ? data.dishIds : [],
          };
        });
        setReviews(revs);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'reviews')
    );

    const unsubPaymentSettings = onSnapshot(
      doc(db, 'settings', 'payments'),
      (snap) => {
        if (snap.exists()) {
          setPaymentSettings(normalizePaymentSettings(snap.data() as Partial<PaymentSettings>));
        }
      },
      () => {
        // Mantiene DEFAULT_PAYMENT_SETTINGS se il documento non esiste ancora
      }
    );

    const unsubClubSettings = onSnapshot(
      doc(db, 'settings', 'club'),
      (snap) => {
        if (snap.exists()) {
          setClubSettings(normalizeClubSettings(snap.data() as Partial<ClubSettings>));
        }
      },
      () => {
        // Mantiene DEFAULT_CLUB_SETTINGS se il documento non esiste ancora
      }
    );

    return () => {
      unsubChefs();
      unsubReviews();
      unsubPaymentSettings();
      unsubClubSettings();
    };
  }, []);

  // Gestione ritorno da Stripe Checkout (?payment=success | ?payment=cancel) senza perdere il carrello
  useEffect(() => {
    const stripeReturn = consumeStripeReturnParams();
    if (!stripeReturn) return;

    if (stripeReturn.status === 'cancel') {
      const restored = restorePendingStripeCart();
      if (restored && restored.length > 0) {
        setCart(restored);
      }
      setIsCartBarDismissed(false);
      setIsCartOpen(true);
      showNotification(
        'Pagamento online annullato: il tuo carrello è rimasto intatto. Puoi riprovare o scegliere un\'altra modalità.',
        {
          title: 'Pagamento Annullato',
          variant: 'warning',
        }
      );
      return;
    }

    if (stripeReturn.status === 'success') {
      clearPendingStripeCart();
      setCart([]);
      setIsCartOpen(false);
      setBookingDish(null);
      setPaymentModalContext(null);
      if (stripeReturn.orderId) {
        setPendingStripeSuccessOrderId(stripeReturn.orderId);
        setRecentlyPlacedOrderId(stripeReturn.orderId);
      }
      setCurrentView(ViewState.ORDERS);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showNotification(
        'Pagamento elettronico confermato! Lo chef ha ricevuto il tuo ordine.',
        {
          title: 'Pagamento Completato',
          variant: 'success',
        }
      );
    }
  }, []);

  // Gestione ritorno da Stripe Billing per MESA Club (?club=success | ?club=cancel) senza perdere il carrello
  useEffect(() => {
    const clubReturn = consumeClubReturnParams();
    if (!clubReturn) return;

    const restored = restorePendingStripeCart();
    if (restored && restored.length > 0) {
      setCart(restored);
      setIsCartBarDismissed(false);
    }

    if (clubReturn.status === 'cancel') {
      showNotification(
        'Abbonamento MESA Club Cuoco non completato. Puoi attivarlo quando preferisci dalla tua Area Cuoco.',
        {
          title: 'Abbonamento Annullato',
          variant: 'info',
        }
      );
      return;
    }

    if (clubReturn.status === 'success') {
      clearPendingStripeCart();
      setPersonalTab('mesa-club');
      setCurrentView(ViewState.PROFILE);
      showNotification(
        `Benvenuto in MESA Club Cuoco (${
          clubReturn.interval === 'annual' ? 'Annuale' : 'Mensile'
        })! Ora hai piatti vendibili illimitati con commissione ridotta al ${clubSettings.clubCommissionPct}%.`,
        {
          title: 'MESA Club Cuoco Attivo',
          variant: 'success',
        }
      );
    }
  }, []);

  const matchedLoggedInChefId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'chef') return null;
    const found = chefs.find((c) => matchesChefUser(c, currentUser));
    return found?.id || null;
  }, [currentUser, chefs]);

  const hasBackfilledChefAuthUidsRef = useRef(false);

  // Riallineamento globale automatico (Admin): garantisce che TUTTI i cuochi già esistenti su Firestore
  // abbiano authUid, userId ed email sincronizzati, così le notifiche ordini funzionano per ogni cuoco.
  useEffect(() => {
    if (!isFirebaseConfigured || currentUser?.role !== 'admin') return;
    if (hasBackfilledChefAuthUidsRef.current) return;
    if (chefs.length === 0 || registeredUsers.length === 0) return;

    const chefUsers = registeredUsers.filter((u) => u.role === 'chef');
    if (chefUsers.length === 0) return;

    hasBackfilledChefAuthUidsRef.current = true;
    chefs.forEach((chef) => {
      const matchedUser = chefUsers.find((u) => matchesChefUser(chef, u));
      if (!matchedUser) return;
      const desiredAuthUid = matchedUser.authUid || matchedUser.id;
      const desiredEmail = (matchedUser.email || '').trim().toLowerCase();
      const patch: Record<string, string> = {};
      if (desiredAuthUid && chef.authUid !== desiredAuthUid) {
        patch.authUid = desiredAuthUid;
      }
      if (matchedUser.id && chef.userId !== matchedUser.id) {
        patch.userId = matchedUser.id;
      }
      if (desiredEmail && (chef.email || '').trim().toLowerCase() !== desiredEmail) {
        patch.email = desiredEmail;
      }
      if (Object.keys(patch).length > 0) {
        void firestoreWrite('chefs', chef.id, patch, true);
      }
    });
  }, [currentUser?.role, chefs, registeredUsers]);

  // Allinea automaticamente authUid e userId sul documento chefs/{id} quando il Cuoco accede,
  // così tutti i futuri ordini ricevono sempre il chefAuthUid corretto per le notifiche live.
  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseAuthUser?.uid || !currentUser || currentUser.role !== 'chef') return;
    if (!matchedLoggedInChefId) return;
    const matchedChef = chefs.find((c) => c.id === matchedLoggedInChefId);
    if (!matchedChef) return;
    if (matchedChef.authUid !== firebaseAuthUser.uid || matchedChef.userId !== currentUser.id) {
      void firestoreWrite(
        'chefs',
        matchedChef.id,
        {
          authUid: firebaseAuthUser.uid,
          userId: currentUser.id,
        },
        true
      );
    }
  }, [firebaseAuthUser?.uid, currentUser?.id, currentUser?.role, matchedLoggedInChefId, chefs]);

  // Scoped realtime listeners aligned with Firestore security rules
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!firebaseAuthUser?.uid) {
      hasLoadedInitialOrdersRef.current = false;
      prevOrderStatusesRef.current = {};
      knownOrderIdsRef.current = new Set();
      setOrders([]);
      return;
    }

    const fbUid = firebaseAuthUser.uid;
    const fbEmail = firebaseAuthUser.email;
    const activeUserSnapshot = currentUserRef.current;
    const isAdminSession =
      activeUserSnapshot?.role === 'admin' || fbEmail === ADMIN_EMAIL;
    const isChefSession = activeUserSnapshot?.role === 'chef';

    const unsubs: Array<() => void> = [];

    if (isAdminSession && !hasSeededAdminRef.current) {
      hasSeededAdminRef.current = true;
      void seedFirestoreDefaults();
    }

    const processOrdersBatch = (ordersData: Order[]) => {
      ordersData.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

      const activeUser = currentUserRef.current;
      const activeChefs = chefsRef.current;
      const prevMap = prevOrderStatusesRef.current;
      const knownIds = knownOrderIdsRef.current;

      if (hasLoadedInitialOrdersRef.current && activeUser) {
        // 1. Chef Real-Time Alert: new pending orders targeting logged-in chef
        if (activeUser.role === 'chef') {
          const incomingChefOrders = ordersData.filter(
            order =>
              !knownIds.has(order.id) &&
              isPendingOrderStatus(order.status) &&
              isOrderForChefUser(order, activeUser, activeChefs)
          );
          if (incomingChefOrders.length > 0) {
            const newest = incomingChefOrders[0];
            const dishTitle = newest.items[0]?.name || 'Nuovo piatto';
            setUnreadOrderAlertIds(prev =>
              Array.from(new Set([...prev, ...incomingChefOrders.map(o => o.id)]))
            );
            if (chefSoundEnabledRef.current) {
              void playNewOrderChime().then((played) => {
                setAudioAutoplayBlocked(!played);
              });
            }
            if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('MESA Cuoco — Nuovo Ordine Ricevuto!', {
                  body:
                    incomingChefOrders.length === 1
                      ? `#${newest.id.split('-')[0]} • ${dishTitle} (€${newest.total.toFixed(2)})`
                      : `Hai ricevuto ${incomingChefOrders.length} nuovi ordini in attesa di conferma!`,
                });
              } catch {}
            }
            showNotification(
              incomingChefOrders.length === 1
                ? `#${newest.id.split('-')[0]} • ${dishTitle} (€${newest.total.toFixed(2)})`
                : `${incomingChefOrders.length} nuovi ordini in attesa di conferma!`,
              {
                title: 'Nuovo ordine ricevuto!',
                variant: 'chef',
                actionLabel: 'Vedi Ordini',
                onAction: () => {
                  setSelectedOrder(newest);
                  setCurrentView(ViewState.ORDERS);
                },
              }
            );
          }

          // Also notify chef in real time if a client cancels a pending order
          const cancelledChefOrders = ordersData.filter(order => {
            const prevStatus = prevMap[order.id];
            return (
              Boolean(prevStatus && prevStatus !== order.status) &&
              order.status === 'CANCELLED' &&
              isOrderForChefUser(order, activeUser, activeChefs)
            );
          });
          if (cancelledChefOrders.length > 0) {
            const cancelledOrder = cancelledChefOrders[0];
            setUnreadOrderAlertIds(prev => prev.filter(id => !cancelledChefOrders.some(c => c.id === id)));
            showNotification(
              `Ordine ${formatOrderCode(cancelledOrder.id)} annullato dal cliente.`,
              {
                title: 'Ordine Annullato',
                variant: 'warning',
                actionLabel: 'Dettagli',
                onAction: () => {
                  setSelectedOrder(cancelledOrder);
                  setCurrentView(ViewState.ORDERS);
                },
              }
            );
          }
        }

        // 1b. Admin Real-Time Alert: qualsiasi nuovo ordine generato da un cliente
        if (activeUser.role === 'admin') {
          const incomingAdminOrders = ordersData.filter(
            (order) => !knownIds.has(order.id) && order.status !== 'CANCELLED'
          );
          if (incomingAdminOrders.length > 0) {
            const newest = incomingAdminOrders[0];
            const code = formatOrderCode(newest.id);
            const dishTitle = newest.items[0]?.name || 'Piatto MESA';
            const customerLabel = newest.customerName || 'Cliente';
            setUnreadOrderAlertIds((prev) =>
              Array.from(new Set([...prev, ...incomingAdminOrders.map((o) => o.id)]))
            );
            void playNewOrderChime().catch(() => {});
            if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('MESA Admin — Nuovo Ordine Ricevuto!', {
                  body:
                    incomingAdminOrders.length === 1
                      ? `${code} • ${customerLabel} → ${newest.chefName} (${dishTitle} • €${newest.total.toFixed(2)})`
                      : `${incomingAdminOrders.length} nuovi ordini appena ricevuti su MESA!`,
                });
              } catch {}
            }
            showNotification(
              incomingAdminOrders.length === 1
                ? `${code} • ${customerLabel} → ${newest.chefName} (€${newest.total.toFixed(2)})`
                : `${incomingAdminOrders.length} nuovi ordini appena ricevuti su MESA!`,
              {
                title: 'Nuovo Ordine su MESA!',
                variant: 'chef',
                actionLabel: 'Apri Ordini',
                onAction: () => {
                  setAdminTab('orders');
                  setCurrentView(ViewState.ADMIN_DASHBOARD);
                },
              }
            );
          }
        }

        // 2. Client Real-Time Alert: order status updates for logged-in client
        const updatedClientOrders = ordersData.filter(order => {
          const prevStatus = prevMap[order.id];
          return (
            Boolean(prevStatus && prevStatus !== order.status && (order.userId === activeUser.id || order.customerId === fbUid)) &&
            order.status !== 'CANCELLED'
          );
        });

        if (updatedClientOrders.length > 0) {
          setUnreadOrderAlertIds(prev =>
            Array.from(new Set([...prev, ...updatedClientOrders.map(o => o.id)]))
          );
          const latestUpdated = updatedClientOrders[0];
          const label = ORDER_STATUS_LABELS[latestUpdated.status] || latestUpdated.status;
          const code = `#${latestUpdated.id.split('-')[0]}`;
          let variant: ToastVariant = 'info';
          let title = 'Aggiornamento Ordine';
          let msg = `Ordine ${code}: ${label}`;

          if (latestUpdated.status === 'CONFIRMED' || latestUpdated.status === 'PLACED') {
            variant = 'success';
            title = 'Ordine Confermato';
            msg = `Ordine ${code} confermato da ${formatChefDisplayName(latestUpdated.chefName)}!`;
          } else if (latestUpdated.status === 'REJECTED') {
            variant = 'error';
            title = 'Ordine Rifiutato';
            msg = `Ordine ${code} rifiutato da ${formatChefDisplayName(latestUpdated.chefName)}.`;
          } else if (latestUpdated.status === 'PREPARING') {
            variant = 'info';
            title = 'In Cucina';
            msg = `${formatChefDisplayName(latestUpdated.chefName)} sta preparando l'ordine ${code}!`;
          } else if (latestUpdated.status === 'READY') {
            variant = 'success';
            title = 'Ordine Pronto!';
            msg = `Ordine ${code} pronto per ${latestUpdated.deliveryMode === 'delivery' ? 'la consegna' : 'il ritiro'}!`;
          } else if (latestUpdated.status === 'DELIVERING') {
            variant = 'info';
            title = 'In Consegna';
            msg = `Il rider sta arrivando con il tuo ordine ${code}!`;
          } else if (latestUpdated.status === 'COMPLETED') {
            variant = 'success';
            title = 'Ordine Completato';
            msg = `Ordine ${code} completato! Buon appetito.`;
          }

          showNotification(msg, {
            title,
            variant,
            actionLabel: 'Vedi Ordine',
            onAction: () => {
              setSelectedOrder(latestUpdated);
              setCurrentView(ViewState.ORDERS);
            },
          });
        }
      }

      hasLoadedInitialOrdersRef.current = true;
      const nextMap: Record<string, OrderStatus> = {};
      const nextIds = new Set<string>();
      ordersData.forEach(o => {
        nextMap[o.id] = o.status;
        nextIds.add(o.id);
      });
      prevOrderStatusesRef.current = nextMap;
      knownOrderIdsRef.current = nextIds;

      const scopedOrders = !activeUser
        ? []
        : activeUser.role === 'admin'
          ? ordersData
          : activeUser.role === 'chef'
            ? ordersData.filter(
                o =>
                  o.userId === activeUser.id ||
                  o.customerId === fbUid ||
                  o.chefAuthUid === fbUid ||
                  isOrderForChefUser(o, activeUser, activeChefs)
              )
            : ordersData.filter(o => o.userId === activeUser.id || o.customerId === activeUser.id || o.customerId === fbUid);
      setOrders(scopedOrders);
    };

    if (isAdminSession) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snapshot) => {
            const users: AppUser[] = snapshot.docs.map(d => d.data() as AppUser);
            setRegisteredUsers(users);
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'orders'),
          (snapshot) => {
            const ordersData = snapshot.docs.map(d => parseOrderDocument(d.id, d.data()));
            processOrdersBatch(ordersData);
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'orders')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'chefApplications'),
          (snapshot) => {
            const apps: ChefApplication[] = snapshot.docs.map(d => d.data() as ChefApplication);
            setChefApplications(apps);
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'chefApplications')
        )
      );
    } else {
      // Non-admin: query strictly own user document(s) allowed by firestore.rules
      const userSnapshots = new Map<string, Map<string, AppUser>>();
      const syncScopedUsers = () => {
        const merged = new Map<string, AppUser>();
        userSnapshots.forEach(bucket => {
          bucket.forEach((u, id) => merged.set(id, u));
        });
        const ownUsers = Array.from(merged.values());
        if (ownUsers.length === 0) return;

        setRegisteredUsers(prev => {
          const next = [...prev];
          ownUsers.forEach(u => {
            const idx = next.findIndex(item => item.id === u.id);
            if (idx >= 0) next[idx] = u;
            else next.push(u);
          });
          return next;
        });

        const active = currentUserRef.current;
        const ownMatch = ownUsers.find(u => (active && u.id === active.id) || u.authUid === fbUid) || ownUsers[0];
        if (ownMatch && active && ownMatch.id === active.id) {
          const prevAddrs = JSON.stringify(active.addresses || []);
          const nextAddrs = JSON.stringify(ownMatch.addresses || []);
          if (prevAddrs !== nextAddrs || active.role !== ownMatch.role || active.avatarUrl !== ownMatch.avatarUrl) {
            setCurrentUser(prev => (prev ? { ...prev, ...ownMatch, password: prev.password } : ownMatch));
          }
        }
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), where('authUid', '==', fbUid)),
          (snapshot) => {
            const bucket = new Map<string, AppUser>();
            snapshot.docs.forEach(d => bucket.set(d.id, d.data() as AppUser));
            userSnapshots.set('uid', bucket);
            syncScopedUsers();
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'users(authUid)')
        )
      );

      if (fbEmail) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'users'), where('email', '==', fbEmail)),
            (snapshot) => {
              const bucket = new Map<string, AppUser>();
              snapshot.docs.forEach(d => bucket.set(d.id, d.data() as AppUser));
              userSnapshots.set('email', bucket);
              syncScopedUsers();
            },
            (error) => handleFirestoreError(error, OperationType.GET, 'users(email)')
          )
        );
      }

      // Scoped orders listeners: customerId == fbUid (+ chefAuthUid == fbUid for chefs)
      const orderBuckets = new Map<string, Map<string, Order>>();
      const emitMergedOrders = () => {
        const merged = new Map<string, Order>();
        orderBuckets.forEach(bucket => {
          bucket.forEach((order, id) => merged.set(id, order));
        });
        processOrdersBatch(Array.from(merged.values()));
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('customerId', '==', fbUid)),
          (snapshot) => {
            const bucket = new Map<string, Order>();
            snapshot.docs.forEach(d => bucket.set(d.id, parseOrderDocument(d.id, d.data())));
            orderBuckets.set('customer', bucket);
            emitMergedOrders();
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'orders(customer)')
        )
      );

      if (isChefSession) {
        const chefIdCandidates = Array.from(
          new Set(
            [
              fbUid,
              `chef-${fbUid}`,
              activeUserSnapshot?.id || '',
              activeUserSnapshot?.id ? `chef-${activeUserSnapshot.id}` : '',
              matchedLoggedInChefId || '',
            ].filter(Boolean)
          )
        );

        unsubs.push(
          onSnapshot(
            query(collection(db, 'orders'), where('chefAuthUid', '==', fbUid)),
            (snapshot) => {
              const bucket = new Map<string, Order>();
              snapshot.docs.forEach(d => bucket.set(d.id, parseOrderDocument(d.id, d.data())));
              orderBuckets.set('chefAuth', bucket);
              emitMergedOrders();
            },
            (error) => handleFirestoreError(error, OperationType.GET, 'orders(chefAuthUid)')
          )
        );

        if (activeUserSnapshot?.id && activeUserSnapshot.id !== fbUid) {
          unsubs.push(
            onSnapshot(
              query(collection(db, 'orders'), where('chefAuthUid', '==', activeUserSnapshot.id)),
              (snapshot) => {
                const bucket = new Map<string, Order>();
                snapshot.docs.forEach(d => bucket.set(d.id, parseOrderDocument(d.id, d.data())));
                orderBuckets.set('chefAuthUserId', bucket);
                emitMergedOrders();
              },
              () => {}
            )
          );
        }

        if (fbEmail) {
          unsubs.push(
            onSnapshot(
              query(collection(db, 'orders'), where('chefEmail', '==', fbEmail)),
              (snapshot) => {
                const bucket = new Map<string, Order>();
                snapshot.docs.forEach(d => bucket.set(d.id, parseOrderDocument(d.id, d.data())));
                orderBuckets.set('chefEmail', bucket);
                emitMergedOrders();
              },
              () => {}
            )
          );
        }

        chefIdCandidates.forEach((cid, idx) => {
          unsubs.push(
            onSnapshot(
              query(collection(db, 'orders'), where('chefId', '==', cid)),
              (snapshot) => {
                const bucket = new Map<string, Order>();
                snapshot.docs.forEach(d => bucket.set(d.id, parseOrderDocument(d.id, d.data())));
                orderBuckets.set(`chefId_${idx}`, bucket);
                emitMergedOrders();
              },
              () => {}
            )
          );
        });
      }

      // Scoped chefApplications listener (own applications only)
      const appBuckets = new Map<string, Map<string, ChefApplication>>();
      const emitMergedApps = () => {
        const merged = new Map<string, ChefApplication>();
        appBuckets.forEach(bucket => {
          bucket.forEach((app, id) => merged.set(id, app));
        });
        if (merged.size > 0) {
          setChefApplications(Array.from(merged.values()));
        }
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'chefApplications'), where('authUid', '==', fbUid)),
          (snapshot) => {
            const bucket = new Map<string, ChefApplication>();
            snapshot.docs.forEach(d => bucket.set(d.id, d.data() as ChefApplication));
            appBuckets.set('authUid', bucket);
            emitMergedApps();
          },
          (error) => handleFirestoreError(error, OperationType.GET, 'chefApplications(authUid)')
        )
      );

      if (fbEmail) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'chefApplications'), where('email', '==', fbEmail)),
            (snapshot) => {
              const bucket = new Map<string, ChefApplication>();
              snapshot.docs.forEach(d => bucket.set(d.id, d.data() as ChefApplication));
              appBuckets.set('email', bucket);
              emitMergedApps();
            },
            (error) => handleFirestoreError(error, OperationType.GET, 'chefApplications(email)')
          )
        );
      }
    }

    return () => {
      unsubs.forEach(fn => fn());
    };
  }, [firebaseAuthUser?.uid, firebaseAuthUser?.email, currentUser?.id, currentUser?.role, matchedLoggedInChefId]);

  useEffect(() => {
    if (currentUser) {
      try {
        const lightweightUser =
          currentUser.avatarUrl && currentUser.avatarUrl.startsWith('data:')
            ? { ...currentUser, avatarUrl: '' }
            : currentUser;
        localStorage.setItem('mesa_current_user', JSON.stringify(lightweightUser));
      } catch {
        // Ignora errori di quota o storage bloccato
      }
      // Sync current user to Firebase only when Firebase Auth session is active
      if (!isFirebaseConfigured || firebaseAuthUser?.uid) {
        firestoreWrite('users', currentUser.id, currentUser, true);
      }
    } else {
      try {
        localStorage.removeItem('mesa_current_user');
      } catch {
        // Ignora errori storage
      }
    }
  }, [currentUser, firebaseAuthUser?.uid]);

  // Keep active verifiedAddress synced with the user's verified addresses (reset/fallback on deletion)
  useEffect(() => {
    if (!currentUser) return;
    const safeAddresses = Array.isArray(currentUser.addresses) ? currentUser.addresses : [];
    const formattedList = safeAddresses
      .filter(a => a && a.isVerified)
      .map(a => `${a.street}, ${a.city}, ${a.zip}`);

    setVerifiedAddress(prev => {
      if (prev && formattedList.includes(prev)) {
        return prev;
      }
      const nextAddr = formattedList[0] || '';
      try {
        if (nextAddr) {
          localStorage.setItem('mesa_verified_address', nextAddr);
        } else {
          localStorage.removeItem('mesa_verified_address');
        }
      } catch {
        // Ignora errori storage
      }
      return nextAddr;
    });
  }, [currentUser]);

  // Load favorites from the signed-in user's profile (preserving guest selections on login)
  useEffect(() => {
    if (currentUser) {
      setFavorites(prev => Array.from(new Set([...(currentUser.favoriteDishIds || []), ...prev])));
    } else {
      setFavorites([]);
    }
  }, [currentUser?.id]);

  const handleAddressVerified = (addressString: string) => {
    setVerifiedAddress(addressString);
    try {
      localStorage.setItem('mesa_verified_address', addressString);
    } catch {
      // Ignora errori storage
    }
    
    if (currentUser) {
      const parts = addressString.split(',');
      const street = parts[0]?.trim() || addressString;
      const city = parts[1]?.trim() || 'Pordenone';
      const zip = parts[2]?.trim() || '33170';
      
      const newAddr: UserAddress = {
        id: 'addr-' + Date.now(),
        street,
        city,
        zip,
        isVerified: true
      };
      
      const updatedUser: AppUser = {
        ...currentUser,
        addresses: [newAddr, ...currentUser.addresses.filter(a => a.street !== street)]
      };
      
      setCurrentUser(updatedUser);
      setRegisteredUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
    }
    
    navigateTo(ViewState.HOME);
    showNotification("Copertura MESA verificata con successo! 🍕");
  };

  const handleSaveChefDishes = async (chefId: string, dishes: Dish[]): Promise<boolean> => {
    try {
      const sanitizedDishes: Dish[] = dishes.map((d) => ({
        ...d,
        name: sanitizeText(d.name, TEXT_LIMITS.DISH_NAME),
        description: sanitizeText(d.description, TEXT_LIMITS.DISH_DESC),
        ...(d.preparation ? { preparation: sanitizeText(d.preparation, TEXT_LIMITS.DISH_PREP) } : {}),
        ...(Array.isArray(d.tags) ? { tags: d.tags.map(t => sanitizeText(t, 40)).filter(Boolean) } : {}),
        ...(Array.isArray(d.ingredients) ? { ingredients: d.ingredients.map(i => sanitizeText(i, 60)).filter(Boolean) } : {}),
      }));
      await firestoreWrite('chefs', chefId, { dishes: sanitizedDishes }, true, true);
      setChefs(prev => prev.map(c => (c.id === chefId ? { ...c, dishes: sanitizedDishes } : c)));
      if (selectedChef && selectedChef.id === chefId) {
        setSelectedChef(prev => (prev ? { ...prev, dishes: sanitizedDishes } : prev));
      }
      showNotification('Piatto e foto salvati e sincronizzati con il catalogo MESA! 🍽️');
      return true;
    } catch (err) {
      console.error('Errore salvataggio piatti:', err);
      showNotification('Errore durante il salvataggio del piatto. Verifica le dimensioni della foto.');
      return false;
    }
  };

  const handleToggleChefPause = async (chefId: string, nextPaused: boolean): Promise<boolean> => {
    try {
      await firestoreWrite('chefs', chefId, { isPaused: nextPaused }, true, true);
      setChefs(prev => prev.map(c => (c.id === chefId ? { ...c, isPaused: nextPaused } : c)));
      if (selectedChef && selectedChef.id === chefId) {
        setSelectedChef(prev => (prev ? { ...prev, isPaused: nextPaused } : prev));
      }
      showNotification(
        nextPaused
          ? 'Cucina messa in pausa: non riceverai nuovi ordini finché non la riapri.'
          : 'Cucina riaperta: ora i clienti possono ordinare di nuovo i tuoi piatti!',
        { variant: nextPaused ? 'info' : 'success' }
      );
      return true;
    } catch (err) {
      console.error('Errore cambio stato pausa cucina:', err);
      showNotification('Impossibile aggiornare lo stato della cucina. Riprova.', { variant: 'error' });
      return false;
    }
  };

  const handleSavePaymentSettings = async (nextSettings: PaymentSettings): Promise<boolean> => {
    const normalized = normalizePaymentSettings(nextSettings);
    try {
      await firestoreWrite('settings', 'payments', normalized, true, true);
      setPaymentSettings(normalized);
      showNotification('Impostazioni pagamenti aggiornate e sincronizzate!', {
        title: 'Pagamenti MESA',
        variant: 'success',
      });
      return true;
    } catch (err) {
      console.error('Errore salvataggio settings/payments:', err);
      showNotification('Impossibile salvare le impostazioni pagamenti su Firestore.', {
        variant: 'error',
      });
      return false;
    }
  };

  const handleUpdateChef = async (updatedChef: Chef): Promise<boolean> => {
    if (!isPordenoneLocation(updatedChef.location)) {
      showNotification('Area di competenza limitata: l\'indirizzo del cuoco deve trovarsi nella Provincia di Pordenone (PN).');
      return false;
    }

    try {
      const normalizedLocation = normalizeLocationToPordenone(updatedChef.location);
      const chefToSave: Chef = stripSensitiveChefFields({
        ...updatedChef,
        name: sanitizeText(updatedChef.name, TEXT_LIMITS.BRAND_NAME),
        bio: sanitizeText(updatedChef.bio, TEXT_LIMITS.CHEF_BIO),
        location: sanitizeText(normalizedLocation, TEXT_LIMITS.ADDRESS_STREET),
        ...(updatedChef.phone ? { phone: sanitizeText(updatedChef.phone, TEXT_LIMITS.PHONE) } : {}),
      });
      await firestoreWrite('chefs', chefToSave.id, chefToSave, true, true);
      setChefs(prev => prev.map(c => c.id === chefToSave.id ? chefToSave : c));
      if (selectedChef && selectedChef.id === chefToSave.id) {
        setSelectedChef(chefToSave);
      }

      const matchedComune = findPordenoneComune(normalizedLocation);
      const resolvedCity = matchedComune ? `${matchedComune.name} (PN)` : 'Pordenone (PN)';
      const resolvedZip = resolvePordenoneZip(normalizedLocation);

      // Auto-propagate changes to registeredUsers list & Firestore
      const nextUsers = registeredUsers.map(u => {
        const isMatch = u.id === chefToSave.id.replace('chef-', '') ||
                        u.email.trim().toLowerCase() === (chefToSave.email || '').trim().toLowerCase() ||
                        u.name.trim().toLowerCase() === chefToSave.name.trim().toLowerCase() ||
                        `${u.name} ${u.lastName}`.trim().toLowerCase() === chefToSave.name.trim().toLowerCase();
        if (isMatch && u.role === 'chef') {
          const nameParts = chefToSave.name.trim().split(' ');
          const first = nameParts[0] || u.name;
          const last = nameParts.slice(1).join(' ') || '';

          const updatedUser: AppUser = {
            ...u,
            name: first,
            lastName: last,
            email: chefToSave.email || u.email,
            password: chefToSave.password || u.password,
            ...(chefToSave.avatar ? { avatarUrl: chefToSave.avatar } : {})
          };

          if (chefToSave.location) {
            updatedUser.addresses = [
              { id: `addr-${chefToSave.id}`, street: chefToSave.location, city: resolvedCity, zip: resolvedZip, isVerified: true }
            ];
          }

          firestoreWrite('users', updatedUser.id, updatedUser, true);
          if (currentUser && currentUser.id === u.id) {
            setCurrentUser(updatedUser);
          }
          return updatedUser;
        }
        return u;
      });
      setRegisteredUsers(nextUsers);

      // Sync avatar to matching chefApplications if any
      if (updatedChef.avatar && updatedChef.email) {
        const chefEmail = updatedChef.email.trim().toLowerCase();
        setChefApplications(prev =>
          prev.map(a => {
            if (a.email.trim().toLowerCase() === chefEmail) {
              firestoreWrite('chefApplications', a.id, { avatarUrl: updatedChef.avatar }, true);
              return { ...a, avatarUrl: updatedChef.avatar };
            }
            return a;
          })
        );
      }

      showNotification(`Profilo di ${formatChefDisplayName(updatedChef.name)} aggiornato e sincronizzato! 🧑‍🍳`);
      return true;
    } catch (err) {
      console.error('Errore aggiornamento profilo chef:', err);
      showNotification('Errore durante il salvataggio del profilo chef.');
      return false;
    }
  };

  const handleUpdateApplication = async (appId: string, patch: Partial<ChefApplication>) => {
    const targetApp = chefApplications.find(a => a.id === appId);
    await firestoreWrite('chefApplications', appId, patch, true, true);
    setChefApplications(prev =>
      prev.map(a => (a.id === appId ? { ...a, ...patch } : a))
    );

    if (patch.avatarUrl && targetApp) {
      const appEmail = (targetApp.email || '').trim().toLowerCase();
      const matchedUsers = registeredUsers.filter(
        u => (targetApp.userId && u.id === targetApp.userId) || u.email.trim().toLowerCase() === appEmail
      );
      matchedUsers.forEach(u => {
        const updatedUser: AppUser = { ...u, avatarUrl: patch.avatarUrl };
        firestoreWrite('users', updatedUser.id, { avatarUrl: patch.avatarUrl }, true);
        if (currentUser && currentUser.id === updatedUser.id) {
          setCurrentUser(updatedUser);
        }
      });
      if (matchedUsers.length > 0) {
        setRegisteredUsers(prev =>
          prev.map(u =>
            matchedUsers.some(m => m.id === u.id) ? { ...u, avatarUrl: patch.avatarUrl } : u
          )
        );
      }

      const matchedChef = chefs.find(
        c =>
          (targetApp.userId && c.id === `chef-${targetApp.userId}`) ||
          c.id === `chef-${appId.toLowerCase()}` ||
          (c.email && c.email.trim().toLowerCase() === appEmail)
      );
      if (matchedChef) {
        firestoreWrite('chefs', matchedChef.id, { avatar: patch.avatarUrl }, true);
        setChefs(prev =>
          prev.map(c => (c.id === matchedChef.id ? { ...c, avatar: patch.avatarUrl! } : c))
        );
      }
    }
    showNotification('Foto candidatura aggiornata e sincronizzata! 📸');
  };

  const handleAddChef = (newChef: Chef) => {
    setChefs(prev => {
      if (prev.some(c => c.id === newChef.id)) {
        return prev.map(c => c.id === newChef.id ? newChef : c);
      }
      return [newChef, ...prev];
    });
    firestoreWrite('chefs', newChef.id, newChef);
    showNotification(`${formatChefDisplayName(newChef.name)} registrato con successo nel database partner MESA! 🎉`);
  };

  const handleDeleteChef = async (chefId: string, deleteLinkedUser = false) => {
    const targetChef = chefs.find(c => c.id === chefId);
    const chefName = targetChef?.name || chefId;

    await firestoreDelete('chefs', chefId);
    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'settings', 'catalog'), { deletedChefIds: arrayUnion(chefId) }, { merge: true });
      } catch (err) {
        console.error('Failed to record deleted chef id', err);
      }
    }

    setChefs(prev => prev.filter(c => c.id !== chefId));
    setCart(prev => prev.filter(item => item.chefId !== chefId));
    if (selectedChef && selectedChef.id === chefId) {
      setSelectedChef(null);
      if (currentView === ViewState.CHEF_PROFILE || currentView === ViewState.PUBLIC_STOREFRONT) {
        setCurrentView(ViewState.HOME);
      }
    }

    if (deleteLinkedUser && targetChef) {
      const linkedUser = registeredUsers.find(u =>
        u.role === 'chef' && (
          u.id === chefId.replace('chef-', '') ||
          (targetChef.email && u.email.trim().toLowerCase() === targetChef.email.trim().toLowerCase()) ||
          `${u.name} ${u.lastName}`.trim().toLowerCase() === targetChef.name.trim().toLowerCase()
        )
      );
      if (linkedUser) {
        await firestoreDelete('users', linkedUser.id);
        setRegisteredUsers(prev => prev.filter(u => u.id !== linkedUser.id));
        if (currentUser && currentUser.id === linkedUser.id) {
          setCurrentUser(null);
        }
      }
    }

    showNotification(`Cuoco "${chefName}" eliminato definitivamente dal catalogo.`);
  };

  const handleChefSubmitApplication = async (newApp: ChefApplication, chosenPassword?: string) => {
    const normalizedEmail = newApp.email.trim().toLowerCase();
    const existingUser = registeredUsers.find(
      u =>
        (newApp.userId && u.id === newApp.userId) ||
        u.email.trim().toLowerCase() === normalizedEmail
    );

    const safeLocation = normalizeLocationToPordenone(newApp.location);
    const matchedComune = findPordenoneComune(safeLocation);
    const locParts = safeLocation.split(',');
    const parsedStreet = locParts[0]?.trim() || safeLocation;
    const parsedCity = matchedComune ? `${matchedComune.name} (PN)` : 'Pordenone (PN)';
    const parsedZip = resolvePordenoneZip(safeLocation);

    let syncedUserId = existingUser?.id || newApp.userId;

    if (existingUser) {
      const hasAddress = existingUser.addresses.some(
        a => a.street.trim().toLowerCase() === parsedStreet.toLowerCase()
      );
      const updatedUser: AppUser = {
        ...existingUser,
        phone: newApp.phone || existingUser.phone,
        brandName: newApp.brandName || existingUser.brandName,
        ...(newApp.avatarUrl ? { avatarUrl: newApp.avatarUrl } : {}),
        ...(chosenPassword && !existingUser.password ? { password: chosenPassword } : {}),
        addresses: hasAddress
          ? existingUser.addresses
          : [
              {
                id: `addr-${newApp.id}`,
                street: parsedStreet,
                city: parsedCity,
                zip: parsedZip,
                isVerified: false
              },
              ...existingUser.addresses
            ]
      };
      await firestoreWrite('users', updatedUser.id, updatedUser, true);
      setRegisteredUsers(prev => prev.map(u => (u.id === updatedUser.id ? updatedUser : u)));
      if (currentUser && currentUser.id === updatedUser.id) {
        setCurrentUser(updatedUser);
      }
    } else {
      const nameParts = (newApp.fullName || 'Chef MESA').trim().split(' ');
      const createdUser: AppUser = {
        id: `usr-${newApp.id.toLowerCase()}`,
        name: nameParts[0] || 'Chef',
        lastName: nameParts.slice(1).join(' ') || 'MESA',
        email: normalizedEmail,
        phone: newApp.phone,
        brandName: newApp.brandName,
        ...(newApp.avatarUrl ? { avatarUrl: newApp.avatarUrl } : {}),
        role: 'chef',
        createdAt: new Date().toLocaleDateString('it-IT'),
        trialStartedAt: new Date().toISOString(),
        addresses: [
          {
            id: `addr-${newApp.id}`,
            street: parsedStreet,
            city: parsedCity,
            zip: parsedZip,
            isVerified: false
          }
        ],
        password: chosenPassword || 'demo123'
      };
      syncedUserId = createdUser.id;
      await firestoreWrite('users', createdUser.id, createdUser);
      setRegisteredUsers(prev => [createdUser, ...prev.filter(u => u.id !== createdUser.id)]);
    }

    const syncedApp: ChefApplication = {
      ...newApp,
      location: safeLocation,
      email: normalizedEmail,
      ...(syncedUserId ? { userId: syncedUserId } : {})
    };

    setChefApplications(prev => [syncedApp, ...prev.filter(a => a.id !== syncedApp.id)]);
    await firestoreWrite('chefApplications', syncedApp.id, syncedApp, false, true);
    showNotification(`Candidatura "${syncedApp.brandName}" inviata all'Area Admin per la valutazione!`);
  };

  const handleApproveApplication = async (appId: string) => {
    const app = chefApplications.find(a => a.id === appId);
    if (!app) return;

    const normalizedEmail = app.email.trim().toLowerCase();
    const reviewedAt = new Date().toLocaleString('it-IT');

    setChefApplications(prev =>
      prev.map(a => (a.id === appId ? { ...a, status: 'approved', reviewedAt } : a))
    );
    await firestoreWrite('chefApplications', appId, { status: 'approved', reviewedAt }, true);

    const existingUser = registeredUsers.find(
      u =>
        (app.userId && u.id === app.userId) ||
        u.email.trim().toLowerCase() === normalizedEmail
    );

    const resolvedPassword = existingUser?.password || 'demo123';
    const chefId = existingUser
      ? `chef-${existingUser.id}`
      : `chef-${app.id.toLowerCase()}`;

    const existingChef = chefs.find(
      c => c.id === chefId || (c.email && c.email.trim().toLowerCase() === normalizedEmail)
    );

    const safeAppLocation = normalizeLocationToPordenone(app.location);
    const matchedAppComune = findPordenoneComune(safeAppLocation);
    const resolvedAppCity = matchedAppComune ? `${matchedAppComune.name} (PN)` : 'Pordenone (PN)';
    const resolvedAppZip = resolvePordenoneZip(safeAppLocation);

    const newChef: Chef = {
      id: existingChef?.id || chefId,
      name: app.brandName || app.fullName,
      nationality: app.nationality || '🇮🇹',
      countryName: app.countryName || 'Italia',
      continent: app.continent || 'Europa',
      avatar: app.avatarUrl || 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=400&q=80',
      rating: existingChef?.rating || 5.0,
      location: safeAppLocation,
      phone: sanitizeText(app.phone || existingUser?.phone || '', TEXT_LIMITS.PHONE),
      email: normalizedEmail,
      ...(existingUser?.authUid ? { authUid: existingUser.authUid } : {}),
      ...(existingUser?.id ? { userId: existingUser.id } : {}),
      specialties: app.specialties && app.specialties.length > 0 ? app.specialties : ['Cucina Casalinga'],
      bio: app.bio || 'Ricette artigianali e sapori autentici di casa.',
      availability: app.availabilitySlots && app.availabilitySlots.length > 0 ? app.availabilitySlots : ['12:00 - 15:00', '19:00 - 22:00'],
      availableDays: app.availableDays && app.availableDays.length > 0 ? app.availableDays : [1, 2, 3, 4, 5, 6],
      reviews: existingChef?.reviews || [],
      dishes: existingChef?.dishes && existingChef.dishes.length > 0
        ? existingChef.dishes
        : [
            {
              id: `dish-${app.id.toLowerCase()}-1`,
              name: app.proposedDishName || 'Specialità Tradizionale della Casa',
              description: app.proposedDishDesc || 'Piatto preparato fresco su ordinazione.',
              price: app.proposedDishPrice || 14.5,
              image: resolveAuthenticDishImage({ image: app.proposedDishImage }),
              chefId: existingChef?.id || chefId,
              tags: app.specialties || ['Tradizionale'],
              allergens: app.proposedDishAllergens || []
            }
          ],
      distance: existingChef?.distance || 1.1,
      verificationStatus: 'approved',
      documents: app.documents || []
    };

    setChefs(prev => [newChef, ...prev.filter(c => c.id !== newChef.id)]);
    await firestoreWrite('chefs', newChef.id, newChef, true);

    if (existingUser) {
      const updatedAddresses =
        existingUser.addresses.length > 0
          ? existingUser.addresses.map(addr => ({ ...addr, isVerified: true }))
          : [{ id: `addr-${app.id}`, street: safeAppLocation, city: resolvedAppCity, zip: resolvedAppZip, isVerified: true }];

      const updatedUser: AppUser = {
        ...existingUser,
        role: existingUser.role === 'admin' ? 'admin' : 'chef',
        phone: app.phone || existingUser.phone,
        brandName: app.brandName || existingUser.brandName,
        trialStartedAt: existingUser.trialStartedAt || new Date().toISOString(),
        ...(app.avatarUrl ? { avatarUrl: app.avatarUrl } : existingUser.avatarUrl ? { avatarUrl: existingUser.avatarUrl } : {}),
        addresses: updatedAddresses
      };
      await firestoreWrite('users', updatedUser.id, updatedUser, true);
      setRegisteredUsers(prev => prev.map(u => (u.id === updatedUser.id ? updatedUser : u)));
      if (currentUser && currentUser.id === updatedUser.id) {
        setCurrentUser(updatedUser);
      }
    } else {
      const nameParts = app.fullName.split(' ');
      const newUser: AppUser = {
        id: `usr-${app.id.toLowerCase()}`,
        name: nameParts[0] || 'Chef',
        lastName: nameParts.slice(1).join(' ') || 'MESA',
        email: normalizedEmail,
        phone: app.phone,
        brandName: app.brandName,
        ...(app.avatarUrl ? { avatarUrl: app.avatarUrl } : {}),
        role: 'chef',
        createdAt: new Date().toLocaleDateString('it-IT'),
        trialStartedAt: new Date().toISOString(),
        addresses: [
          { id: `addr-${app.id}`, street: safeAppLocation, city: resolvedAppCity, zip: resolvedAppZip, isVerified: true }
        ],
        password: resolvedPassword
      };
      await firestoreWrite('users', newUser.id, newUser, true);
      setRegisteredUsers(prev => [newUser, ...prev.filter(u => u.id !== newUser.id)]);
    }

    showNotification(`Profilo di ${app.brandName} attivato e pubblicato nel catalogo MESA!`);
  };

  const handleRejectApplication = async (appId: string, notes?: string) => {
    const adminNotes = notes?.trim() || 'Documenti o dati da completare';
    const reviewedAt = new Date().toLocaleString('it-IT');
    setChefApplications(prev =>
      prev.map(a => (a.id === appId ? { ...a, status: 'rejected', adminNotes, reviewedAt } : a))
    );
    await firestoreWrite('chefApplications', appId, { status: 'rejected', adminNotes, reviewedAt }, true);
    showNotification(`Candidatura #${appId} aggiornata come respinta / da completare.`);
  };

  const handleDeleteApplication = async (appId: string) => {
    await firestoreDelete('chefApplications', appId);
    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'settings', 'catalog'), { deletedAppIds: arrayUnion(appId) }, { merge: true });
      } catch (err) {
        console.error('Failed to record deleted application id', err);
      }
    }
    setChefApplications(prev => prev.filter(a => a.id !== appId));
    showNotification(`Candidatura #${appId} eliminata.`);
  };

  const handleRegisterUser = async (newUser: AppUser, skipChefCreation = false) => {
    const normalizedUser: AppUser = {
      ...newUser,
      email: newUser.email.trim().toLowerCase()
    };

    setRegisteredUsers(prev =>
      prev.some(u => u.id === normalizedUser.id)
        ? prev.map(u => (u.id === normalizedUser.id ? normalizedUser : u))
        : [normalizedUser, ...prev]
    );
    await firestoreWrite('users', normalizedUser.id, normalizedUser, true);

    if (normalizedUser.role === 'chef' && !skipChefCreation) {
      const alreadyHasChefProfile = chefs.some(c =>
        (c.email && c.email.trim().toLowerCase() === normalizedUser.email) ||
        c.id === `chef-${normalizedUser.id}` ||
        `usr-${c.id}` === normalizedUser.id ||
        `usr-${c.id.replace('chef-', '')}` === normalizedUser.id
      );
      const alreadyHasApplication = chefApplications.some(
        a =>
          a.userId === normalizedUser.id ||
          a.email.trim().toLowerCase() === normalizedUser.email
      );

      if (!alreadyHasChefProfile && !alreadyHasApplication) {
        const addr = normalizedUser.addresses[0];
        const rawLocationLabel = addr
          ? `${addr.street}, ${addr.city}${addr.zip ? ` (${addr.zip})` : ''}`
          : 'Pordenone (PN), Centro';
        const locationLabel = normalizeLocationToPordenone(rawLocationLabel);
        const fullName = `${normalizedUser.name} ${normalizedUser.lastName}`.trim();
        const pendingApp: ChefApplication = {
          id: `APP-REG-${normalizedUser.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8)}`,
          userId: normalizedUser.id,
          fullName,
          brandName: normalizedUser.brandName || fullName,
          email: normalizedUser.email,
          phone: normalizedUser.phone || '+39 ',
          nationality: '🇮🇹',
          countryName: 'Italia',
          continent: 'Europa',
          location: locationLabel,
          bio: 'Nuovo cuoco registrato dalla schermata di accesso MESA, in attesa di verifica e attivazione.',
          specialties: ['Cucina Casalinga'],
          avatarUrl: normalizedUser.avatarUrl || 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=400&q=80',
          kitchenPhotos: ['https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=600&q=80'],
          documents: [],
          proposedDishName: 'Specialità della Casa',
          proposedDishDesc: 'Piatto preparato fresco su ordinazione (da completare in Area Cuoco o Admin).',
          proposedDishPrice: 14.0,
          availableDays: [1, 2, 3, 4, 5, 6],
          availabilitySlots: ['12:00 - 15:00', '19:00 - 22:00'],
          status: 'pending',
          submittedAt: new Date().toLocaleString('it-IT')
        };

        setChefApplications(prev => [pendingApp, ...prev.filter(a => a.id !== pendingApp.id)]);
        await firestoreWrite('chefApplications', pendingApp.id, pendingApp, true);
      }
    }
  };

  const handleUpdateUser = async (updatedUser: AppUser) => {
    const existingRecord = registeredUsers.find(u => u.id === updatedUser.id) || currentUser;
    const isAdminActor = currentUser?.role === 'admin';
    const normalizedUser: AppUser = {
      ...updatedUser,
      name: sanitizeText(updatedUser.name, TEXT_LIMITS.USER_NAME),
      lastName: sanitizeText(updatedUser.lastName, TEXT_LIMITS.USER_NAME),
      ...(updatedUser.brandName ? { brandName: sanitizeText(updatedUser.brandName, TEXT_LIMITS.BRAND_NAME) } : {}),
      ...(updatedUser.phone ? { phone: sanitizeText(updatedUser.phone, TEXT_LIMITS.PHONE) } : {}),
      addresses: (updatedUser.addresses || []).map(a => ({
        ...a,
        street: sanitizeText(a.street, TEXT_LIMITS.ADDRESS_STREET),
        city: sanitizeText(a.city, TEXT_LIMITS.ADDRESS_CITY),
        zip: sanitizeText(a.zip, TEXT_LIMITS.ADDRESS_ZIP).replace(/[^0-9]/g, ''),
        isVerified: isAdminActor ? Boolean(a.isVerified) : Boolean(existingRecord?.addresses.find(prev => prev.id === a.id)?.isVerified),
      })),
      role: isAdminActor ? updatedUser.role : (existingRecord?.role || updatedUser.role),
      email: updatedUser.email.trim().toLowerCase()
    };
    await firestoreWrite('users', normalizedUser.id, normalizedUser, true);
    setRegisteredUsers(prev => prev.map(u => u.id === normalizedUser.id ? normalizedUser : u));
    if (currentUser && currentUser.id === normalizedUser.id) {
      setCurrentUser(normalizedUser);
    }

    if (normalizedUser.role === 'chef') {
      const nextChefs = chefs.map(c => {
        const isMatch = c.id === `chef-${normalizedUser.id}` || 
                        c.id === normalizedUser.id ||
                        c.email.trim().toLowerCase() === normalizedUser.email ||
                        c.name.trim().toLowerCase() === `${normalizedUser.name} ${normalizedUser.lastName}`.trim().toLowerCase() ||
                        c.name.trim().toLowerCase() === normalizedUser.name.trim().toLowerCase();
        if (isMatch) {
          const updatedChef = stripSensitiveChefFields({
            ...c,
            name: normalizedUser.brandName || `${normalizedUser.name} ${normalizedUser.lastName}`.trim(),
            email: normalizedUser.email,
            phone: normalizedUser.phone || c.phone,
            location: normalizedUser.addresses[0]?.street || c.location,
            ...(normalizedUser.avatarUrl ? { avatar: normalizedUser.avatarUrl } : {})
          });
          firestoreWrite('chefs', updatedChef.id, updatedChef, true);
          return updatedChef;
        }
        return c;
      });
      setChefs(nextChefs);
    }

    if (normalizedUser.avatarUrl) {
      setChefApplications(prev =>
        prev.map(a => {
          if (a.userId === normalizedUser.id || a.email.trim().toLowerCase() === normalizedUser.email) {
            firestoreWrite('chefApplications', a.id, { avatarUrl: normalizedUser.avatarUrl }, true);
            return { ...a, avatarUrl: normalizedUser.avatarUrl };
          }
          return a;
        })
      );
    }
  };

  const handleVerifyAddress = async (userId: string, addressId: string, isVerified: boolean) => {
    // Aggiorna lo stato localmente per la UI immediata
    setRegisteredUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          addresses: u.addresses.map(addr => addr.id === addressId ? { ...addr, isVerified } : addr)
        };
      }
      return u;
    }));

    if (currentUser && currentUser.id === userId) {
      setCurrentUser(prev => {
        if (!prev) return null;
        return {
          ...prev,
          addresses: prev.addresses.map(addr => addr.id === addressId ? { ...addr, isVerified } : addr)
        };
      });
    }

    // Aggiorna Firebase
    const userToUpdate = registeredUsers.find(u => u.id === userId);
    if (userToUpdate) {
      const updatedUser = {
        ...userToUpdate,
        addresses: userToUpdate.addresses.map(addr => addr.id === addressId ? { ...addr, isVerified } : addr)
      };
      await firestoreWrite('users', userId, updatedUser, true);
    }

    showNotification(isVerified ? "Indirizzo CONVALIDATO con successo! ✅" : "Convalida indirizzo revocata.");
  };

  const handleDeleteUser = async (userId: string) => {
    await firestoreDelete('users', userId);
    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'settings', 'catalog'), { deletedUserIds: arrayUnion(userId) }, { merge: true });
      } catch (err) {
        console.error('Failed to record deleted user id', err);
      }
    }
    setRegisteredUsers(prev => prev.filter(u => u.id !== userId));
    if (currentUser && currentUser.id === userId) {
      setCurrentUser(null);
      setSelectedOrder(null);
      setBookingDish(null);
      setPendingBookingDish(null);
      setPendingBookingPayload(null);
      setPendingPostAuthView(null);
      setPendingCheckoutTotal(null);
      setCurrentView(ViewState.LANDING);
    }
    showNotification("Account rimosso definitivamente.");
  };

  const handleDeleteOwnProfile = async (): Promise<ProfileDeleteResult> => {
    if (!currentUser) {
      return { ok: false, error: 'Nessun profilo autenticato da eliminare.' };
    }
    if (currentUser.role === 'admin') {
      return { ok: false, error: 'Gli account Staff/Admin non possono essere eliminati da questa schermata.' };
    }

    const blockingOrders = getBlockingOrdersForUser(currentUser, orders, chefs);
    if (blockingOrders.length > 0) {
      return {
        ok: false,
        blockingCount: blockingOrders.length,
        error:
          blockingOrders.length === 1
            ? 'Hai 1 ordine ancora in corso. Completalo o annullalo prima di eliminare il profilo.'
            : `Hai ${blockingOrders.length} ordini ancora in corso. Completa o annulla prima gli ordini aperti.`,
      };
    }

    const targetUser = currentUser;
    const normalizedEmail = (targetUser.email || '').trim().toLowerCase();
    const matchingUserIds = Array.from(
      new Set([
        targetUser.id,
        ...registeredUsers
          .filter((u) => u.email.trim().toLowerCase() === normalizedEmail)
          .map((u) => u.id),
      ])
    );
    const matchingApps = chefApplications.filter(
      (a) =>
        a.userId === targetUser.id ||
        (Boolean(normalizedEmail) && a.email.trim().toLowerCase() === normalizedEmail)
    );
    const matchingChefs =
      targetUser.role === 'chef' ? chefs.filter((c) => matchesChefUser(c, targetUser)) : [];

    // Stop auto-migration effects and clear session before Firestore/Auth teardown
    currentUserRef.current = null;
    setCurrentUser(null);
    localStorage.removeItem('mesa_current_user');
    localStorage.removeItem('mesa_verified_address');
    localStorage.removeItem('mesa_guest_order_ids');
    localStorage.removeItem(MESA_NAV_STATE_KEY);

    try {
      for (const app of matchingApps) {
        await firestoreDelete('chefApplications', app.id);
      }

      for (const chef of matchingChefs) {
        await firestoreDelete('chefs', chef.id);
        if (isFirebaseConfigured && db) {
          try {
            await setDoc(doc(db, 'settings', 'catalog'), { deletedChefIds: arrayUnion(chef.id) }, { merge: true });
          } catch (err) {
            console.error('Failed to record self-deleted chef id', err);
          }
        }
      }

      for (const uid of matchingUserIds) {
        await firestoreDelete('users', uid);
        if (isFirebaseConfigured && db) {
          try {
            await setDoc(doc(db, 'settings', 'catalog'), { deletedUserIds: arrayUnion(uid) }, { merge: true });
          } catch (err) {
            console.error('Failed to record self-deleted user id', err);
          }
        }
      }
    } catch (err) {
      currentUserRef.current = targetUser;
      setCurrentUser(targetUser);
      const raw = err instanceof Error ? err.message : String(err);
      return { ok: false, error: `Impossibile completare la rimozione dei dati: ${raw}` };
    }

    if (auth?.currentUser) {
      try {
        await deleteUser(auth.currentUser);
      } catch {
        // Fallback to sign-out cleanly if Firebase Auth requires recent re-authentication
      }
    }
    if (auth) {
      await signOut(auth).catch(() => {});
    }

    const deletedAppIdSet = new Set(matchingApps.map((a) => a.id));
    const deletedChefIdSet = new Set(matchingChefs.map((c) => c.id));
    const deletedUserIdSet = new Set(matchingUserIds);

    setRegisteredUsers((prev) => prev.filter((u) => !deletedUserIdSet.has(u.id)));
    if (deletedAppIdSet.size > 0) {
      setChefApplications((prev) => prev.filter((a) => !deletedAppIdSet.has(a.id)));
    }
    if (deletedChefIdSet.size > 0) {
      setChefs((prev) => prev.filter((c) => !deletedChefIdSet.has(c.id)));
    }

    setVerifiedAddress('Pordenone (PN), Centro');
    setGuestOrderIds([]);
    setCart([]);
    setFavorites([]);
    setSelectedChef(null);
    setSelectedOrder(null);
    setPendingRestoreOrderId(null);
    setPendingRestoreChefId(null);
    setPersonalTab('profile');
    setReviewOrder(null);
    setBookingDish(null);
    setUnreadOrderAlertIds([]);
    setRecentlyPlacedOrderId(null);
    setPendingBookingDish(null);
    setPendingBookingPayload(null);
    setPendingPostAuthView(null);
    setPendingCheckoutTotal(null);
    navigateTo(ViewState.LANDING);
    showNotification('Profilo eliminato definitivamente. I tuoi dati sono stati rimossi da MESA.', {
      title: 'Profilo Eliminato',
      variant: 'info',
    });

    return { ok: true };
  };
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);

  // Seleziona automaticamente in dettaglio l'ordine appena pagato su Stripe appena arriva da Firestore
  useEffect(() => {
    if (!pendingStripeSuccessOrderId) return;
    const matched = orders.find((o) => o.id === pendingStripeSuccessOrderId);
    if (matched) {
      setSelectedOrder(matched);
      setPendingStripeSuccessOrderId(null);
    }
  }, [orders, pendingStripeSuccessOrderId]);

  // Persist navigation state & active order/chef selection cleanly across page reload
  useEffect(() => {
    saveNavStateToStorage({
      view: currentView,
      activeRole: currentUser?.role || 'guest',
      personalTab: currentUser ? resolvePersonalTab(currentUser.role, personalTab) : undefined,
      selectedOrderId:
        currentView === ViewState.ORDERS ? selectedOrder?.id || pendingRestoreOrderId || null : null,
      selectedChefId:
        currentView === ViewState.CHEF_PROFILE || currentView === ViewState.PUBLIC_STOREFRONT
          ? selectedChef?.id || pendingRestoreChefId || null
          : null,
    });
  }, [
    currentView,
    currentUser?.id,
    currentUser?.role,
    personalTab,
    selectedOrder?.id,
    pendingRestoreOrderId,
    selectedChef?.id,
    pendingRestoreChefId,
  ]);

  // Restore selectedOrder once Firestore orders finish loading
  useEffect(() => {
    if (!pendingRestoreOrderId) return;
    if (orders.length === 0) return;
    const matchedOrder = orders.find(o => o.id === pendingRestoreOrderId);
    if (matchedOrder) {
      setSelectedOrder(matchedOrder);
      setPendingRestoreOrderId(null);
    }
  }, [orders, pendingRestoreOrderId]);

  // Restore selectedChef once Firestore chefs finish loading (or via /?chef=<id> QR link)
  useEffect(() => {
    if (!pendingRestoreChefId) return;
    const matchedChef = chefs.find(c => c.id === pendingRestoreChefId);
    if (matchedChef) {
      setSelectedChef(matchedChef);
      setPendingRestoreChefId(null);
      if (typeof window !== 'undefined' && resolveQueryChefId(window.location.search) === matchedChef.id) {
        setCurrentView(ViewState.PUBLIC_STOREFRONT);
      }
    }
  }, [chefs, pendingRestoreChefId]);

  // Prevent unintended native browser pull-to-refresh gesture on mobile while preserving inner scrollables
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let startY = 0;
    let startX = 0;

    const hasScrolledAncestor = (target: EventTarget | null): boolean => {
      let el = target instanceof HTMLElement ? target : null;
      while (el && el !== document.body && el !== document.documentElement) {
        const style = window.getComputedStyle(el);
        const isScrollableY = style.overflowY === 'auto' || style.overflowY === 'scroll';
        if (isScrollableY && el.scrollTop > 0) {
          return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1 || !e.cancelable) return;
      const deltaY = e.touches[0].clientY - startY;
      const deltaX = Math.abs(e.touches[0].clientX - startX);
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop <= 0 && deltaY > 0 && deltaY > deltaX && !hasScrolledAncestor(e.target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  const [bookingDish, setBookingDish] = useState<Dish | null>(null);
  const [pendingBookingDish, setPendingBookingDish] = useState<Dish | null>(null);
  const [pendingBookingPayload, setPendingBookingPayload] = useState<{
    dish: Dish;
    date: string;
    time: string;
    deliveryMode: 'delivery' | 'pickup';
    preferences: any;
  } | null>(null);
  const [pendingPostAuthView, setPendingPostAuthView] = useState<ViewState | null>(null);
  const [pendingCheckoutTotal, setPendingCheckoutTotal] = useState<number | null>(null);
  const [authInitialRole, setAuthInitialRole] = useState<'client' | 'chef' | 'admin'>(() =>
    isAdminAccessPath() ? 'admin' : 'client'
  );
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(() => isAdminAccessPath());
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [deferredPwaPrompt, setDeferredPwaPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isPwaStandalone, setIsPwaStandalone] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [showTour, setShowTour] = useState(false);

  // Capture PWA beforeinstallprompt and standalone state cleanly across the session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standaloneCheck =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setIsPwaStandalone(standaloneCheck);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPwaPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPwaPrompt(null);
      setIsPwaStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const [toastMessage, setToastMessage] = useState('');
  const [toastTitle, setToastTitle] = useState<string | undefined>(undefined);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('success');
  const [toastAction, setToastAction] = useState<{ label: string; onAction: () => void } | null>(null);
  const [isToastVisible, setIsToastVisible] = useState(false);

  const activeModal: MesaActiveModal | null = useMemo(() => {
    if (childOverlayKeys.length > 0) {
      return `child:${childOverlayKeys[childOverlayKeys.length - 1]}` as MesaActiveModal;
    }
    if (ordersViewDeleteConfirm) return 'delete-orders';
    if (showTour) return 'tour';
    if (isAddressGateOpen) return 'address-gate';
    if (isOnboardingOpen) return 'onboarding';
    if (isAuthOpen) return 'auth';
    if (reviewOrder) return 'review';
    if (bookingDish) return 'booking';
    if (isPwaModalOpen) return 'pwa';
    if (isShareOpen) return 'share';
    if (isCartOpen) return 'cart';
    return null;
  }, [
    childOverlayKeys,
    ordersViewDeleteConfirm,
    showTour,
    isAddressGateOpen,
    isOnboardingOpen,
    isAuthOpen,
    reviewOrder,
    bookingDish,
    isPwaModalOpen,
    isShareOpen,
    isCartOpen,
  ]);

  const currentHistorySnapshot: MesaHistorySnapshot = useMemo(
    () =>
      normalizeHistorySnapshot({
        view: currentView,
        personalTab: currentUser ? resolvePersonalTab(currentUser.role, personalTab) : undefined,
        adminTab: currentUser?.role === 'admin' ? adminTab : undefined,
        selectedOrderId:
          currentView === ViewState.ORDERS ? selectedOrder?.id || pendingRestoreOrderId || null : null,
        selectedChefId:
          currentView === ViewState.CHEF_PROFILE || currentView === ViewState.PUBLIC_STOREFRONT
            ? selectedChef?.id || pendingRestoreChefId || null
            : null,
        modal: activeModal,
      }),
    [
      currentView,
      currentUser?.id,
      currentUser?.role,
      personalTab,
      adminTab,
      selectedOrder?.id,
      pendingRestoreOrderId,
      selectedChef?.id,
      pendingRestoreChefId,
      activeModal,
    ]
  );

  const currentHistorySnapshotRef = useRef<MesaHistorySnapshot>(currentHistorySnapshot);
  const ordersRef = useRef<Order[]>(orders);
  const isCartOpenRef = useRef<boolean>(isCartOpen);
  const isAuthOpenRef = useRef<boolean>(isAuthOpen);
  const authInitialRoleRef = useRef<'client' | 'chef' | 'admin'>(authInitialRole);

  currentHistorySnapshotRef.current = currentHistorySnapshot;
  ordersRef.current = orders;
  isCartOpenRef.current = isCartOpen;
  isAuthOpenRef.current = isAuthOpen;
  authInitialRoleRef.current = authInitialRole;

  const historyStackRef = useRef<HistoryStackEntry[]>([]);
  const historyCursorRef = useRef<number>(0);
  const historySeqRef = useRef<number>(0);
  const historyGenerationRef = useRef<number>(1);
  const historyInitializedRef = useRef<boolean>(false);
  const pendingBackTargetSeqRef = useRef<number | null>(null);
  const isExitingViaBackRef = useRef<boolean>(false);
  const exitArmedUntilRef = useRef<number>(0);
  const exitToastTimerRef = useRef<number | null>(null);
  const handlePopStateRef = useRef<(event: PopStateEvent) => void>(() => {});

  const applyHistorySnapshot = (target: MesaHistorySnapshot) => {
    const normalized = normalizeHistorySnapshot(target);
    const targetModal = normalized.modal || null;

    const activeChildKey =
      targetModal && targetModal.startsWith('child:') ? targetModal.slice(6) : null;
    if (!activeChildKey && childOverlayCloseMapRef.current.size > 0) {
      const closers = Array.from(childOverlayCloseMapRef.current.values());
      childOverlayCloseMapRef.current.clear();
      setChildOverlayKeys([]);
      closers.forEach((closeFn) => {
        try {
          closeFn();
        } catch {}
      });
    }

    if (targetModal !== 'delete-orders') {
      setOrdersViewDeleteConfirm(null);
      setOrdersViewDeleteError(null);
    }
    if (targetModal !== 'tour') {
      setShowTour(false);
    }
    if (targetModal !== 'review') {
      setReviewOrder(null);
    }
    if (targetModal !== 'booking') {
      setBookingDish(null);
    }

    setIsAddressGateOpen(targetModal === 'address-gate');
    setIsOnboardingOpen(targetModal === 'onboarding');
    setIsPwaModalOpen(targetModal === 'pwa');
    setIsShareOpen(targetModal === 'share');
    setIsCartOpen(targetModal === 'cart');

    if (targetModal === 'auth') {
      setIsAuthOpen(true);
    } else if (isAuthOpenRef.current) {
      setIsAuthOpen(false);
      if (authInitialRoleRef.current === 'admin') setAuthInitialRole('client');
      landingAuthOriginRef.current = false;
      setPendingBookingDish(null);
      setPendingBookingPayload(null);
      setPendingPostAuthView(null);
      setPendingCheckoutTotal(null);
    }

    const activeUser = currentUserRef.current;
    const safeView = canAccessHistorySnapshot(normalized, activeUser)
      ? normalized.view
      : activeUser
        ? ViewState.HOME
        : ViewState.LANDING;

    setCurrentView(safeView);

    if (safeView === ViewState.PROFILE && normalized.personalTab) {
      setPersonalTab(
        activeUser ? resolvePersonalTab(activeUser.role, normalized.personalTab) : normalized.personalTab
      );
    }
    if (safeView === ViewState.ADMIN_DASHBOARD && normalized.adminTab) {
      setAdminTab(normalized.adminTab);
    }

    if (safeView === ViewState.CHEF_PROFILE || safeView === ViewState.PUBLIC_STOREFRONT) {
      const targetChefId = normalized.selectedChefId || null;
      if (targetChefId) {
        const matchedChef = chefsRef.current.find(c => c.id === targetChefId) || null;
        if (matchedChef) {
          setSelectedChef(matchedChef);
          setPendingRestoreChefId(null);
        } else {
          setPendingRestoreChefId(targetChefId);
        }
      } else {
        setSelectedChef(null);
        setPendingRestoreChefId(null);
      }
    } else {
      setSelectedChef(null);
      setPendingRestoreChefId(null);
    }

    if (safeView === ViewState.ORDERS) {
      const targetOrderId = normalized.selectedOrderId || null;
      if (targetOrderId) {
        const matchedOrder = ordersRef.current.find(o => o.id === targetOrderId) || null;
        if (matchedOrder) {
          setSelectedOrder(matchedOrder);
          setPendingRestoreOrderId(null);
        } else {
          setPendingRestoreOrderId(targetOrderId);
        }
      } else {
        setSelectedOrder(null);
        setPendingRestoreOrderId(null);
        setRecentlyPlacedOrderId(null);
      }
    } else {
      setSelectedOrder(null);
      setPendingRestoreOrderId(null);
    }
  };

  handlePopStateRef.current = (event: PopStateEvent) => {
    if (isExitingViaBackRef.current) {
      isExitingViaBackRef.current = false;
      return;
    }

    const rawState = event.state;

    if (
      pendingBackTargetSeqRef.current !== null &&
      isMesaHistoryEntryState(rawState) &&
      rawState.seq === pendingBackTargetSeqRef.current
    ) {
      pendingBackTargetSeqRef.current = null;
      const matchedIdx = historyStackRef.current.findIndex(e => e.seq === rawState.seq);
      if (matchedIdx !== -1) {
        historyCursorRef.current = matchedIdx;
      }
      return;
    }
    pendingBackTargetSeqRef.current = null;

    const liveSnapshot = currentHistorySnapshotRef.current;

    const isSentinelOrForeign =
      !isMesaHistoryEntryState(rawState) ||
      rawState.role === 'sentinel' ||
      rawState.generation !== historyGenerationRef.current;

    if (isSentinelOrForeign) {
      if (!isRootHistorySnapshot(liveSnapshot)) {
        exitArmedUntilRef.current = 0;
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
          exitToastTimerRef.current = null;
        }
        const fallbackSnapshot = getStepBackFallbackSnapshot(liveSnapshot, currentUserRef.current);
        const fallbackKey = serializeHistorySnapshot(fallbackSnapshot);
        const nextSeq = ++historySeqRef.current;
        const nextRole: MesaHistoryEntryState['role'] = isRootHistorySnapshot(fallbackSnapshot) ? 'root' : 'nav';
        const nextEntry: HistoryStackEntry = {
          key: fallbackKey,
          seq: nextSeq,
          generation: historyGenerationRef.current,
          role: nextRole,
          snapshot: fallbackSnapshot,
        };
        historyStackRef.current = [historyStackRef.current[0], nextEntry];
        historyCursorRef.current = 1;
        const nextUrl = buildHistoryUrl(
          fallbackSnapshot,
          window.location.pathname,
          window.location.search,
          ADMIN_ACCESS_PATH
        );
        window.history.pushState(
          {
            __mesa: true,
            role: nextRole,
            seq: nextSeq,
            generation: historyGenerationRef.current,
            snapshot: fallbackSnapshot,
          } satisfies MesaHistoryEntryState,
          '',
          nextUrl
        );
        applyHistorySnapshot(fallbackSnapshot);
        return;
      }

      const now = Date.now();
      if (now <= exitArmedUntilRef.current) {
        exitArmedUntilRef.current = 0;
        if (exitToastTimerRef.current !== null) {
          window.clearTimeout(exitToastTimerRef.current);
          exitToastTimerRef.current = null;
        }
        setIsToastVisible(false);
        isExitingViaBackRef.current = true;
        window.history.back();
        return;
      }

      exitArmedUntilRef.current = now + MESA_BACK_EXIT_WINDOW_MS;
      showNotification(MESA_BACK_EXIT_TOAST, {
        title: 'Uscita da MESA',
        variant: 'info',
      });
      exitToastTimerRef.current = window.setTimeout(() => {
        exitToastTimerRef.current = null;
        exitArmedUntilRef.current = 0;
        setIsToastVisible(false);
      }, MESA_BACK_EXIT_WINDOW_MS);

      const rootSeq = ++historySeqRef.current;
      const rootKey = serializeHistorySnapshot(liveSnapshot);
      const rootEntry: HistoryStackEntry = {
        key: rootKey,
        seq: rootSeq,
        generation: historyGenerationRef.current,
        role: 'root',
        snapshot: liveSnapshot,
      };
      historyStackRef.current = [historyStackRef.current[0], rootEntry];
      historyCursorRef.current = 1;
      const rootUrl = buildHistoryUrl(
        liveSnapshot,
        window.location.pathname,
        window.location.search,
        ADMIN_ACCESS_PATH
      );
      window.history.pushState(
        {
          __mesa: true,
          role: 'root',
          seq: rootSeq,
          generation: historyGenerationRef.current,
          snapshot: liveSnapshot,
        } satisfies MesaHistoryEntryState,
        '',
        rootUrl
      );
      return;
    }

    exitArmedUntilRef.current = 0;
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
      exitToastTimerRef.current = null;
    }

    const targetSnapshot = normalizeHistorySnapshot(rawState.snapshot);
    const targetKey = serializeHistorySnapshot(targetSnapshot);
    const matchedIdx = historyStackRef.current.findIndex(e => e.seq === rawState.seq);

    if (matchedIdx !== -1) {
      historyCursorRef.current = matchedIdx;
    } else {
      const recoveredEntry: HistoryStackEntry = {
        key: targetKey,
        seq: rawState.seq,
        generation: rawState.generation,
        role: rawState.role,
        snapshot: targetSnapshot,
      };
      historyStackRef.current = [historyStackRef.current[0], recoveredEntry];
      historyCursorRef.current = 1;
    }

    applyHistorySnapshot(targetSnapshot);
  };

  // Initialize browser History sentinel & popstate listener for Android/mobile/PWA Back navigation
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;

    const initSnapshot = currentHistorySnapshotRef.current;
    const initKey = serializeHistorySnapshot(initSnapshot);
    const sentinelEntry: HistoryStackEntry = {
      key: initKey,
      seq: 0,
      generation: historyGenerationRef.current,
      role: 'sentinel',
      snapshot: initSnapshot,
    };
    historyStackRef.current = [sentinelEntry];
    historyCursorRef.current = 0;
    historySeqRef.current = 0;
    historyInitializedRef.current = true;

    const initUrl = buildHistoryUrl(
      initSnapshot,
      window.location.pathname,
      window.location.search,
      ADMIN_ACCESS_PATH
    );
    window.history.replaceState(
      {
        __mesa: true,
        role: 'sentinel',
        seq: 0,
        generation: historyGenerationRef.current,
        snapshot: initSnapshot,
      } satisfies MesaHistoryEntryState,
      '',
      initUrl
    );

    const ensureActivatedGuardEntry = () => {
      if (historyStackRef.current.length !== 1 || historyCursorRef.current !== 0) return;
      const liveSnapshot = currentHistorySnapshotRef.current;
      const liveKey = serializeHistorySnapshot(liveSnapshot);
      const nextSeq = ++historySeqRef.current;
      const guardRole: MesaHistoryEntryState['role'] = isRootHistorySnapshot(liveSnapshot) ? 'root' : 'nav';
      const guardEntry: HistoryStackEntry = {
        key: liveKey,
        seq: nextSeq,
        generation: historyGenerationRef.current,
        role: guardRole,
        snapshot: liveSnapshot,
      };
      historyStackRef.current = [historyStackRef.current[0], guardEntry];
      historyCursorRef.current = 1;
      const nextUrl = buildHistoryUrl(
        liveSnapshot,
        window.location.pathname,
        window.location.search,
        ADMIN_ACCESS_PATH
      );
      window.history.pushState(
        {
          __mesa: true,
          role: guardRole,
          seq: nextSeq,
          generation: historyGenerationRef.current,
          snapshot: liveSnapshot,
        } satisfies MesaHistoryEntryState,
        '',
        nextUrl
      );
    };

    const onPopState = (event: PopStateEvent) => {
      handlePopStateRef.current(event);
    };

    window.addEventListener('pointerdown', ensureActivatedGuardEntry, { capture: true, once: true });
    window.addEventListener('keydown', ensureActivatedGuardEntry, { capture: true, once: true });
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('pointerdown', ensureActivatedGuardEntry, { capture: true });
      window.removeEventListener('keydown', ensureActivatedGuardEntry, { capture: true });
      window.removeEventListener('popstate', onPopState);
      if (exitToastTimerRef.current !== null) {
        window.clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = null;
      }
    };
  }, []);

  // Keep browser History synchronized with MESA views, details, tabs, and modals without loops
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history || !historyInitializedRef.current) return;

    const stack = historyStackRef.current;
    const cursor = historyCursorRef.current;
    const currentEntry = stack[cursor];
    const nextKey = serializeHistorySnapshot(currentHistorySnapshot);

    if (currentEntry && currentEntry.key === nextKey) {
      return;
    }

    const prevEntry = cursor > 1 ? stack[cursor - 1] : null;
    if (prevEntry && prevEntry.role !== 'sentinel' && prevEntry.key === nextKey) {
      pendingBackTargetSeqRef.current = prevEntry.seq;
      window.history.back();
      return;
    }

    const prevSnapshot = currentEntry?.snapshot || currentHistorySnapshot;
    const shouldResetGeneration =
      prevSnapshot.view !== ViewState.LANDING &&
      currentHistorySnapshot.view === ViewState.LANDING &&
      !currentHistorySnapshot.modal;

    if (shouldResetGeneration) {
      historyGenerationRef.current += 1;
    }

    const canReplace =
      cursor > 0 &&
      currentEntry?.role !== 'sentinel' &&
      shouldReplaceHistoryOnTransition(prevSnapshot, currentHistorySnapshot, isCartOpenRef.current);

    const nextUrl = buildHistoryUrl(
      currentHistorySnapshot,
      window.location.pathname,
      window.location.search,
      ADMIN_ACCESS_PATH
    );

    if (canReplace && currentEntry) {
      const nextRole: MesaHistoryEntryState['role'] = isRootHistorySnapshot(currentHistorySnapshot)
        ? 'root'
        : currentEntry.role === 'root'
          ? 'root'
          : 'nav';
      const updatedEntry: HistoryStackEntry = {
        key: nextKey,
        seq: currentEntry.seq,
        generation: historyGenerationRef.current,
        role: nextRole,
        snapshot: currentHistorySnapshot,
      };
      historyStackRef.current = stack.map((item, idx) => (idx === cursor ? updatedEntry : item));
      window.history.replaceState(
        {
          __mesa: true,
          role: nextRole,
          seq: updatedEntry.seq,
          generation: updatedEntry.generation,
          snapshot: currentHistorySnapshot,
        } satisfies MesaHistoryEntryState,
        '',
        nextUrl
      );
      return;
    }

    const nextSeq = ++historySeqRef.current;
    const nextRole: MesaHistoryEntryState['role'] =
      cursor === 0 && isRootHistorySnapshot(currentHistorySnapshot) ? 'root' : 'nav';
    const pushedEntry: HistoryStackEntry = {
      key: nextKey,
      seq: nextSeq,
      generation: historyGenerationRef.current,
      role: nextRole,
      snapshot: currentHistorySnapshot,
    };
    historyStackRef.current = [...stack.slice(0, cursor + 1), pushedEntry];
    historyCursorRef.current = historyStackRef.current.length - 1;

    window.history.pushState(
      {
        __mesa: true,
        role: nextRole,
        seq: nextSeq,
        generation: historyGenerationRef.current,
        snapshot: currentHistorySnapshot,
      } satisfies MesaHistoryEntryState,
      '',
      nextUrl
    );
  }, [currentHistorySnapshot]);

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    maxPrice: 50,
    dietary: [],
    categories: [],
    countries: []
  });

  // Gestione parametri URL per link pubblici
  useEffect(() => {
    try {
      localStorage.removeItem('mesa_landing_seen');
    } catch {}

    if (isAdminAccessPath()) {
      setAuthInitialRole('admin');
      setIsAuthOpen(true);
      return;
    }

    const chefId = resolveQueryChefId(window.location.search);
    if (chefId) {
      const chef = chefs.find(c => c.id === chefId);
      if (chef) {
        setSelectedChef(chef);
        setCurrentView(ViewState.PUBLIC_STOREFRONT);
      } else {
        setPendingRestoreChefId(chefId);
        setCurrentView(ViewState.PUBLIC_STOREFRONT);
      }
    }
  }, []);

  const landingAuthOriginRef = useRef(false);

  const getAuthenticatedUserForRole = (targetRole: 'client' | 'chef'): AppUser | null => {
    const fbEmail = auth?.currentUser?.email?.trim().toLowerCase();
    if (currentUser && currentUser.role === targetRole) {
      if (!fbEmail || currentUser.email.trim().toLowerCase() === fbEmail) {
        return currentUser;
      }
    }
    if (fbEmail) {
      const matchedUser = registeredUsers.find(
        u => u.role === targetRole && u.email.trim().toLowerCase() === fbEmail
      );
      if (matchedUser) return matchedUser;
      if (targetRole === 'chef') {
        const matchedChef = chefs.find(c => (c.email || '').trim().toLowerCase() === fbEmail);
        if (matchedChef) {
          const nameParts = matchedChef.name.trim().split(' ');
          return {
            id: matchedChef.id.startsWith('chef-') ? matchedChef.id.replace('chef-', '') : `usr-${matchedChef.id}`,
            name: nameParts[0] || matchedChef.name,
            lastName: nameParts.slice(1).join(' ') || 'Chef',
            email: fbEmail,
            phone: matchedChef.phone,
            brandName: matchedChef.name,
            role: 'chef',
            addresses: [],
            createdAt: new Date().toLocaleDateString('it-IT'),
          };
        }
      }
    }
    return null;
  };

  const handleLandingRoleEnter = (targetRole: 'client' | 'chef') => {
    if (targetRole === 'client') {
      landingAuthOriginRef.current = false;
      setPendingPostAuthView(null);
      setCurrentView(ViewState.HOME);
      setIsCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const authenticatedUser = getAuthenticatedUserForRole('chef');
    if (authenticatedUser) {
      if (!currentUser || currentUser.id !== authenticatedUser.id) {
        setCurrentUser(authenticatedUser);
      }
      navigateTo(ViewState.PROFILE);
      return;
    }
    landingAuthOriginRef.current = true;
    setPendingPostAuthView(ViewState.PROFILE);
    setAuthInitialRole('chef');
    setIsAuthOpen(true);
  };

  const promptClientAuth = (message: string) => {
    landingAuthOriginRef.current = false;
    setAuthInitialRole('client');
    setIsCartOpen(false);
    showNotification(message);
    setIsAuthOpen(true);
  };

  const handleAuthModalClose = () => {
    setIsAuthOpen(false);
    if (authInitialRole === 'admin') setAuthInitialRole('client');
    landingAuthOriginRef.current = false;
    setPendingBookingDish(null);
    setPendingBookingPayload(null);
    setPendingPostAuthView(null);
    setPendingCheckoutTotal(null);
  };

  const navigateTo = (view: ViewState) => {
    if (view === ViewState.PROFILE && !currentUser) {
      setPendingPostAuthView(ViewState.PROFILE);
      promptClientAuth("Sblocca la tua area! Accedi o registrati come Cliente o Cuoco.");
      return;
    }

    if (view === ViewState.ORDERS && !currentUser) {
      setPendingPostAuthView(ViewState.ORDERS);
      promptClientAuth("Accedi o registrati come Cliente per visualizzare o gestire gli ordini.");
      return;
    }

    if (view === ViewState.FAVORITES && !currentUser) {
      setPendingPostAuthView(ViewState.FAVORITES);
      promptClientAuth("Accedi o registrati come Cliente per visualizzare i tuoi Preferiti.");
      return;
    }

    if (view === ViewState.ADMIN_DASHBOARD && currentUser?.role !== 'admin') {
      return;
    }

    // Vista esclusiva Cuoco: un Cuoco autenticato vede solo la propria Area Cuoco, i propri piatti, ordini e vetrina
    if (
      currentUser?.role === 'chef' &&
      (view === ViewState.HOME ||
        view === ViewState.CHEFS ||
        view === ViewState.HERITAGE ||
        view === ViewState.HERITAGE_JOURNEY ||
        view === ViewState.CULTURE ||
        view === ViewState.EXPERIENCES ||
        view === ViewState.FAVORITES)
    ) {
      setCurrentView(ViewState.PROFILE);
      setIsCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (view === ViewState.ORDERS) {
      setUnreadOrderAlertIds([]);
    }

    setCurrentView(view);
    setIsCartOpen(false); // Ensure cart drawer is closed when navigating between views
    if (view !== ViewState.CHEF_PROFILE && view !== ViewState.PUBLIC_STOREFRONT) setSelectedChef(null);
    if (view !== ViewState.ORDERS) setSelectedOrder(null);
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickAdminAccess = () => {
    if (currentUser?.role === 'admin') {
      setCurrentView(ViewState.ADMIN_DASHBOARD);
    }
  };

  const showNotification = (
    message: string,
    options?: {
      title?: string;
      variant?: ToastVariant;
      actionLabel?: string;
      onAction?: () => void;
    }
  ) => {
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
      exitToastTimerRef.current = null;
    }
    setToastMessage(message);
    setToastTitle(options?.title);
    setToastVariant(options?.variant || 'success');
    setToastAction(
      options?.actionLabel && options?.onAction
        ? { label: options.actionLabel, onAction: options.onAction }
        : null
    );
    setIsToastVisible(true);
  };

  // Notify logged-in chef immediately if pending orders are already waiting in Firestore
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'chef') {
      announcedChefSessionRef.current = null;
      return;
    }
    const pendingForChef = orders.filter(
      o => isPendingOrderStatus(o.status) && isOrderForChefUser(o, currentUser, chefs)
    );
    if (pendingForChef.length > 0 && announcedChefSessionRef.current !== currentUser.id) {
      announcedChefSessionRef.current = currentUser.id;
      const latestPending = pendingForChef[0];
      setUnreadOrderAlertIds(prev => Array.from(new Set([...prev, ...pendingForChef.map(o => o.id)])));
      if (chefSoundEnabledRef.current) {
        void playNewOrderChime().then((played) => {
          setAudioAutoplayBlocked(!played);
        });
      }
      showNotification(
        pendingForChef.length === 1
          ? `Ordine #${latestPending.id.split('-')[0]} in attesa di conferma.`
          : `Hai ${pendingForChef.length} nuovi ordini in attesa di conferma!`,
        {
          title: 'Nuovo ordine ricevuto!',
          variant: 'chef',
          actionLabel: 'Apri Ordini',
          onAction: () => {
            setSelectedOrder(latestPending);
            setCurrentView(ViewState.ORDERS);
          },
        }
      );
    }
  }, [currentUser?.id, currentUser?.role, orders, chefs]);

  const handleToggleChefSoundAlerts = () => {
    setChefSoundEnabled(prev => {
      const next = !prev;
      if (next) {
        void unlockAudioContext().then(async (unlocked) => {
          setAudioAutoplayBlocked(!unlocked);
          if (unlocked) {
            await playNewOrderChime();
          }
        });
      } else {
        setAudioAutoplayBlocked(false);
      }
      return next;
    });
  };

  const handleUnlockChefAudio = async (): Promise<boolean> => {
    setChefSoundEnabled(true);
    const unlocked = await unlockAudioContext();
    setAudioAutoplayBlocked(!unlocked);
    if (unlocked) {
      await playNewOrderChime();
      showNotification('Avvisi sonori e servizio ordini attivi!', {
        title: 'Audio & Servizio Attivi',
        variant: 'success',
      });
    } else {
      showNotification('Tocca lo schermo o alza il volume per completare lo sblocco audio.', {
        title: 'Sblocco Audio',
        variant: 'warning',
      });
    }
    return unlocked;
  };

  const handleTestChefSound = async (): Promise<boolean> => {
    const unlocked = await unlockAudioContext();
    const played = unlocked ? await playNewOrderChime() : false;
    setAudioAutoplayBlocked(!played);
    showNotification(
      played
        ? 'Campanello ordini riprodotto con successo! Controlla il volume del dispositivo.'
        : 'Audio bloccato dal browser: riprova con un tocco o verifica la modalità silenziosa.',
      {
        title: played ? 'Test Suono OK' : 'Audio Bloccato',
        variant: played ? 'success' : 'warning',
      }
    );
    return played;
  };

  const handleToggleWakeLock = async (): Promise<void> => {
    setWakeLockEnabled((prev) => {
      const next = !prev;
      showNotification(
        next
          ? wakeLockSupported
            ? 'Turno attivo: lo schermo resterà acceso finché l’app è aperta.'
            : 'Turno attivo registrato (Wake Lock non supportato da questo browser).'
          : 'Blocco schermo disattivato.',
        {
          title: next ? 'Turno Attivo' : 'Schermo Standard',
          variant: next ? 'success' : 'info',
        }
      );
      return next;
    });
  };

  const handleToggleFavorite = (dishId: string) => {
    const isFav = favorites.includes(dishId);
    const next = isFav ? favorites.filter(id => id !== dishId) : [...favorites, dishId];
    setFavorites(next);
    if (currentUser) {
      setCurrentUser({ ...currentUser, favoriteDishIds: next });
    }
    showNotification(isFav ? "Rimosso dai preferiti" : "Aggiunto ai preferiti ❤️");
  };

  const handleInitiateBooking = (dish: Dish) => {
    setBookingDish(dish);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const targetOrder = orders.find(o => o.id === orderId);
    const statusLabel = ORDER_STATUS_LABELS[status] || status;
    const timelineNoteMap: Partial<Record<OrderStatus, string>> = {
      CONFIRMED: 'Prenotazione confermata dallo chef.',
      REJECTED: 'Prenotazione rifiutata dallo chef.',
      CANCELLED: 'Ordine annullato dal cliente prima della conferma.',
      PREPARING: 'Lo chef ha iniziato la preparazione.',
      READY: 'Ordine pronto per ritiro o consegna.',
      DELIVERING: 'Ordine affidato al rider per la consegna.',
      COMPLETED: 'Ordine consegnato e completato.',
    };
    const nextEntry: OrderTimelineEntry = {
      id: `tl-${Date.now()}-${status}`,
      status,
      title: statusLabel,
      description: timelineNoteMap[status] || `Stato aggiornato a ${statusLabel}.`,
      timestamp: new Date(),
    };
    const nextTimeline = [...(targetOrder?.timeline || []), nextEntry];

    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, status, timeline: nextTimeline } : o))
    );
    setUnreadOrderAlertIds(prev => prev.filter(id => id !== orderId));
    prevOrderStatusesRef.current[orderId] = status;
    await firestoreWrite('orders', orderId, { status, timeline: nextTimeline }, true);
    showNotification(`Ordine ${formatOrderCode(orderId)} aggiornato: ${statusLabel}`, {
      title: 'Stato Aggiornato',
      variant: status === 'REJECTED' || status === 'CANCELLED' ? 'warning' : 'success',
    });
  };

  const handleSendOrderMessage = async (orderId: string, message: Message) => {
    const safeText = sanitizeText(message.text, TEXT_LIMITS.CHAT_MESSAGE);
    if (!safeText) return;
    const safeMessage: Message = {
      ...message,
      text: safeText,
    };
    const targetOrder = orders.find(o => o.id === orderId);
    const nextMessages = [...(targetOrder?.messages || []), safeMessage];
    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, messages: nextMessages } : o))
    );
    setSelectedOrder(prev =>
      prev && prev.id === orderId ? { ...prev, messages: nextMessages } : prev
    );
    await firestoreWrite('orders', orderId, { messages: nextMessages }, true);
  };

  const handleCancelOrderByClient = async (orderId: string) => {
    const targetOrder = orders.find(o => o.id === orderId);
    if (!canClientCancelOrder(targetOrder)) {
      showNotification('Questo ordine è già stato preso in carico e non può più essere annullato.', {
        title: 'Annullamento non disponibile',
        variant: 'warning',
      });
      return;
    }
    await handleUpdateOrderStatus(orderId, 'CANCELLED');
  };

  const handleDeleteOrder = async (orderId: string): Promise<OrderDeleteResult> => {
    if (!orderId) return { ok: false, error: 'ID ordine non valido.' };
    try {
      if (isFirebaseConfigured && db) {
        await deleteDoc(doc(db, 'orders', orderId));
      }
      setOrders(prev => prev.filter(o => o.id !== orderId));
      setUnreadOrderAlertIds(prev => prev.filter(id => id !== orderId));
      setGuestOrderIds(prev => {
        const next = prev.filter(id => id !== orderId);
        try {
          localStorage.setItem('mesa_guest_order_ids', JSON.stringify(next));
        } catch {}
        return next;
      });
      setSelectedOrder(prev => (prev?.id === orderId ? null : prev));
      setRecentlyPlacedOrderId(prev => (prev === orderId ? null : prev));
      delete prevOrderStatusesRef.current[orderId];
      knownOrderIdsRef.current.delete(orderId);

      showNotification(`Ordine #${orderId.split('-')[0]} eliminato definitivamente.`, {
        title: 'Ordine Eliminato',
        variant: 'success',
      });
      return { ok: true, deletedCount: 1 };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`, false);
      const friendlyError = formatOrderDeleteError(err);
      showNotification(friendlyError, {
        title: 'Errore Eliminazione',
        variant: 'error',
      });
      return { ok: false, deletedCount: 0, error: friendlyError };
    }
  };

  const handleDeleteConcludedOrders = async (orderIds: string[]): Promise<OrderDeleteResult> => {
    const uniqueIds = Array.from(new Set(orderIds.filter(Boolean)));
    if (uniqueIds.length === 0) {
      return { ok: true, deletedCount: 0 };
    }

    try {
      if (isFirebaseConfigured && db) {
        for (let i = 0; i < uniqueIds.length; i += 450) {
          const chunk = uniqueIds.slice(i, i + 450);
          const batch = writeBatch(db);
          chunk.forEach(id => {
            batch.delete(doc(db, 'orders', id));
          });
          await batch.commit();
        }
      }

      const deletedSet = new Set(uniqueIds);
      setOrders(prev => prev.filter(o => !deletedSet.has(o.id)));
      setUnreadOrderAlertIds(prev => prev.filter(id => !deletedSet.has(id)));
      setGuestOrderIds(prev => {
        const next = prev.filter(id => !deletedSet.has(id));
        try {
          localStorage.setItem('mesa_guest_order_ids', JSON.stringify(next));
        } catch {}
        return next;
      });
      setSelectedOrder(prev => (prev && deletedSet.has(prev.id) ? null : prev));
      setRecentlyPlacedOrderId(prev => (prev && deletedSet.has(prev) ? null : prev));
      uniqueIds.forEach(id => {
        delete prevOrderStatusesRef.current[id];
        knownOrderIdsRef.current.delete(id);
      });

      showNotification(
        `${uniqueIds.length} ${uniqueIds.length === 1 ? 'ordine concluso eliminato' : 'ordini conclusi eliminati'} definitivamente.`,
        {
          title: 'Storico Pulito',
          variant: 'success',
        }
      );
      return { ok: true, deletedCount: uniqueIds.length };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'orders (batch)', false);
      const friendlyError = formatOrderDeleteError(err);
      showNotification(friendlyError, {
        title: 'Errore Pulizia Ordini',
        variant: 'error',
      });
      return { ok: false, deletedCount: 0, error: friendlyError };
    }
  };

  const notifyBetaOrderBlocked = (validation: BetaOrderValidationResult) => {
    showNotification(
      validation.message || 'Gli ordini per questo profilo saranno attivi a breve.',
      {
        title: validation.title || 'Ordini attivi a breve',
        variant: validation.reason === 'AVAILABLE_SOON_IN_CART' ? 'warning' : 'info',
      }
    );
  };

  const createAndSaveOrder = async (
    authenticatedUser: AppUser,
    dishToBook: Dish,
    date: string,
    time: string,
    deliveryMode: 'delivery' | 'pickup',
    preferences: any
  ) => {
    const deliveryFee = deliveryMode === 'delivery' ? 2.50 : 0;
    const bookedItem: CartItem = {
      ...dishToBook,
      quantity: 1,
      scheduledDate: date,
      scheduledTime: time,
      deliveryMode,
      preferences: {
        spiceLevel: typeof preferences?.spiceLevel === 'number' ? preferences.spiceLevel : 1,
        saltLevel: preferences?.saltLevel || 'Normal',
        notes: sanitizeText(preferences?.notes || '', TEXT_LIMITS.ORDER_NOTE),
      },
    };
    const validation = validateBetaOrderSubmission([bookedItem], chefs, 'direct');
    if (!validation.ok) {
      notifyBetaOrderBlocked(validation);
      setBookingDish(null);
      return;
    }
    const targetChef = chefs.find(c => c.id === dishToBook.chefId);
    const chefName = targetChef?.name || 'Chef MESA';
    const customerName = sanitizeText(`${authenticatedUser.name} ${authenticatedUser.lastName}`, TEXT_LIMITS.USER_NAME * 2) || authenticatedUser.email;
    const verifiedClientAddr = authenticatedUser.addresses.find(a => a.isVerified);
    const resolvedDeliverySnapshot = deliveryMode === 'delivery'
      ? sanitizeText(
          (verifiedClientAddr ? `${verifiedClientAddr.street}, ${verifiedClientAddr.zip} ${verifiedClientAddr.city}` : '') || verifiedAddress,
          200
        )
      : undefined;
    const now = new Date();
    const orderId = `MESA-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const customerAuthId = auth?.currentUser?.uid || authenticatedUser.authUid || authenticatedUser.id;
    const newOrder: Order = {
      id: orderId,
      userId: authenticatedUser.id,
      customerId: customerAuthId,
      authUid: customerAuthId,
      customerName,
      ...(authenticatedUser.email ? { customerEmail: authenticatedUser.email } : {}),
      ...(resolvedDeliverySnapshot ? { deliveryAddress: resolvedDeliverySnapshot } : {}),
      items: [bookedItem],
      total: dishToBook.price + deliveryFee,
      status: 'PENDING_CONFIRMATION',
      timestamp: now,
      chefId: dishToBook.chefId,
      ...(targetChef?.authUid || targetChef?.userId ? { chefAuthUid: targetChef.authUid || targetChef.userId } : {}),
      ...(targetChef?.email ? { chefEmail: targetChef.email.trim().toLowerCase() } : {}),
      chefName,
      deliveryMode,
      estimatedTime: `${date} ore ${time}`,
      notificationChannel: 'app',
      paymentMethod: 'direct',
      paymentStatus: 'unpaid_direct',
      timeline: [
        {
          id: `tl-init-${orderId}`,
          status: 'PENDING_CONFIRMATION',
          title: 'Ordine inviato',
          description: 'Ordine inviato! In attesa di conferma dallo chef.',
          timestamp: now,
        },
      ],
    };

    prevOrderStatusesRef.current[newOrder.id] = newOrder.status;
    knownOrderIdsRef.current.add(newOrder.id);
    setOrders(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
    await firestoreWrite('orders', newOrder.id, newOrder);
    void dispatchChefOrderEmail(newOrder, targetChef, registeredUsers, async (docId, mailPayload) => {
      await firestoreWrite('emailNotifications', docId, mailPayload, true);
    });

    setBookingDish(null);
    setRecentlyPlacedOrderId(newOrder.id);
    setSelectedOrder(newOrder);
    setSelectedChef(null);
    setCurrentView(ViewState.ORDERS);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showNotification('Ordine inviato! In attesa di conferma dallo chef', {
      title: 'Ordine Confermato',
      variant: 'success',
    });
  };

  const requireVerifiedDeliveryAddress = (
    user: AppUser,
    deliveryMode: 'delivery' | 'pickup'
  ): boolean => {
    if (deliveryMode !== 'delivery') return true;
    const hasVerifiedAddress = user.addresses.some(addr => addr.isVerified);
    if (!hasVerifiedAddress) {
      showNotification("Sicurezza MESA: Richiesto un indirizzo verificato dall'Admin per la consegna!");
      setIsCartOpen(false);
      setBookingDish(null);
      setCurrentView(ViewState.PROFILE);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    }
    return true;
  };

  const [pendingCartSwitchItem, setPendingCartSwitchItem] = useState<CartItem | null>(null);

  const handleAddToCart = (date: string, time: string, deliveryMode: 'delivery' | 'pickup', preferences: any) => {
    if (!bookingDish) return;
    const dishChef = chefs.find(c => c.id === bookingDish.chefId);
    const isAvailableSoon = !isDishBookable(bookingDish, chefs);
    if (isAvailableSoon) {
      setBookingDish(null);
      showNotification(`"${bookingDish.name}" non è ordinabile in questo momento (${getDishUnavailableLabel(bookingDish, chefs)}).`, {
        title: getDishUnavailableLabel(bookingDish, chefs),
        variant: 'info',
      });
      return;
    }

    const newItem: CartItem = {
      ...bookingDish,
      quantity: 1,
      scheduledDate: date,
      scheduledTime: time,
      deliveryMode,
      preferences,
    };

    if (cart.length > 0 && cart.some(item => item.chefId !== bookingDish.chefId)) {
      setBookingDish(null);
      setPendingCartSwitchItem(newItem);
      return;
    }

    setCart(prev => [...prev, newItem]);
    setBookingDish(null);
    setIsCartBarDismissed(false);
    setIsCartOpen(true);
    showNotification(`"${dishChef ? `${bookingDish.name} (${dishChef.name})` : bookingDish.name}" aggiunto al carrello!`, {
      title: 'Carrello Aggiornato',
      variant: 'success',
    });
  };

  const handleReorderOrder = (order: Order) => {
    const targetChef = chefs.find((c) => c.id === order.chefId);
    if (!targetChef || !isChefBookable(targetChef)) {
      showNotification(
        `${order.chefName} non è attualmente disponibile per nuovi ordini.`,
        { title: 'Cucina non disponibile', variant: 'info' }
      );
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const defaultSlot = targetChef.availability?.[0] || '19:00 - 22:00';
    const reorderedItems: CartItem[] = [];

    order.items.forEach((oldItem) => {
      const liveDish = targetChef.dishes.find((d) => d.id === oldItem.id);
      if (liveDish && isDishBookable(liveDish, chefs)) {
        reorderedItems.push({
          ...liveDish,
          quantity: Math.max(1, oldItem.quantity || 1),
          scheduledDate: todayStr,
          scheduledTime: defaultSlot,
          deliveryMode: oldItem.deliveryMode || order.deliveryMode || 'pickup',
          preferences: oldItem.preferences || { spiceLevel: 1, saltLevel: 'Normal', notes: '' },
        });
      }
    });

    if (reorderedItems.length === 0) {
      showNotification(
        'I piatti di questo ordine non sono al momento disponibili nel menu dello chef.',
        { title: 'Piatti non disponibili', variant: 'warning' }
      );
      return;
    }

    setCart(reorderedItems);
    setIsCartBarDismissed(false);
    setIsCartOpen(true);
    showNotification(
      `${reorderedItems.length} ${
        reorderedItems.length === 1 ? 'piatto rimesso' : 'piatti rimessi'
      } nel carrello da ${targetChef.name}!`,
      { title: 'Pronto da Riordinare', variant: 'success' }
    );
  };

  const handleConfirmSwitchChefCart = () => {
    if (!pendingCartSwitchItem) return;
    const nextItem = pendingCartSwitchItem;
    setPendingCartSwitchItem(null);
    setCart([nextItem]);
    setIsCartBarDismissed(false);
    setIsCartOpen(true);
    showNotification(`Nuovo carrello iniziato con "${nextItem.name}"!`, {
      title: 'Carrello Aggiornato',
      variant: 'success',
    });
  };

  const isChefTrialBlockedForOrders = (chefId: string): boolean => {
    const targetChef = chefs.find((c) => c.id === chefId);
    const chefUser = findChefUserAccount(targetChef, registeredUsers);
    if (!chefUser) return false;
    const soldCount = countChefDishesSold(orders, targetChef, chefUser);
    const status = evaluateChefTrialStatus(chefUser, soldCount, clubSettings);
    return status.isBlockedForNewOrders;
  };

  const openDirectBookingPaymentChoice = (
    user: AppUser,
    dish: Dish,
    date: string,
    time: string,
    deliveryMode: 'delivery' | 'pickup',
    preferences: any
  ) => {
    if (isChefTrialBlockedForOrders(dish.chefId)) {
      showNotification(
        'Questa cucina ha temporaneamente terminato i piatti disponibili nel mese di prova. Scegli un altro cuoco oppure riprova a breve!',
        {
          title: 'Cucina temporaneamente non disponibile',
          variant: 'info',
        }
      );
      return;
    }
    const deliveryFee = deliveryMode === 'delivery' ? 2.50 : 0;
    const singleItem: CartItem = {
      ...dish,
      quantity: 1,
      scheduledDate: date,
      scheduledTime: time,
      deliveryMode,
      preferences: {
        spiceLevel: typeof preferences?.spiceLevel === 'number' ? preferences.spiceLevel : 1,
        saltLevel: preferences?.saltLevel || 'Normal',
        notes: sanitizeText(preferences?.notes || '', TEXT_LIMITS.ORDER_NOTE),
      },
    };
    setBookingDish(null);
    if (!paymentSettings.stripeEnabled && paymentSettings.directPaymentEnabled) {
      void createAndSaveOrder(user, dish, date, time, deliveryMode, preferences);
      return;
    }
    setPaymentModalContext({
      items: [singleItem],
      total: dish.price + deliveryFee,
      source: 'direct',
      directPayload: { dish, date, time, deliveryMode, preferences },
    });
  };

  const handleConfirmBooking = async (date: string, time: string, deliveryMode: 'delivery' | 'pickup', preferences: any) => {
    if (!bookingDish) return;
    const validation = validateBetaOrderSubmission([bookingDish], chefs, 'direct');
    if (!validation.ok) {
      notifyBetaOrderBlocked(validation);
      setBookingDish(null);
      return;
    }
    if (!currentUser) {
      setPendingBookingPayload({ dish: bookingDish, date, time, deliveryMode, preferences });
      promptClientAuth("Accedi o registrati come Cliente per completare la prenotazione.");
      return;
    }
    if (!requireVerifiedDeliveryAddress(currentUser, deliveryMode)) {
      return;
    }
    openDirectBookingPaymentChoice(currentUser, bookingDish, date, time, deliveryMode, preferences);
  };

  const handleUpdateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => item.id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item).filter(i => i.quantity > 0));
  };

  const submitCartOrder = async (authenticatedUser: AppUser, totalAmount: number) => {
    const validation = validateBetaOrderSubmission(cart, chefs, 'cart');
    if (!validation.ok) {
      notifyBetaOrderBlocked(validation);
      setIsCartOpen(true);
      return;
    }
    const firstChefId = cart[0]?.chefId || 'c1';
    const targetChef = chefs.find(c => c.id === firstChefId);
    const chefName = targetChef?.name || 'Chef MESA';
    const customerName = sanitizeText(`${authenticatedUser.name} ${authenticatedUser.lastName}`, TEXT_LIMITS.USER_NAME * 2) || authenticatedUser.email;
    const deliveryMode: 'delivery' | 'pickup' = cart.some(i => i.deliveryMode === 'delivery') ? 'delivery' : 'pickup';
    const verifiedClientAddr = authenticatedUser.addresses.find(a => a.isVerified);
    const resolvedDeliverySnapshot = deliveryMode === 'delivery'
      ? sanitizeText(
          (verifiedClientAddr ? `${verifiedClientAddr.street}, ${verifiedClientAddr.zip} ${verifiedClientAddr.city}` : '') || verifiedAddress,
          200
        )
      : undefined;
    const sanitizedCartItems: CartItem[] = cart.map(item => ({
      ...item,
      preferences: {
        spiceLevel: typeof item.preferences?.spiceLevel === 'number' ? item.preferences.spiceLevel : 1,
        saltLevel: item.preferences?.saltLevel || 'Normal',
        notes: sanitizeText(item.preferences?.notes || '', TEXT_LIMITS.ORDER_NOTE),
      },
    }));
    const now = new Date();
    const orderId = `MESA-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const customerAuthId = auth?.currentUser?.uid || authenticatedUser.authUid || authenticatedUser.id;
    const newOrder: Order = {
      id: orderId,
      userId: authenticatedUser.id,
      customerId: customerAuthId,
      authUid: customerAuthId,
      customerName,
      ...(authenticatedUser.email ? { customerEmail: authenticatedUser.email } : {}),
      ...(resolvedDeliverySnapshot ? { deliveryAddress: resolvedDeliverySnapshot } : {}),
      items: sanitizedCartItems,
      total: totalAmount,
      status: 'PENDING_CONFIRMATION',
      timestamp: now,
      chefId: firstChefId,
      ...(targetChef?.authUid || targetChef?.userId ? { chefAuthUid: targetChef.authUid || targetChef.userId } : {}),
      ...(targetChef?.email ? { chefEmail: targetChef.email.trim().toLowerCase() } : {}),
      chefName: chefName,
      deliveryMode,
      estimatedTime: 'In arrivo...',
      notificationChannel: 'app',
      paymentMethod: 'direct',
      paymentStatus: 'unpaid_direct',
      timeline: [
        {
          id: `tl-init-${orderId}`,
          status: 'PENDING_CONFIRMATION',
          title: 'Ordine inviato',
          description: 'Ordine inviato! Pagamento diretto al ritiro o alla consegna.',
          timestamp: now,
        },
      ],
    };
    prevOrderStatusesRef.current[newOrder.id] = newOrder.status;
    knownOrderIdsRef.current.add(newOrder.id);
    setOrders(prev => [newOrder, ...prev.filter(o => o.id !== newOrder.id)]);
    await firestoreWrite('orders', newOrder.id, newOrder);
    void dispatchChefOrderEmail(newOrder, targetChef, registeredUsers, async (docId, mailPayload) => {
      await firestoreWrite('emailNotifications', docId, mailPayload, true);
    });
    setCart([]);
    setIsCartOpen(false);
    setRecentlyPlacedOrderId(newOrder.id);
    setSelectedOrder(newOrder);
    setCurrentView(ViewState.ORDERS);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showNotification('Ordine inviato! In attesa di conferma dallo chef', {
      title: 'Ordine Confermato',
      variant: 'success',
    });
  };

  const handleCheckout = async (total: number) => {
    const validation = validateBetaOrderSubmission(cart, chefs, 'cart');
    if (!validation.ok) {
      notifyBetaOrderBlocked(validation);
      return;
    }

    if (!currentUser) {
      setPendingCheckoutTotal(total);
      promptClientAuth("Accedi o registrati come Cliente per confermare l'ordine.");
      return;
    }

    const deliveryMode: 'delivery' | 'pickup' = cart.some(i => i.deliveryMode === 'delivery') ? 'delivery' : 'pickup';
    if (!requireVerifiedDeliveryAddress(currentUser, deliveryMode)) {
      return;
    }

    if (cart[0]?.chefId && isChefTrialBlockedForOrders(cart[0].chefId)) {
      showNotification(
        'Questa cucina ha temporaneamente terminato i piatti disponibili nel mese di prova. Scegli un altro cuoco oppure riprova a breve!',
        {
          title: 'Cucina temporaneamente non disponibile',
          variant: 'info',
        }
      );
      return;
    }

    setIsCartOpen(false);
    setPaymentModalContext({
      items: cart,
      total,
      source: 'cart',
    });
  };

  const handleSaveClubSettings = async (next: ClubSettings): Promise<boolean> => {
    const normalized = normalizeClubSettings({
      ...next,
      updatedAt: new Date().toISOString(),
    });
    setClubSettings(normalized);
    if (isFirebaseConfigured) {
      try {
        await setDoc(doc(db, 'settings', 'club'), normalized, { merge: true });
      } catch (err) {
        console.error('Errore salvataggio impostazioni MESA Club:', err);
        showNotification('Impossibile salvare le impostazioni MESA Club su Firestore.', {
          title: 'Errore Salvataggio',
          variant: 'error',
        });
        return false;
      }
    }
    return true;
  };

  const handleActivateMesaClub = async (
    interval: ClubBillingInterval,
    viaTest = false
  ): Promise<{ ok: boolean; error?: string; notConfigured?: boolean }> => {
    if (!currentUser || currentUser.role !== 'chef') {
      return {
        ok: false,
        error: 'MESA Club è riservato ai Cuochi partner (i Clienti ordinano sempre gratis!).',
      };
    }

    if (!viaTest) {
      const res = await startStripeClubSubscriptionCheckout(currentUser, interval);
      if (res.ok && res.url) {
        window.location.assign(res.url);
        return { ok: true };
      }
      return {
        ok: false,
        error: res.error,
        notConfigured: res.notConfigured,
      };
    }

    if (!clubSettings.testActivationEnabled) {
      return {
        ok: false,
        error:
          'L\'attivazione rapida Test è disabilitata dall\'Amministratore. Usa Stripe Billing.',
      };
    }

    const patch = buildTestClubActivationPatch(interval, false);
    const nextHistory = appendPlanHistoryEntry(currentUser, {
      action: 'activated_club',
      plan: 'club',
      billingInterval: interval,
      source: 'chef_test',
    });
    const updatedUser: AppUser = { ...currentUser, ...patch, planHistory: nextHistory };
    await handleUpdateUser(updatedUser);

    setIsClubLimitModalOpen(false);

    showNotification(
      `MESA Club Cuoco (${interval === 'annual' ? 'Annuale' : 'Mensile'}) attivato in Modalità Test! Commissione ridotta al ${clubSettings.clubCommissionPct}% e piatti illimitati.`,
      {
        title: 'MESA Club Cuoco Attivo',
        variant: 'success',
      }
    );

    return { ok: true };
  };

  const handleManageMesaClub = async (
    action: ClubManageAction
  ): Promise<{ ok: boolean; error?: string; notConfigured?: boolean }> => {
    if (!currentUser) {
      return { ok: false, error: 'Effettua l\'accesso per gestire il tuo abbonamento.' };
    }

    if (action === 'portal') {
      const res = await openStripeClubBillingPortal(currentUser);
      if (res.ok && res.url) {
        window.location.assign(res.url);
        return { ok: true };
      }
      return {
        ok: false,
        error: res.error,
        notConfigured: res.notConfigured,
      };
    }

    if (!clubSettings.testActivationEnabled) {
      return {
        ok: false,
        error: 'Usa il Portale Stripe Billing per modificare o disdire il tuo abbonamento.',
      };
    }

    if (action === 'cancel_test') {
      const nextHistory = appendPlanHistoryEntry(currentUser, {
        action: 'deactivated_club',
        plan: 'free',
        source: 'chef_test',
      });
      const updatedUser: AppUser = {
        ...currentUser,
        ...buildClubDeactivationPatch(),
        planHistory: nextHistory,
      };
      await handleUpdateUser(updatedUser);
      return { ok: true };
    }

    const nextInterval: ClubBillingInterval =
      action === 'switch_annual' ? 'annual' : 'monthly';
    const nextHistory = appendPlanHistoryEntry(currentUser, {
      action: 'switched_interval',
      plan: 'club',
      billingInterval: nextInterval,
      source: 'chef_test',
    });
    const updatedUser: AppUser = {
      ...currentUser,
      ...buildTestClubActivationPatch(nextInterval, false),
      planHistory: nextHistory,
    };
    await handleUpdateUser(updatedUser);
    return { ok: true };
  };

  const handleConfirmStripeFromModal = async (): Promise<{ ok: boolean; error?: string; notConfigured?: boolean }> => {
    if (!paymentModalContext || !currentUser) {
      return { ok: false, error: 'Accedi come Cliente per pagare online.' };
    }
    const items = paymentModalContext.items;
    const isDelivery = items.some((i) => i.deliveryMode === 'delivery');
    const verifiedClientAddr = currentUser.addresses.find((a) => a.isVerified);
    const resolvedDeliverySnapshot = isDelivery
      ? sanitizeText(
          (verifiedClientAddr
            ? `${verifiedClientAddr.street}, ${verifiedClientAddr.zip} ${verifiedClientAddr.city}`
            : '') || verifiedAddress,
          200
        )
      : undefined;

    savePendingStripeCart(items);
    const res = await startStripeCheckoutSession({
      items,
      user: currentUser,
      deliveryAddress: resolvedDeliverySnapshot,
    });
    if (res.ok && res.url) {
      window.location.assign(res.url);
      return { ok: true };
    }
    return {
      ok: false,
      error: res.error,
      notConfigured: res.notConfigured,
    };
  };

  const handleConfirmDirectFromModal = async () => {
    if (!paymentModalContext || !currentUser) return;
    const ctx = paymentModalContext;
    setPaymentModalContext(null);
    if (ctx.source === 'direct' && ctx.directPayload) {
      await createAndSaveOrder(
        currentUser,
        ctx.directPayload.dish,
        ctx.directPayload.date,
        ctx.directPayload.time,
        ctx.directPayload.deliveryMode,
        ctx.directPayload.preferences
      );
      return;
    }
    await submitCartOrder(currentUser, ctx.total);
  };

  const handleAuthSuccess = async (user: AppUser, isNewRegistration?: boolean) => {
    setCurrentUser(user);
    if (user.role !== 'admin' && authInitialRole === 'admin') setAuthInitialRole('client');

    if (isNewRegistration) {
      showNotification(
        user.role === 'chef'
          ? `Benvenuto ${formatChefDisplayName(user.name)}! Registrazione inviata all'Area Admin per la verifica.`
          : `Benvenuto ${user.name}! Account registrato e sincronizzato.`
      );
    }

    if (pendingBookingPayload) {
      const payload = pendingBookingPayload;
      setPendingBookingPayload(null);
      if (!requireVerifiedDeliveryAddress(user, payload.deliveryMode)) {
        return;
      }
      openDirectBookingPaymentChoice(
        user,
        payload.dish,
        payload.date,
        payload.time,
        payload.deliveryMode,
        payload.preferences
      );
      return;
    }

    if (pendingBookingDish) {
      const dishToBook = pendingBookingDish;
      setPendingBookingDish(null);
      setBookingDish(dishToBook);
      return;
    }

    if (pendingCheckoutTotal !== null) {
      const amt = pendingCheckoutTotal;
      setPendingCheckoutTotal(null);
      const deliveryMode: 'delivery' | 'pickup' = cart.some(i => i.deliveryMode === 'delivery') ? 'delivery' : 'pickup';
      if (!requireVerifiedDeliveryAddress(user, deliveryMode)) {
        return;
      }
      setIsCartOpen(false);
      setPaymentModalContext({
        items: cart,
        total: amt,
        source: 'cart',
      });
      return;
    }

    if (pendingPostAuthView) {
      const targetView =
        user.role === 'admin'
          ? ViewState.ADMIN_DASHBOARD
          : user.role === 'chef' && pendingPostAuthView === ViewState.HOME
            ? ViewState.PROFILE
            : user.role === 'client' && pendingPostAuthView === ViewState.PROFILE && landingAuthOriginRef.current
              ? ViewState.HOME
              : pendingPostAuthView;
      landingAuthOriginRef.current = false;
      setPendingPostAuthView(null);
      setSelectedOrder(null);
      setCurrentView(targetView);
      setIsCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    landingAuthOriginRef.current = false;

    if (user.role === 'admin') {
      // currentUser state isn't updated yet here, so bypass navigateTo's admin guard
      setCurrentView(ViewState.ADMIN_DASHBOARD);
      setIsCartOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (user.role === 'client' && cart.length > 0) {
      setCurrentView(ViewState.HOME);
      setIsCartOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigateTo(ViewState.PROFILE);
    }
  };

  const syncChefRatingInCatalog = async (chefId: string, nextReviews: OrderReview[]) => {
    const targetChef = chefs.find(c => c.id === chefId);
    if (!targetChef) return;
    const summary = getChefRatingSummary(targetChef, nextReviews);
    const updatedChef = { ...targetChef, rating: summary.average };
    setChefs(prev => prev.map(c => (c.id === chefId ? updatedChef : c)));
    await firestoreWrite('chefs', chefId, { rating: summary.average }, true);
  };

  const handleReviewSubmit = async (payload: ReviewSubmissionPayload) => {
    if (!reviewOrder || !currentUser || currentUser.role !== 'client') return;
    if (!isOrderEligibleForReview(reviewOrder, reviews)) {
      showNotification('Questo ordine non è idoneo o è già stato recensito.', {
        title: 'Recensione non consentita',
        variant: 'warning',
      });
      setReviewOrder(null);
      return;
    }

    const ratingDishes = clampRating(payload.ratingDishes);
    const ratingService = clampRating(payload.ratingService);
    const ratingPackaging = clampRating(payload.ratingPackaging);
    const ratingOverall = computeOverallRating(ratingDishes, ratingService, ratingPackaging);
    const cleanComment = sanitizeText(payload.comment, MAX_REVIEW_COMMENT_LENGTH);
    const customerName = sanitizeText(`${currentUser.name} ${currentUser.lastName}`, TEXT_LIMITS.USER_NAME * 2) || currentUser.email;
    const dishIds = Array.from(new Set(reviewOrder.items.map(i => i.id).filter(Boolean)));
    const reviewerAuthId = auth?.currentUser?.uid || currentUser.authUid || currentUser.id;

    const newReview: OrderReview = {
      id: reviewOrder.id,
      orderId: reviewOrder.id,
      customerId: reviewerAuthId,
      customerName,
      chefId: reviewOrder.chefId,
      dishIds,
      ratingDishes,
      ratingService,
      ratingPackaging,
      ratingOverall,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
      isHidden: false,
    };

    const nextReviews = [newReview, ...reviews.filter(r => r.orderId !== reviewOrder.id)];
    setReviews(nextReviews);
    setOrders(prev =>
      prev.map(o =>
        o.id === reviewOrder.id
          ? { ...o, hasReview: true, isReviewed: true, reviewRating: ratingOverall }
          : o
      )
    );
    if (selectedOrder?.id === reviewOrder.id) {
      setSelectedOrder(prev =>
        prev ? { ...prev, hasReview: true, isReviewed: true, reviewRating: ratingOverall } : prev
      );
    }

    await firestoreWrite('reviews', newReview.id, newReview);
    await firestoreWrite(
      'orders',
      reviewOrder.id,
      { hasReview: true, isReviewed: true, reviewRating: ratingOverall },
      true
    );
    await syncChefRatingInCatalog(reviewOrder.chefId, nextReviews);

    setReviewOrder(null);
    showNotification(`Grazie! Hai assegnato ★ ${ratingOverall.toFixed(1)} a ${formatChefDisplayName(reviewOrder.chefName)}.`, {
      title: 'Recensione Verificata Pubblicata',
      variant: 'success',
    });
  };

  const handleToggleReviewVisibility = async (reviewId: string, hide: boolean) => {
    const target = reviews.find(r => r.id === reviewId);
    if (!target) return;
    const nextReviews = reviews.map(r => (r.id === reviewId ? { ...r, isHidden: hide } : r));
    setReviews(nextReviews);
    await firestoreWrite('reviews', reviewId, { isHidden: hide }, true);
    await syncChefRatingInCatalog(target.chefId, nextReviews);
    showNotification(hide ? 'Recensione nascosta dalla vetrina pubblica.' : 'Recensione ripristinata in vetrina.', {
      title: 'Moderazione Recensioni',
      variant: hide ? 'warning' : 'success',
    });
  };

  const handleDeleteReview = async (reviewId: string) => {
    const target = reviews.find(r => r.id === reviewId);
    if (!target) return;
    const nextReviews = reviews.filter(r => r.id !== reviewId);
    setReviews(nextReviews);
    setOrders(prev =>
      prev.map(o =>
        o.id === target.orderId
          ? { ...o, hasReview: false, isReviewed: false, reviewRating: undefined }
          : o
      )
    );
    await firestoreDelete('reviews', reviewId);
    await firestoreWrite('orders', target.orderId, { hasReview: false, isReviewed: false }, true);
    await syncChefRatingInCatalog(target.chefId, nextReviews);
    showNotification('Recensione rimossa definitivamente.', {
      title: 'Recensione Rimossa',
      variant: 'info',
    });
  };

  const handleViewProfile = (chef: Chef) => {
    setSelectedChef(chef);
    setCurrentView(ViewState.CHEF_PROFILE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const baseChefs = chefs;

  const normalizeSearchText = (value?: string) =>
    (value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const dishMatchesCategories = (dish: Dish, categories: string[]): boolean => {
    if (!categories || categories.length === 0) return true;
    const tags = dish.tags.map(t => normalizeSearchText(t));
    const text = normalizeSearchText(`${dish.name} ${dish.description} ${(dish.ingredients || []).join(' ')}`);
    return categories.every(cat => {
      const c = normalizeSearchText(cat);
      if (c === 'carne') {
        return tags.includes('carne') || tags.includes('pollo') ||
          /\b(carne|manzo|pollo|agnello|maiale|anatra|vitello|salsiccia|ragu|kebab|bratwurst|pulled pork|asado|burger|meatballs|bolognese|carbonara|amatriciana)\b/.test(text);
      }
      if (c === 'pesce') {
        return tags.includes('pesce') || tags.includes('sushi') ||
          /\b(pesce|gamber|salmone|merluzzo|tonno|baccala|calamar|cozze|vongole|marisco|sushi|ceviche|gravlax|poisson|orata|branzino)\b/.test(text);
      }
      if (c === 'piccante') {
        return tags.includes('piccante') || tags.includes('spicy') ||
          /\b(piccante|peperoncino|spicy|curry|berbere|harissa|chili|jalapeno|nduja|zighini)\b/.test(text);
      }
      if (c === 'vegetariano') {
        return tags.includes('vegetariano') || tags.includes('vegano') || tags.includes('veg') || tags.includes('vegetariana');
      }
      return tags.includes(c) || text.includes(c);
    });
  };

  const hasActiveFilters = Boolean(
    filters.search.trim() ||
    filters.countries.length > 0 ||
    filters.categories.length > 0 ||
    (filters.excludeAllergens && filters.excludeAllergens.length > 0) ||
    filters.maxPrice < 50 ||
    filters.onlyAvailableNow
  );

  const { filteredChefs, matchingDishes } = useMemo(() => {
    const tokens = normalizeSearchText(filters.search).split(/\s+/).filter(Boolean);
    const matchedChefs: Chef[] = [];
    const matchedDishes: { dish: Dish; chef: Chef; score: number }[] = [];

    baseChefs.forEach(chef => {
      const matchesCountry = filters.countries.length === 0 || filters.countries.includes(chef.nationality);
      if (!matchesCountry) return;
      if (filters.onlyAvailableNow && !isChefBookable(chef)) return;

      const countryKeywords = nationalityNames[chef.nationality] || [];
      const chefText = normalizeSearchText([
        chef.name,
        chef.bio,
        chef.location,
        chef.continent,
        chef.countryName,
        ...countryKeywords,
        ...chef.specialties
      ].join(' '));

      const chefMatchingDishes: Dish[] = [];

      chef.dishes.forEach(dish => {
        if (filters.onlyAvailableNow && !isDishBookable(dish, baseChefs)) return;
        if (dish.price > filters.maxPrice) return;
        if (!dishMatchesCategories(dish, filters.categories)) return;
        if (filters.excludeAllergens && filters.excludeAllergens.length > 0) {
          const dishAllergensNorm = (dish.allergens || []).map((a) => normalizeSearchText(a));
          const hasExcluded = filters.excludeAllergens.some((excluded) => {
            const exNorm = normalizeSearchText(excluded);
            return dishAllergensNorm.some((da) => da.includes(exNorm) || exNorm.includes(da));
          });
          if (hasExcluded) return;
        }

        const dishNameNorm = normalizeSearchText(dish.name);
        const dishText = normalizeSearchText([
          dish.name,
          dish.description,
          ...(dish.ingredients || []),
          ...dish.tags,
          dish.preparation || ''
        ].join(' '));
        const combinedText = `${dishText} ${chefText}`;

        const matchesTokens = tokens.length === 0 || tokens.every(token => combinedText.includes(token));
        if (!matchesTokens) return;

        let score = 0;
        if (tokens.length > 0) {
          tokens.forEach(token => {
            if (dishNameNorm.includes(token)) score += 10;
            else if (dishText.includes(token)) score += 5;
            else score += 1;
          });
        }

        chefMatchingDishes.push(dish);
        matchedDishes.push({ dish, chef, score });
      });

      if (chefMatchingDishes.length > 0) {
        matchedChefs.push({
          ...chef,
          dishes: chefMatchingDishes
        });
      }
    });

    matchedChefs.sort((a, b) => (isChefBookable(b) ? 1 : 0) - (isChefBookable(a) ? 1 : 0));
    matchedDishes.sort((a, b) => {
      const aBook = isDishBookable(a.dish, baseChefs) ? 1 : 0;
      const bBook = isDishBookable(b.dish, baseChefs) ? 1 : 0;
      if (aBook !== bBook) return bBook - aBook;
      if (tokens.length > 0 && b.score !== a.score) return b.score - a.score;
      return a.dish.price - b.dish.price;
    });

    return { filteredChefs: matchedChefs, matchingDishes: matchedDishes };
  }, [filters, baseChefs]);

  const chefsByContinent = useMemo(() => {
    const groups: Record<Continent, Chef[]> = {
      'Europa': [],
      'Asia': [],
      'Africa': [],
      'Americhe': [],
      'Oceania': []
    };
    filteredChefs.forEach(chef => {
      groups[chef.continent].push(chef);
    });
    return groups;
  }, [filteredChefs]);

  const visibleClientOrders = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    if (currentUser.role === 'admin') {
      return orders;
    }
    if (currentUser.role === 'chef') {
      return orders.filter(o => o.userId === currentUser.id || isOrderForChefUser(o, currentUser, chefs));
    }
    return orders.filter(o => o.userId === currentUser.id || guestOrderIds.includes(o.id));
  }, [orders, currentUser, guestOrderIds, chefs]);

  const concludedVisibleOrders = useMemo(
    () => visibleClientOrders.filter(isConcludedOrder),
    [visibleClientOrders]
  );

  const handleConfirmOrdersViewDelete = async () => {
    if (!ordersViewDeleteConfirm) return;
    setIsDeletingOrdersView(true);
    setOrdersViewDeleteError(null);
    try {
      if (ordersViewDeleteConfirm.mode === 'single' && ordersViewDeleteConfirm.order) {
        const res = await handleDeleteOrder(ordersViewDeleteConfirm.order.id);
        if (!res.ok) {
          setOrdersViewDeleteError(res.error || 'Impossibile eliminare questo ordine.');
          return;
        }
      } else if (ordersViewDeleteConfirm.mode === 'bulk') {
        const res = await handleDeleteConcludedOrders(concludedVisibleOrders.map(o => o.id));
        if (!res.ok) {
          setOrdersViewDeleteError(res.error || 'Impossibile completare la pulizia degli ordini conclusi.');
          return;
        }
      }
      setOrdersViewDeleteConfirm(null);
    } finally {
      setIsDeletingOrdersView(false);
    }
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const activeOrdersCount = useMemo(() => {
    if (!currentUser) return 0;
    if (currentUser.role === 'chef') {
      const pendingOrUnreadIds = new Set<string>([
        ...visibleClientOrders.filter(o => isPendingOrderStatus(o.status)).map(o => o.id),
        ...unreadOrderAlertIds,
      ]);
      return pendingOrUnreadIds.size;
    }
    const activeIds = new Set<string>([
      ...visibleClientOrders.filter(o => o.status !== 'COMPLETED' && o.status !== 'REJECTED' && o.status !== 'CANCELLED').map(o => o.id),
      ...unreadOrderAlertIds,
    ]);
    return activeIds.size;
  }, [currentUser, visibleClientOrders, unreadOrderAlertIds]);

    const chefPendingBadgeCount = useMemo(() => {
    if (!currentUser || currentUser.role !== 'chef') return 0;
    return visibleClientOrders.filter(o => isPendingOrderStatus(o.status)).length;
  }, [currentUser, visibleClientOrders]);

  const activeAlertPendingOrders = useMemo(() => {
    if (!currentUser || currentUser.role !== 'chef') return [];
    return visibleClientOrders.filter(
      (o) => isPendingOrderStatus(o.status) && !silencedAlertOrderIds.includes(o.id)
    );
  }, [currentUser, visibleClientOrders, silencedAlertOrderIds]);

  // Vista esclusiva Cuoco: reindirizza automaticamente qualsiasi vista catalogo pubblico alla propria Area Cuoco
  useEffect(() => {
    if (currentUser?.role !== 'chef') return;
    if (
      currentView === ViewState.HOME ||
      currentView === ViewState.CHEFS ||
      currentView === ViewState.HERITAGE ||
      currentView === ViewState.HERITAGE_JOURNEY ||
      currentView === ViewState.CULTURE ||
      currentView === ViewState.EXPERIENCES ||
      currentView === ViewState.FAVORITES
    ) {
      setCurrentView(ViewState.PROFILE);
    }
  }, [currentUser?.role, currentView]);

  // Notifiche in tempo reale per l'Admin quando un Cuoco sceglie o cambia piano MESA Club
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      hasLoadedInitialChefPlansRef.current = false;
      seenChefPlanMapRef.current = {};
      return;
    }

    const chefUsers = registeredUsers.filter((u) => u.role === 'chef');
    const buildSignature = (u: AppUser) =>
      `${u.plan || 'free'}|${u.subscriptionStatus || 'inactive'}|${u.billingInterval || ''}|${
        u.planUpdatedAt || u.subscriptionStartedAt || ''
      }|${u.planHistory?.[0]?.id || ''}`;

    if (!hasLoadedInitialChefPlansRef.current) {
      if (chefUsers.length > 0) {
        const initMap: Record<string, string> = {};
        chefUsers.forEach((u) => {
          initMap[u.id] = buildSignature(u);
        });
        seenChefPlanMapRef.current = initMap;
        hasLoadedInitialChefPlansRef.current = true;
      }
      return;
    }

    const newlyDetected: Array<{
      id: string;
      chefName: string;
      actionLabel: string;
      timestamp: string;
      source: string;
    }> = [];

    chefUsers.forEach((u) => {
      const nextSig = buildSignature(u);
      const prevSig = seenChefPlanMapRef.current[u.id];
      seenChefPlanMapRef.current[u.id] = nextSig;

      if (prevSig && prevSig !== nextSig) {
        const latest = u.planHistory?.[0];
        const chefName = u.brandName || `${u.name} ${u.lastName}`.trim() || u.email;
        const intervalLabel = u.billingInterval === 'annual' ? 'Annuale' : 'Mensile';
        const actionLabel =
          latest?.action === 'activated_club' || u.plan === 'club'
            ? `Ha attivato MESA Club (${intervalLabel})`
            : latest?.action === 'switched_interval'
              ? `Ha cambiato formula a ${intervalLabel}`
              : 'Piano aggiornato (tornato a Prova)';
        const sourceLabel =
          latest?.source === 'stripe'
            ? 'Stripe Billing'
            : latest?.source === 'admin'
              ? 'Admin'
              : 'Cuoco';

        newlyDetected.push({
          id: `club-alert-${u.id}-${Date.now()}`,
          chefName,
          actionLabel,
          timestamp: latest?.timestamp || u.planUpdatedAt || new Date().toISOString(),
          source: sourceLabel,
        });
      }
    });

    if (newlyDetected.length > 0) {
      setUnreadClubAlerts((prev) => [...newlyDetected, ...prev].slice(0, 20));
      void playNewOrderChime().catch(() => {});
      const first = newlyDetected[0];
      if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('MESA Admin — Nuovo Abbonamento Cuoco', {
            body: `${first.chefName}: ${first.actionLabel}`,
          });
        } catch {}
      }
      showNotification(`${first.chefName}: ${first.actionLabel}`, {
        title: 'Nuovo Abbonamento Cuoco!',
        variant: 'chef',
        actionLabel: 'Apri Abbonamenti',
        onAction: () => {
          setAdminTab('club-chefs');
          setCurrentView(ViewState.ADMIN_DASHBOARD);
        },
      });
    }
  }, [currentUser?.role, registeredUsers]);

  // Notifiche Push browser per Admin su nuove candidature Cuochi
  const seenAdminAppIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedAdminAppsRef = useRef(false);
  useEffect(() => {
    if (currentUser?.role !== 'admin') {
      hasLoadedAdminAppsRef.current = false;
      seenAdminAppIdsRef.current = new Set();
      return;
    }
    if (!hasLoadedAdminAppsRef.current) {
      if (chefApplications.length > 0) {
        seenAdminAppIdsRef.current = new Set(chefApplications.map((a) => a.id));
        hasLoadedAdminAppsRef.current = true;
      }
      return;
    }
    const newPendingApps = chefApplications.filter(
      (a) => a.status === 'pending' && !seenAdminAppIdsRef.current.has(a.id)
    );
    chefApplications.forEach((a) => seenAdminAppIdsRef.current.add(a.id));
    if (newPendingApps.length > 0) {
      const latest = newPendingApps[0];
      void playNewOrderChime().catch(() => {});
      if (typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('MESA Admin — Nuova Candidatura Cuoco', {
            body: `${latest.brandName || latest.fullName} ha inviato una candidatura da valutare.`,
          });
        } catch {}
      }
      showNotification(`Nuova candidatura Cuoco da valutare: ${latest.brandName || latest.fullName}`, {
        title: 'Nuova Candidatura Cuoco!',
        variant: 'info',
        actionLabel: 'Apri Candidature',
        onAction: () => {
          setAdminTab('applications');
          setCurrentView(ViewState.ADMIN_DASHBOARD);
        },
      });
    }
  }, [currentUser?.role, chefApplications]);

  // Prune silenced IDs once those orders leave PENDING_CONFIRMATION
  useEffect(() => {
    if (silencedAlertOrderIds.length === 0) return;
    const activePendingIdSet = new Set(
      orders.filter((o) => isPendingOrderStatus(o.status)).map((o) => o.id)
    );
    setSilencedAlertOrderIds((prev) => {
      const next = prev.filter((id) => activePendingIdSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [orders, silencedAlertOrderIds.length]);

  // Repeat audible chime every 4.5s while chef has unacknowledged pending orders
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'chef' || !chefSoundEnabled) return;
    if (activeAlertPendingOrders.length === 0) return;

    const triggerChime = () => {
      if (document.visibilityState !== 'visible') return;
      void playNewOrderChime().then((played) => {
        setAudioAutoplayBlocked(!played);
      });
    };

    triggerChime();
    const timer = window.setInterval(triggerChime, 4500);
    return () => window.clearInterval(timer);
  }, [currentUser?.id, currentUser?.role, chefSoundEnabled, activeAlertPendingOrders.length]);

  const hasUnreadOrderAlerts = unreadOrderAlertIds.length > 0;

  // View dedicata per Landing Page (Sito Web)
  if (currentView === ViewState.LANDING) {
    return (
      <>
        <LandingPage 
          onEnterApp={() => handleLandingRoleEnter('client')} 
          onNavigateToBecomeChef={() => handleLandingRoleEnter('chef')} 
          onShareClick={() => setIsShareOpen(true)}
          onPwaInstallClick={() => setIsPwaModalOpen(true)}
        />
        <ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} />
        <PwaInstallModal
          isOpen={isPwaModalOpen}
          onClose={() => setIsPwaModalOpen(false)}
          deferredPrompt={deferredPwaPrompt}
          onClearDeferredPrompt={() => setDeferredPwaPrompt(null)}
          isStandaloneInstalled={isPwaStandalone}
        />
        <AuthModal 
          isOpen={isAuthOpen} 
          onClose={handleAuthModalClose} 
          registeredUsers={registeredUsers}
          chefs={chefs}
          initialRole={authInitialRole}
          onLoginSuccess={handleAuthSuccess}
          onRegisterUser={handleRegisterUser}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
        />
        <NotificationToast
          message={toastMessage}
          title={toastTitle}
          variant={toastVariant}
          actionLabel={toastAction?.label}
          onAction={toastAction?.onAction}
          isVisible={isToastVisible}
          onClose={() => setIsToastVisible(false)}
        />
        <AddressGateModal 
          isOpen={isAddressGateOpen} 
          onClose={() => setIsAddressGateOpen(false)} 
          onAddressVerified={handleAddressVerified} 
          availableChefs={chefs}
        />
      </>
    );
  }

  if (currentView === ViewState.PUBLIC_STOREFRONT && !selectedChef && pendingRestoreChefId) {
    return (
      <div className="min-h-screen bg-white font-sans text-gray-900 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-gray-50 border border-gray-200 rounded-[2rem] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center mx-auto animate-pulse font-black text-lg">
            M
          </div>
          <h2 className="text-xl font-black italic tracking-tight text-gray-900">
            Apertura vetrina chef...
          </h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            Stiamo caricando il profilo e il menu dello chef selezionato tramite QR Code.
          </p>
          <button
            type="button"
            onClick={() => {
              setPendingRestoreChefId(null);
              navigateTo(ViewState.HOME);
            }}
            className="px-5 py-2.5 rounded-2xl bg-black text-white text-xs font-black uppercase tracking-wider hover:bg-orange-600 transition-colors"
          >
            Esplora tutti i cuochi
          </button>
        </div>
      </div>
    );
  }

  if (currentView === ViewState.PUBLIC_STOREFRONT && selectedChef) {
    return (
      <BackOverlayProvider registry={backOverlayRegistry}>
      <div className="min-h-screen bg-white font-sans text-gray-900">
        <PublicStorefront 
          chef={selectedChef} 
          reviews={reviews}
          onAddDish={handleInitiateBooking} 
          exitLabel={
            currentUser?.role === 'chef'
              ? '← Area Cuoco'
              : currentUser?.role === 'admin'
                ? '← Area Admin'
                : 'Esplora altri chef'
          }
          onExit={() =>
            navigateTo(
              currentUser?.role === 'admin'
                ? ViewState.ADMIN_DASHBOARD
                : currentUser?.role === 'chef'
                  ? ViewState.PROFILE
                  : ViewState.HOME
            )
          } 
        />
        {bookingDish && (
          <BookingModal 
            isOpen={true} 
            onClose={() => setBookingDish(null)} 
            dish={bookingDish} 
            chef={selectedChef} 
            onConfirm={handleConfirmBooking}
            onAddToCart={handleAddToCart}
          />
        )}
        <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} onUpdateQuantity={handleUpdateQuantity} onCheckout={handleCheckout} onAddDish={handleInitiateBooking} availableChefs={chefs} paymentSettings={paymentSettings} />

      <PaymentModal
        isOpen={Boolean(paymentModalContext)}
        onClose={() => setPaymentModalContext(null)}
        total={paymentModalContext?.total || 0}
        cart={paymentModalContext?.items || []}
        availableChefs={chefs}
        paymentSettings={paymentSettings}
        onConfirmDirect={handleConfirmDirectFromModal}
        onConfirmStripe={handleConfirmStripeFromModal}
        onBackToCart={
          paymentModalContext?.source === 'cart'
            ? () => {
                setPaymentModalContext(null);
                setIsCartOpen(true);
              }
            : undefined
        }
      />
        <AuthModal 
          isOpen={isAuthOpen} 
          onClose={handleAuthModalClose} 
          registeredUsers={registeredUsers}
          chefs={chefs}
          initialRole={authInitialRole}
          onLoginSuccess={handleAuthSuccess}
          onRegisterUser={handleRegisterUser}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
        />
        <Suspense fallback={null}>
        <ChefOnboarding 
          isOpen={isOnboardingOpen} 
          onClose={() => setIsOnboardingOpen(false)} 
          onSubmitApplication={handleChefSubmitApplication}
          currentUser={currentUser} 
        />
        </Suspense>
        <NotificationToast
          message={toastMessage}
          title={toastTitle}
          variant={toastVariant}
          actionLabel={toastAction?.label}
          onAction={toastAction?.onAction}
          isVisible={isToastVisible}
          onClose={() => setIsToastVisible(false)}
        />
        {cartCount > 0 && !isCartOpen && (
          <button 
            onClick={() => setIsCartOpen(true)}
            className="fixed bottom-6 right-6 z-50 bg-black text-white p-6 rounded-full shadow-2xl animate-bounce flex items-center gap-3"
          >
            <ShoppingBag className="w-6 h-6" />
            <span className="font-black">{cartCount}</span>
          </button>
        )}
      </div>
      </BackOverlayProvider>
    );
  }

  return (
    <BackOverlayProvider registry={backOverlayRegistry}>
    <div className={`min-h-screen bg-white text-gray-900 font-sans flex flex-col transition-all duration-300 ${
      cartCount > 0 && !isCartBarDismissed && !isCartOpen
        ? 'pb-[calc(11.5rem+env(safe-area-inset-bottom))] md:pb-24'
        : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10'
    }`}>
      <Header 
        cartCount={cartCount} 
        orderCount={activeOrdersCount} 
        hasUnreadOrders={hasUnreadOrderAlerts}
        chefAlertCount={chefPendingBadgeCount}
        onCartClick={() => setIsCartOpen(true)} 
        currentView={currentView} 
        onNavigate={navigateTo} 
        onAuthClick={() => { setAuthInitialRole('client'); setIsAuthOpen(true); }}
        onShareClick={() => setIsShareOpen(true)}
        onPwaInstallClick={() => setIsPwaModalOpen(true)}
        onOnboardingClick={() => setIsOnboardingOpen(true)}
        currentUser={currentUser}
        onQuickAdminAccess={handleQuickAdminAccess}
        activeAddress={verifiedAddress}
        onChangeAddress={() => setIsAddressGateOpen(true)}
        personalTab={personalTab}
        onSelectPersonalTab={setPersonalTab}
        adminTab={adminTab}
        onSelectAdminTab={setAdminTab}
        adminPendingAppsCount={chefApplications.filter((a) => a.status === 'pending').length}
        adminUnreadClubCount={unreadClubAlerts.length}
      />
      
      {currentView === ViewState.HOME && (
        <FilterBar
          filters={filters}
          onFilterChange={setFilters}
          chefs={chefs}
          cartCount={cartCount}
          isCartOpen={isCartOpen}
          onCartClick={() => setIsCartOpen(true)}
          showCartButton={currentUser?.role !== 'chef'}
        />
      )}

      {currentUser?.role === 'chef' && activeAlertPendingOrders.length > 0 && (() => {
        const newestPending = activeAlertPendingOrders[0];
        const firstDishTitle = newestPending.items[0]?.name || 'Nuovo piatto';
        const orderCode = formatOrderCode(newestPending.id);
        return (
          <div className="bg-emerald-700 text-white border-b-2 border-emerald-400 shadow-lg sticky top-16 md:top-20 z-40">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-black flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4 animate-bounce shrink-0" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black leading-tight truncate">
                    Nuovo ordine ricevuto! {orderCode} • {firstDishTitle} (€{newestPending.total.toFixed(2)})
                  </p>
                  <p className="text-[10px] sm:text-xs text-emerald-100 font-semibold">
                    {activeAlertPendingOrders.length === 1
                      ? 'Conferma o gestisci l’ordine per fermare l’avviso acustico.'
                      : `${activeAlertPendingOrders.length} ordini in attesa di conferma.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setSilencedAlertOrderIds((prev) =>
                      Array.from(new Set([...prev, ...activeAlertPendingOrders.map((o) => o.id)]))
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-black/30 hover:bg-black/50 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors"
                >
                  Silenzia
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUnreadOrderAlertIds((prev) => prev.filter((id) => id !== newestPending.id));
                    setSelectedOrder(newestPending);
                    setCurrentView(ViewState.ORDERS);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-[10px] sm:text-xs font-black uppercase tracking-wider transition-colors shadow-sm"
                >
                  Visualizza ordine
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex-grow w-full mb-10 pb-4">
        <Suspense
          fallback={
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-500">
              <div className="w-10 h-10 rounded-full border-4 border-orange-200 border-t-orange-600 animate-spin" />
              <p className="text-xs font-black uppercase tracking-widest">Caricamento sezione MESA...</p>
            </div>
          }
        >
        {currentView === ViewState.HOME && (
          <div className="animate-fade-in">
            {!hasActiveFilters ? (
              <>
                <DailySpecials chefs={chefs} onAddDish={handleInitiateBooking} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                
                {/* Active Interactive Dish Catalog Subdivided By Provenance */}
                <DishCatalogByOrigin 
                  chefs={chefs} 
                  reviews={reviews}
                  onAddDish={handleInitiateBooking} 
                  favorites={favorites} 
                  onToggleFavorite={handleToggleFavorite} 
                  onViewProfile={handleViewProfile}
                />

                <ChefGroupSection title="Eccellenze Europee" chefs={chefsByContinent['Europa']} reviews={reviews} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                <ChefGroupSection title="Sapori dall'Africa" chefs={chefsByContinent['Africa']} reviews={reviews} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                <ChefGroupSection title="Tradizioni Asiatiche" chefs={chefsByContinent['Asia']} reviews={reviews} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                <ChefGroupSection title="Dalle Americhe" chefs={chefsByContinent['Americhe']} reviews={reviews} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
              </>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-gray-100 pb-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <h2 className="text-lg sm:text-2xl font-black text-orange-600 tracking-tight whitespace-nowrap truncate">
                        {filters.search.trim() ? `Risultati per "${filters.search.trim()}"` : 'Piatti Filtrati'}
                      </h2>
                      <span className="hidden sm:inline-block text-[10px] font-bold text-gray-500 uppercase tracking-widest whitespace-nowrap shrink-0">
                        {matchingDishes.length} {matchingDishes.length === 1 ? 'piatto' : 'piatti'} • {filteredChefs.length} {filteredChefs.length === 1 ? 'cuoco' : 'cuochi'}
                      </span>
                    </div>
                    <button
                      onClick={() => setFilters({ search: '', maxPrice: 50, dietary: [], categories: [], countries: [], onlyAvailableNow: false })}
                      className="px-4 py-2 bg-black hover:bg-orange-600 text-white rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all shrink-0 whitespace-nowrap"
                    >
                      Azzera Filtri
                    </button>
                  </div>
                  <p className="sm:hidden text-gray-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                    {matchingDishes.length} {matchingDishes.length === 1 ? 'piatto trovato' : 'piatti trovati'} • {filteredChefs.length} {filteredChefs.length === 1 ? 'cuoco' : 'cuochi'}
                  </p>
                  {(filters.onlyAvailableNow || filters.countries.length > 0 || filters.categories.length > 0 || filters.maxPrice < 50) && (
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      {filters.onlyAvailableNow && (
                        <button
                          onClick={() => setFilters({ ...filters, onlyAvailableNow: false })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                        >
                          <Sparkles className="w-3 h-3 text-emerald-600" />
                          <span>Attivi ora</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                      {filters.countries.map(flag => (
                        <button
                          key={flag}
                          onClick={() => setFilters({ ...filters, countries: filters.countries.filter(c => c !== flag) })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-xs font-bold text-orange-900 hover:bg-orange-100"
                        >
                          <CountryFlag flag={flag} title={nationalityNames[flag]?.[0] || 'Paese'} size="sm" />
                          <span>{nationalityNames[flag]?.[0] || 'Paese'}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                      {filters.categories.map(cat => (
                        <button
                          key={cat}
                          onClick={() => setFilters({ ...filters, categories: filters.categories.filter(c => c !== cat) })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 border border-gray-200 text-xs font-bold text-gray-800 hover:bg-gray-200"
                        >
                          <span>{cat}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                      {filters.maxPrice < 50 && (
                        <button
                          onClick={() => setFilters({ ...filters, maxPrice: 50 })}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 border border-green-200 text-xs font-bold text-green-900 hover:bg-green-100"
                        >
                          <span>Max € {filters.maxPrice}</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {matchingDishes.length > 0 ? (
                  <>
                    {/* Risultati Diretti per Piatto */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                      {matchingDishes.map(({ dish, chef }) => {
                        const isFav = favorites.includes(dish.id);
                        const canBook = isDishBookable(dish, chefs);
                        const unavailableLabel = getDishUnavailableLabel(dish, chefs);
                        return (
                          <div
                            key={`${chef.id}-${dish.id}`}
                            onClick={() => handleInitiateBooking(dish)}
                            className="group bg-white rounded-[2rem] border border-gray-100 overflow-hidden flex flex-col justify-between h-full hover:shadow-2xl transition-all duration-300 hover:border-orange-200 shadow-sm cursor-pointer"
                          >
                            <div className="relative aspect-[16/10] w-full overflow-hidden shrink-0">
                              <img
                                src={dish.image || DISH_IMAGE_PLACEHOLDER}
                                alt={dish.name}
                                referrerPolicy="no-referrer"
                                onError={(e) => { (e.target as HTMLImageElement).src = DISH_IMAGE_PLACEHOLDER; }}
                                className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60"></div>

                              <div className="absolute top-3 left-3 bg-black/85 backdrop-blur-md text-white text-[11px] font-black px-3 py-1 rounded-xl uppercase tracking-widest shadow-xl">
                                € {dish.price.toFixed(2)}
                              </div>

                              <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm text-black text-[10px] font-black px-2.5 py-1 rounded-xl uppercase tracking-wider shadow-md flex items-center gap-1.5">
                                <CountryFlag flag={chef.nationality} title={chef.countryName} size="sm" />
                                <span className="text-gray-800 tracking-tight">{chef.countryName}</span>
                              </div>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleFavorite(dish.id);
                                }}
                                className="absolute top-3 right-3 p-2 bg-white/95 backdrop-blur rounded-2xl shadow-xl hover:bg-white transition-all z-10"
                              >
                                <Heart className={`w-4 h-4 shrink-0 ${isFav ? 'text-red-500 fill-current' : 'text-gray-400'}`} />
                              </button>
                            </div>

                            <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                              <div>
                                <h3 className="font-black italic text-orange-600 text-[15px] leading-snug group-hover:text-orange-700 transition-colors mb-1 line-clamp-2">
                                  {dish.name}
                                </h3>
                                <p className="text-black text-xs leading-snug mb-2 line-clamp-2 italic font-medium">
                                  "{dish.description}"
                                </p>
                                <AllergensRow allergens={dish.allergens} className="mb-2" />
                                <div className="flex flex-wrap gap-1.5">
                                  <span className="px-2 py-0.5 bg-orange-50 text-orange-800 rounded-xl text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-orange-600 shrink-0" /> 25-35 min
                                  </span>
                                  {dish.tags.slice(0, 2).map(tag => (
                                    <span key={tag} className="px-2 py-0.5 bg-gray-50 border border-gray-100 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-500">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-2.5">
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewProfile(chef);
                                  }}
                                  className="flex items-center justify-between p-2.5 bg-gray-50 hover:bg-orange-50/60 rounded-2xl border border-gray-100 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <img src={chef.avatar} alt={chef.name} className="w-7 h-7 rounded-xl object-cover shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">Chef Locale</p>
                                      <span className="text-xs font-bold text-gray-800 truncate block">{chef.name}</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="flex items-center gap-0.5 bg-amber-400/15 text-amber-800 px-2 py-0.5 rounded-lg text-[9px] font-black">
                                      <Star className="w-2.5 h-2.5 fill-current text-amber-500 shrink-0" />
                                      {chef.rating}
                                    </span>
                                    <span className="flex items-center gap-0.5 text-gray-500 text-[9px] font-bold">
                                      <MapPin className="w-2.5 h-2.5 text-orange-600 shrink-0" />
                                      {chef.distance} km
                                    </span>
                                  </div>
                                </div>

                                {canBook ? (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleInitiateBooking(dish);
                                    }}
                                    className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-black text-white font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                                  >
                                    <ShoppingBag className="w-4 h-4 shrink-0" />
                                    <span>Scegli e Prenota</span>
                                  </button>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase tracking-wider w-full justify-center">
                                      <Clock className="w-3.5 h-3.5 shrink-0" />
                                      <span>{unavailableLabel}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleInitiateBooking(dish);
                                      }}
                                      className="w-full py-2.5 rounded-xl bg-gray-100 hover:bg-orange-50 text-gray-800 hover:text-orange-700 border border-gray-200 font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
                                    >
                                      <Info className="w-4 h-4 shrink-0" />
                                      <span>Scopri la ricetta</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Cuochi corrispondenti */}
                    <div className="pt-8 border-t border-gray-100 space-y-6">
                      <h3 className="text-xl font-black text-gray-900 tracking-tight">
                        Cuochi Corrispondenti ({filteredChefs.length})
                      </h3>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                        {filteredChefs.map(chef => (
                          <ChefCard key={chef.id} chef={chef} reviews={reviews} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-20 text-center bg-gray-50 rounded-[3rem] border-2 border-dashed border-gray-200 px-6">
                    <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
                      <SearchX className="w-10 h-10 text-gray-400" />
                    </div>
                    <h3 className="text-2xl font-black text-gray-700 mb-2">Nessun piatto trovato</h3>
                    <p className="text-gray-500 font-medium mb-6">Prova a cercare un altro ingrediente, paese o riduci i filtri attivi.</p>
                    <button
                      onClick={() => setFilters({ search: '', maxPrice: 50, dietary: [], categories: [], countries: [], onlyAvailableNow: false })}
                      className="px-6 py-3 bg-orange-600 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all"
                    >
                      Mostra Tutti i Piatti
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {currentView === ViewState.CHEFS && <MesaChefs chefs={filteredChefs} reviews={reviews} onViewProfile={handleViewProfile} />}
        {currentView === ViewState.HERITAGE && <HeritageMenu chefs={baseChefs} onAddDish={handleInitiateBooking} onViewProfile={handleViewProfile} favorites={favorites} onToggleFavorite={handleToggleFavorite} />}
        {currentView === ViewState.CULTURE && <CultureSection />}
        {currentView === ViewState.EXPERIENCES && <ExperiencesSection />}
        {currentView === ViewState.FAVORITES && <FavoritesSection favorites={favorites} chefs={baseChefs} onAddDish={handleInitiateBooking} onToggleFavorite={handleToggleFavorite} />}
        {currentView === ViewState.ORDERS && (
          !currentUser ? (
            <div className="animate-fade-in py-16 px-6 bg-gray-50 rounded-[2.5rem] border border-gray-200 text-center max-w-xl mx-auto space-y-4">
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Accesso richiesto per gli Ordini</h2>
              <p className="text-sm text-gray-600 font-medium leading-relaxed">
                Accedi o registrati come Cliente per visualizzare le tue prenotazioni e seguirne lo stato in tempo reale.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPendingPostAuthView(ViewState.ORDERS);
                  promptClientAuth("Accedi o registrati come Cliente per visualizzare i tuoi ordini.");
                }}
                className="px-7 py-3.5 bg-orange-600 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg transition-all active:scale-95"
              >
                Accedi o Registrati
              </button>
            </div>
          ) : selectedOrder ? (() => {
            const activeOrder = orders.find(o => o.id === selectedOrder.id) || selectedOrder;
            const canViewCustomerAddress =
              currentUser.role === 'admin' ||
              activeOrder.userId === currentUser.id ||
              isOrderForChefUser(activeOrder, currentUser, chefs);
            const orderCustomer = canViewCustomerAddress
              ? registeredUsers.find(u => u.id === activeOrder.userId)
              : undefined;
            const customerAddr = orderCustomer?.addresses.find(a => a.isVerified) || orderCustomer?.addresses[0];
            const resolvedDeliveryAddress = canViewCustomerAddress
              ? activeOrder.deliveryAddress ||
                (customerAddr ? `${customerAddr.street}, ${customerAddr.zip} ${customerAddr.city}` : '') ||
                (activeOrder.userId === currentUser.id ? verifiedAddress : '') ||
                undefined
              : undefined;
            return (
              <OrderTracking 
                order={activeOrder} 
                reviews={reviews}
                onRateOrder={currentUser.role === 'client' ? setReviewOrder : undefined}
                onBack={() => {
                  setSelectedOrder(null);
                  setPendingRestoreOrderId(null);
                  setRecentlyPlacedOrderId(null);
                }} 
                chefs={chefs} 
                userRole={currentUser.role}
                justPlaced={selectedOrder.id === recentlyPlacedOrderId}
                onUpdateOrderStatus={currentUser.role === 'chef' || currentUser.role === 'admin' ? handleUpdateOrderStatus : undefined}
                onCancelOrder={currentUser.role === 'client' ? handleCancelOrderByClient : undefined}
                onSendMessage={handleSendOrderMessage}
                onReorderOrder={currentUser.role === 'client' ? handleReorderOrder : undefined}
                deliveryAddress={resolvedDeliveryAddress}
              />
            );
          })() : (
            <div className="animate-fade-in space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <h2 className={`text-3xl font-black tracking-tight ${currentUser.role === 'chef' ? 'text-emerald-600' : 'text-orange-600'}`}>
                  {currentUser.role === 'chef' ? 'Ordini Ricevuti' : 'I Miei Ordini'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {concludedVisibleOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setOrdersViewDeleteError(null);
                        setOrdersViewDeleteConfirm({ mode: 'bulk' });
                      }}
                      className="px-3.5 py-2 rounded-2xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Pulisci ordini conclusi ({concludedVisibleOrders.length})</span>
                    </button>
                  )}
                  {currentUser.role === 'chef' && (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleChefSoundAlerts}
                        className={`px-3.5 py-2 rounded-2xl border text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all ${
                          chefSoundEnabled
                            ? 'bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100'
                            : 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {chefSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                        <span>{chefSoundEnabled ? 'Avviso Sonoro ON' : 'Avviso Sonoro OFF'}</span>
                      </button>
                      {chefPendingBadgeCount > 0 && (
                        <span className="px-3.5 py-2 rounded-2xl bg-red-600 text-white text-[10px] font-black uppercase tracking-widest animate-pulse">
                          {chefPendingBadgeCount} in attesa
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
              {currentUser.role === 'chef' && chefPendingBadgeCount > 0 && (
                <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-xl border-2 border-orange-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-black/20 flex items-center justify-center shrink-0">
                      <BellRing className="w-6 h-6 text-white animate-bounce" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-orange-100">
                        Firestore Live Sync
                      </p>
                      <p className="text-sm sm:text-base font-black">
                        {chefPendingBadgeCount === 1
                          ? '1 nuovo ordine in attesa di conferma'
                          : `${chefPendingBadgeCount} nuovi ordini in attesa di conferma`}
                      </p>
                    </div>
                  </div>
                  {chefSoundEnabled && audioAutoplayBlocked && (
                    <button
                      type="button"
                      onClick={() => void handleUnlockChefAudio()}
                      className="px-4 py-2.5 bg-black hover:bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shrink-0 shadow-md"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Attiva Audio</span>
                    </button>
                  )}
                </div>
              )}
              {visibleClientOrders.length === 0 ? <p className="text-gray-400 font-bold py-20 text-center bg-gray-50 rounded-[3rem]">Nessun ordine attivo.</p> : visibleClientOrders.map(order => {
                const firstItem = order.items[0];
                const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
                const isConfirmed = order.status === 'CONFIRMED' || order.status === 'PLACED';
                const canDeleteOrder = isConcludedOrder(order) || currentUser.role === 'admin';
                const allowCancel = currentUser.role === 'client' && canClientCancelOrder(order);
                return (
                  <div
                    key={order.id}
                    onClick={() => {
                      setUnreadOrderAlertIds(prev => prev.filter(id => id !== order.id));
                      setSelectedOrder(order);
                    }}
                    className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm hover:shadow-xl transition-all cursor-pointer flex flex-col sm:flex-row justify-between sm:items-center gap-4 group"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest font-mono">{formatOrderCode(order.id)}</p>
                        {(() => {
                          const pay = getOrderPaymentInfo(order);
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider ${pay.badgeClass}`}>
                              {pay.isPaidOnline ? <CreditCard className="w-2.5 h-2.5 shrink-0" /> : <Banknote className="w-2.5 h-2.5 shrink-0" />}
                              <span>{pay.shortLabel}</span>
                            </span>
                          );
                        })()}
                      </div>
                      <h4 className={`font-bold text-xl mt-0.5 ${currentUser.role === 'chef' ? 'text-emerald-700' : 'text-orange-600'}`}>{firstItem?.name || order.chefName}</h4>
                      <p className="text-xs text-black font-medium mt-0.5">
                        {currentUser.role === 'chef' ? `Cliente ${order.customerName}` : formatChefDisplayName(order.chefName)} • {order.items.length} {order.items.length === 1 ? 'piatto' : 'piatti'} • €{order.total.toFixed(2)}
                      </p>
                      {firstItem?.scheduledDate && (
                        <p className="text-[11px] text-black/75 font-semibold mt-1">
                          {order.deliveryMode === 'delivery' ? 'Consegna a domicilio' : 'Ritiro'} • {firstItem.scheduledDate} ore {firstItem.scheduledTime}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 self-end sm:self-auto">
                      <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                        order.status === 'COMPLETED' || isConfirmed
                          ? 'bg-green-100 text-green-700 border-green-200'
                          : order.status === 'REJECTED' || order.status === 'CANCELLED'
                            ? 'bg-red-100 text-red-700 border-red-200'
                            : order.status === 'PENDING_CONFIRMATION'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-orange-100 text-orange-700 border-orange-200 animate-pulse'
                      }`}>
                        {statusLabel}
                      </span>
                      {currentUser.role === 'client' && order.status === 'COMPLETED' && (() => {
                        const submittedReview = reviews.find(r => r.orderId === order.id);
                        const eligible = isOrderEligibleForReview(order, reviews);
                        if (eligible) {
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setReviewOrder(order);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
                            >
                              <Star className="w-3.5 h-3.5 fill-current shrink-0" />
                              <span>Valuta ordine</span>
                            </button>
                          );
                        }
                        if (order.hasReview || order.isReviewed || submittedReview) {
                          const score = submittedReview?.ratingOverall ?? order.reviewRating ?? 5;
                          return (
                            <span
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black shrink-0"
                            >
                              <Star className="w-3.5 h-3.5 fill-current text-amber-500 shrink-0" />
                              <span>{score.toFixed(1)}</span>
                            </span>
                          );
                        }
                        return null;
                      })()}
                      {allowCancel && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleCancelOrderByClient(order.id);
                          }}
                          className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[10px] font-black uppercase tracking-widest flex items-center gap-1 transition-all shrink-0"
                        >
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Annulla</span>
                        </button>
                      )}
                      {canDeleteOrder && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOrdersViewDeleteError(null);
                            setOrdersViewDeleteConfirm({ mode: 'single', order });
                          }}
                          title={isConcludedOrder(order) ? 'Elimina ordine concluso' : 'Elimina ordine (anche di prova)'}
                          aria-label={`Elimina ordine ${formatOrderCode(order.id)}`}
                          className="p-2.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 transition-all shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
        {currentView === ViewState.CHEF_PROFILE && selectedChef && (
          <ChefProfile chef={selectedChef} reviews={reviews} onBack={() => navigateTo(ViewState.HOME)} onAddDish={handleInitiateBooking} favorites={favorites} onToggleFavorite={handleToggleFavorite} onNavigateToCulture={() => navigateTo(ViewState.CULTURE)} />
        )}
        
        {currentView === ViewState.PROFILE && currentUser && (
          <PersonalArea 
            currentUser={currentUser}
            onLogout={() => {
              if (auth) signOut(auth).catch(() => {});
              setCurrentUser(null);
              setSelectedChef(null);
              setSelectedOrder(null);
              setPendingRestoreOrderId(null);
              setPendingRestoreChefId(null);
              setPersonalTab('profile');
              setBookingDish(null);
              setUnreadOrderAlertIds([]);
              setRecentlyPlacedOrderId(null);
              setPendingBookingDish(null);
              setPendingBookingPayload(null);
              setPendingPostAuthView(null);
              setPendingCheckoutTotal(null);
              localStorage.removeItem(MESA_NAV_STATE_KEY);
              navigateTo(ViewState.LANDING);
              showNotification("Sconnesso dall'Area Personale MESA. A presto! 👋");
            }}
            onUpdateUser={handleUpdateUser}
            orders={orders}
            activeAddress={verifiedAddress}
            reviews={reviews}
            onRateOrder={currentUser.role === 'client' ? setReviewOrder : undefined}
            onReorderOrder={currentUser.role === 'client' ? handleReorderOrder : undefined}
            onNavigate={navigateTo}
            onSelectOrder={setSelectedOrder}
            chefs={chefs}
            onUpdateChef={handleUpdateChef}
            onSaveChefDishes={handleSaveChefDishes}
            onToggleChefPause={handleToggleChefPause}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onCancelOrder={currentUser.role === 'client' ? handleCancelOrderByClient : undefined}
            onDeleteOrder={handleDeleteOrder}
            onDeleteConcludedOrders={handleDeleteConcludedOrders}
            soundAlertsEnabled={chefSoundEnabled}
            onToggleSoundAlerts={handleToggleChefSoundAlerts}
            audioAutoplayBlocked={audioAutoplayBlocked}
            onUnlockAudio={handleUnlockChefAudio}
            onTestSound={handleTestChefSound}
            wakeLockEnabled={wakeLockEnabled}
            wakeLockActive={wakeLockActive}
            wakeLockSupported={wakeLockSupported}
            onToggleWakeLock={handleToggleWakeLock}
            registeredUsers={registeredUsers}
            chefApplications={chefApplications}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            onDeleteOwnProfile={currentUser.role !== 'admin' ? handleDeleteOwnProfile : undefined}
            initialTab={personalTab}
            onTabChange={setPersonalTab}
            paymentSettings={paymentSettings}
            clubSettings={clubSettings}
            onActivateClub={handleActivateMesaClub}
            onManageOrCancelClub={handleManageMesaClub}
            onPreviewStorefront={(chef) => {
              setSelectedChef(chef);
              setCurrentView(ViewState.PUBLIC_STOREFRONT);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentView === ViewState.ADMIN_DASHBOARD && currentUser?.role === 'admin' && (
          <AdminDashboard 
            chefs={chefs} 
            reviews={reviews}
            onToggleReviewVisibility={handleToggleReviewVisibility}
            onDeleteReview={handleDeleteReview}
            onUpdateChef={handleUpdateChef}
            onSaveChefDishes={handleSaveChefDishes}
            onDeleteChef={handleDeleteChef}
            onDeleteOrder={handleDeleteOrder}
            onDeleteConcludedOrders={handleDeleteConcludedOrders}
            orders={orders} 
            registeredUsers={registeredUsers}
            chefApplications={chefApplications}
            onVerifyAddress={handleVerifyAddress}
            onDeleteUser={handleDeleteUser}
            onUpdateUser={handleUpdateUser}
            onApproveApplication={handleApproveApplication}
            onRejectApplication={handleRejectApplication}
            onDeleteApplication={handleDeleteApplication}
            onUpdateApplication={handleUpdateApplication}
            initialTab={adminTab}
            onTabChange={setAdminTab}
            paymentSettings={paymentSettings}
            onSavePaymentSettings={handleSavePaymentSettings}
            clubSettings={clubSettings}
            onSaveClubSettings={handleSaveClubSettings}
            unreadClubAlerts={unreadClubAlerts}
            onClearUnreadClubAlerts={() => setUnreadClubAlerts([])}
            onPreviewStorefront={(chef) => {
              setSelectedChef(chef);
              setCurrentView(ViewState.PUBLIC_STOREFRONT);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {[ViewState.ABOUT, ViewState.SAFETY, ViewState.BECOME_CHEF, ViewState.HELP, ViewState.TERMS, ViewState.PRIVACY].includes(currentView) && (
          <InfoPage
            view={currentView}
            onBack={() => navigateTo(ViewState.HOME)}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            currentUser={currentUser}
            chefApplications={chefApplications}
          />
        )}
        </Suspense>
      </main>

      <Footer onNavigate={navigateTo} />
      <BottomNav
        currentView={currentView}
        onNavigate={navigateTo}
        orderCount={activeOrdersCount}
        hasUnreadOrders={hasUnreadOrderAlerts}
        isCartOpen={isCartOpen}
        userRole={currentUser?.role}
        personalTab={personalTab}
        onSelectPersonalTab={setPersonalTab}
        adminTab={adminTab}
        onSelectAdminTab={setAdminTab}
        adminPendingAppsCount={chefApplications.filter((a) => a.status === 'pending').length}
        adminUnreadClubCount={unreadClubAlerts.length}
      />

      {/* Glovo-style Sticky Floating Cart Bar - Non-intrusive, dismissible & non-blocking */}
      {currentUser?.role !== 'chef' && currentUser?.role !== 'admin' && cartCount > 0 && !isCartOpen && !isCartBarDismissed && (
        <div 
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-lg bg-orange-600 hover:bg-orange-700 text-white p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl shadow-2xl shadow-orange-950/30 border border-orange-500 flex items-center justify-between cursor-pointer transition-all transform hover:scale-[1.01] active:scale-95 animate-fade-in-up group" 
          onClick={() => setIsCartOpen(true)}
        >
          <div className="flex items-center space-x-3 min-w-0">
            <div className="bg-white/20 p-2.5 rounded-xl flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-white shrink-0" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="bg-white text-orange-600 text-xs font-black px-2 py-0.5 rounded-full shrink-0">{cartCount}</span>
                <span className="font-extrabold text-sm truncate">{cartCount === 1 ? 'Piatto nel carrello' : 'Piatti nel carrello'}</span>
              </div>
              <span className="text-[11px] text-orange-100 font-bold hidden xs:inline">Consegna diretta o Ritiro</span>
            </div>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0 ml-2">
            <span className="text-base sm:text-lg font-black font-mono">€ {cart.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2)}</span>
            <span className="bg-white/20 group-hover:bg-white/30 text-white px-2.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider hidden sm:inline">Vedi →</span>
            
            {/* Dismiss/Minimize button so cart bar does not interfere with browsing */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsCartBarDismissed(true);
              }}
              className="p-1.5 bg-black/20 hover:bg-black/40 text-white/80 hover:text-white rounded-lg transition-colors ml-1"
              title="Riduci barra carrello"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      
      {bookingDish && (
        <BookingModal 
          isOpen={true} 
          onClose={() => setBookingDish(null)} 
          dish={bookingDish} 
          chef={chefs.find(c => c.id === bookingDish.chefId)} 
          onConfirm={handleConfirmBooking}
          onAddToCart={handleAddToCart}
        />
      )}
      
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} onUpdateQuantity={handleUpdateQuantity} onCheckout={handleCheckout} onAddDish={handleInitiateBooking} availableChefs={chefs} paymentSettings={paymentSettings} />

      <PaymentModal
        isOpen={Boolean(paymentModalContext)}
        onClose={() => setPaymentModalContext(null)}
        total={paymentModalContext?.total || 0}
        cart={paymentModalContext?.items || []}
        availableChefs={chefs}
        paymentSettings={paymentSettings}
        onConfirmDirect={handleConfirmDirectFromModal}
        onConfirmStripe={handleConfirmStripeFromModal}
        onBackToCart={
          paymentModalContext?.source === 'cart'
            ? () => {
                setPaymentModalContext(null);
                setIsCartOpen(true);
              }
            : undefined
        }
      />
      
      <AuthModal 
        isOpen={isAuthOpen} 
        onClose={handleAuthModalClose} 
        registeredUsers={registeredUsers}
        chefs={chefs}
        initialRole={authInitialRole}
        onLoginSuccess={handleAuthSuccess}
        onRegisterUser={handleRegisterUser}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
      />

      <OrderReviewModal isOpen={!!reviewOrder} onClose={() => setReviewOrder(null)} order={reviewOrder!} onSubmit={handleReviewSubmit} />
      <ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} contextChefId={selectedChef?.id} />
      <PwaInstallModal
        isOpen={isPwaModalOpen}
        onClose={() => setIsPwaModalOpen(false)}
        deferredPrompt={deferredPwaPrompt}
        onClearDeferredPrompt={() => setDeferredPwaPrompt(null)}
        isStandaloneInstalled={isPwaStandalone}
      />
      <ChefOnboarding 
        isOpen={isOnboardingOpen} 
        onClose={() => setIsOnboardingOpen(false)} 
        onSubmitApplication={handleChefSubmitApplication}
        currentUser={currentUser} 
      />
      <NotificationToast
        message={toastMessage}
        title={toastTitle}
        variant={toastVariant}
        actionLabel={toastAction?.label}
        onAction={toastAction?.onAction}
        isVisible={isToastVisible}
        onClose={() => setIsToastVisible(false)}
        bottomOffsetClass={
          cartCount > 0 && !isCartOpen && !isCartBarDismissed
            ? 'bottom-40 md:bottom-24'
            : undefined
        }
      />

      <AddressGateModal 
        isOpen={isAddressGateOpen} 
        onClose={() => setIsAddressGateOpen(false)} 
        onAddressVerified={handleAddressVerified} 
        availableChefs={chefs}
      />
      
      <ConfirmDeleteOrdersModal
        isOpen={Boolean(ordersViewDeleteConfirm)}
        mode={ordersViewDeleteConfirm?.mode || 'single'}
        order={ordersViewDeleteConfirm?.order}
        ordersCount={concludedVisibleOrders.length}
        isDeleting={isDeletingOrdersView}
        errorMessage={ordersViewDeleteError}
        onCancel={() => {
          if (!isDeletingOrdersView) {
            setOrdersViewDeleteConfirm(null);
            setOrdersViewDeleteError(null);
          }
        }}
        onConfirm={handleConfirmOrdersViewDelete}
      />

      <SwitchChefCartModal
        isOpen={Boolean(pendingCartSwitchItem)}
        currentChefName={chefs.find(c => c.id === cart[0]?.chefId)?.name || 'un altro cuoco'}
        newChefName={chefs.find(c => c.id === pendingCartSwitchItem?.chefId)?.name || 'questo cuoco'}
        newDishName={pendingCartSwitchItem?.name || 'questo piatto'}
        onCancel={() => setPendingCartSwitchItem(null)}
        onConfirmSwitch={handleConfirmSwitchChefCart}
      />

      <MesaClubLimitModal
        isOpen={isClubLimitModalOpen}
        onClose={() => setIsClubLimitModalOpen(false)}
        user={currentUser}
        clubSettings={clubSettings}
        chefDishesSold={
          currentUser?.role === 'chef'
            ? countChefDishesSold(
                orders,
                chefs.find((c) => c.id === `chef-${currentUser.id}` || c.id === currentUser.id),
                currentUser
              )
            : 0
        }
        onUpgradeAndContinue={handleActivateMesaClub}
        onOpenClubSection={() => {
          setIsClubLimitModalOpen(false);
          setPersonalTab('mesa-club');
          setCurrentView(ViewState.PROFILE);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {showTour && (
        <LaunchTour onComplete={() => { 
          setShowTour(false); 
          localStorage.setItem('mesa_launch_tour_v60', 'true'); 
        }} />
      )}
    </div>
    </BackOverlayProvider>
  );
}

export default App;
