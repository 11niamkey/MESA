import React, { useState, useEffect, useRef } from 'react';
import { 
  BarChart3, Users, ChefHat, ShoppingBag, 
  TrendingUp, AlertCircle, CheckCircle, 
  Search, ShieldCheck, MapPin, Smartphone, ArrowUpRight, 
  ArrowDownRight, Sparkles, Loader2, RefreshCw, Rocket, Globe, Activity,
  CheckCircle2, AlertTriangle, FileText, PieChart, ExternalLink, Share2, Globe2,
  Trash2, ShieldAlert, Check, Ban, KeyRound, Clock, Eye, X, MessageSquare, UserCheck, AlertOctagon,
  CalendarDays, UtensilsCrossed, Plus, Pencil, Landmark, Star, EyeOff, QrCode, CreditCard, Banknote, Crown, BellRing
} from 'lucide-react';
import { Chef, Dish, Order, OrderReview, OrderStatus, ORDER_STATUS_LABELS, AppUser, ChefApplication, ChefDocument, Continent, PaymentSettings, ClubSettings } from '../types';
import { ShareModal } from './ShareModal';
import { PushSetupModal } from './PushSetupModal';
import { getPushSupportInfo } from '../utils/pushNotifications';
import { MesaQrSection } from './MesaQrSection';
import { COUNTRY_FLAG_PRESETS, getCountryNameByFlag } from './FilterBar';
import { CountryFlag } from './CountryFlag';
import { AdminDishesPanel } from './AdminDishesPanel';
import { AdminAccountingPanel } from './AdminAccountingPanel';
import { ImagePickerBox } from './ImagePickerBox';
import { AllergensPicker, AllergensRow } from './Allergens';
import { PORDENONE_COMUNI, findPordenoneComune, isPordenoneLocation } from './italianTerritoryData';
import { ConfirmDeleteOrdersModal } from './ConfirmDeleteOrdersModal';
import { getOrderPaymentInfo, isConcludedOrder, OrderDeleteResult } from '../utils/orderUtils';
import { isRealApprovedChef } from '../utils/chefUtils';
import { useLanguage } from '../utils/i18n';
import { AdminTabKey } from '../utils/historyNav';
import { useBackOverlay } from '../utils/backOverlay';
import {
  DEFAULT_CLUB_SETTINGS,
  appendPlanHistoryEntry,
  buildClubDeactivationPatch,
  buildTestClubActivationPatch,
  countChefDishesSold,
  evaluateChefTrialStatus,
  formatDateTimeIt,
  formatSubscriptionEndDateIt,
  isMesaClubActive,
  normalizeClubSettings,
} from '../utils/mesaClubUtils';

interface AdminDashboardProps {
  chefs: Chef[];
  orders: Order[];
  reviews?: OrderReview[];
  onToggleReviewVisibility?: (reviewId: string, isHidden: boolean) => Promise<void> | void;
  onDeleteReview?: (reviewId: string) => Promise<void> | void;
  registeredUsers: AppUser[];
  chefApplications?: ChefApplication[];
  onVerifyAddress: (userId: string, addressId: string, isVerified: boolean) => void;
  onDeleteUser?: (userId: string) => void;
  onUpdateUser?: (updatedUser: AppUser) => Promise<void> | void;
  onUpdateChef?: (updatedChef: Chef) => Promise<boolean> | void;
  onSaveChefDishes?: (chefId: string, dishes: Dish[]) => Promise<boolean>;
  onDeleteChef?: (chefId: string, deleteLinkedUser?: boolean) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<OrderDeleteResult>;
  onDeleteConcludedOrders?: (orderIds: string[]) => Promise<OrderDeleteResult>;
  onApproveApplication?: (appId: string) => void;
  onRejectApplication?: (appId: string, notes?: string) => void;
  onDeleteApplication?: (appId: string) => void;
  onUpdateApplication?: (appId: string, patch: Partial<ChefApplication>) => Promise<void> | void;
  initialTab?: AdminTabKey;
  onTabChange?: (tab: AdminTabKey) => void;
  onPreviewStorefront?: (chef: Chef) => void;
  paymentSettings?: PaymentSettings;
  onSavePaymentSettings?: (next: PaymentSettings) => Promise<boolean> | void;
  clubSettings?: ClubSettings;
  onSaveClubSettings?: (next: ClubSettings) => Promise<boolean> | void;
  unreadClubAlerts?: Array<{
    id: string;
    chefName: string;
    actionLabel: string;
    timestamp: string;
    source: string;
  }>;
  onClearUnreadClubAlerts?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  chefs, 
  orders, 
  reviews = [],
  onToggleReviewVisibility,
  onDeleteReview,
  registeredUsers,
  chefApplications = [],
  onVerifyAddress,
  onDeleteUser,
  onUpdateUser,
  onUpdateChef,
  onSaveChefDishes,
  onDeleteChef,
  onDeleteOrder,
  onDeleteConcludedOrders,
  onApproveApplication,
  onRejectApplication,
  onDeleteApplication,
  onUpdateApplication,
  initialTab,
  onTabChange,
  onPreviewStorefront,
  paymentSettings,
  onSavePaymentSettings,
  clubSettings = DEFAULT_CLUB_SETTINGS,
  onSaveClubSettings,
  unreadClubAlerts = [],
  onClearUnreadClubAlerts,
}) => {
  const { tr } = useLanguage();
  const [adminTab, setAdminTab] = useState<AdminTabKey>(initialTab || 'orders');
  const [usersSubTab, setUsersSubTab] = useState<'list' | 'rules' | 'log'>('list');
  const [isClearingPlanLog, setIsClearingPlanLog] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    return getPushSupportInfo().permission;
  });
  const [hasBackgroundPushToken, setHasBackgroundPushToken] = useState<boolean>(() => {
    return getPushSupportInfo().hasSavedToken;
  });
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);

  const handleRequestBrowserPush = () => {
    setIsPushModalOpen(true);
  };

  const adminNavRef = useRef<HTMLDivElement | null>(null);
  const adminSectionRef = useRef<HTMLDivElement | null>(null);
  const isFirstInitialTabRender = useRef(true);

  const scrollToAdminSection = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        adminSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  const scrollToAdminMenu = () => {
    if (typeof window === 'undefined') return;
    adminNavRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectAdminPage = (tab: AdminTabKey) => {
    setAdminTab(tab);
    scrollToAdminSection();
  };

  useEffect(() => {
    if (initialTab) {
      setAdminTab(prev => (prev === initialTab ? prev : initialTab));
      if (!isFirstInitialTabRender.current) {
        scrollToAdminSection();
      }
    }
    isFirstInitialTabRender.current = false;
  }, [initialTab]);

  useEffect(() => {
    onTabChange?.(adminTab);
  }, [adminTab, onTabChange]);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'client' | 'chef' | 'club' | 'admin'>('all');
  const [draftTrialMaxDishes, setDraftTrialMaxDishes] = useState<number>(() =>
    normalizeClubSettings(clubSettings).trialMaxDishesSold
  );
  const [draftClubCommPct, setDraftClubCommPct] = useState<number>(() =>
    normalizeClubSettings(clubSettings).clubCommissionPct
  );
  const [draftClubMonthlyPrice, setDraftClubMonthlyPrice] = useState<number>(() =>
    normalizeClubSettings(clubSettings).monthlyPriceEur
  );
  const [isSavingClub, setIsSavingClub] = useState(false);
  const [clubNotice, setClubNotice] = useState<string | null>(null);

  useEffect(() => {
    const normalized = normalizeClubSettings(clubSettings);
    setDraftTrialMaxDishes(normalized.trialMaxDishesSold);
    setDraftClubCommPct(normalized.clubCommissionPct);
    setDraftClubMonthlyPrice(normalized.monthlyPriceEur);
  }, [clubSettings]);

  const effectiveClubSettings = normalizeClubSettings(clubSettings);
  const [clubIntervalFilter, setClubIntervalFilter] = useState<'all' | 'monthly' | 'annual'>('all');
  const [acknowledgedExpiredTrialIds, setAcknowledgedExpiredTrialIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mesa_admin_ack_expired_trials_v1');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const subscribedClubChefs = registeredUsers.filter(
    (u) => u.role === 'chef' && isMesaClubActive(u)
  );
  const totalActiveClubChefs = subscribedClubChefs.length;
  const expiredTrialChefs = registeredUsers
    .filter((u) => u.role === 'chef' && !isMesaClubActive(u))
    .filter((u) => {
      const linked = chefs.find(
        (c) =>
          c.id === `chef-${u.id}` ||
          c.id === u.id ||
          (c.email && c.email.trim().toLowerCase() === u.email.trim().toLowerCase())
      );
      const sold = countChefDishesSold(orders, linked, u);
      return evaluateChefTrialStatus(u, sold, effectiveClubSettings).isTrialExhausted;
    });
  const unseenExpiredTrialChefs = expiredTrialChefs.filter(
    (u) => !acknowledgedExpiredTrialIds.includes(u.id)
  );
  const expiredTrialChefsCount = unseenExpiredTrialChefs.length;

  const handleAcknowledgeClubNotices = () => {
    const nextAck = Array.from(
      new Set([...acknowledgedExpiredTrialIds, ...expiredTrialChefs.map((u) => u.id)])
    );
    setAcknowledgedExpiredTrialIds(nextAck);
    try {
      localStorage.setItem('mesa_admin_ack_expired_trials_v1', JSON.stringify(nextAck));
    } catch {
      // Ignora limiti localStorage
    }
    onClearUnreadClubAlerts?.();
  };
  const unverifiedAddressesCount = registeredUsers.reduce(
    (sum, u) => sum + (Array.isArray(u.addresses) ? u.addresses.filter((a) => !a.isVerified).length : 0),
    0
  );
  const pausedChefsCount = chefs.filter((c) => c.isPaused).length;
  const pendingOnlinePaymentsCount = orders.filter(
    (o) => o.paymentStatus === 'pending_online'
  ).length;
  const totalClubNoticesCount = unreadClubAlerts.length + expiredTrialChefsCount;
  const monthlyClubChefsCount = subscribedClubChefs.filter(
    (u) => u.billingInterval !== 'annual'
  ).length;
  const annualClubChefsCount = subscribedClubChefs.filter(
    (u) => u.billingInterval === 'annual'
  ).length;
  const estimatedClubMrr =
    monthlyClubChefsCount * effectiveClubSettings.monthlyPriceEur +
    annualClubChefsCount * (effectiveClubSettings.annualPriceEur / 12);
  const filteredSubscribedClubChefs = subscribedClubChefs.filter((u) => {
    if (clubIntervalFilter === 'monthly') return u.billingInterval !== 'annual';
    if (clubIntervalFilter === 'annual') return u.billingInterval === 'annual';
    return true;
  });

  // Registro cronologico di tutte le scelte/cambi piano dei Cuochi (più recenti in cima)
  const recentChefPlanEvents = registeredUsers
    .filter((u) => u.role === 'chef')
    .flatMap((u) => {
      const chefLabel = u.brandName || `${u.name} ${u.lastName}`.trim() || u.email;
      // Se planHistory è già un array (anche vuoto [] dopo una pulizia Admin), usiamo solo quello senza rigenerare voci legacy
      if (Array.isArray(u.planHistory)) {
        return u.planHistory.map((entry) => ({
          ...entry,
          userId: u.id,
          chefLabel,
          email: u.email,
        }));
      }
      if (isMesaClubActive(u) && (u.subscriptionStartedAt || u.planUpdatedAt)) {
        return [
          {
            id: `legacy-${u.id}`,
            action: 'activated_club' as const,
            plan: 'club' as const,
            billingInterval: u.billingInterval || ('monthly' as const),
            source: 'chef_test' as const,
            timestamp: u.subscriptionStartedAt || u.planUpdatedAt || new Date().toISOString(),
            userId: u.id,
            chefLabel,
            email: u.email,
          },
        ];
      }
      return [];
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 20);

  const handleDeletePlanEvent = async (userId: string, eventId: string) => {
    if (!onUpdateUser) return;
    const targetUser = registeredUsers.find((u) => u.id === userId);
    if (!targetUser) return;
    setIsClearingPlanLog(true);
    try {
      const nextHistory = Array.isArray(targetUser.planHistory)
        ? targetUser.planHistory.filter((entry) => entry.id !== eventId)
        : [];
      await onUpdateUser({
        ...targetUser,
        planHistory: nextHistory,
      });
      setClubNotice('Voce rimossa dal registro dei piani.');
    } finally {
      setIsClearingPlanLog(false);
    }
  };

  const handleClearAllPlanEvents = async () => {
    if (!onUpdateUser || recentChefPlanEvents.length === 0) return;
    setIsClearingPlanLog(true);
    try {
      const affectedUserIds = Array.from(new Set(recentChefPlanEvents.map((ev) => ev.userId)));
      for (const uid of affectedUserIds) {
        const targetUser = registeredUsers.find((u) => u.id === uid);
        if (targetUser) {
          await onUpdateUser({
            ...targetUser,
            planHistory: [],
          });
        }
      }
      onClearUnreadClubAlerts?.();
      setClubNotice('Registro delle scelte piano svuotato completamente.');
    } finally {
      setIsClearingPlanLog(false);
    }
  };

  const handlePersistClubPatch = async (patch: Partial<ClubSettings>, message: string) => {
    if (!onSaveClubSettings) return;
    setIsSavingClub(true);
    setClubNotice(null);
    try {
      const next = normalizeClubSettings({
        ...effectiveClubSettings,
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      const ok = await onSaveClubSettings(next);
      if (ok !== false) {
        setClubNotice(message);
      } else {
        setClubNotice('Errore durante il salvataggio delle impostazioni MESA Club.');
      }
    } finally {
      setIsSavingClub(false);
    }
  };
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [dishChefFilter, setDishChefFilter] = useState<string>('all');
  
  // Applications tab states
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [appSearch, setAppSearch] = useState('');
  const [selectedDocPreview, setSelectedDocPreview] = useState<ChefDocument | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState<{ [appId: string]: string }>({});
  const [editingAppPhotoId, setEditingAppPhotoId] = useState<string | null>(null);
  const [editingUserPhotoId, setEditingUserPhotoId] = useState<string | null>(null);

  const [aiReport, setAiReport] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // States for interactive chef data management
  const [editingChefId, setEditingChefId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editNationality, setEditNationality] = useState('');
  const [editCountryName, setEditCountryName] = useState('');
  const [editContinent, setEditContinent] = useState<Continent>('Europa');
  const [editChefError, setEditChefError] = useState('');
  const [chefSearch, setChefSearch] = useState('');
  const [chefToDelete, setChefToDelete] = useState<Chef | null>(null);
  const [deleteLinkedUser, setDeleteLinkedUser] = useState(false);
  const [isDeletingChef, setIsDeletingChef] = useState(false);
  const [orderDeleteConfirm, setOrderDeleteConfirm] = useState<{ mode: 'single' | 'bulk'; order?: Order } | null>(null);
  const [isDeletingOrders, setIsDeletingOrders] = useState(false);
  const [orderDeleteError, setOrderDeleteError] = useState<string | null>(null);

  useBackOverlay('admin-doc-preview', Boolean(selectedDocPreview), () => setSelectedDocPreview(null));
  useBackOverlay('admin-delete-chef', Boolean(chefToDelete), () => {
    if (!isDeletingChef) setChefToDelete(null);
  });
  useBackOverlay('admin-delete-orders', Boolean(orderDeleteConfirm), () => {
    if (!isDeletingOrders) {
      setOrderDeleteConfirm(null);
      setOrderDeleteError(null);
    }
  });
  useBackOverlay('admin-share', isShareModalOpen, () => setIsShareModalOpen(false));

  const findLinkedChefUser = (chef: Chef) =>
    registeredUsers.find(
      u =>
        u.role === 'chef' &&
        (u.id === chef.id.replace('chef-', '') ||
          (chef.email && u.email.trim().toLowerCase() === chef.email.trim().toLowerCase()) ||
          `${u.name} ${u.lastName}`.trim().toLowerCase() === chef.name.trim().toLowerCase())
    );

  const handleConfirmDeleteChef = async () => {
    if (!chefToDelete || !onDeleteChef) return;
    setIsDeletingChef(true);
    try {
      await onDeleteChef(chefToDelete.id, deleteLinkedUser);
      if (editingChefId === chefToDelete.id) {
        setEditingChefId(null);
      }
      setChefToDelete(null);
      setDeleteLinkedUser(false);
    } finally {
      setIsDeletingChef(false);
    }
  };

  const pendingAppsCount = chefApplications.filter(a => a.status === 'pending').length;
  const pendingOrdersCount = orders.filter(o => o.status === 'PENDING_CONFIRMATION').length;
  const confirmedOrdersCount = orders.filter(o => o.status === 'CONFIRMED' || o.status === 'PLACED' || o.status === 'PREPARING' || o.status === 'READY' || o.status === 'DELIVERING' || o.status === 'COMPLETED').length;
  const rejectedOrdersCount = orders.filter(o => o.status === 'REJECTED').length;
  const concludedOrders = orders.filter(isConcludedOrder);

  const handleConfirmDeleteOrders = async () => {
    if (!orderDeleteConfirm) return;
    setIsDeletingOrders(true);
    setOrderDeleteError(null);
    try {
      if (orderDeleteConfirm.mode === 'single' && orderDeleteConfirm.order && onDeleteOrder) {
        const res = await onDeleteOrder(orderDeleteConfirm.order.id);
        if (!res.ok) {
          setOrderDeleteError(res.error || 'Impossibile eliminare questo ordine.');
          return;
        }
      } else if (orderDeleteConfirm.mode === 'bulk' && onDeleteConcludedOrders) {
        const idsToDelete = concludedOrders.map(o => o.id);
        const res = await onDeleteConcludedOrders(idsToDelete);
        if (!res.ok) {
          setOrderDeleteError(res.error || 'Impossibile completare la pulizia degli ordini conclusi.');
          return;
        }
      }
      setOrderDeleteConfirm(null);
    } finally {
      setIsDeletingOrders(false);
    }
  };
  const allDishes = chefs.flatMap(chef => chef.dishes.map(dish => ({ dish, chef })));

  const handleSaveDishesFallback = async (chefId: string, dishes: Dish[]): Promise<boolean> => {
    if (onSaveChefDishes) {
      return await onSaveChefDishes(chefId, dishes);
    }
    const targetChef = chefs.find(c => c.id === chefId);
    if (!targetChef || !onUpdateChef) return false;
    const res = await onUpdateChef({ ...targetChef, dishes });
    return res !== false;
  };

  const filteredOrders = orders.filter(order => {
    const matchesStatus =
      orderStatusFilter === 'all'
        ? true
        : orderStatusFilter === 'CONFIRMED'
          ? order.status === 'CONFIRMED' || order.status === 'PLACED'
          : order.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      order.id.toLowerCase().includes(q) ||
      order.chefName.toLowerCase().includes(q) ||
      (order.customerName || '').toLowerCase().includes(q) ||
      order.items.some(item => item.name.toLowerCase().includes(q));
    return matchesStatus && matchesQuery;
  });

  const marketChecklist = [
    { id: 1, task: "Validazione HACCP Cuochi", status: chefApplications.some(a => a.documents.length > 0) ? 'complete' : 'pending', priority: 'Alta' },
    { id: 2, task: "Integrazione Gateway Pagamenti", status: 'complete', priority: 'Critica' },
    { id: 3, task: "Ottimizzazione SEO & Meta Tags", status: 'complete', priority: 'Media' },
    { id: 4, task: "Logistica Consegne (Last Mile)", status: 'pending', priority: 'Alta' },
    { id: 5, task: "Policy Assicurativa Operativa", status: 'pending', priority: 'Critica' }
  ];

  // Dynamically integrate registered counts with default pre-registrations
  const totalRegisteredClients = registeredUsers.filter(u => u.role === 'client').length;
  const totalRegisteredChefs = registeredUsers.filter(u => u.role === 'chef').length;

  const stats = [
    { label: 'Candidature Ricevute', value: chefApplications.length.toString(), change: `${pendingAppsCount} da valutare`, up: true, icon: FileText },
    { label: 'Cuochi Attivi in Catalogo', value: chefs.length.toString(), change: `+${totalRegisteredChefs} registrati`, up: true, icon: ChefHat },
    { label: 'Indice di Prontezza', value: '88%', change: '+10%', up: true, icon: PieChart },
    { label: 'Pre-registrazioni Clienti', value: (1240 + totalRegisteredClients).toString(), change: `+${totalRegisteredClients} reali`, up: true, icon: Users },
  ];

  const generateAiReport = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/gemini/admin-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalApplications: chefApplications.length,
          pendingCount: pendingAppsCount,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      setAiReport(data.report || 'Analisi completata con successo.');
    } catch {
      setAiReport('Advisor AI momentaneamente offline. Riprova tra poco.');
    }
    setIsGenerating(false);
  };

  useEffect(() => {
    generateAiReport();
  }, []);

  // Filtered applications
  const filteredApplications = chefApplications.filter(app => {
    const matchesStatus = appStatusFilter === 'all' || app.status === appStatusFilter;
    const matchesQuery = 
      app.fullName.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.brandName.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.email.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.location.toLowerCase().includes(appSearch.toLowerCase()) ||
      app.proposedDishName.toLowerCase().includes(appSearch.toLowerCase());
    return matchesStatus && matchesQuery;
  });

  // Filtered registered users
  const filteredUsers = registeredUsers.filter(user => {
    const q = userSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      user.name.toLowerCase().includes(q) ||
      user.lastName.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q) ||
      (user.phone || '').toLowerCase().includes(q) ||
      (user.brandName || '').toLowerCase().includes(q) ||
      user.addresses.some(a => `${a.street} ${a.city} ${a.zip}`.toLowerCase().includes(q));
    
    const matchesRole =
      roleFilter === 'all'
        ? true
        : roleFilter === 'club'
          ? user.role === 'chef' && isMesaClubActive(user)
          : user.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const ADMIN_PAGE_META: Record<AdminTabKey, { title: string; subtitle: string }> = {
    orders: {
      title: 'Monitoraggio Ordini',
      subtitle: 'Controlla, aggiorna e gestisci tutti gli ordini in tempo reale.',
    },
    'club-chefs': {
      title: 'Abbonamenti Cuochi (MESA Club)',
      subtitle: 'Cuochi abbonati, ricavi ricorrenti e notifiche live sui piani.',
    },
    applications: {
      title: 'Candidature & Verifiche Cuochi',
      subtitle: 'Valuta documenti HACCP, foto e attiva i nuovi cuochi partner.',
    },
    accounting: {
      title: 'Contabilità & Pagamenti',
      subtitle: 'Incassi, commissioni, Stripe Test/Live e pagamenti diretti.',
    },
    chefs: {
      title: 'Cuochi Attivi nel Catalogo',
      subtitle: 'Anagrafica, stato cucina, piano attivo e contatti dei cuochi.',
    },
    dishes: {
      title: 'Piatti & Menu',
      subtitle: 'Gestisci piatti, prezzi, allergeni e disponibilità del catalogo.',
    },
    users: {
      title: 'Utenti, Indirizzi & Regole Piani',
      subtitle: 'Convalida indirizzi, gestisci utenti e regola la modalità Beta aperta.',
    },
    reviews: {
      title: 'Recensioni Verificate',
      subtitle: 'Modera e controlla le valutazioni lasciate dai clienti.',
    },
    'qr-share': {
      title: 'QR Code & Condivisione MESA',
      subtitle: 'Scarica e condividi il QR Code ufficiale della piattaforma.',
    },
    cockpit: {
      title: 'Cockpit Strategico & AI',
      subtitle: 'Analisi AI, prontezza lancio e indicatori di crescita.',
    },
  };

  const activePageMeta = ADMIN_PAGE_META[adminTab];
  const sectionAlerts: Array<{
    tab: AdminTabKey;
    label: string;
    count: number;
    tone: 'red' | 'amber' | 'orange' | 'blue';
  }> = [
    ...(pendingOrdersCount > 0
      ? [
          {
            tab: 'orders' as AdminTabKey,
            label: pendingOrdersCount === 1 ? '1 ordine in attesa' : `${pendingOrdersCount} ordini in attesa`,
            count: pendingOrdersCount,
            tone: 'orange' as const,
          },
        ]
      : []),
    ...(unreadClubAlerts.length > 0
      ? [
          {
            tab: 'club-chefs' as AdminTabKey,
            label:
              unreadClubAlerts.length === 1
                ? '1 nuovo abbonamento Cuoco'
                : `${unreadClubAlerts.length} nuovi abbonamenti Cuochi`,
            count: unreadClubAlerts.length,
            tone: 'red' as const,
          },
        ]
      : []),
    ...(expiredTrialChefsCount > 0
      ? [
          {
            tab: 'club-chefs' as AdminTabKey,
            label:
              expiredTrialChefsCount === 1
                ? '1 prova Cuoco conclusa'
                : `${expiredTrialChefsCount} prove Cuochi concluse`,
            count: expiredTrialChefsCount,
            tone: 'amber' as const,
          },
        ]
      : []),
    ...(pendingAppsCount > 0
      ? [
          {
            tab: 'applications' as AdminTabKey,
            label:
              pendingAppsCount === 1
                ? '1 candidatura da valutare'
                : `${pendingAppsCount} candidature da valutare`,
            count: pendingAppsCount,
            tone: 'red' as const,
          },
        ]
      : []),
    ...(unverifiedAddressesCount > 0
      ? [
          {
            tab: 'users' as AdminTabKey,
            label:
              unverifiedAddressesCount === 1
                ? '1 indirizzo da convalidare'
                : `${unverifiedAddressesCount} indirizzi da convalidare`,
            count: unverifiedAddressesCount,
            tone: 'blue' as const,
          },
        ]
      : []),
    ...(pausedChefsCount > 0
      ? [
          {
            tab: 'chefs' as AdminTabKey,
            label: pausedChefsCount === 1 ? '1 cucina in pausa' : `${pausedChefsCount} cucine in pausa`,
            count: pausedChefsCount,
            tone: 'amber' as const,
          },
        ]
      : []),
    ...(pendingOnlinePaymentsCount > 0
      ? [
          {
            tab: 'accounting' as AdminTabKey,
            label: `${pendingOnlinePaymentsCount} pagamenti online in attesa`,
            count: pendingOnlinePaymentsCount,
            tone: 'blue' as const,
          },
        ]
      : []),
  ];

  return (
    <div className="animate-fade-in space-y-5 pb-20 text-left">
      {/* Barra Compatta della Pagina Dedicata + Interruttore Notifiche Push */}
      <div className="bg-white rounded-3xl px-5 py-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-900 text-[10px] font-black uppercase tracking-widest">
              {tr('Area Admin', 'Admin Area')}
            </span>
            {sectionAlerts.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-black uppercase tracking-wider">
                <BellRing className="w-3 h-3 animate-pulse" />
                {sectionAlerts.length} {sectionAlerts.length === 1 ? tr('avviso attivo', 'active alert') : tr('avvisi attivi', 'active alerts')}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black italic tracking-tight text-gray-900 mt-1 truncate">
            {activePageMeta.title}
          </h1>
          <p className="text-xs text-gray-500 font-medium truncate">{activePageMeta.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRequestBrowserPush}
            className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-colors ${
              pushPermission === 'granted' && hasBackgroundPushToken
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : pushPermission === 'denied'
                  ? 'bg-gray-100 text-gray-500 border-gray-200'
                  : 'bg-amber-400 hover:bg-amber-300 text-black border-amber-500 shadow-sm'
            }`}
            title="Configura e attiva le notifiche push a schermo spento per ordini, candidature e abbonamenti"
          >
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>
              {pushPermission === 'granted' && hasBackgroundPushToken
                ? tr('Push Attive (Schermo Spento)', 'Push On (Background)')
                : pushPermission === 'denied'
                  ? tr('Push Bloccate nel Browser', 'Push Blocked in Browser')
                  : tr('Attiva Notifiche Push', 'Enable Push Notifications')}
            </span>
          </button>
        </div>
      </div>

      {/* Fascia Compatta Avvisi Push per Sezione (visibile solo se ci sono avvisi attivi) */}
      {sectionAlerts.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-900 flex items-center gap-1 mr-1">
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            Avvisi:
          </span>
          {sectionAlerts.map((alert, idx) => (
            <button
              key={`${alert.tab}-${idx}`}
              type="button"
              onClick={() => selectAdminPage(alert.tab)}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all hover:scale-[1.02] ${
                alert.tone === 'red'
                  ? 'bg-red-600 text-white border-red-700'
                  : alert.tone === 'orange'
                    ? 'bg-orange-500 text-black border-orange-600'
                    : alert.tone === 'blue'
                      ? 'bg-blue-600 text-white border-blue-700'
                      : 'bg-amber-400 text-black border-amber-500'
              }`}
            >
              {alert.label} →
            </button>
          ))}
        </div>
      )}

      {/* Navigazione Amministratore Riorganizzata in 2 Gruppi Chiari */}
      <div ref={adminNavRef} className="scroll-mt-24 bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-4">
        {/* Gruppo 1: Operativo Live */}
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
            {tr('Operativo Live', 'Live Operations')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectAdminPage('orders')}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                adminTab === 'orders'
                  ? 'bg-black text-white border-black shadow-md'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>{tr('Ordini', 'Orders')} ({orders.length})</span>
              {pendingOrdersCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-orange-500 text-black rounded-full font-black animate-pulse">
                  {pendingOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('club-chefs')}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                adminTab === 'club-chefs'
                  ? 'bg-amber-400 text-black border-amber-500 shadow-md'
                  : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:border-amber-400'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>{tr('Abbonamenti Cuochi', 'Chef Subscriptions')} ({totalActiveClubChefs})</span>
              {totalClubNoticesCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded-full font-black animate-pulse">
                  {unreadClubAlerts.length > 0 ? `+${unreadClubAlerts.length}` : totalClubNoticesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('applications')}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                adminTab === 'applications'
                  ? 'bg-black text-white border-black shadow-md'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>{tr('Candidature', 'Applications')} ({chefApplications.length})</span>
              {pendingAppsCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded-full font-black animate-pulse">
                  {pendingAppsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('accounting')}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                adminTab === 'accounting'
                  ? 'bg-black text-white border-black shadow-md'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
              }`}
            >
              <Landmark className="w-4 h-4 shrink-0" />
              <span>{tr('Contabilità & Pagamenti', 'Accounting & Payments')}</span>
              {pendingOnlinePaymentsCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded-full font-black">
                  {pendingOnlinePaymentsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Gruppo 2: Catalogo, Utenti & Strumenti */}
        <div className="space-y-2 pt-3 border-t border-gray-100">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
            Catalogo, Utenti &amp; Strumenti
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectAdminPage('chefs')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'chefs'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5 shrink-0" />
              <span>Cuochi ({chefs.length})</span>
              {pausedChefsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] bg-amber-400 text-black rounded-full font-black">
                  {pausedChefsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('dishes')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'dishes'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
              <span>Piatti &amp; Menu ({allDishes.length})</span>
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('users')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'users'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Utenti &amp; Piani ({registeredUsers.length})</span>
              {unverifiedAddressesCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] bg-blue-600 text-white rounded-full font-black">
                  {unverifiedAddressesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('reviews')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'reviews'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <Star className="w-3.5 h-3.5 shrink-0" />
              <span>Recensioni ({reviews.length})</span>
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('qr-share')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'qr-share'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>QR Code MESA</span>
            </button>

            <button
              type="button"
              onClick={() => selectAdminPage('cockpit')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all ${
                adminTab === 'cockpit'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>Cockpit AI</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ancoraggio diretto dell'area di riferimento scelta + pulsante rapido torna alle sezioni */}
      <div ref={adminSectionRef} className="scroll-mt-24 flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 truncate">
          {tr('Sezione attiva:', 'Active section:')} <strong className="text-gray-900">{activePageMeta.title}</strong>
        </span>
        <button
          type="button"
          onClick={scrollToAdminMenu}
          className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-black uppercase tracking-wider shrink-0 transition-colors"
        >
          {tr('↑ Tutte le sezioni', '↑ All sections')}
        </button>
      </div>

      {/* TAB 0: MONITORAGGIO ORDINI IN TEMPO REALE */}
      {adminTab === 'orders' && (
        <div className="animate-fade-in space-y-8 bg-white rounded-[3rem] p-6 sm:p-10 border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">
                Monitoraggio Ordini & Prenotazioni
              </h3>
              <p className="text-black text-sm mt-1 leading-relaxed font-medium">
                Tutte le prenotazioni dei clienti sincronizzate in tempo reale con cuoco, piatto, importo, data/orario e stato attuale.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onDeleteConcludedOrders && concludedOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderDeleteError(null);
                    setOrderDeleteConfirm({ mode: 'bulk' });
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[11px] font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm active:scale-95"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Pulisci ordini conclusi ({concludedOrders.length})</span>
                </button>
              )}
              <span className="bg-orange-100 text-orange-800 text-xs font-black px-4 py-2 rounded-2xl border border-orange-200 uppercase tracking-wider w-fit">
                Live Sync Attivo
              </span>
            </div>
          </div>

          {orderDeleteError && !orderDeleteConfirm && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{orderDeleteError}</span>
              </div>
              <button
                type="button"
                onClick={() => setOrderDeleteError(null)}
                className="p-1 rounded-lg hover:bg-red-100 text-red-600"
                aria-label="Chiudi avviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Ordini Totali</p>
              <p className="text-2xl font-black text-gray-900 mt-1">{orders.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">In attesa di conferma</p>
              <p className="text-2xl font-black text-amber-900 mt-1">{pendingOrdersCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-green-50 border border-green-200">
              <p className="text-[10px] font-black uppercase tracking-widest text-green-800">Confermati / Attivi</p>
              <p className="text-2xl font-black text-green-900 mt-1">{confirmedOrdersCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
              <p className="text-[10px] font-black uppercase tracking-widest text-red-800">Rifiutati</p>
              <p className="text-2xl font-black text-red-900 mt-1">{rejectedOrdersCount}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between border-b border-gray-100 pb-6">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Cerca per cuoco, piatto, codice ordine o cliente..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl bg-gray-50 focus:ring-2 focus:ring-orange-500 outline-none text-xs font-bold"
              />
            </div>

            <div className="flex gap-2 w-full sm:w-auto overflow-x-auto">
              {([
                { key: 'all', label: `Tutti (${orders.length})` },
                { key: 'PENDING_CONFIRMATION', label: `In attesa (${pendingOrdersCount})` },
                { key: 'CONFIRMED', label: 'Confermati' },
                { key: 'REJECTED', label: `Rifiutati (${rejectedOrdersCount})` },
                { key: 'CANCELLED', label: 'Annullati' },
                { key: 'COMPLETED', label: 'Completati' }
              ] as const).map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setOrderStatusFilter(tab.key)}
                  className={`px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all shrink-0 ${
                    orderStatusFilter === tab.key
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="py-16 text-center text-gray-400 font-bold border-2 border-dashed border-gray-200 rounded-[2.5rem] bg-gray-50/50 space-y-2">
              <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="text-base font-black text-gray-700">Nessun ordine trovato.</p>
              <p className="text-xs text-gray-500">Le nuove prenotazioni dei clienti appariranno qui automaticamente.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-gray-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-black uppercase tracking-widest text-gray-500">
                    <th className="py-4 px-5">Ordine</th>
                    <th className="py-4 px-5">Cuoco</th>
                    <th className="py-4 px-5">Piatto</th>
                    <th className="py-4 px-5">Importo</th>
                    <th className="py-4 px-5">Data / Orario</th>
                    <th className="py-4 px-5">Stato Attuale</th>
                    {onDeleteOrder && <th className="py-4 px-5 text-right">Azioni</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filteredOrders.map(order => {
                    const firstItem = order.items[0];
                    const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
                    const isConfirmed = order.status === 'CONFIRMED' || order.status === 'PLACED';
                    const concluded = isConcludedOrder(order);
                    return (
                      <tr key={order.id} className="hover:bg-orange-50/20 transition-colors">
                        <td className="py-4 px-5 align-top">
                          <p className="font-mono font-black text-gray-900">#{order.id.split('-')[0]}</p>
                          <p className="text-[10px] font-semibold text-gray-500 mt-0.5">
                            {order.customerName || 'Cliente Ospite'}
                          </p>
                        </td>
                        <td className="py-4 px-5 align-top">
                          <p className="font-black text-orange-600">{order.chefName}</p>
                        </td>
                        <td className="py-4 px-5 align-top">
                          <div className="space-y-1">
                            {order.items.map((item, i) => (
                              <p key={i} className="font-bold text-black">
                                {item.name} <span className="text-orange-600 font-black">x{item.quantity}</span>
                              </p>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 px-5 align-top whitespace-nowrap">
                          <p className="font-mono font-black text-gray-900">€ {order.total.toFixed(2)}</p>
                          {(() => {
                            const pay = getOrderPaymentInfo(order);
                            return (
                              <span className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-wider ${pay.badgeClass}`}>
                                {pay.isPaidOnline ? <CreditCard className="w-2.5 h-2.5 shrink-0" /> : <Banknote className="w-2.5 h-2.5 shrink-0" />}
                                <span>{pay.shortLabel}</span>
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-4 px-5 align-top">
                          <p className="font-bold text-black whitespace-nowrap">
                            {firstItem?.scheduledDate ? `${firstItem.scheduledDate} • ${firstItem.scheduledTime}` : order.estimatedTime}
                          </p>
                          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mt-0.5">
                            {order.deliveryMode === 'delivery' ? 'Consegna a domicilio' : 'Ritiro in sede'}
                          </p>
                        </td>
                        <td className="py-4 px-5 align-top whitespace-nowrap">
                          <span className={`inline-flex px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                            order.status === 'PENDING_CONFIRMATION'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : isConfirmed || order.status === 'COMPLETED'
                                ? 'bg-green-100 text-green-800 border-green-300'
                                : order.status === 'REJECTED' || order.status === 'CANCELLED'
                                  ? 'bg-red-100 text-red-800 border-red-300'
                                  : 'bg-orange-100 text-orange-800 border-orange-300'
                          }`}>
                            {statusLabel}
                          </span>
                        </td>
                        {onDeleteOrder && (
                          <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setOrderDeleteError(null);
                                setOrderDeleteConfirm({ mode: 'single', order });
                              }}
                              title={concluded ? 'Elimina ordine concluso' : 'Elimina ordine (anche di prova)'}
                              aria-label={`Elimina ordine ${order.id.split('-')[0]}`}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all ${
                                concluded
                                  ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-600 hover:text-white hover:border-red-600'
                                  : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Elimina</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 0A: CONTABILITÀ & COMMISSIONI */}
      {adminTab === 'accounting' && (
        <AdminAccountingPanel
          chefs={chefs}
          fallbackOrders={orders}
          registeredUsers={registeredUsers}
          clubSettings={effectiveClubSettings}
          paymentSettings={paymentSettings}
          onSavePaymentSettings={onSavePaymentSettings}
        />
      )}

      {/* TAB 0B: GESTIONE PIATTI & DESCRIZIONI */}
      {adminTab === 'dishes' && (
        <AdminDishesPanel
          chefs={chefs}
          onSaveChefDishes={handleSaveDishesFallback}
          chefFilter={dishChefFilter}
          onChefFilterChange={setDishChefFilter}
          title="Gestione Piatti, Foto & Descrizioni"
          subtitle="Tocca qualsiasi piatto per cambiarne foto (da file o URL), nome, descrizione, ingredienti e prezzo. Le modifiche vengono sincronizzate subito nel catalogo."
        />
      )}

      {/* TAB 0C: MODERAZIONE RECENSIONI VERIFICATE */}
      {adminTab === 'reviews' && (
        <div className="animate-fade-in space-y-6 bg-white rounded-[3rem] p-6 sm:p-10 border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">
                Moderazione Recensioni Verificate
              </h3>
              <p className="text-black text-sm mt-1 leading-relaxed font-medium">
                Monitora le valutazioni inviate dai clienti sugli ordini completati. Puoi nascondere o rimuovere contenuti inappropriati in tempo reale.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black">
                ★ {reviews.filter(r => !r.isHidden).length > 0
                  ? (reviews.filter(r => !r.isHidden).reduce((a, r) => a + r.ratingOverall, 0) / reviews.filter(r => !r.isHidden).length).toFixed(1)
                  : '5.0'} media pubblica
              </span>
              <span className="px-3.5 py-2 rounded-2xl bg-gray-100 border border-gray-200 text-gray-800 text-xs font-black">
                Nascoste: {reviews.filter(r => r.isHidden).length}
              </span>
            </div>
          </div>

          {reviews.length === 0 ? (
            <div className="py-16 bg-gray-50 rounded-3xl text-center border-2 border-dashed border-gray-200 px-6">
              <Star className="w-10 h-10 text-gray-300 mx-auto mb-3 shrink-0" />
              <p className="font-bold text-gray-500 text-sm">Nessuna recensione verificata ancora registrata.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {[...reviews]
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .map((rev) => {
                  const chefName = chefs.find(c => c.id === rev.chefId)?.name || rev.chefId;
                  return (
                    <div
                      key={rev.id}
                      className={`p-5 rounded-3xl border transition-all flex flex-col sm:flex-row justify-between gap-4 ${
                        rev.isHidden ? 'bg-gray-100 border-gray-300 opacity-75' : 'bg-gray-50/70 border-gray-200'
                      }`}
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-black text-white text-[10px] font-black uppercase tracking-wider">
                            Ordine #{rev.orderId.split('-')[0]}
                          </span>
                          <span className="text-sm font-black text-gray-900">{rev.customerName}</span>
                          <span className="text-xs font-bold text-gray-400">→</span>
                          <span className="text-sm font-black text-orange-600">{chefName}</span>
                          <span className="text-[11px] font-bold text-gray-400">
                            {new Date(rev.createdAt).toLocaleDateString('it-IT')}
                          </span>
                          {rev.isHidden && (
                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[9px] font-black uppercase tracking-wider">
                              Nascosta
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-700">
                          <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-black">
                            ★ {rev.ratingOverall.toFixed(1)}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-[11px]">
                            Piatti: {rev.ratingDishes}/5
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-[11px]">
                            Servizio: {rev.ratingService}/5
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-[11px]">
                            Packaging: {rev.ratingPackaging}/5
                          </span>
                        </div>

                        {rev.comment && (
                          <p className="text-xs sm:text-sm text-gray-800 italic bg-white p-3 rounded-2xl border border-gray-100">
                            &quot;{rev.comment}&quot;
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-end gap-2 shrink-0">
                        {onToggleReviewVisibility && (
                          <button
                            type="button"
                            onClick={() => void onToggleReviewVisibility(rev.id, !rev.isHidden)}
                            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-all shrink-0 ${
                              rev.isHidden
                                ? 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200'
                                : 'bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border-amber-200'
                            }`}
                          >
                            {rev.isHidden ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                            <span>{rev.isHidden ? 'Mostra' : 'Nascondi'}</span>
                          </button>
                        )}
                        {onDeleteReview && (
                          <button
                            type="button"
                            onClick={() => void onDeleteReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Rimuovi</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: CANDIDATURE & VERIFICHE CUOCHI (MAIN FEATURE) */}
      {adminTab === 'applications' && (
        <div className="animate-fade-in space-y-8 bg-white rounded-[3rem] p-6 sm:p-10 border border-gray-100 shadow-sm">
          <div>
            <div className="flex items-center justify-between flex-wrap gap-4 mb-2">
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">
                Valutazione & Attivazione Candidature Cuochi
              </h3>
              <span className="bg-orange-100 text-orange-800 text-xs font-black px-4 py-2 rounded-2xl border border-orange-200 uppercase tracking-wider">
                Sincronizzato in Tempo Reale
              </span>
            </div>
            <p className="text-black text-sm leading-relaxed max-w-3xl font-medium">
              Esamina le registrazioni inviate dalla sezione <strong>"Diventa Chef"</strong>. Verifica i documenti igienico-sanitari (HACCP e Carta d'Identità) ed <strong>attiva il profilo</strong> per pubblicare il cuoco ed i suoi piatti direttamente nel catalogo pubblico MESA.
            </p>
          </div>

          {/* Filtri & Ricerca Candidature */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between border-b border-gray-100 pb-6">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Cerca per nome, brand, città o piatto..." 
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl bg-gray-50 focus:ring-2 focus:ring-orange-500 outline-none text-xs font-bold"
              />
            </div>

            <div className="flex gap-2 w-full sm:w-auto overflow-x-auto">
              {(['all', 'pending', 'approved', 'rejected'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setAppStatusFilter(st)}
                  className={`px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all shrink-0 flex items-center gap-1.5 ${
                    appStatusFilter === st 
                      ? 'bg-black text-white border-black' 
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {st === 'all' && `Tutte (${chefApplications.length})`}
                  {st === 'pending' && (
                    <>
                      <span>Da Valutare ({pendingAppsCount})</span>
                      {pendingAppsCount > 0 && <span className="w-2 h-2 bg-orange-500 rounded-full animate-ping"></span>}
                    </>
                  )}
                  {st === 'approved' && `Attivati (${chefApplications.filter(a => a.status === 'approved').length})`}
                  {st === 'rejected' && `Respinti (${chefApplications.filter(a => a.status === 'rejected').length})`}
                </button>
              ))}
            </div>
          </div>

          {/* Lista Candidature */}
          {filteredApplications.length === 0 ? (
            <div className="py-20 text-center text-gray-400 font-bold border-2 border-dashed border-gray-200 rounded-[2.5rem] bg-gray-50/50 space-y-3">
              <ChefHat className="w-12 h-12 text-gray-300 mx-auto" />
              <p className="text-base font-black text-gray-700">Nessuna candidatura presente con i filtri selezionati.</p>
              <p className="text-xs text-gray-400">Clicca su "Diventa Chef" o apri il modulo per inoltrare una nuova candidatura di prova!</p>
            </div>
          ) : (
            <div className="space-y-8">
              {filteredApplications.map(app => (
                <div 
                  key={app.id} 
                  className={`rounded-[2.5rem] p-6 sm:p-8 border-2 transition-all flex flex-col gap-6 relative shadow-sm hover:shadow-xl ${
                    app.status === 'pending' 
                      ? 'border-orange-500/40 bg-orange-50/20' 
                      : app.status === 'approved'
                      ? 'border-green-500/30 bg-green-50/10'
                      : 'border-gray-200 bg-gray-50/40'
                  }`}
                >
                  {/* Top Bar Candidate Summary */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200/60 pb-6">
                    <div className="flex items-center gap-5">
                      <img 
                        src={app.avatarUrl || 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=400&q=80'} 
                        alt={app.brandName} 
                        className="w-16 h-16 rounded-2xl object-cover shadow-md border-2 border-orange-500/30 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-black text-xl text-gray-900 leading-tight">
                            {app.brandName}
                          </h4>
                          <CountryFlag flag={app.nationality} title={app.countryName} size="md" />
                          <span className="text-[10px] font-mono bg-gray-200 text-gray-700 font-bold px-2 py-0.5 rounded-md">
                            ID: {app.id}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 font-bold mt-1">
                          Candidato: <span className="text-black font-extrabold">{app.fullName}</span> • {app.location}
                        </p>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">
                          Inviata il: {app.submittedAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-start md:self-auto">
                      <span className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                        app.status === 'pending'
                          ? 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse'
                          : app.status === 'approved'
                          ? 'bg-green-100 text-green-800 border-green-300'
                          : 'bg-red-100 text-red-800 border-red-300'
                      }`}>
                        {app.status === 'pending' && <Clock className="w-3.5 h-3.5 text-amber-700" />}
                        {app.status === 'approved' && <ShieldCheck className="w-3.5 h-3.5 text-green-700" />}
                        {app.status === 'rejected' && <Ban className="w-3.5 h-3.5 text-red-700" />}
                        <span>
                          {app.status === 'pending' ? 'Da Valutare' : app.status === 'approved' ? 'Profilo Attivo' : 'Candidatura Respinta'}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Details Grid: Contacts, Documents, Proposed Menu */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Column 1: Info & Contatti & Disponibilità */}
                    <div className="bg-white p-5 rounded-3xl border border-gray-200/80 space-y-3">
                      <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 border-b pb-2">
                        <Smartphone className="w-3.5 h-3.5 text-orange-600" /> Contatti & Presentazione
                      </h5>
                      <div className="space-y-2 text-xs">
                        <p className="font-bold text-gray-800">
                          <span className="text-gray-400 font-normal">Email:</span> {app.email}
                        </p>
                        <p className="font-mono font-bold text-gray-800 flex items-center gap-2">
                          <span className="text-gray-400 font-sans font-normal">Tel / WhatsApp:</span> {app.phone}
                          <a 
                            href={`https://wa.me/${app.phone.replace(/[^0-9]/g, '')}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-[9px] font-black bg-green-500 text-white px-2 py-0.5 rounded-md hover:bg-green-600"
                          >
                            WhatsApp
                          </a>
                        </p>
                        <p className="font-bold text-gray-800">
                          <span className="text-gray-400 font-normal">Specialità:</span> {app.specialties.join(', ')}
                        </p>
                        
                        {/* Calendario Disponibilità Cuoco */}
                        <div className="pt-2 border-t border-gray-100 space-y-1">
                          <p className="font-extrabold text-[10px] uppercase text-orange-600 tracking-wider flex items-center gap-1">
                            <CalendarDays className="w-3.5 h-3.5" /> Calendario Operativo:
                          </p>
                          <p className="font-bold text-gray-900 bg-orange-50 p-2 rounded-xl border border-orange-100">
                            {app.availableDays && app.availableDays.length > 0
                              ? app.availableDays.map(d => ({ 1:'Lun', 2:'Mar', 3:'Mer', 4:'Gio', 5:'Ven', 6:'Sab', 0:'Dom' }[d] || d)).join(', ')
                              : 'Lun, Mar, Mer, Gio, Ven, Sab'}
                          </p>
                          <p className="font-mono text-[10px] font-bold text-gray-600 flex items-center gap-1 pt-0.5">
                            <Clock className="w-3 h-3 text-gray-400" />
                            {app.availabilitySlots && app.availabilitySlots.length > 0 
                              ? app.availabilitySlots.join(' | ') 
                              : '12:00 - 15:00, 19:00 - 22:00'}
                          </p>
                        </div>

                        <p className="text-gray-600 italic font-medium pt-1 line-clamp-3">
                          "{app.bio}"
                        </p>
                      </div>
                    </div>

                    {/* Column 2: Documenti Igienici & HACCP */}
                    <div className="bg-white p-5 rounded-3xl border border-gray-200/80 space-y-3">
                      <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 border-b pb-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-green-600" /> Documenti Allegati ({app.documents.length})
                      </h5>

                      {(app.sciaIadProtocol || app.vatNumber || app.foodSafetyAccepted) && (
                        <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1 text-[11px]">
                          {app.sciaIadProtocol && (
                            <p className="font-bold text-emerald-950">
                              <span className="text-emerald-700 font-black uppercase text-[9px] mr-1">SCIA / IAD:</span>
                              {app.sciaIadProtocol}
                            </p>
                          )}
                          {app.vatNumber && (
                            <p className="font-bold text-emerald-950">
                              <span className="text-emerald-700 font-black uppercase text-[9px] mr-1">Partita IVA:</span>
                              {app.vatNumber}
                            </p>
                          )}
                          {app.foodSafetyAccepted && (
                            <p className="text-[10px] font-black text-emerald-800">
                              ✓ Dichiarazione sanitaria Reg. CE 852/2004 e allergeni 1169/2011 accettata
                            </p>
                          )}
                        </div>
                      )}
                      
                      {app.documents.length === 0 ? (
                        <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-2xl border border-amber-200 font-bold">
                          Nessun documento allegato.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {app.documents.map(doc => (
                            <div key={doc.id} className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="w-4 h-4 text-orange-600 shrink-0" />
                                <div className="min-w-0">
                                  <p className="font-extrabold text-gray-900 truncate">{doc.title}</p>
                                  <p className="text-[9px] font-mono text-gray-400 truncate">{doc.fileName} ({doc.fileSize || 'PDF'})</p>
                                </div>
                              </div>
                              <button 
                                onClick={() => setSelectedDocPreview(doc)}
                                className="px-2.5 py-1.5 bg-black hover:bg-orange-600 text-white rounded-xl text-[9px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" /> Vedi
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Column 3: Proposta Primo Piatto */}
                    <div className="bg-white p-5 rounded-3xl border border-gray-200/80 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-purple-600" /> Proposta Primo Piatto
                        </h5>
                        {onUpdateApplication && (
                          <button
                            type="button"
                            onClick={() => setEditingAppPhotoId(editingAppPhotoId === app.id ? null : app.id)}
                            className="text-[9px] font-black uppercase tracking-wider text-orange-600 hover:underline flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{editingAppPhotoId === app.id ? 'Chiudi Foto' : 'Modifica Foto'}</span>
                          </button>
                        )}
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h6 className="font-black text-sm text-gray-900">{app.proposedDishName}</h6>
                          <span className="font-mono font-black text-orange-600 text-sm">€ {app.proposedDishPrice.toFixed(2)}</span>
                        </div>
                        <p className="text-xs text-gray-600 font-medium leading-relaxed line-clamp-3">
                          {app.proposedDishDesc}
                        </p>
                        <AllergensRow allergens={app.proposedDishAllergens} />
                        {(app.proposedDishImage || (app.kitchenPhotos && app.kitchenPhotos.length > 0)) && (
                          <div className="flex gap-2 pt-1">
                            {app.proposedDishImage && (
                              <img src={app.proposedDishImage} alt={app.proposedDishName} className="w-12 h-12 rounded-xl object-cover border-2 border-orange-400" referrerPolicy="no-referrer" />
                            )}
                            {(app.kitchenPhotos || []).slice(0, 2).map((img, i) => (
                              <img key={i} src={img} alt="Kitchen" className="w-12 h-12 rounded-xl object-cover border border-gray-200" referrerPolicy="no-referrer" />
                            ))}
                          </div>
                        )}
                      </div>

                      {editingAppPhotoId === app.id && onUpdateApplication && (
                        <div className="pt-3 border-t border-gray-100 space-y-3">
                          <ImagePickerBox
                            variant="avatar"
                            compact
                            value={app.avatarUrl || ''}
                            onChange={(nextUrl) => onUpdateApplication(app.id, { avatarUrl: nextUrl })}
                            label="Foto Profilo Candidato"
                            helperText="Aggiorna la foto profilo dello chef."
                          />
                          <ImagePickerBox
                            variant="card"
                            value={app.proposedDishImage || ''}
                            onChange={(nextUrl) => onUpdateApplication(app.id, { proposedDishImage: nextUrl })}
                            label="Foto Piatto Proposto"
                            helperText="Aggiorna la foto del piatto proposto."
                          />
                          <AllergensPicker
                            compact
                            selected={app.proposedDishAllergens || []}
                            onChange={(nextAllergens) => onUpdateApplication(app.id, { proposedDishAllergens: nextAllergens })}
                            label="Allergeni Piatto Proposto"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Admin Notes & Decision Action Panel */}
                  <div className="bg-gray-900 text-white p-6 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6 border border-gray-800">
                    <div className="w-full md:w-1/2 space-y-2">
                      <label className="block text-[9px] font-black uppercase tracking-widest text-gray-400">
                        Note Amministratore / Feedback Cuoco
                      </label>
                      <input 
                        type="text" 
                        value={adminNoteInput[app.id] || app.adminNotes || ''}
                        onChange={(e) => setAdminNoteInput({ ...adminNoteInput, [app.id]: e.target.value })}
                        placeholder="Inserisci note di verifica (es. Documenti igienici conformi. Profilo idoneo al lancio)..." 
                        className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-xs font-bold text-white outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
                      {app.status !== 'approved' && onApproveApplication && (
                        <button
                          onClick={() => onApproveApplication(app.id)}
                          className="px-6 py-4 bg-orange-600 hover:bg-orange-500 text-black rounded-2xl font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-xl shadow-orange-600/30 transition-all active:scale-95"
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>Valuta & Attiva Profilo Cuoco</span>
                        </button>
                      )}

                      {app.status === 'approved' && (
                        <div className="flex items-center gap-2 px-5 py-3 bg-green-500/20 text-green-400 border border-green-500/30 rounded-2xl text-xs font-black uppercase tracking-wider">
                          <CheckCircle2 className="w-4 h-4 text-green-400" />
                          <span>Incluso nel Catalogo Pubblico MESA</span>
                        </div>
                      )}

                      {app.status !== 'rejected' && onRejectApplication && (
                        <button
                          onClick={() => onRejectApplication(app.id, adminNoteInput[app.id])}
                          className="px-4 py-4 bg-gray-800 hover:bg-red-600 text-gray-300 hover:text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all"
                        >
                          Rifiuta / Richiedi Info
                        </button>
                      )}

                      {onDeleteApplication && (
                        <button
                          onClick={() => onDeleteApplication(app.id)}
                          className="p-4 bg-gray-800 hover:bg-red-700 text-gray-400 hover:text-white rounded-2xl transition-all"
                          title="Elimina candidatura"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB RISERVATO: ABBONAMENTI CUOCHI (MESA CLUB) CON NOTIFICHE IN TEMPO REALE */}
      {adminTab === 'club-chefs' && (
        <div className="animate-fade-in space-y-8 bg-white rounded-[3rem] p-6 sm:p-10 border border-amber-200/80 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-black text-[10px] font-black uppercase tracking-widest">
                  <Crown className="w-3.5 h-3.5" />
                  Area Riservata Abbonamenti Cuochi
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black uppercase tracking-wider">
                  <BellRing className="w-3 h-3" />
                  Notifiche in Tempo Reale Attive
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-gray-900">
                Cuochi che hanno scelto MESA Club
              </h3>
              <p className="text-gray-600 text-sm font-medium mt-1 max-w-3xl">
                Monitora in tempo reale tutti i cuochi abbonati a <strong>MESA Club</strong>, il loro piano (Mensile € {effectiveClubSettings.monthlyPriceEur.toFixed(2)} o Annuale € {effectiveClubSettings.annualPriceEur.toFixed(2)}), i ricavi ricorrenti e le nuove attivazioni.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdminTab('users')}
              className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-stone-900 hover:bg-black text-amber-300 text-[10px] font-black uppercase tracking-wider shrink-0 self-start lg:self-auto"
            >
              Configura Prezzi &amp; Beta Aperta →
            </button>
          </div>

          {/* Notifiche non lette in tempo reale */}
          {unreadClubAlerts.length > 0 && (
            <div className="rounded-3xl border-2 border-amber-400 bg-amber-50 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-600 animate-bounce" />
                  Nuove Attivazioni &amp; Cambi Piano in Tempo Reale ({unreadClubAlerts.length})
                </p>
                {(onClearUnreadClubAlerts || unseenExpiredTrialChefs.length > 0) && (
                  <button
                    type="button"
                    onClick={handleAcknowledgeClubNotices}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-[10px] font-black uppercase tracking-wider self-start sm:self-auto"
                  >
                    Segna tutte come lette
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {unreadClubAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="bg-white rounded-2xl p-3.5 border border-amber-300 flex items-start justify-between gap-2 text-xs shadow-sm"
                  >
                    <div>
                      <p className="font-black text-gray-900">{alert.chefName}</p>
                      <p className="text-[11px] font-bold text-amber-800">{alert.actionLabel}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {formatDateTimeIt(alert.timestamp)} • {alert.source}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black uppercase shrink-0">
                      Nuovo
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Avvisi Prove 1° Mese Concluse (azzerabili con 1 clic, si riattivano solo per nuovi cuochi futuri) */}
          {unseenExpiredTrialChefs.length > 0 && (
            <div className="rounded-3xl border-2 border-amber-300 bg-amber-50/70 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Prove 1° Mese Concluse da Verificare ({unseenExpiredTrialChefs.length})
                  </p>
                  <p className="text-[11px] text-amber-900 font-medium mt-0.5">
                    Questi cuochi hanno terminato i 30 giorni o i {effectiveClubSettings.trialMaxDishesSold} piatti gratuiti di prova. Segnali come visti per azzerare il badge (verrai avvisato solo per nuovi casi futuri).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAcknowledgeClubNotices}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-black hover:bg-amber-500 text-amber-300 hover:text-black text-[10px] font-black uppercase tracking-wider shrink-0 transition-colors self-start sm:self-auto"
                >
                  Segna come visti ({unseenExpiredTrialChefs.length})
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {unseenExpiredTrialChefs.map((u) => (
                  <div
                    key={`exp-${u.id}`}
                    className="bg-white rounded-2xl p-3.5 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-gray-900 truncate">
                        {u.brandName || `${u.name} ${u.lastName}`}
                      </p>
                      <p className="text-[10px] text-gray-500 truncate">{u.email}</p>
                    </div>
                    {onUpdateUser && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextHistory = appendPlanHistoryEntry(u, {
                            action: 'activated_club',
                            plan: 'club',
                            billingInterval: 'monthly',
                            source: 'admin',
                          });
                          onUpdateUser({
                            ...u,
                            ...buildTestClubActivationPatch('monthly', false),
                            planHistory: nextHistory,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-black text-[9px] font-black uppercase tracking-wider shrink-0"
                      >
                        Attiva Club
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KPI Abbonamenti Cuochi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-500 text-black shadow-md">
              <p className="text-[10px] font-black uppercase tracking-widest opacity-80">
                Cuochi MESA Club Attivi
              </p>
              <p className="text-3xl font-black mt-1">{totalActiveClubChefs}</p>
              <p className="text-[11px] font-bold mt-1">
                {monthlyClubChefsCount} Mensili • {annualClubChefsCount} Annuali
              </p>
            </div>
            <div className="p-5 rounded-3xl bg-stone-950 text-white border border-stone-800">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                Canoni Mensili Stimati (MRR)
              </p>
              <p className="text-3xl font-black mt-1">€ {estimatedClubMrr.toFixed(2)}</p>
              <p className="text-[11px] text-stone-400 font-medium mt-1">
                Solo canoni fissi MESA Club
              </p>
            </div>
            <div className="p-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-950">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">
                Commissione MESA Club
              </p>
              <p className="text-3xl font-black mt-1">{effectiveClubSettings.clubCommissionPct}%</p>
              <p className="text-[11px] text-amber-800 font-medium mt-1">
                Piatti vendibili illimitati
              </p>
            </div>
            <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-200 text-emerald-950">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                Cuochi nel 1° Mese Prova
              </p>
              <p className="text-3xl font-black mt-1">
                {Math.max(0, totalRegisteredChefs - totalActiveClubChefs)}
              </p>
              <p className="text-[11px] text-emerald-800 font-medium mt-1">
                Max {effectiveClubSettings.trialMaxDishesSold} piatti • {effectiveClubSettings.trialCommissionPct}% comm.
              </p>
            </div>
          </div>

          {/* Filtri formula Mensile / Annuale */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <h4 className="text-base font-black text-gray-900">
              Elenco Cuochi Abbonati ({filteredSubscribedClubChefs.length})
            </h4>
            <div className="flex gap-2">
              {(['all', 'monthly', 'annual'] as const).map((intervalKey) => (
                <button
                  key={intervalKey}
                  type="button"
                  onClick={() => setClubIntervalFilter(intervalKey)}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                    clubIntervalFilter === intervalKey
                      ? 'bg-amber-500 text-black border-amber-500 shadow'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-amber-400'
                  }`}
                >
                  {intervalKey === 'all' && `Tutti (${totalActiveClubChefs})`}
                  {intervalKey === 'monthly' && `Mensili (${monthlyClubChefsCount})`}
                  {intervalKey === 'annual' && `Annuali (${annualClubChefsCount})`}
                </button>
              ))}
            </div>
          </div>

          {/* Lista Cuochi con Piano MESA Club Attivo */}
          {filteredSubscribedClubChefs.length === 0 ? (
            <div className="py-14 text-center border-2 border-dashed border-amber-200 rounded-[2.5rem] bg-amber-50/30 space-y-2 px-6">
              <Crown className="w-10 h-10 text-amber-400 mx-auto" />
              <p className="text-base font-black text-gray-800">
                Nessun cuoco abbonato MESA Club in questo filtro.
              </p>
              <p className="text-xs text-gray-500 font-medium max-w-md mx-auto">
                Appena un cuoco attiva il piano Mensile (€ {effectiveClubSettings.monthlyPriceEur.toFixed(2)}) o Annuale (€ {effectiveClubSettings.annualPriceEur.toFixed(2)}) dal proprio profilo, riceverai una notifica istantanea e il cuoco comparirà subito qui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredSubscribedClubChefs.map((chefUser) => {
                const linkedChef = chefs.find(
                  (c) =>
                    c.id === `chef-${chefUser.id}` ||
                    c.id === chefUser.id ||
                    (c.email && c.email.trim().toLowerCase() === chefUser.email.trim().toLowerCase())
                );
                const soldDishes = countChefDishesSold(orders, linkedChef, chefUser);
                const chefCompletedGross = orders
                  .filter(
                    (o) =>
                      o.status === 'COMPLETED' &&
                      (o.chefId === linkedChef?.id ||
                        o.chefId === chefUser.id ||
                        o.chefId === `chef-${chefUser.id}`)
                  )
                  .reduce((sum, o) => sum + o.total, 0);
                const chefCommissionEarned =
                  chefCompletedGross * (effectiveClubSettings.clubCommissionPct / 100);
                const isAnnual = chefUser.billingInterval === 'annual';
                const avatar = chefUser.avatarUrl || linkedChef?.avatar || '';

                return (
                  <div
                    key={chefUser.id}
                    className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/50 to-white p-6 space-y-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={chefUser.brandName || chefUser.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-2xl bg-amber-400 text-black font-black text-lg flex items-center justify-center shrink-0">
                            {(chefUser.brandName || chefUser.name || 'C')[0]}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h5 className="font-black text-base text-gray-900 truncate">
                            {chefUser.brandName || `${chefUser.name} ${chefUser.lastName}`}
                          </h5>
                          <p className="text-xs text-gray-600 font-bold truncate">
                            {chefUser.email}
                            {chefUser.phone ? ` • ${chefUser.phone}` : ''}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-black text-[9px] font-black uppercase tracking-wider">
                              <Crown className="w-3 h-3" />
                              {isAnnual
                                ? `Annuale • € ${effectiveClubSettings.annualPriceEur.toFixed(2)}/anno`
                                : `Mensile • € ${effectiveClubSettings.monthlyPriceEur.toFixed(2)}/mese`}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-stone-900 text-amber-300 text-[9px] font-black uppercase">
                              Comm. {effectiveClubSettings.clubCommissionPct}%
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="bg-white rounded-2xl p-3 border border-gray-100">
                        <p className="text-[9px] font-black uppercase text-gray-400">Piatti Venduti</p>
                        <p className="text-lg font-black text-gray-900">{soldDishes}</p>
                      </div>
                      <div className="bg-white rounded-2xl p-3 border border-gray-100">
                        <p className="text-[9px] font-black uppercase text-gray-400">Vendite Compl.</p>
                        <p className="text-lg font-black text-gray-900">€ {chefCompletedGross.toFixed(2)}</p>
                      </div>
                      <div className="bg-white rounded-2xl p-3 border border-amber-200">
                        <p className="text-[9px] font-black uppercase text-amber-700">Comm. MESA</p>
                        <p className="text-lg font-black text-amber-700">€ {chefCommissionEarned.toFixed(2)}</p>
                      </div>
                    </div>

                    <div className="text-[11px] text-gray-600 font-bold flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                      <span>
                        Attivato: <strong>{formatDateTimeIt(chefUser.subscriptionStartedAt || chefUser.planUpdatedAt)}</strong>
                      </span>
                      <span>
                        Rinnovo: <strong>{formatSubscriptionEndDateIt(chefUser.subscriptionEndDate)}</strong>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {onUpdateUser && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const nextInterval = isAnnual ? 'monthly' : 'annual';
                              const nextHistory = appendPlanHistoryEntry(chefUser, {
                                action: 'switched_interval',
                                plan: 'club',
                                billingInterval: nextInterval,
                                source: 'admin',
                              });
                              onUpdateUser({
                                ...chefUser,
                                ...buildTestClubActivationPatch(nextInterval, false),
                                planHistory: nextHistory,
                              });
                            }}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-black uppercase tracking-wider"
                          >
                            Passa a {isAnnual ? 'Mensile' : 'Annuale'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextHistory = appendPlanHistoryEntry(chefUser, {
                                action: 'deactivated_club',
                                plan: 'free',
                                source: 'admin',
                              });
                              onUpdateUser({
                                ...chefUser,
                                ...buildClubDeactivationPatch(),
                                planHistory: nextHistory,
                              });
                            }}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-[10px] font-black uppercase tracking-wider"
                          >
                            Revoca / Prova
                          </button>
                        </>
                      )}
                      {linkedChef && onPreviewStorefront && (
                        <button
                          type="button"
                          onClick={() => onPreviewStorefront(linkedChef)}
                          className="min-h-[40px] px-3 py-2 rounded-xl bg-black hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-wider ml-auto"
                        >
                          Vedi Vetrina
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Registro Cronologico Completo */}
          <div className="pt-6 border-t border-gray-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black uppercase tracking-wider text-gray-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                Cronologia Completa Scelte Piano Cuochi ({recentChefPlanEvents.length})
              </h4>
              {recentChefPlanEvents.length > 0 && onUpdateUser && (
                <button
                  type="button"
                  disabled={isClearingPlanLog}
                  onClick={() => void handleClearAllPlanEvents()}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isClearingPlanLog ? 'Pulizia...' : 'Svuota registro'}</span>
                </button>
              )}
            </div>
            {recentChefPlanEvents.length === 0 ? (
              <p className="text-xs text-gray-500 font-medium bg-gray-50 rounded-2xl p-4 border border-gray-200">
                Nessun evento registrato finora.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recentChefPlanEvents.map((ev) => (
                  <div
                    key={`club-tab-${ev.userId}-${ev.id}`}
                    className="bg-gray-50 rounded-2xl p-4 border border-gray-200 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-black text-gray-900 truncate">{ev.chefLabel}</p>
                      <p className="text-[11px] font-bold text-amber-800 mt-0.5">
                        {ev.action === 'activated_club'
                          ? `Ha scelto MESA Club (${
                              ev.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                            })`
                          : ev.action === 'switched_interval'
                            ? `Ha cambiato formula a ${
                                ev.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                              }`
                            : ev.action === 'deactivated_club'
                              ? 'Abbonamento disattivato (tornato a Prova)'
                              : 'Avviato 1° Mese di Prova'}
                      </p>
                      <p className="text-[10px] text-gray-500 font-medium mt-0.5">
                        {formatDateTimeIt(ev.timestamp)} •{' '}
                        {ev.source === 'stripe'
                          ? 'Stripe Billing'
                          : ev.source === 'admin'
                            ? 'Admin'
                            : 'Cuoco (Test)'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                          ev.plan === 'club'
                            ? 'bg-amber-400 text-black'
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {ev.plan === 'club' ? 'MESA Club' : 'Prova'}
                      </span>
                      {onUpdateUser && (
                        <button
                          type="button"
                          disabled={isClearingPlanLog}
                          onClick={() => void handleDeletePlanEvent(ev.userId, ev.id)}
                          title="Elimina questa voce dal registro"
                          aria-label="Elimina questa voce dal registro"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GESTIONE ANAGRAFICA CUOCHI ATTIVI */}
      {adminTab === 'chefs' && (
        <div className="animate-fade-in space-y-8 bg-white rounded-[3rem] p-6 sm:p-10 border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight mb-2 text-orange-600">Cuochi Attivi nel Catalogo MESA</h3>
              <p className="text-black text-sm leading-relaxed max-w-3xl font-medium">
                Gestisci i profili dei cuochi attualmente pubblicati. Puoi modificarne indirizzo (Provincia di Pordenone), recapiti telefonici, credenziali d'accesso oppure eliminarli dal catalogo.
              </p>
            </div>
            <span className="bg-orange-100 text-orange-800 text-[10px] font-black px-4 py-2 rounded-2xl border border-orange-200 uppercase tracking-widest shrink-0 self-start sm:self-auto">
              Area di Competenza: Provincia di Pordenone (PN)
            </span>
          </div>

          {/* Filtro di Ricerca Cuochi */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between border-b border-gray-100 pb-6">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Cerca cuochi per nome, nazione, specialità..." 
                value={chefSearch}
                onChange={(e) => setChefSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl bg-gray-50 focus:ring-2 focus:ring-orange-500 outline-none text-xs font-bold"
              />
            </div>
            
            <div className="bg-orange-50 text-orange-800 border border-orange-200 text-xs px-5 py-3 rounded-2xl font-black uppercase tracking-widest flex items-center gap-2">
              <ChefHat className="w-4 h-4 text-orange-600" />
              <span>Totale Cuochi Attivi: {chefs.length}</span>
            </div>
          </div>

          {/* Riepilogo Rapido Piani & Abbonamenti Cuochi (sempre visibile anche nella scheda Cuochi) */}
          <div className="rounded-3xl border border-amber-200 bg-amber-50/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Crown className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-gray-900">
                  Tracciamento Piani Cuochi: {totalActiveClubChefs} abbonati MESA Club •{' '}
                  {Math.max(0, totalRegisteredChefs - totalActiveClubChefs)} in Prova 1° Mese
                </p>
                <p className="text-[11px] text-gray-600 font-medium mt-0.5">
                  Su ogni scheda cuoco qui sotto vedi in tempo reale il piano scelto, i piatti venduti/rimanenti, i giorni rimasti e la data di attivazione.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setRoleFilter('chef');
                setAdminTab('users');
              }}
              className="min-h-[42px] px-4 py-2 rounded-2xl bg-black hover:bg-amber-500 text-amber-300 hover:text-black text-[10px] font-black uppercase tracking-wider shrink-0 transition-colors"
            >
              Impostazioni &amp; Storico Piani →
            </button>
          </div>

          {/* Grid di Cuochi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {chefs.filter(chef => {
              return (
                chef.name.toLowerCase().includes(chefSearch.toLowerCase()) ||
                chef.nationality.toLowerCase().includes(chefSearch.toLowerCase()) ||
                chef.continent.toLowerCase().includes(chefSearch.toLowerCase()) ||
                chef.location.toLowerCase().includes(chefSearch.toLowerCase()) ||
                chef.specialties.some(spec => spec.toLowerCase().includes(chefSearch.toLowerCase()))
              );
            }).map(chef => {
              const defaultNumbers: Record<string, string> = {
                'c1': '+393475552026',
                'c2': '+393485553012',
                'c3': '+393495551890',
              };
              const currentPhone = chef.phone || defaultNumbers[chef.id] || '+393475552026';
              const isEditing = editingChefId === chef.id;

              const handleSave = () => {
                if (!isPordenoneLocation(editLocation)) {
                  setEditChefError('La sede della cucina deve trovarsi nella Provincia di Pordenone (PN).');
                  return;
                }
                setEditChefError('');
                const normalizedEmail = (editEmail || '').trim().toLowerCase();
                const trimmedFlag = editNationality.trim();
                const resolvedCountry = editCountryName.trim() || getCountryNameByFlag(trimmedFlag) || 'Italia';
                if (onUpdateChef) {
                  onUpdateChef({
                    ...chef,
                    name: editName.trim(),
                    avatar: editAvatar.trim() || chef.avatar,
                    phone: editPhone.trim(),
                    location: editLocation.trim(),
                    bio: editBio.trim(),
                    email: normalizedEmail,
                    password: editPassword.trim(),
                    nationality: trimmedFlag,
                    countryName: resolvedCountry,
                    continent: editContinent
                  });
                  setEditingChefId(null);
                }
              };

              return (
                <div key={chef.id} className="bg-gray-50 rounded-[2.5rem] p-6 border border-gray-200 hover:border-orange-500/20 transition-all flex flex-col justify-between relative">
                  <div>
                    {/* Avatar & Nome */}
                    <div className="flex items-center gap-4 mb-6 border-b border-gray-200/60 pb-4">
                      <img 
                        src={(isEditing ? editAvatar : chef.avatar) || chef.avatar} 
                        alt={chef.name} 
                        className="w-14 h-14 rounded-2xl object-cover shadow-sm border-2 border-orange-600/20 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-base text-gray-900 truncate leading-none">{chef.name}</h4>
                          <CountryFlag flag={chef.nationality} title={chef.countryName || chef.nationality} size="md" />
                          {chef.countryName && (
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600">
                              {chef.countryName}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1 font-bold uppercase tracking-wider">{chef.continent} • {chef.specialties.slice(0, 2).join(', ')}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-1 text-[8px] font-black bg-orange-600 text-black uppercase tracking-widest rounded-md">
                          ID: {chef.id}
                        </span>
                      </div>
                    </div>

                    {/* Campi Editabili / Visualizzabili */}
                    {isEditing ? (
                      <div className="space-y-4 bg-white p-5 rounded-2xl border border-orange-200 mb-6 text-left">
                        <ImagePickerBox
                          variant="avatar"
                          compact
                          value={editAvatar}
                          onChange={setEditAvatar}
                          fallbackImage={chef.avatar}
                          label="Foto Profilo Cuoco"
                          helperText="Carica una nuova foto dal dispositivo o incolla un URL."
                          allowRemove={false}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Nome d'Arte</label>
                            <input 
                              type="text" 
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-black"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Telefono</label>
                            <input 
                              type="text" 
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-black font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Assegna Paese Rapido</label>
                          <select
                            value={COUNTRY_FLAG_PRESETS.some(p => p.flag === editNationality && p.countryName === editCountryName) ? editNationality : ''}
                            onChange={(e) => {
                              const preset = COUNTRY_FLAG_PRESETS.find(p => p.flag === e.target.value);
                              if (preset) {
                                setEditNationality(preset.flag);
                                setEditCountryName(preset.countryName);
                                setEditContinent(preset.continent);
                              }
                            }}
                            className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-bold mb-3"
                          >
                            <option value="">-- Seleziona paese e bandiera --</option>
                            {COUNTRY_FLAG_PRESETS.map(p => (
                              <option key={`${p.flag}-${p.countryName}`} value={p.flag}>
                                {p.flag} {p.countryName} ({p.continent})
                              </option>
                            ))}
                          </select>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Bandiera</label>
                              <div className="flex items-center gap-2 p-2 border border-gray-200 rounded-xl bg-gray-50">
                                <CountryFlag flag={editNationality} title={editCountryName} size="sm" />
                                <input
                                  type="text"
                                  value={editNationality}
                                  onChange={(e) => {
                                    const nextFlag = e.target.value;
                                    setEditNationality(nextFlag);
                                    const matched = getCountryNameByFlag(nextFlag);
                                    if (matched) setEditCountryName(matched);
                                  }}
                                  className="w-full bg-transparent text-xs text-center font-bold outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Paese</label>
                              <input
                                type="text"
                                value={editCountryName}
                                onChange={(e) => setEditCountryName(e.target.value)}
                                className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-black"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Continente</label>
                              <select
                                value={editContinent}
                                onChange={(e) => setEditContinent(e.target.value as Continent)}
                                className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-bold"
                              >
                                <option value="Europa">Europa</option>
                                <option value="Africa">Africa</option>
                                <option value="Asia">Asia</option>
                                <option value="Americhe">Americhe</option>
                                <option value="Oceania">Oceania</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest">
                            Indirizzo Sede Cucina (Provincia di Pordenone - PN)
                          </label>
                          <select
                            value={findPordenoneComune(editLocation)?.name || ''}
                            onChange={(e) => {
                              const chosen = PORDENONE_COMUNI.find(c => c.name === e.target.value);
                              if (chosen) {
                                setEditLocation(`${chosen.name} (PN), Centro`);
                                setEditChefError('');
                              }
                            }}
                            className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-bold"
                          >
                            <option value="">-- Imposta comune Provincia di Pordenone --</option>
                            {PORDENONE_COMUNI.map(c => (
                              <option key={c.name} value={c.name}>
                                {c.name} (PN) • CAP {c.zip}
                              </option>
                            ))}
                          </select>
                          <input 
                            type="text" 
                            value={editLocation}
                            onChange={(e) => {
                              setEditLocation(e.target.value);
                              if (editChefError) setEditChefError('');
                            }}
                            placeholder="es. Pordenone (PN), Centro"
                            className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-black"
                          />
                          {editChefError && (
                            <p className="text-[11px] font-bold text-red-600">{editChefError}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Bio</label>
                          <textarea 
                            value={editBio}
                            onChange={(e) => setEditBio(e.target.value)}
                            rows={2}
                            className="w-full p-2.5 border border-gray-200 rounded-xl bg-gray-50 text-xs font-bold resize-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 mb-6">
                        <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-gray-100">
                          <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[8px] text-gray-400 font-black uppercase tracking-wider leading-none mb-1">Sede Cucina</p>
                            <p className="text-xs font-bold text-gray-900 truncate">{chef.location}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-gray-100">
                          <Smartphone className="w-4 h-4 text-orange-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[8px] text-gray-400 font-black uppercase tracking-wider leading-none mb-1">Telefono / WhatsApp</p>
                            <p className="text-xs font-mono font-black text-gray-900">{currentPhone}</p>
                          </div>
                        </div>

                        {/* Stato Piano & Abbonamento Cuoco direttamente sulla scheda Cuoco */}
                        {(() => {
                          const linkedUser = findLinkedChefUser(chef);
                          if (!linkedUser) return null;
                          const sold = countChefDishesSold(orders, chef, linkedUser);
                          const trial = evaluateChefTrialStatus(linkedUser, sold, effectiveClubSettings);
                          return (
                            <div
                              className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                                trial.isClubActive
                                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                                  : trial.isTrialExhausted
                                    ? 'bg-red-50 border-red-200 text-red-900'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-black uppercase tracking-wider text-[10px] flex items-center gap-1">
                                  <Crown className="w-3.5 h-3.5 shrink-0" />
                                  {trial.isClubActive
                                    ? `MESA Club ${
                                        linkedUser.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                                      } (${effectiveClubSettings.clubCommissionPct}% comm.)`
                                    : trial.isTrialExhausted
                                      ? 'Prova 1° Mese Conclusa'
                                      : `1° Mese Prova (${effectiveClubSettings.trialCommissionPct}% comm.)`}
                                </span>
                                {onUpdateUser && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextPatch = trial.isClubActive
                                        ? buildClubDeactivationPatch()
                                        : buildTestClubActivationPatch('monthly');
                                      const nextHistory = appendPlanHistoryEntry(linkedUser, {
                                        action: trial.isClubActive ? 'deactivated_club' : 'activated_club',
                                        plan: trial.isClubActive ? 'free' : 'club',
                                        billingInterval: trial.isClubActive ? undefined : 'monthly',
                                        source: 'admin',
                                        note: trial.isClubActive
                                          ? 'Impostato su Prova da Admin'
                                          : 'Attivato MESA Club Mensile da Admin',
                                      });
                                      onUpdateUser({
                                        ...linkedUser,
                                        ...nextPatch,
                                        planHistory: nextHistory,
                                      });
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-black/90 hover:bg-black text-amber-300 text-[9px] font-black uppercase tracking-wider"
                                  >
                                    {trial.isClubActive ? 'Imposta Prova' : 'Attiva Club'}
                                  </button>
                                )}
                              </div>
                              <p className="text-[11px] font-bold">
                                {trial.isClubActive
                                  ? `Piatti venduti: ${trial.dishesSold} (illimitati)${
                                      linkedUser.subscriptionStartedAt
                                        ? ` • Scelto il ${formatDateTimeIt(linkedUser.subscriptionStartedAt)}`
                                        : ''
                                    }${
                                      linkedUser.subscriptionEndDate
                                        ? ` • Rinnovo: ${formatSubscriptionEndDateIt(
                                            linkedUser.subscriptionEndDate
                                          )}`
                                        : ''
                                    }`
                                  : `${trial.dishesSold}/${trial.maxDishesAllowed} piatti venduti (${trial.dishesRemaining} rimanenti) • ${
                                      trial.daysRemaining > 0
                                        ? `${trial.daysRemaining} giorni rimanenti`
                                        : '30 giorni scaduti'
                                    }`}
                              </p>
                            </div>
                          );
                        })()}

                        <p className="text-xs text-gray-600 font-medium leading-relaxed italic line-clamp-2 px-1">
                          "{chef.bio}"
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-gray-200/60 mt-auto">
                    {isEditing ? (
                      <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={handleSave}
                          className="min-h-[44px] px-4 py-2 bg-black text-white hover:bg-orange-600 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all"
                        >
                          Salva
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingChefId(null)}
                          className="min-h-[44px] px-4 py-2 bg-white text-gray-700 border border-gray-200 text-[10px] font-black uppercase tracking-widest rounded-xl"
                        >
                          Annulla
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChefId(chef.id);
                            setEditChefError('');
                            setEditName(chef.name);
                            setEditAvatar(chef.avatar || '');
                            setEditPhone(currentPhone);
                            setEditLocation(chef.location);
                            setEditBio(chef.bio);
                            setEditEmail(chef.email || '');
                            setEditPassword(chef.password || 'demo123');
                            setEditNationality(chef.nationality || '🇮🇹');
                            setEditCountryName(chef.countryName || getCountryNameByFlag(chef.nationality) || 'Italia');
                            setEditContinent(chef.continent || 'Europa');
                          }}
                          className="min-h-[44px] px-4 py-2 bg-black text-white hover:bg-orange-600 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all"
                        >
                          Modifica Profilo
                        </button>

                        {(() => {
                          const isCurrentlyLive = isRealApprovedChef(chef);
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                const nextLive = !isCurrentlyLive;
                                onUpdateChef({
                                  ...chef,
                                  isLiveBookableOverride: nextLive,
                                  verificationStatus: nextLive ? 'approved' : chef.verificationStatus,
                                  isPaused: nextLive ? false : chef.isPaused,
                                });
                              }}
                              className={`min-h-[44px] px-3.5 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all border ${
                                isCurrentlyLive
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-sm'
                              }`}
                              title={
                                isCurrentlyLive
                                  ? 'Metti questo cuoco e tutti i suoi piatti su Disponibile a breve'
                                  : 'Rendi subito ordinabili questo cuoco e tutti i suoi piatti'
                              }
                            >
                              {isCurrentlyLive ? tr('Metti Disponibile a Breve', 'Set Coming Soon') : tr('Rendi Disponibile Ora', 'Make Available Now')}
                            </button>
                          );
                        })()}

                        {onDeleteChef && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteLinkedUser(false);
                              setChefToDelete(chef);
                            }}
                            className="min-h-[44px] px-3.5 py-2 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center gap-1.5"
                            title={`Elimina ${chef.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Elimina</span>
                          </button>
                        )}
                      </div>
                    )}

                    <span className="text-[9px] font-bold text-green-700 bg-green-100 px-2.5 py-1 rounded-md uppercase">
                      Piatto Forte: {chef.dishes[0]?.name || 'Specialità MESA'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: UTENTI & INDIRIZZI (Riorganizzato in 3 sottoschede compatte e ordinate) */}
      {adminTab === 'users' && (
        <div className="animate-fade-in space-y-6 bg-white rounded-[2.5rem] p-5 sm:p-8 border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">Utenti Registrati &amp; Indirizzi</h3>
              <p className="text-gray-600 text-xs sm:text-sm leading-relaxed font-medium mt-0.5">
                Scegli la vista qui sotto per gestire gli utenti, le regole dei piani o pulire il registro dei piani.
              </p>
            </div>
            <span className="bg-orange-100 text-orange-800 text-xs font-black px-4 py-2 rounded-2xl border border-orange-200 uppercase tracking-wider self-start sm:self-auto shrink-0">
              {registeredUsers.length} Account Totali
            </span>
          </div>

          {/* Sottoschede Compatte */}
          <div className="flex flex-wrap gap-2 p-1.5 bg-gray-100 rounded-2xl border border-gray-200">
            <button
              type="button"
              onClick={() => setUsersSubTab('list')}
              className={`flex-1 min-w-[140px] min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                usersSubTab === 'list'
                  ? 'bg-black text-white shadow'
                  : 'text-gray-600 hover:text-black hover:bg-white/70'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Utenti &amp; Indirizzi ({registeredUsers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setUsersSubTab('rules')}
              className={`flex-1 min-w-[140px] min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                usersSubTab === 'rules'
                  ? 'bg-amber-400 text-black shadow'
                  : 'text-gray-600 hover:text-black hover:bg-white/70'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>Regole Piani &amp; Beta</span>
            </button>
            <button
              type="button"
              onClick={() => setUsersSubTab('log')}
              className={`flex-1 min-w-[140px] min-h-[42px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                usersSubTab === 'log'
                  ? 'bg-orange-600 text-white shadow'
                  : 'text-gray-600 hover:text-black hover:bg-white/70'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>Registro Piani ({recentChefPlanEvents.length})</span>
            </button>
          </div>

          {clubNotice && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
              <span>{clubNotice}</span>
              <button
                type="button"
                onClick={() => setClubNotice(null)}
                className="text-[10px] font-black uppercase underline"
              >
                Chiudi
              </button>
            </div>
          )}

          {/* SOTTOSCHEDA 2: Regole Piani & Selettore "Beta Aperta" */}
          {usersSubTab === 'rules' && (
          <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/70 via-white to-stone-50 p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-black text-[10px] font-black uppercase tracking-widest">
                    <Crown className="w-3.5 h-3.5" />
                    MESA Club Cuochi (Clienti 100% Gratuiti)
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      !effectiveClubSettings.limitsEnabled
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                  >
                    {!effectiveClubSettings.limitsEnabled
                      ? 'Beta Aperta Attiva (Nessun blocco Cuochi)'
                      : `Prova Cuochi: ${effectiveClubSettings.trialMaxDishesSold} piatti / ${effectiveClubSettings.trialDurationDays} gg (${effectiveClubSettings.trialCommissionPct}%) → Club ${effectiveClubSettings.clubCommissionPct}%`}
                  </span>
                </div>
                <h4 className="text-lg font-black text-gray-900">
                  Piano Cuochi: 1° Mese Gratuito ({effectiveClubSettings.trialMaxDishesSold} piatti a {effectiveClubSettings.trialCommissionPct}%) &amp; MESA Club (€ {effectiveClubSettings.monthlyPriceEur.toFixed(2)}/mese • {effectiveClubSettings.clubCommissionPct}%)
                </h4>
                <p className="text-xs text-gray-600 font-medium max-w-3xl">
                  I <strong>Clienti ordinano sempre gratis senza limiti</strong>. I <strong>Cuochi</strong> partono con il 1° mese di prova gratuita ({effectiveClubSettings.trialMaxDishesSold} piatti venduti a {effectiveClubSettings.trialCommissionPct}% di commissione MESA), poi passano a <strong>MESA Club Cuoco</strong> (€ {effectiveClubSettings.monthlyPriceEur.toFixed(2)}/mese o € {effectiveClubSettings.annualPriceEur.toFixed(2)}/anno) con piatti illimitati e solo il {effectiveClubSettings.clubCommissionPct}% di commissione.
                </p>
              </div>

              {/* Statistiche rapide MESA Club Cuochi */}
              <div className="flex flex-wrap gap-3 shrink-0">
                <div className="px-4 py-3 rounded-2xl bg-white border border-amber-200 text-center min-w-[125px]">
                  <p className="text-[9px] font-black uppercase tracking-widest text-amber-700">
                    Cuochi Club
                  </p>
                  <p className="text-2xl font-black text-gray-900">{totalActiveClubChefs}</p>
                </div>
                <div className="px-4 py-3 rounded-2xl bg-white border border-emerald-200 text-center min-w-[125px]">
                  <p className="text-[9px] font-black uppercase tracking-widest text-emerald-700">
                    Cuochi in Prova
                  </p>
                  <p className="text-2xl font-black text-gray-900">
                    {Math.max(0, totalRegisteredChefs - totalActiveClubChefs)}
                  </p>
                </div>
              </div>
            </div>

            {/* Selettori operativi Admin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-amber-200/70">
              {/* Toggle Beta Aperta vs Limiti Attivi */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-700 block">
                  Controllo Limiti Prova Cuochi
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-gray-200">
                  <button
                    type="button"
                    disabled={isSavingClub || !onSaveClubSettings}
                    onClick={() =>
                      handlePersistClubPatch(
                        { limitsEnabled: false },
                        'Modalità Beta Aperta attivata: nessun blocco automatico sui cuochi.'
                      )
                    }
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                      !effectiveClubSettings.limitsEnabled
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    Beta Aperta
                  </button>
                  <button
                    type="button"
                    disabled={isSavingClub || !onSaveClubSettings}
                    onClick={() =>
                      handlePersistClubPatch(
                        { limitsEnabled: true },
                        `Limiti prova Cuochi attivati (${effectiveClubSettings.trialMaxDishesSold} piatti / ${effectiveClubSettings.trialDurationDays} giorni).`
                      )
                    }
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                      effectiveClubSettings.limitsEnabled
                        ? 'bg-black text-amber-400 shadow'
                        : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    Limiti Attivi
                  </button>
                </div>
              </div>

              {/* Piatti massimi 1° mese prova */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-700 block">
                  Piatti Max 1° Mese (0% comm.)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={draftTrialMaxDishes}
                    onChange={(e) =>
                      setDraftTrialMaxDishes(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                    }
                    className="w-20 min-h-[46px] px-3 py-2 rounded-2xl border border-gray-200 bg-white font-black text-sm text-center outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    disabled={
                      isSavingClub ||
                      !onSaveClubSettings ||
                      draftTrialMaxDishes === effectiveClubSettings.trialMaxDishesSold
                    }
                    onClick={() =>
                      handlePersistClubPatch(
                        { trialMaxDishesSold: draftTrialMaxDishes },
                        `Limite 1° mese prova aggiornato a ${draftTrialMaxDishes} piatti venduti (0% comm.).`
                      )
                    }
                    className="flex-1 min-h-[46px] px-3 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-[10px] font-black uppercase tracking-wider transition-colors"
                  >
                    Salva
                  </button>
                </div>
              </div>

              {/* Prezzo Mensile + Commissione Club (%) */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-700 block">
                  MESA Club (€ / mese &amp; % comm.)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={0.1}
                    value={draftClubMonthlyPrice}
                    onChange={(e) =>
                      setDraftClubMonthlyPrice(Math.max(1, Number(e.target.value) || 19.9))
                    }
                    className="w-20 min-h-[46px] px-2 py-2 rounded-2xl border border-gray-200 bg-white font-black text-xs text-center outline-none focus:ring-2 focus:ring-amber-500"
                    title="Canone mensile MESA Club (€)"
                  />
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={draftClubCommPct}
                    onChange={(e) =>
                      setDraftClubCommPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
                    }
                    className="w-16 min-h-[46px] px-2 py-2 rounded-2xl border border-gray-200 bg-white font-black text-xs text-center outline-none focus:ring-2 focus:ring-amber-500"
                    title="Commissione % per Cuochi MESA Club"
                  />
                  <button
                    type="button"
                    disabled={
                      isSavingClub ||
                      !onSaveClubSettings ||
                      (draftClubMonthlyPrice === effectiveClubSettings.monthlyPriceEur &&
                        draftClubCommPct === effectiveClubSettings.clubCommissionPct)
                    }
                    onClick={() =>
                      handlePersistClubPatch(
                        {
                          monthlyPriceEur: draftClubMonthlyPrice,
                          clubCommissionPct: draftClubCommPct,
                        },
                        `MESA Club Cuoco aggiornato: € ${draftClubMonthlyPrice.toFixed(2)}/mese con ${draftClubCommPct}% di commissione.`
                      )
                    }
                    className="flex-1 min-h-[46px] px-3 py-2 rounded-2xl bg-black hover:bg-stone-800 disabled:opacity-50 text-amber-400 text-[10px] font-black uppercase tracking-wider transition-colors"
                  >
                    Salva
                  </button>
                </div>
              </div>

              {/* Toggle Attivazione Rapida Test */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-700 block">
                  Attivazione Test sul Profilo Cuoco
                </label>
                <button
                  type="button"
                  disabled={isSavingClub || !onSaveClubSettings}
                  onClick={() =>
                    handlePersistClubPatch(
                      { testActivationEnabled: !effectiveClubSettings.testActivationEnabled },
                      !effectiveClubSettings.testActivationEnabled
                        ? 'Attivazione rapida Test abilitata per i Cuochi.'
                        : 'Attivazione rapida Test disabilitata (solo Stripe Billing reale).'
                    )
                  }
                  className={`w-full min-h-[46px] px-4 py-2.5 rounded-2xl border text-[10px] font-black uppercase tracking-wider flex items-center justify-between gap-2 transition-colors ${
                    effectiveClubSettings.testActivationEnabled
                      ? 'bg-stone-900 text-amber-300 border-stone-900'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <span>
                    {effectiveClubSettings.testActivationEnabled
                      ? 'Prova Test Attiva'
                      : 'Solo Stripe Live'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/15 text-[9px]">
                    {effectiveClubSettings.testActivationEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
          )}

          {/* SOTTOSCHEDA 3: Registro Cronologico Scelte Piano e Attivazioni Cuochi (con Elimina singolo e Svuota tutto) */}
          {usersSubTab === 'log' && (
            <div className="rounded-3xl border border-gray-200 bg-gray-50/70 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Registro Scelte &amp; Attivazioni Piano Cuochi
                  </p>
                  <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                    {recentChefPlanEvents.length} eventi registrati · Puoi eliminare una singola voce o svuotare tutto il registro.
                  </p>
                </div>
                {recentChefPlanEvents.length > 0 && onUpdateUser && (
                  <button
                    type="button"
                    disabled={isClearingPlanLog}
                    onClick={() => void handleClearAllPlanEvents()}
                    className="min-h-[40px] px-4 py-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isClearingPlanLog ? 'Eliminazione...' : 'Svuota Tutto il Registro'}</span>
                  </button>
                )}
              </div>

              {recentChefPlanEvents.length === 0 ? (
                <p className="text-xs text-gray-500 font-medium bg-white rounded-2xl p-5 border border-gray-200 text-center">
                  Nessun evento nel registro dei piani. Appena un cuoco attiva o cambia piano apparirà qui.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {recentChefPlanEvents.map((ev) => (
                    <div
                      key={`${ev.userId}-${ev.id}`}
                      className="bg-white rounded-2xl p-3.5 border border-amber-200/80 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-black text-gray-900 truncate">{ev.chefLabel}</p>
                        <p className="text-[11px] font-bold text-amber-800 mt-0.5">
                          {ev.action === 'activated_club'
                            ? `Ha attivato MESA Club (${
                                ev.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                              })`
                            : ev.action === 'switched_interval'
                              ? `Ha cambiato formula a ${
                                  ev.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                                }`
                              : ev.action === 'deactivated_club'
                                ? 'Abbonamento disattivato (tornato a Prova)'
                                : 'Avviato 1° Mese di Prova Gratuita'}
                        </p>
                        <p className="text-[10px] text-gray-500 font-medium mt-0.5">
                          {formatDateTimeIt(ev.timestamp)} • Fonte:{' '}
                          {ev.source === 'stripe'
                            ? 'Stripe Billing'
                            : ev.source === 'admin'
                              ? 'Admin'
                              : 'Cuoco (Test)'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                            ev.plan === 'club'
                              ? 'bg-amber-400 text-black'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {ev.plan === 'club' ? 'Club' : 'Prova'}
                        </span>
                        {onUpdateUser && (
                          <button
                            type="button"
                            disabled={isClearingPlanLog}
                            onClick={() => void handleDeletePlanEvent(ev.userId, ev.id)}
                            title="Elimina questa voce dal registro"
                            aria-label="Elimina questa voce dal registro"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SOTTOSCHEDA 1: Elenco Compatto Utenti & Indirizzi */}
          {usersSubTab === 'list' && (
          <>
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between border-b border-gray-100 pb-4">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Cerca utente per nome, email, telefono o indirizzo..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-2xl bg-gray-50 focus:ring-2 focus:ring-orange-500 outline-none text-xs font-bold"
              />
            </div>

            <div className="flex gap-2 w-full sm:w-auto overflow-x-auto">
              {(['all', 'client', 'chef', 'club', 'admin'] as const).map(r => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all shrink-0 ${
                    roleFilter === r
                      ? r === 'club'
                        ? 'bg-amber-500 text-black border-amber-500'
                        : 'bg-black text-white border-black'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {r === 'all' && `Tutti (${registeredUsers.length})`}
                  {r === 'client' && `Clienti (${totalRegisteredClients})`}
                  {r === 'chef' && `Cuochi (${totalRegisteredChefs})`}
                  {r === 'club' && `★ Cuochi Club (${totalActiveClubChefs})`}
                  {r === 'admin' && `Admin (${registeredUsers.filter(u => u.role === 'admin').length})`}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="py-16 text-center text-gray-400 font-bold border-2 border-dashed border-gray-200 rounded-[2.5rem] bg-gray-50/50 space-y-2">
              <Users className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="text-base font-black text-gray-700">Nessun utente trovato con i filtri selezionati.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {filteredUsers.map(user => {
                const linkedApp = chefApplications.find(
                  a =>
                    (a.userId && a.userId === user.id) ||
                    a.email.trim().toLowerCase() === user.email.trim().toLowerCase()
                );
                const linkedChef = chefs.find(
                  c =>
                    c.id === `chef-${user.id}` ||
                    c.id === user.id ||
                    (c.email && c.email.trim().toLowerCase() === user.email.trim().toLowerCase())
                );

                const resolvedAvatar = user.avatarUrl || linkedChef?.avatar || linkedApp?.avatarUrl || '';

                return (
                  <div key={user.id} className="bg-gray-50 rounded-[2.5rem] p-6 border border-gray-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200/70 pb-4">
                      <div className="flex items-start gap-3.5">
                        {resolvedAvatar ? (
                          <img
                            src={resolvedAvatar}
                            alt={`${user.name} ${user.lastName}`}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-2xl object-cover border border-orange-500/30 shrink-0 shadow-sm"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-700 font-black text-sm flex items-center justify-center shrink-0 uppercase">
                            {user.name[0]}{user.lastName[0] || ''}
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-extrabold text-lg text-gray-900">{user.name} {user.lastName}</h4>
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                              user.role === 'chef'
                                ? 'bg-orange-100 text-orange-800 border-orange-200'
                                : user.role === 'admin'
                                  ? 'bg-black text-orange-400 border-black'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}>
                              {user.role === 'chef' ? 'Cuoco' : user.role === 'admin' ? 'Admin' : 'Cliente'}
                            </span>
                            {user.role === 'chef' ? (() => {
                              const sold = countChefDishesSold(orders, linkedChef, user);
                              const trial = evaluateChefTrialStatus(user, sold, effectiveClubSettings);
                              return trial.isClubActive ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-400 text-black border border-amber-500">
                                  <Crown className="w-3 h-3" />
                                  MESA Club {user.billingInterval === 'annual' ? 'Annuale' : 'Mensile'} ({effectiveClubSettings.clubCommissionPct}% comm.
                                  {user.subscriptionStartedAt
                                    ? ` • attivato ${formatDateTimeIt(user.subscriptionStartedAt)}`
                                    : ''}
                                  {user.subscriptionEndDate
                                    ? ` • scade ${formatSubscriptionEndDateIt(user.subscriptionEndDate)}`
                                    : ''}
                                  )
                                </span>
                              ) : (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                    trial.isTrialExhausted
                                      ? 'bg-red-100 text-red-800 border-red-300'
                                      : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  }`}
                                >
                                  {trial.isTrialExhausted
                                    ? `Prova Conclusa (${trial.dishesSold}/${trial.maxDishesAllowed} piatti)`
                                    : `Prova 1° Mese: ${trial.dishesSold}/${trial.maxDishesAllowed} piatti (${trial.dishesRemaining} rim.) • ${trial.daysRemaining} gg (${effectiveClubSettings.trialCommissionPct}%)`}
                                </span>
                              );
                            })() : user.role === 'client' ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Cliente Gratuito (Illimitato)
                              </span>
                            ) : null}
                            {linkedChef && (
                              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-green-100 text-green-800 border border-green-200">
                                ✓ Catalogo Attivo
                              </span>
                            )}
                            {linkedApp && !linkedChef && (
                              <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                linkedApp.status === 'pending'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : linkedApp.status === 'rejected'
                                    ? 'bg-red-100 text-red-800 border-red-200'
                                    : 'bg-green-100 text-green-800 border-green-200'
                              }`}>
                                {linkedApp.status === 'pending'
                                  ? 'Candidatura In Attesa'
                                  : linkedApp.status === 'rejected'
                                    ? 'Candidatura Respinta'
                                    : 'Candidatura Approvata'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 font-bold">
                            {user.email}
                            {user.phone ? ` • Tel: ${user.phone}` : ''}
                            {user.brandName ? ` • Cucina: ${user.brandName}` : ''}
                            {user.createdAt ? ` • Registrato: ${user.createdAt}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {onUpdateUser && user.role === 'chef' && (
                          <button
                            type="button"
                            onClick={() => {
                              const currentlyActive = isMesaClubActive(user);
                              const nextPatch = currentlyActive
                                ? buildClubDeactivationPatch()
                                : buildTestClubActivationPatch('monthly');
                              const nextHistory = appendPlanHistoryEntry(user, {
                                action: currentlyActive ? 'deactivated_club' : 'activated_club',
                                plan: currentlyActive ? 'free' : 'club',
                                billingInterval: currentlyActive ? undefined : 'monthly',
                                source: 'admin',
                              });
                              onUpdateUser({ ...user, ...nextPatch, planHistory: nextHistory });
                            }}
                            className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border transition-colors ${
                              isMesaClubActive(user)
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-stone-900 hover:bg-black text-amber-300 border-stone-900'
                            }`}
                            title={
                              isMesaClubActive(user)
                                ? 'Revoca MESA Club e riporta il cuoco al piano di prova'
                                : 'Attiva MESA Club Cuoco (6% commissione, piatti illimitati)'
                            }
                          >
                            <Crown className="w-3 h-3" />
                            <span>{isMesaClubActive(user) ? 'Imposta Prova' : 'Attiva Club'}</span>
                          </button>
                        )}
                        {onUpdateUser && (
                          <button
                            type="button"
                            onClick={() => setEditingUserPhotoId(editingUserPhotoId === user.id ? null : user.id)}
                            className="px-3 py-2 bg-white border border-gray-200 hover:border-orange-500 text-gray-700 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{editingUserPhotoId === user.id ? 'Chiudi Foto' : 'Foto Profilo'}</span>
                          </button>
                        )}
                        {linkedApp && linkedApp.status !== 'approved' && onApproveApplication && (
                          <button
                            onClick={() => onApproveApplication(linkedApp.id)}
                            className="px-3.5 py-2 bg-orange-600 hover:bg-orange-500 text-black rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Attiva Cuoco</span>
                          </button>
                        )}
                        {linkedApp && (
                          <button
                            onClick={() => {
                              setAppStatusFilter('all');
                              setAppSearch(user.email);
                              setAdminTab('applications');
                            }}
                            className="px-3 py-2 bg-white border border-gray-200 hover:border-orange-500 text-gray-700 rounded-xl text-[10px] font-black uppercase tracking-wider"
                          >
                            Candidatura
                          </button>
                        )}
                        {onDeleteUser && user.role !== 'admin' && (
                          <button 
                            onClick={() => onDeleteUser(user.id)}
                            className="p-2 text-gray-400 hover:text-red-600 rounded-xl hover:bg-red-50 transition-colors"
                            title="Elimina Utente"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {editingUserPhotoId === user.id && onUpdateUser && (
                      <div className="bg-white p-4 rounded-2xl border border-orange-200">
                        <ImagePickerBox
                          variant="avatar"
                          compact
                          value={resolvedAvatar}
                          onChange={(nextUrl) => onUpdateUser({ ...user, avatarUrl: nextUrl })}
                          label={`Foto Profilo — ${user.name} ${user.lastName}`}
                          helperText="Carica una foto o incolla un URL: si sincronizza con profilo, cuoco e candidatura."
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Indirizzi Registrati ({user.addresses.length})</p>
                      {user.addresses.length === 0 ? (
                        <p className="text-xs text-gray-500 italic bg-white p-3 rounded-2xl border border-gray-200">
                          Nessun indirizzo registrato per questo account.
                        </p>
                      ) : (
                        user.addresses.map(addr => (
                          <div key={addr.id} className="p-3 bg-white rounded-2xl border border-gray-200 flex items-center justify-between text-xs gap-3">
                            <div>
                              <p className="font-bold text-gray-900">{addr.street}, {addr.city}{addr.zip ? ` (${addr.zip})` : ''}</p>
                              <span className={`text-[9px] font-black uppercase ${addr.isVerified ? 'text-green-600' : 'text-amber-600'}`}>
                                {addr.isVerified ? '✓ Verificato MESA' : '⚠ Da Convalidare'}
                              </span>
                            </div>
                            <button
                              onClick={() => onVerifyAddress(user.id, addr.id, !addr.isVerified)}
                              className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider shrink-0 ${
                                addr.isVerified ? 'bg-red-100 text-red-700' : 'bg-black text-white hover:bg-orange-600'
                              }`}
                            >
                              {addr.isVerified ? 'Revoca' : 'Convalida'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </>
          )}
        </div>
      )}

      {/* TAB 4: COCKPIT STRATEGICO */}
      {adminTab === 'cockpit' && (
        <div className="space-y-10 animate-fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, i) => {
              const Icon = stat.icon;
              return (
                <div key={i} className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-sm relative overflow-hidden">
                  <div className="flex items-center justify-between mb-6">
                    <div className="p-4 bg-gray-50 rounded-2xl text-orange-600">
                      <Icon className="w-7 h-7" />
                    </div>
                    <div className="text-[10px] font-black px-3 py-1 bg-green-100 text-green-700 rounded-full">
                      {stat.change}
                    </div>
                  </div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{stat.label}</p>
                  <h3 className="text-4xl font-black italic tracking-tighter">{stat.value}</h3>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white rounded-[3.5rem] p-8 sm:p-10 border border-gray-100 shadow-sm space-y-6">
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">Checklist Operativa MESA</h3>
              <div className="space-y-3">
                {marketChecklist.map(item => (
                  <div key={item.id} className="p-4 bg-gray-50 rounded-2xl flex items-center justify-between border border-gray-100 text-xs font-bold">
                    <div className="flex items-center gap-3">
                      {item.status === 'complete' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> : <AlertTriangle className="w-5 h-5 text-orange-600" />}
                      <span>{item.task}</span>
                    </div>
                    <span className="text-[9px] font-black uppercase px-3 py-1 bg-white border rounded-xl">{item.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-black text-white rounded-[3.5rem] p-8 sm:p-10 border border-orange-600 space-y-6">
              <div className="flex items-center gap-3">
                <Sparkles className="w-6 h-6 text-orange-500" />
                <h3 className="text-xl font-black italic text-orange-500">AI Strategy Report</h3>
              </div>
              <p className="text-xs font-medium text-gray-300 leading-relaxed italic">
                {aiReport || "Generazione report in corso..."}
              </p>
              <button onClick={generateAiReport} className="w-full py-4 bg-orange-600 text-black font-black uppercase text-xs rounded-2xl hover:bg-orange-500">
                Aggiorna Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CONDIVIDI / QR CODE MESA */}
      {adminTab === 'qr-share' && (
        <div className="bg-white rounded-[3rem] sm:rounded-[3.5rem] p-6 sm:p-10 border border-gray-100 shadow-sm">
          <MesaQrSection
            mode="admin"
            chefs={chefs}
            onPreviewStorefront={onPreviewStorefront}
          />
        </div>
      )}

      {/* Modal Preview Documento */}
      {selectedDocPreview && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in" onClick={() => setSelectedDocPreview(null)}>
          <div className="bg-white rounded-[2rem] sm:rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden text-left border border-gray-100 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="shrink-0 flex items-center justify-between border-b px-6 pt-5 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-6 h-6 text-orange-600 shrink-0" />
                <div className="min-w-0">
                  <h4 className="font-black text-base text-gray-900 truncate">{selectedDocPreview.title}</h4>
                  <p className="text-[10px] font-mono text-gray-500 truncate">{selectedDocPreview.fileName}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedDocPreview(null)} aria-label="Chiudi anteprima" className="min-w-[40px] min-h-[40px] p-2 hover:bg-gray-100 rounded-full flex items-center justify-center shrink-0">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 text-center space-y-3">
                <ShieldCheck className="w-12 h-12 text-green-600 mx-auto" />
                <p className="font-extrabold text-sm text-gray-900">Documento Inoltrato per la Verifica</p>
                <p className="text-xs text-gray-500">
                  Data Caricamento: {selectedDocPreview.uploadedAt} • Dimensione: {selectedDocPreview.fileSize || 'Standard PDF/Img'}
                </p>
                {selectedDocPreview.fileData && selectedDocPreview.fileData.startsWith('data:image') && (
                  <img src={selectedDocPreview.fileData} alt="Doc Preview" className="max-h-48 mx-auto rounded-xl object-contain border" />
                )}
              </div>
            </div>

            <div className="shrink-0 sticky bottom-0 z-20 bg-white border-t border-gray-100 px-6 pt-3.5 pb-sticky-safe flex justify-end">
              <button type="button" onClick={() => setSelectedDocPreview(null)} className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-black hover:bg-orange-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-colors">
                Chiudi Anteprima
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Conferma Eliminazione Cuoco */}
      {chefToDelete && (() => {
        const linkedUser = findLinkedChefUser(chefToDelete);
        return (
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in"
            onClick={() => !isDeletingChef && setChefToDelete(null)}
          >
            <div
              className="bg-white rounded-[2rem] sm:rounded-[2.5rem] max-w-md w-full max-h-[90dvh] flex flex-col overflow-hidden text-left border border-gray-100 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 flex items-start justify-between gap-4 border-b border-gray-100 px-6 sm:px-8 pt-6 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                    <AlertOctagon className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-black text-lg text-gray-900 leading-tight">Elimina Cuoco</h4>
                    <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Azione irreversibile</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => !isDeletingChef && setChefToDelete(null)}
                  aria-label="Chiudi conferma"
                  className="min-w-[40px] min-h-[40px] p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-700 flex items-center justify-center shrink-0"
                  disabled={isDeletingChef}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-8 py-5 space-y-5">
                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  <img
                    src={chefToDelete.avatar}
                    alt={chefToDelete.name}
                    className="w-14 h-14 rounded-2xl object-cover border border-gray-200 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h5 className="font-black text-base text-gray-900 truncate">{chefToDelete.name}</h5>
                      <CountryFlag flag={chefToDelete.nationality} title={chefToDelete.countryName} size="sm" />
                    </div>
                    <p className="text-xs font-bold text-gray-500 truncate">{chefToDelete.location}</p>
                    <p className="text-[10px] font-black text-orange-600 uppercase tracking-wider mt-1">
                      {chefToDelete.dishes.length} {chefToDelete.dishes.length === 1 ? 'piatto in menu' : 'piatti in menu'} • ID: {chefToDelete.id}
                    </p>
                  </div>
                </div>

                <p className="text-xs font-medium text-gray-600 leading-relaxed">
                  Confermando, il profilo di <strong>{chefToDelete.name}</strong> e tutti i suoi piatti verranno rimossi definitivamente dal catalogo pubblico MESA e dal database.
                </p>

                {linkedUser && (
                  <label className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={deleteLinkedUser}
                      onChange={(e) => setDeleteLinkedUser(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-red-600 rounded"
                      disabled={isDeletingChef}
                    />
                    <span className="text-xs font-bold text-amber-900 leading-snug">
                      Elimina anche l&apos;account utente collegato (<span className="font-mono">{linkedUser.email}</span>)
                    </span>
                  </label>
                )}
              </div>

              <div className="shrink-0 sticky bottom-0 z-20 bg-white border-t border-gray-100 px-6 sm:px-8 pt-3.5 pb-sticky-safe grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setChefToDelete(null)}
                  disabled={isDeletingChef}
                  className="min-h-[44px] px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs uppercase tracking-wider rounded-2xl transition-all disabled:opacity-50"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteChef}
                  disabled={isDeletingChef}
                  className="min-h-[44px] px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-red-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isDeletingChef ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  <span>{isDeletingChef ? 'Eliminazione...' : 'Conferma Eliminazione'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <ConfirmDeleteOrdersModal
        isOpen={Boolean(orderDeleteConfirm)}
        mode={orderDeleteConfirm?.mode || 'single'}
        order={orderDeleteConfirm?.order}
        ordersCount={concludedOrders.length}
        isDeleting={isDeletingOrders}
        errorMessage={orderDeleteError}
        onCancel={() => {
          if (!isDeletingOrders) {
            setOrderDeleteConfirm(null);
            setOrderDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDeleteOrders}
      />

      <ShareModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} />

      <PushSetupModal
        isOpen={isPushModalOpen}
        onClose={() => {
          setIsPushModalOpen(false);
          const info = getPushSupportInfo();
          setPushPermission(info.permission);
          setHasBackgroundPushToken(info.hasSavedToken);
        }}
        user={
          registeredUsers.find((u) => u.role === 'admin') || {
            id: 'usr-admin',
            name: 'Admin',
            lastName: 'MESA',
            email: 'mesadmin@gmail.com',
            role: 'admin',
            addresses: [],
            createdAt: '',
          }
        }
        onStatusChanged={(enabled) => {
          const info = getPushSupportInfo();
          setPushPermission(info.permission);
          setHasBackgroundPushToken(enabled && info.hasSavedToken);
        }}
      />
    </div>
  );
};
