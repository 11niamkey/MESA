import React, { useState, useEffect, useRef } from 'react';
import { 
  User, MapPin, ShieldCheck, ShieldAlert, Trash2, 
  Plus, LogOut, ChefHat, Calendar, ClipboardList, 
  Clock, CheckCircle, Smartphone, Mail, Globe, Check, XCircle, Sparkles, AlertCircle, Volume2, VolumeX, BellRing, ChevronDown, ChevronUp, Copy, QrCode, CreditCard, Banknote, Crown, RotateCcw 
} from 'lucide-react';
import { AppUser, UserAddress, Order, OrderStatus, OrderReview, ViewState, Chef, Dish, ChefApplication, ORDER_STATUS_LABELS, PaymentSettings, ClubSettings, ClubBillingInterval } from '../types';
import { CountryFlag } from './CountryFlag';
import { ImagePickerBox } from './ImagePickerBox';
import { AdminDishesPanel } from './AdminDishesPanel';
import { useLanguage } from '../utils/i18n';
import { MesaQrSection } from './MesaQrSection';
import { PushSetupModal } from './PushSetupModal';
import { getPushSupportInfo } from '../utils/pushNotifications';
import { MesaClubSection, ClubManageAction } from './MesaClubSection';
import {
  DEFAULT_CLUB_SETTINGS,
  countChefDishesSold,
  evaluateChefTrialStatus,
  formatSubscriptionEndDateIt,
  isMesaClubActive,
  normalizeClubSettings,
} from '../utils/mesaClubUtils';
import { PORDENONE_COMUNI, findPordenoneComune, isPordenoneLocation, normalizeLocationToPordenone } from './italianTerritoryData';
import { ConfirmDeleteOrdersModal } from './ConfirmDeleteOrdersModal';
import { ConfirmDeleteProfileModal } from './ConfirmDeleteProfileModal';
import { ReviewList } from './ReviewList';
import {
  canClientCancelOrder,
  DEFAULT_PAYMENT_SETTINGS,
  formatOrderCode,
  getBlockingOrdersForUser,
  getOrderPaymentInfo,
  isConcludedOrder,
  OrderDeleteResult,
  ProfileDeleteResult,
} from '../utils/orderUtils';
import { formatChefDisplayReviews, getChefRatingSummary, isOrderEligibleForReview } from '../utils/reviewUtils';
import { sanitizeInputLive, sanitizeText, TEXT_LIMITS } from '../utils/sanitize';
import { PersistedPersonalTab, resolvePersonalTab } from '../utils/navPersistence';
import { useBackOverlay } from '../utils/backOverlay';
import { DEFAULT_PLATFORM_COMMISSION_PCT, isRealApprovedChef } from '../utils/chefUtils';
import { DISH_IMAGE_PLACEHOLDER } from '../utils/dishImage';

const formatChefDisplayName = (name?: string) => {
  const trimmed = (name || 'MESA').trim();
  return /^chef\b/i.test(trimmed) ? trimmed : `Chef ${trimmed}`;
};

interface PersonalAreaProps {
  currentUser: AppUser;
  onLogout: () => void;
  onUpdateUser: (updatedUser: AppUser) => Promise<void> | void;
  orders: Order[];
  activeAddress?: string;
  reviews?: OrderReview[];
  onRateOrder?: (order: Order) => void;
  onReorderOrder?: (order: Order) => void;
  onNavigate: (view: ViewState) => void;
  onSelectOrder: (order: Order) => void;
  chefs: Chef[];
  onUpdateChef?: (updatedChef: Chef) => Promise<boolean> | void;
  onSaveChefDishes?: (chefId: string, dishes: Dish[]) => Promise<boolean>;
  onToggleChefPause?: (chefId: string, nextPaused: boolean) => Promise<boolean> | void;
  onUpdateOrderStatus?: (orderId: string, status: OrderStatus) => Promise<void> | void;
  onCancelOrder?: (orderId: string) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<OrderDeleteResult>;
  onDeleteConcludedOrders?: (orderIds: string[]) => Promise<OrderDeleteResult>;
  soundAlertsEnabled?: boolean;
  onToggleSoundAlerts?: () => void;
  audioAutoplayBlocked?: boolean;
  onUnlockAudio?: () => Promise<boolean> | void;
  onTestSound?: () => Promise<boolean> | void;
  wakeLockEnabled?: boolean;
  wakeLockActive?: boolean;
  wakeLockSupported?: boolean;
  onToggleWakeLock?: () => Promise<void> | void;
  registeredUsers?: AppUser[];
  chefApplications?: ChefApplication[];
  onOpenOnboarding?: () => void;
  onDeleteOwnProfile?: () => Promise<ProfileDeleteResult>;
  initialTab?: PersistedPersonalTab;
  onTabChange?: (tab: PersistedPersonalTab) => void;
  onPreviewStorefront?: (chef: Chef) => void;
  paymentSettings?: PaymentSettings;
  clubSettings?: ClubSettings;
  onActivateClub?: (
    interval: ClubBillingInterval,
    viaTest?: boolean
  ) => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
  onManageOrCancelClub?: (
    action: ClubManageAction
  ) => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
}

const DEFAULT_FOOD_IMAGE = DISH_IMAGE_PLACEHOLDER;

export const PersonalArea: React.FC<PersonalAreaProps> = ({ 
  currentUser, 
  onLogout, 
  onUpdateUser, 
  orders,
  activeAddress = '',
  reviews = [],
  onRateOrder,
  onReorderOrder,
  onNavigate,
  onSelectOrder,
  chefs,
  onUpdateChef,
  onSaveChefDishes,
  onToggleChefPause,
  onUpdateOrderStatus,
  onCancelOrder,
  onDeleteOrder,
  onDeleteConcludedOrders,
  soundAlertsEnabled = true,
  onToggleSoundAlerts,
  audioAutoplayBlocked = false,
  onUnlockAudio,
  onTestSound,
  wakeLockEnabled = false,
  wakeLockActive = false,
  wakeLockSupported = false,
  onToggleWakeLock,
  registeredUsers = [],
  chefApplications = [],
  onOpenOnboarding,
  onDeleteOwnProfile,
  initialTab,
  onTabChange,
  onPreviewStorefront,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  clubSettings = DEFAULT_CLUB_SETTINGS,
  onActivateClub,
  onManageOrCancelClub,
}) => {
  const { tr } = useLanguage();
  const [activeTab, setActiveTab] = useState<PersistedPersonalTab>(
    () => resolvePersonalTab(currentUser.role, initialTab)
  );
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [orderDeleteConfirm, setOrderDeleteConfirm] = useState<{ mode: 'single' | 'bulk'; order?: Order } | null>(null);
  const [isDeletingOrders, setIsDeletingOrders] = useState(false);
  const [orderDeleteError, setOrderDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(prev => resolvePersonalTab(currentUser.role, prev));
  }, [currentUser.id, currentUser.role]);

  useEffect(() => {
    if (initialTab) {
      const resolved = resolvePersonalTab(currentUser.role, initialTab);
      setActiveTab(prev => (prev === resolved ? prev : resolved));
    }
  }, [initialTab, currentUser.role]);

  useEffect(() => {
    onTabChange?.(activeTab);
  }, [activeTab, onTabChange]);
  
  // States for adding/deleting addresses
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [addressError, setAddressError] = useState('');
  const [confirmDeleteAddressId, setConfirmDeleteAddressId] = useState<string | null>(null);
  const [addressActionMsg, setAddressActionMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [isDeleteProfileOpen, setIsDeleteProfileOpen] = useState(false);
  const [isDeletingProfile, setIsDeletingProfile] = useState(false);
  const [deleteProfileError, setDeleteProfileError] = useState<string | null>(null);
  const [showChefTemplateExample, setShowChefTemplateExample] = useState(false);

  useBackOverlay('personal-delete-orders', Boolean(orderDeleteConfirm), () => {
    if (!isDeletingOrders) {
      setOrderDeleteConfirm(null);
      setOrderDeleteError(null);
    }
  });
  useBackOverlay('personal-delete-profile', isDeleteProfileOpen, () => {
    if (!isDeletingProfile) {
      setIsDeleteProfileOpen(false);
      setDeleteProfileError(null);
    }
  });

  // General Profile Edit States
  const [profileName, setProfileName] = useState(currentUser.name);
  const [profileLastName, setProfileLastName] = useState(currentUser.lastName);
  const [profileEmail, setProfileEmail] = useState(currentUser.email);
  const [profilePassword, setProfilePassword] = useState(currentUser.password || '');
  const [profileAvatar, setProfileAvatar] = useState(currentUser.avatarUrl || '');

  // Chef-specific settings state (loaded if user is a chef)
  const matchingChef = chefs.find(c => {
    const chefEmailMatch = c.email && currentUser.email && c.email.toLowerCase().trim() === currentUser.email.toLowerCase().trim();
    const chefIdMatch =
      c.id === `chef-${currentUser.id}` ||
      c.id === currentUser.id ||
      `usr-${c.id}` === currentUser.id ||
      `usr-${c.id.replace('chef-', '')}` === currentUser.id;
    const fullNameString = `${currentUser.name} ${currentUser.lastName}`.trim().toLowerCase();
    const chefNameMatch = c.name.trim().toLowerCase() === fullNameString ||
                          c.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase();
    return chefEmailMatch || chefIdMatch || chefNameMatch;
  });

  const matchingApplication = chefApplications.find(
    a =>
      (a.userId && a.userId === currentUser.id) ||
      a.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
  );
  
  const [chefName, setChefName] = useState(matchingChef?.name || matchingApplication?.brandName || currentUser.brandName || `${currentUser.name} ${currentUser.lastName}`);
  const [chefAvatar, setChefAvatar] = useState(matchingChef?.avatar || matchingApplication?.avatarUrl || currentUser.avatarUrl || '');
  const [chefNationality, setChefNationality] = useState(matchingChef?.nationality || matchingApplication?.nationality || '🇮🇹');
  const [chefCountryName, setChefCountryName] = useState(matchingChef?.countryName || matchingApplication?.countryName || 'Italia');
  const [chefEmail, setChefEmail] = useState(matchingChef?.email || currentUser.email);
  const [chefNotificationEmail, setChefNotificationEmail] = useState(
    matchingChef?.notificationEmail || currentUser.notificationEmail || matchingChef?.email || currentUser.email
  );
  const [chefPassword, setChefPassword] = useState(matchingChef?.password || currentUser.password || '');
  const [chefSpecialties, setChefSpecialties] = useState(matchingChef?.specialties.join(', ') || matchingApplication?.specialties?.join(', ') || 'Cucina Tradizionale');
  const [chefBio, setChefBio] = useState(matchingChef?.bio || matchingApplication?.bio || 'Passione per la cucina casalinga preparata con ingredienti freschi.');
  
  const defaultNumbers: Record<string, string> = {
    'c1': '+393475552026',
    'c2': '+393485553012',
    'c3': '+393495551890',
    'c401': '+393335554433',
    'c402': '+393345558877',
    'c403': '+393355551234',
    'c301': '+393405559988',
    'c302': '+393415557766',
    'c201': '+393385551122',
    'c41': '+393395556677'
  };

  const [chefPhone, setChefPhone] = useState(
    matchingChef?.phone || matchingApplication?.phone || currentUser.phone || (matchingChef ? defaultNumbers[matchingChef.id] : '') || ''
  );
  const [chefLocation, setChefLocation] = useState(
    normalizeLocationToPordenone(matchingChef?.location || matchingApplication?.location || currentUser.addresses?.[0]?.street)
  );
  const [haccpStatus, setHaccpStatus] = useState(() => !(matchingChef?.isPaused));
  const [togglingKitchenPause, setTogglingKitchenPause] = useState(false);
  const [chefPushPermission, setChefPushPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    return getPushSupportInfo().permission;
  });
  const [hasBackgroundPushToken, setHasBackgroundPushToken] = useState<boolean>(() => {
    return getPushSupportInfo().hasSavedToken;
  });
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);

  const handleRequestChefBrowserPush = () => {
    setIsPushModalOpen(true);
  };

  useEffect(() => {
    setHaccpStatus(!(matchingChef?.isPaused));
  }, [matchingChef?.id, matchingChef?.isPaused]);

  useEffect(() => {
    setProfileName(currentUser.name);
    setProfileLastName(currentUser.lastName);
    setProfileEmail(currentUser.email);
    setProfilePassword(currentUser.password || '');
    setProfileAvatar(currentUser.avatarUrl || matchingChef?.avatar || matchingApplication?.avatarUrl || '');
  }, [currentUser.id, currentUser.name, currentUser.lastName, currentUser.email, currentUser.password, currentUser.avatarUrl, matchingChef?.avatar, matchingApplication?.avatarUrl]);

  useEffect(() => {
    if (matchingChef) {
      setChefName(matchingChef.name);
      setChefAvatar(matchingChef.avatar || currentUser.avatarUrl || '');
      setChefNationality(matchingChef.nationality || '🇮🇹');
      setChefCountryName(matchingChef.countryName || 'Italia');
      setChefEmail(matchingChef.email || currentUser.email);
      setChefPassword(matchingChef.password || currentUser.password || '');
      setChefSpecialties(matchingChef.specialties.join(', '));
      setChefBio(matchingChef.bio);
      if (matchingChef.phone) setChefPhone(matchingChef.phone);
      setChefLocation(normalizeLocationToPordenone(matchingChef.location));
    } else if (matchingApplication) {
      setChefName(matchingApplication.brandName || matchingApplication.fullName);
      setChefAvatar(matchingApplication.avatarUrl || currentUser.avatarUrl || '');
      setChefNationality(matchingApplication.nationality || '🇮🇹');
      setChefCountryName(matchingApplication.countryName || 'Italia');
      setChefEmail(matchingApplication.email);
      setChefPhone(matchingApplication.phone || currentUser.phone || '+393475552026');
      setChefLocation(normalizeLocationToPordenone(matchingApplication.location));
      setChefSpecialties(matchingApplication.specialties.join(', '));
      setChefBio(matchingApplication.bio);
    }
  }, [matchingChef?.id, matchingChef?.name, matchingChef?.avatar, matchingChef?.location, matchingChef?.phone, matchingApplication?.id, matchingApplication?.avatarUrl, currentUser.id]);

  const clientOrders = orders.filter(
    o => o.userId === currentUser.id
  );

  const chefOrders = orders.filter(o => {
    if (matchingChef) {
      return (
        o.chefId === matchingChef.id ||
        o.chefName?.trim().toLowerCase() === matchingChef.name.trim().toLowerCase()
      );
    }
    const fullName = `${currentUser.name} ${currentUser.lastName}`.trim().toLowerCase();
    return (
      o.chefId === currentUser.id ||
      o.chefId === `chef-${currentUser.id}` ||
      o.chefName?.trim().toLowerCase() === fullName
    );
  });

  const pendingChefOrdersCount = chefOrders.filter(o => o.status === 'PENDING_CONFIRMATION').length;
  const userOrders = currentUser.role === 'chef' ? chefOrders : clientOrders;
  const concludedUserOrders = userOrders.filter(isConcludedOrder);
  const blockingOrdersCount = getBlockingOrdersForUser(currentUser, orders, chefs).length;

  const handleConfirmDeleteProfile = async () => {
    if (!onDeleteOwnProfile) return;
    setIsDeletingProfile(true);
    setDeleteProfileError(null);
    try {
      const res = await onDeleteOwnProfile();
      if (!res.ok) {
        setDeleteProfileError(res.error || 'Impossibile eliminare il profilo al momento.');
        return;
      }
      setIsDeleteProfileOpen(false);
    } catch (err) {
      setDeleteProfileError(err instanceof Error ? err.message : 'Errore durante l\'eliminazione del profilo.');
    } finally {
      setIsDeletingProfile(false);
    }
  };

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
        setFeedbackMsg({ type: 'success', text: `Ordine ${formatOrderCode(orderDeleteConfirm.order.id)} eliminato definitivamente.` });
      } else if (orderDeleteConfirm.mode === 'bulk' && onDeleteConcludedOrders) {
        const idsToDelete = concludedUserOrders.map(o => o.id);
        const res = await onDeleteConcludedOrders(idsToDelete);
        if (!res.ok) {
          setOrderDeleteError(res.error || 'Impossibile eliminare gli ordini conclusi.');
          return;
        }
        setFeedbackMsg({ type: 'success', text: `${idsToDelete.length} ordini conclusi eliminati dallo storico.` });
      }
      setOrderDeleteConfirm(null);
    } finally {
      setIsDeletingOrders(false);
    }
  };

  const handleChefStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (!onUpdateOrderStatus) return;
    setUpdatingOrderId(orderId);
    try {
      await onUpdateOrderStatus(orderId, nextStatus);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanStreet = sanitizeText(street, TEXT_LIMITS.ADDRESS_STREET);
    const cleanCity = sanitizeText(city, TEXT_LIMITS.ADDRESS_CITY);
    const cleanZip = sanitizeText(zip, TEXT_LIMITS.ADDRESS_ZIP).replace(/[^0-9]/g, '');
    if (!cleanStreet || !cleanCity || !cleanZip) {
      setAddressError('Tutti i campi sono obbligatori.');
      return;
    }

    const newAddress: UserAddress = {
      id: `addr-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      street: cleanStreet,
      city: cleanCity,
      zip: cleanZip,
      isVerified: false // Admin must verify it
    };

    const updatedUser: AppUser = {
      ...currentUser,
      addresses: [...currentUser.addresses, newAddress]
    };

    onUpdateUser(updatedUser);
    setStreet('');
    setCity('');
    setZip('');
    setAddressError('');
    setAddressActionMsg({ type: 'success', text: 'Indirizzo aggiunto e inviato all\'Area Admin per la verifica.' });
  };

  const isAddressLockedByActiveOrder = (address: UserAddress): boolean => {
    const activeDeliveryOrders = orders.filter(
      o => o.userId === currentUser.id && o.deliveryMode === 'delivery' && !isConcludedOrder(o)
    );
    if (activeDeliveryOrders.length === 0) return false;

    const formatted = `${address.street}, ${address.city}, ${address.zip}`.trim();
    const verifiedCount = currentUser.addresses.filter(a => a.isVerified).length;
    const isCurrentlyActive = Boolean(activeAddress && activeAddress.trim() === formatted);
    const isLastVerified = address.isVerified && verifiedCount <= 1;
    return isCurrentlyActive || isLastVerified;
  };

  const handleRequestDeleteAddress = (address: UserAddress) => {
    setAddressActionMsg(null);
    if (isAddressLockedByActiveOrder(address)) {
      setConfirmDeleteAddressId(null);
      setAddressActionMsg({
        type: 'error',
        text: 'Impossibile eliminare questo indirizzo: è collegato a un ordine a domicilio ancora attivo.',
      });
      return;
    }
    setConfirmDeleteAddressId(prev => (prev === address.id ? null : address.id));
  };

  const handleDeleteAddress = async (addressId: string) => {
    const target = currentUser.addresses.find(a => a.id === addressId);
    if (!target) return;
    if (isAddressLockedByActiveOrder(target)) {
      setConfirmDeleteAddressId(null);
      setAddressActionMsg({
        type: 'error',
        text: 'Impossibile eliminare questo indirizzo: è collegato a un ordine a domicilio ancora attivo.',
      });
      return;
    }

    const updatedUser: AppUser = {
      ...currentUser,
      addresses: currentUser.addresses.filter(addr => addr.id !== addressId)
    };
    setConfirmDeleteAddressId(null);
    await onUpdateUser(updatedUser);
    setAddressActionMsg({
      type: 'success',
      text: 'Indirizzo eliminato correttamente dal tuo profilo.',
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim() || !profileLastName.trim() || !profileEmail.trim()) {
      setFeedbackMsg({ type: 'error', text: 'Nome, cognome ed email sono obbligatori.' });
      return;
    }

    // Email uniqueness check
    const isEmailTaken = registeredUsers.some(
      u => u.id !== currentUser.id && u.email.toLowerCase() === profileEmail.trim().toLowerCase()
    );
    if (isEmailTaken) {
      setFeedbackMsg({ type: 'error', text: 'Questa email è già registrata da un altro utente della piattaforma.' });
      return;
    }

    const updatedUser: AppUser = {
      ...currentUser,
      name: sanitizeText(profileName, TEXT_LIMITS.USER_NAME),
      lastName: sanitizeText(profileLastName, TEXT_LIMITS.USER_NAME),
      email: profileEmail.trim().toLowerCase(),
      ...(profilePassword.trim() ? { password: profilePassword.trim() } : {}),
      avatarUrl: profileAvatar.trim() || undefined
    };

    onUpdateUser(updatedUser);
    setFeedbackMsg({ type: 'success', text: 'Profilo personale e foto aggiornati e sincronizzati con successo!' });
  };

  const handleSaveChefSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanChefName = sanitizeText(chefName, TEXT_LIMITS.BRAND_NAME);
    const cleanChefPhone = sanitizeText(chefPhone, TEXT_LIMITS.PHONE);
    const cleanChefLocation = sanitizeText(chefLocation, TEXT_LIMITS.ADDRESS_STREET);
    const cleanChefBio = sanitizeText(chefBio, TEXT_LIMITS.CHEF_BIO);
    if (!cleanChefName || !cleanChefPhone || !cleanChefLocation || !chefEmail.trim()) {
      setFeedbackMsg({ type: 'error', text: 'I campi principali sono obbligatori.' });
      return;
    }
    if (!isPordenoneLocation(cleanChefLocation)) {
      setFeedbackMsg({ type: 'error', text: 'La sede della cucina deve trovarsi nella Provincia di Pordenone (PN).' });
      return;
    }

    // Email uniqueness check
    const isEmailTaken = registeredUsers.some(
      u => u.id !== currentUser.id && u.email.toLowerCase() === chefEmail.trim().toLowerCase()
    );
    if (isEmailTaken) {
      setFeedbackMsg({ type: 'error', text: 'Questa email è già registrata da un altro utente della piattaforma.' });
      return;
    }

    const activeChefId = matchingChef?.id || `chef-${currentUser.id}`;
    const nameParts = cleanChefName.split(' ');
    const first = nameParts[0] || currentUser.name;
    const last = nameParts.slice(1).join(' ');
    const resolvedAvatar = chefAvatar.trim() || matchingChef?.avatar || currentUser.avatarUrl;

    const resolvedNotificationEmail = (chefNotificationEmail || chefEmail).trim().toLowerCase();
    const updatedUser: AppUser = {
      ...currentUser,
      name: sanitizeText(first, TEXT_LIMITS.USER_NAME),
      lastName: sanitizeText(last, TEXT_LIMITS.USER_NAME),
      phone: cleanChefPhone,
      brandName: cleanChefName,
      email: chefEmail.trim().toLowerCase(),
      notificationEmail: resolvedNotificationEmail,
      ...(chefPassword.trim() ? { password: chefPassword.trim() } : {}),
      ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : { avatarUrl: undefined })
    };
    onUpdateUser(updatedUser);

    if (onUpdateChef && matchingChef) {
      onUpdateChef({
        ...matchingChef,
        id: activeChefId,
        name: cleanChefName,
        avatar: resolvedAvatar || matchingChef.avatar,
        nationality: chefNationality.trim(),
        countryName: sanitizeText(chefCountryName, TEXT_LIMITS.ADDRESS_CITY),
        email: chefEmail.trim().toLowerCase(),
        notificationEmail: resolvedNotificationEmail,
        location: cleanChefLocation,
        phone: cleanChefPhone,
        specialties: chefSpecialties.split(',').map(s => sanitizeText(s, 40)).filter(Boolean),
        bio: cleanChefBio,
        isPaused: !haccpStatus,
      });
    }
    setFeedbackMsg({ type: 'success', text: 'Tutte le informazioni, la foto e le credenziali sono state salvate e sincronizzate!' });
  };

  const isChefRole = currentUser.role === 'chef';
  const normalizedClubSettings = normalizeClubSettings(clubSettings);
  const chefDishesSoldCount = isChefRole
    ? countChefDishesSold(orders, matchingChef, currentUser)
    : 0;
  const chefTrialStatus = isChefRole
    ? evaluateChefTrialStatus(
        currentUser,
        chefDishesSoldCount,
        normalizedClubSettings,
        paymentSettings.platformCommissionPct ?? DEFAULT_PLATFORM_COMMISSION_PCT
      )
    : null;
  const roleAccentBorderText = isChefRole ? 'border-emerald-600 text-emerald-600' : 'border-orange-600 text-orange-600';

  const activeClientOrdersCount = clientOrders.filter((o) => !isConcludedOrder(o)).length;
  const chefDishesCount = matchingChef?.dishes?.length || 0;

  const personalNavRef = useRef<HTMLDivElement | null>(null);
  const personalSectionRef = useRef<HTMLDivElement | null>(null);
  const isFirstPersonalTabRender = useRef(true);

  const scrollToPersonalSection = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        personalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  const scrollToPersonalMenu = () => {
    if (typeof window === 'undefined') return;
    personalNavRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectPersonalPage = (tab: PersistedPersonalTab) => {
    setActiveTab(tab);
    scrollToPersonalSection();
  };

  useEffect(() => {
    if (isFirstPersonalTabRender.current) {
      isFirstPersonalTabRender.current = false;
      return;
    }
    if (initialTab) {
      scrollToPersonalSection();
    }
  }, [initialTab]);

  const personalPageMetaMap: Record<PersistedPersonalTab, { title: string; subtitle: string }> = {
    profile: {
      title: tr('Info Personali', 'Personal Info'),
      subtitle: tr('Gestisci i tuoi dati anagrafici, foto profilo, email e sicurezza account.', 'Manage your profile details, photo, email, and account security.'),
    },
    addresses: {
      title: tr('Indirizzi Verificati', 'Verified Addresses'),
      subtitle: tr('Gestisci gli indirizzi di consegna o ritiro nella Provincia di Pordenone.', 'Manage your pickup or delivery addresses in the Province of Pordenone.'),
    },
    orders: {
      title: tr('Storia Ordini', 'Order History'),
      subtitle: tr('Controlla i tuoi ordini attivi, riordina in un clic e lascia le tue recensioni.', 'Track active orders, reorder in one click, and leave reviews.'),
    },
    'client-payments': {
      title: tr('Metodi di Pagamento', 'Payment Methods'),
      subtitle: tr('Visualizza le modalità di pagamento abilitate per i tuoi ordini su MESA.', 'View available payment methods for your orders on MESA.'),
    },
    kitchen: {
      title: tr('La Mia Cucina', 'My Kitchen'),
      subtitle: tr('Stato apertura cucina, biografia, origine culinaria e orari di disponibilità.', 'Kitchen open/paused status, bio, culinary origin, and opening hours.'),
    },
    'chef-orders': {
      title: tr('Gestione Ordini', 'Order Management'),
      subtitle: tr('Accetta, prepara e aggiorna in tempo reale gli ordini ricevuti dai clienti.', 'Accept, prepare, and update incoming customer orders in real time.'),
    },
    'chef-menu': {
      title: tr('Il Mio Menu', 'My Menu'),
      subtitle: tr('Aggiungi, modifica o metti in pausa i piatti visibili nella tua vetrina.', 'Add, edit, or pause dishes visible on your chef storefront.'),
    },
    'chef-reviews': {
      title: tr('Recensioni Ricevute', 'Customer Reviews'),
      subtitle: tr('Consulta il punteggio medio e i commenti lasciati dai clienti sugli ordini conclusi.', 'View your average rating and feedback from completed orders.'),
    },
    'chef-wallet': {
      title: tr('Guadagni & Wallet', 'Earnings & Wallet'),
      subtitle: tr('Riepilogo incassi, commissioni applicate e storico pagamenti della tua cucina.', 'Summary of earnings, commissions applied, and payout history.'),
    },
    'chef-qr': {
      title: tr('Condividi / QR Code', 'Share / QR Code'),
      subtitle: tr('Scarica o condividi il link e il QR Code diretto della tua vetrina cuoco.', 'Download or share your direct chef storefront link and QR Code.'),
    },
    'mesa-club': {
      title: tr('MESA Club Cuoco', 'MESA Club Chef'),
      subtitle: tr('Gestisci il tuo 1° mese gratuito o l’abbonamento MESA Club con commissione ridotta.', 'Manage your free 1st-month trial or MESA Club plan with reduced commission.'),
    },
  };
  const activePersonalPageMeta = personalPageMetaMap[activeTab] || personalPageMetaMap.profile;

  const personalSectionAlerts: Array<{
    tab?: PersistedPersonalTab;
    action?: () => void;
    label: string;
    tone: 'red' | 'amber' | 'orange' | 'emerald';
  }> = [];

  if (currentUser.role === 'chef') {
    if (pendingChefOrdersCount > 0) {
      personalSectionAlerts.push({
        tab: 'chef-orders',
        label: `${pendingChefOrdersCount} ${pendingChefOrdersCount === 1 ? 'nuovo ordine' : 'nuovi ordini'} da confermare`,
        tone: 'red',
      });
    }
    if (chefTrialStatus && chefTrialStatus.isTrialExhausted) {
      personalSectionAlerts.push({
        tab: 'mesa-club',
        label: 'Prova 1° mese conclusa • Attiva MESA Club',
        tone: 'amber',
      });
    } else if (
      chefTrialStatus &&
      !chefTrialStatus.isClubActive &&
      (chefTrialStatus.dishesRemaining <= 2 || chefTrialStatus.daysRemaining <= 5)
    ) {
      personalSectionAlerts.push({
        tab: 'mesa-club',
        label: `Fine prova vicina (${chefTrialStatus.dishesRemaining} piatti / ${chefTrialStatus.daysRemaining} gg)`,
        tone: 'amber',
      });
    }
    if (!matchingChef && onOpenOnboarding) {
      personalSectionAlerts.push({
        action: onOpenOnboarding,
        label:
          matchingApplication?.status === 'rejected'
            ? 'Candidatura da aggiornare'
            : 'Profilo in attesa di approvazione Admin',
        tone: matchingApplication?.status === 'rejected' ? 'red' : 'amber',
      });
    }
    if (matchingChef?.isPaused) {
      personalSectionAlerts.push({
        tab: 'kitchen',
        label: 'Cucina attualmente in pausa',
        tone: 'amber',
      });
    }
  } else if (currentUser.role === 'client') {
    if (activeClientOrdersCount > 0) {
      personalSectionAlerts.push({
        tab: 'orders',
        label: `${activeClientOrdersCount} ${activeClientOrdersCount === 1 ? 'ordine attivo' : 'ordini attivi'} in corso`,
        tone: 'orange',
      });
    }
    if (currentUser.addresses.length === 0) {
      personalSectionAlerts.push({
        tab: 'addresses',
        label: 'Aggiungi il tuo indirizzo di consegna',
        tone: 'amber',
      });
    }
    if (matchingApplication && onOpenOnboarding) {
      personalSectionAlerts.push({
        action: onOpenOnboarding,
        label: `Candidatura Chef: ${
          matchingApplication.status === 'approved'
            ? 'Approvata'
            : matchingApplication.status === 'rejected'
              ? 'Da aggiornare'
              : 'In verifica'
        }`,
        tone: 'emerald',
      });
    }
  }

  return (
    <div className="animate-fade-in max-w-5xl mx-auto space-y-5 pt-2 sm:pt-3 pb-20 text-left">
      {/* Barra Compatta della Pagina Dedicata + Notifiche Push (stile allineato all'Area Admin) */}
      <div className="bg-white rounded-3xl px-5 py-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {(matchingChef?.avatar || matchingApplication?.avatarUrl || currentUser.avatarUrl) ? (
            <img
              src={matchingChef?.avatar || matchingApplication?.avatarUrl || currentUser.avatarUrl}
              alt={`${currentUser.name} ${currentUser.lastName}`}
              referrerPolicy="no-referrer"
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover shadow-sm border-2 shrink-0 ${
                isChefRole ? 'border-emerald-500' : 'border-orange-500'
              }`}
            />
          ) : (
            <div
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shadow-sm shrink-0 ${
                isChefRole ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-700'
              }`}
            >
              {currentUser.role === 'chef' ? (
                <ChefHat className="w-6 h-6 stroke-2" />
              ) : currentUser.role === 'admin' ? (
                <ShieldCheck className="w-6 h-6 stroke-2" />
              ) : (
                <User className="w-6 h-6 stroke-2" />
              )}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  currentUser.role === 'chef'
                    ? matchingChef
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-amber-100 text-amber-900'
                    : currentUser.role === 'admin'
                      ? 'bg-violet-100 text-violet-900'
                      : 'bg-orange-100 text-orange-900'
                }`}
              >
                {currentUser.role === 'chef'
                  ? matchingChef
                    ? tr('Area Cuoco', 'Chef Area')
                    : tr('Cuoco in Verifica', 'Chef Under Review')
                  : currentUser.role === 'admin'
                    ? tr('Amministratore', 'Admin')
                    : tr('Area Cliente', 'Customer Area')}
              </span>

              {personalSectionAlerts.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-black uppercase tracking-wider">
                  <BellRing className="w-3 h-3 animate-pulse" />
                  {personalSectionAlerts.length}{' '}
                  {personalSectionAlerts.length === 1 ? tr('avviso attivo', 'active alert') : tr('avvisi attivi', 'active alerts')}
                </span>
              )}

              <span className="text-[11px] font-bold text-gray-500 truncate">
                {currentUser.name} {currentUser.lastName}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black italic tracking-tight text-gray-900 mt-1 truncate">
              {activePersonalPageMeta.title}
            </h1>
            <p className="text-xs text-gray-500 font-medium truncate">
              {activePersonalPageMeta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRequestChefBrowserPush}
            className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border transition-colors ${
              chefPushPermission === 'granted' && hasBackgroundPushToken
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : chefPushPermission === 'denied'
                  ? 'bg-gray-100 text-gray-500 border-gray-200'
                  : 'bg-amber-400 hover:bg-amber-300 text-black border-amber-500 shadow-sm'
            }`}
            title="Attiva notifiche push a schermo spento per aggiornamenti in tempo reale"
          >
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>
              {chefPushPermission === 'granted' && hasBackgroundPushToken
                ? tr('Push Attive', 'Push Enabled')
                : chefPushPermission === 'denied'
                  ? tr('Push Bloccate', 'Push Blocked')
                  : tr('Attiva Push', 'Enable Push')}
            </span>
          </button>

          {currentUser.role === 'chef' && (
            <button
              type="button"
              onClick={() => selectPersonalPage('chef-qr')}
              className="min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black uppercase tracking-wider text-[10px] flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>QR Code</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3.5 py-2 bg-gray-50 hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-gray-200 text-gray-700 rounded-2xl font-black uppercase tracking-wider text-[10px] flex items-center gap-1.5 transition-all active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{tr('Esci', 'Sign Out')}</span>
          </button>
        </div>
      </div>

      {/* Barra Stato Piano Cuoco SEMPRE VISIBILE su sfondo chiaro (solo Cuoco) */}
      {currentUser.role === 'chef' && chefTrialStatus && (
        <div
          className={`rounded-3xl px-5 py-3.5 border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
            chefTrialStatus.isClubActive
              ? 'bg-amber-50/70 border-amber-200'
              : chefTrialStatus.isTrialExhausted
                ? 'bg-red-50/70 border-red-200'
                : 'bg-emerald-50/60 border-emerald-200'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                  chefTrialStatus.isClubActive
                    ? 'bg-amber-400 text-black'
                    : chefTrialStatus.isTrialExhausted
                      ? 'bg-red-600 text-white'
                      : 'bg-emerald-600 text-white'
                }`}
              >
                <Crown className="w-4 h-4" />
              </div>
              <div className="text-left">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Il Tuo Piano Attuale
                </p>
                <p className="text-xs sm:text-sm font-black text-gray-900 leading-tight">
                  {chefTrialStatus.isClubActive
                    ? `MESA Club ${
                        currentUser.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                      } • Commissione ${normalizedClubSettings.clubCommissionPct}%`
                    : chefTrialStatus.isTrialExhausted
                      ? '1° Mese di Prova Concluso'
                      : `1° Mese di Prova Gratuita • ${normalizedClubSettings.trialCommissionPct}% Commissione`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              {chefTrialStatus.isClubActive ? (
                <>
                  <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 border border-amber-200">
                    Piatti illimitati ({chefTrialStatus.dishesSold} venduti)
                  </span>
                  {currentUser.subscriptionEndDate && (
                    <span className="px-2.5 py-1 rounded-xl bg-white text-gray-700 border border-gray-200">
                      Rinnovo / Scadenza: {formatSubscriptionEndDateIt(currentUser.subscriptionEndDate)}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span
                    className={`px-2.5 py-1 rounded-xl border ${
                      chefTrialStatus.dishesRemaining === 0
                        ? 'bg-red-100 text-red-800 border-red-200'
                        : 'bg-white text-emerald-900 border-emerald-200'
                    }`}
                  >
                    {chefTrialStatus.dishesRemaining} piatti rimanenti ({chefTrialStatus.dishesSold}/
                    {chefTrialStatus.maxDishesAllowed} venduti)
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-xl border ${
                      chefTrialStatus.daysRemaining === 0
                        ? 'bg-red-100 text-red-800 border-red-200'
                        : 'bg-white text-gray-700 border-gray-200'
                    }`}
                  >
                    {chefTrialStatus.daysRemaining > 0
                      ? `${chefTrialStatus.daysRemaining} giorni rimanenti`
                      : '30 giorni scaduti'}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectPersonalPage('mesa-club')}
            className={`min-h-[40px] px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest shrink-0 transition-all self-start lg:self-auto ${
              chefTrialStatus.isClubActive
                ? 'bg-white hover:bg-amber-400 text-amber-900 hover:text-black border border-amber-300'
                : 'bg-amber-400 hover:bg-amber-300 text-black shadow-sm'
            }`}
          >
            {chefTrialStatus.isClubActive ? 'Gestisci Piano →' : 'Passa a MESA Club →'}
          </button>
        </div>
      )}

      {/* Fascia Compatta Avvisi Push per Sezione (identica all'Area Admin, visibile solo se ci sono avvisi) */}
      {personalSectionAlerts.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-900 flex items-center gap-1 mr-1">
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            Avvisi:
          </span>
          {personalSectionAlerts.map((alert, idx) => (
            <button
              key={`${alert.label}-${idx}`}
              type="button"
              onClick={() => {
                if (alert.action) {
                  alert.action();
                } else if (alert.tab) {
                  selectPersonalPage(alert.tab);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all hover:scale-[1.02] ${
                alert.tone === 'red'
                  ? 'bg-red-600 text-white border-red-700'
                  : alert.tone === 'orange'
                    ? 'bg-orange-500 text-black border-orange-600'
                    : alert.tone === 'emerald'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-amber-400 text-black border-amber-500'
              }`}
            >
              {alert.label} →
            </button>
          ))}
        </div>
      )}

      {/* Live Sync Banner for Chef Approval / Onboarding */}
      {currentUser.role === 'chef' && !matchingChef && (
        <div
          className={`p-4 sm:p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left ${
            matchingApplication?.status === 'rejected'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            {matchingApplication?.status === 'rejected' ? (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-black text-xs uppercase tracking-wider">
                {matchingApplication?.status === 'rejected'
                  ? 'Candidatura Cuoco da Completare / Respinta'
                  : 'Profilo Cuoco in Attesa di Approvazione Admin'}
              </p>
              <p className="text-xs font-medium mt-0.5">
                {matchingApplication?.adminNotes
                  ? `Note Admin: ${matchingApplication.adminNotes}`
                  : "Il tuo account è già sincronizzato nell'Area Admin. Non appena l'Amministratore attiverà il tuo profilo, comparirai nel catalogo pubblico MESA."}
              </p>
            </div>
          </div>
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="min-h-[42px] px-4 py-2.5 bg-black hover:bg-orange-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{matchingApplication ? 'Completa / Aggiorna Candidatura' : 'Compila Candidatura & HACCP'}</span>
            </button>
          )}
        </div>
      )}

      {currentUser.role === 'client' && onOpenOnboarding && (
        <div
          className={`p-4 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left ${
            matchingApplication
              ? 'bg-orange-50 border-orange-200 text-orange-950'
              : 'bg-white border-gray-200 text-gray-900 shadow-sm'
          }`}
        >
          <div className="flex items-start gap-3">
            <ChefHat className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-xs uppercase tracking-wider">
                {matchingApplication
                  ? `Candidatura Diventa Chef (${matchingApplication.id}): ${
                      matchingApplication.status === 'approved'
                        ? 'Approvata'
                        : matchingApplication.status === 'rejected'
                          ? 'Respinta'
                          : 'In attesa di verifica Admin'
                    }`
                  : 'Vuoi cucinare su MESA?'}
              </p>
              <p className="text-xs text-gray-600 font-medium mt-0.5">
                {matchingApplication
                  ? "La tua richiesta è sincronizzata in tempo reale con l'Area Amministratore."
                  : 'Invia la tua candidatura da Cuoco indipendente con autodichiarazioni HACCP e il tuo primo piatto.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-black text-black hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-wider shrink-0 transition-colors"
          >
            {matchingApplication ? 'Apri Modulo Chef' : 'Diventa Chef MESA'}
          </button>
        </div>
      )}

      {feedbackMsg && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedbackMsg.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-[10px] font-black uppercase underline"
          >
            Chiudi
          </button>
        </div>
      )}

      {/* Navigazione Area Cliente / Area Cuoco a Sezioni Dedicate (identica allo stile Area Admin) */}
      <div ref={personalNavRef} className="scroll-mt-24 bg-white rounded-3xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-4">
        {currentUser.role === 'chef' ? (
          <>
            {/* Gruppo 1 Cuoco: Operativo Cucina */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
                {tr('Operativo Cucina', 'Kitchen Operations')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => selectPersonalPage('chef-orders')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'chef-orders'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>{tr('Gestione Ordini', 'Orders')} ({chefOrders.length})</span>
                  {pendingChefOrdersCount > 0 && (
                    <span className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded-full font-black animate-pulse">
                      {pendingChefOrdersCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('chef-menu')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'chef-menu'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <ChefHat className="w-4 h-4 shrink-0" />
                  <span>{tr('Il Mio Menu', 'My Menu')} ({chefDishesCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('kitchen')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'kitchen'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <ChefHat className="w-4 h-4 shrink-0" />
                  <span>{tr('La Mia Cucina', 'My Kitchen')}</span>
                  {matchingChef?.isPaused && (
                    <span className="px-2 py-0.5 text-[10px] bg-amber-400 text-black rounded-full font-black">
                      {tr('Pausa', 'Paused')}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('mesa-club')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'mesa-club'
                      ? 'bg-amber-400 text-black border-amber-500 shadow-md'
                      : 'bg-amber-50/70 text-amber-950 border-amber-200 hover:border-amber-400'
                  }`}
                >
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>MESA Club</span>
                  {isMesaClubActive(currentUser) ? (
                    <span className="px-2 py-0.5 text-[10px] bg-black text-amber-300 rounded-full font-black">
                      {normalizedClubSettings.clubCommissionPct}%
                    </span>
                  ) : chefTrialStatus?.isTrialExhausted ? (
                    <span className="px-2 py-0.5 text-[10px] bg-red-600 text-white rounded-full font-black animate-pulse">
                      Scaduta
                    </span>
                  ) : null}
                </button>
              </div>
            </div>

            {/* Gruppo 2 Cuoco: Profilo, Guadagni & Condivisione */}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
                Guadagni, Profilo &amp; Vetrina
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => selectPersonalPage('chef-wallet')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'chef-wallet'
                      ? 'bg-black text-white border-black shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>Guadagni &amp; Wallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('chef-reviews')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'chef-reviews'
                      ? 'bg-black text-white border-black shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>Recensioni</span>
                  {matchingChef && (
                    <span className="px-2 py-0.5 text-[10px] bg-amber-100 text-amber-800 rounded-full font-black">
                      ★ {getChefRatingSummary(matchingChef, reviews).average.toFixed(1)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('chef-qr')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'chef-qr'
                      ? 'bg-black text-white border-black shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>Condividi / QR Code</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('profile')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'profile'
                      ? 'bg-black text-white border-black shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>Info Personali</span>
                </button>

                <button
                  type="button"
                  onClick={() => selectPersonalPage('addresses')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'addresses'
                      ? 'bg-black text-white border-black shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-400'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>Indirizzi</span>
                  {currentUser.addresses.length > 0 && (
                    <span className="px-2 py-0.5 text-[10px] bg-emerald-100 text-emerald-800 rounded-full font-black">
                      {currentUser.addresses.length}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Navigazione Cliente pulita a pulsanti dedicati */
          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
              {tr('Le Tue Sezioni', 'Your Sections')}
            </p>
            <div className="flex flex-wrap gap-2">
              {currentUser.role === 'client' && (
                <button
                  type="button"
                  onClick={() => selectPersonalPage('orders')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'orders'
                      ? 'bg-orange-600 text-white border-orange-700 shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
                  }`}
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  <span>{tr('Storia Ordini', 'Order History')} ({clientOrders.length})</span>
                  {activeClientOrdersCount > 0 && (
                    <span className="px-2 py-0.5 text-[10px] bg-amber-400 text-black rounded-full font-black animate-pulse">
                      {activeClientOrdersCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => selectPersonalPage('addresses')}
                className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                  activeTab === 'addresses'
                    ? 'bg-orange-600 text-white border-orange-700 shadow-md'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
                }`}
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{tr('Indirizzi Verificati', 'Verified Addresses')}</span>
                {currentUser.addresses.length > 0 && (
                  <span className="px-2 py-0.5 text-[10px] bg-orange-100 text-orange-800 rounded-full font-black">
                    {currentUser.addresses.length}
                  </span>
                )}
              </button>

              {currentUser.role === 'client' && (
                <button
                  type="button"
                  onClick={() => selectPersonalPage('client-payments')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                    activeTab === 'client-payments'
                      ? 'bg-orange-600 text-white border-orange-700 shadow-md'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
                  }`}
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>{tr('Metodi di Pagamento', 'Payment Methods')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => selectPersonalPage('profile')}
                className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 border transition-all ${
                  activeTab === 'profile'
                    ? 'bg-black text-white border-black shadow-md'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-400'
                }`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{tr('Info Personali', 'Personal Info')}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Contenuti della Pagina Dedicata */}
      <div
        ref={personalSectionRef}
        className="scroll-mt-24 bg-white rounded-3xl p-5 sm:p-6 md:p-8 border border-gray-100 shadow-sm min-h-[400px]"
      >
        <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-gray-100">
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 truncate">
            {tr('Sezione attiva:', 'Active section:')} <strong className="text-gray-900">{activePersonalPageMeta.title}</strong>
          </span>
          <button
            type="button"
            onClick={scrollToPersonalMenu}
            className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-black uppercase tracking-wider shrink-0 transition-colors"
          >
            {tr('↑ Tutte le sezioni', '↑ All sections')}
          </button>
        </div>
        
        {/* TAB 1: INFO PERSONALI */}
        {activeTab === 'profile' && (
          <div className="space-y-8 animate-fade-in text-left">
          <form onSubmit={handleSaveProfile} className="space-y-8">
            <div>
              <h3 className={`text-xl sm:text-2xl font-black italic tracking-tight mb-2 ${
                isChefRole ? 'text-emerald-700' : 'text-orange-600'
              }`}>Modifica Profilo e Credenziali</h3>
              <p className="text-black text-sm leading-relaxed">Ottimizza le tue informazioni di anagrafica personali, la foto profilo e le credenziali di accesso. Modifica i dettagli e salva per aggiornarli su tutta la piattaforma.</p>
            </div>

            <ImagePickerBox
              variant="avatar"
              value={profileAvatar}
              onChange={setProfileAvatar}
              label="Foto Profilo"
              helperText="Carica una foto dal tuo dispositivo oppure incolla un link URL."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Nome</label>
                <input 
                  type="text" 
                  maxLength={TEXT_LIMITS.USER_NAME}
                  value={profileName}
                  onChange={(e) => setProfileName(sanitizeInputLive(e.target.value, TEXT_LIMITS.USER_NAME))}
                  className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                  placeholder="Nome..."
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Cognome</label>
                <input 
                  type="text" 
                  maxLength={TEXT_LIMITS.USER_NAME}
                  value={profileLastName}
                  onChange={(e) => setProfileLastName(sanitizeInputLive(e.target.value, TEXT_LIMITS.USER_NAME))}
                  className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                  placeholder="Cognome..."
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Email di Accesso (Unica)</label>
                <input 
                  type="email" 
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                  placeholder="Email..."
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Password di Accesso (opzionale)</label>
                <input 
                  type="password" 
                  value={profilePassword}
                  onChange={(e) => setProfilePassword(e.target.value)}
                  className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                  placeholder="Gestita tramite Firebase Auth"
                />
              </div>
            </div>

            <div className="bg-orange-50 border border-orange-100 p-6 rounded-3xl flex items-center gap-4">
              <ShieldCheck className="w-5 h-5 text-orange-600 shrink-0" />
              <div>
                <p className="text-xs font-black text-orange-850 uppercase tracking-widest mb-0.5">Stato & Sicurezza</p>
                <p className="text-[11px] text-gray-600 font-bold">Queste credenziali sono riservate ed uniche. Se sei anche un Cuoco Partner MESA, aggiornando qui si sincronizzeranno istantaneamente nell'accesso del tuo pannello partner.</p>
              </div>
            </div>

            <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-gray-100 pt-3.5 pb-2 -mx-6 px-6 md:mx-0 md:px-0">
              <button 
                type="submit" 
                className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 bg-black text-white hover:bg-orange-600 font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" strokeWidth={3} /> Salva Dati Profilo
              </button>
            </div>
          </form>

          {currentUser.role !== 'admin' && onDeleteOwnProfile && (
            <div className="pt-8 border-t border-gray-100">
              <div className="p-5 sm:p-6 rounded-3xl bg-red-50/60 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-black uppercase tracking-widest text-red-700">
                    Eliminazione Account
                  </p>
                  <p className="text-sm font-bold text-gray-900">
                    Vuoi chiudere definitivamente il tuo profilo MESA?
                  </p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {currentUser.role === 'chef'
                      ? 'Rimuoverà account, indirizzi, vetrina pubblica e piatti. Puoi procedere solo se non hai ordini ancora attivi.'
                      : 'Rimuoverà account, credenziali e indirizzi salvati. Puoi procedere solo se non hai ordini ancora attivi.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteProfileError(null);
                    setIsDeleteProfileOpen(true);
                  }}
                  className="px-5 py-3 bg-white hover:bg-red-600 text-red-600 hover:text-white border-2 border-red-200 hover:border-red-600 rounded-2xl font-black uppercase tracking-wider text-xs transition-all active:scale-95 flex items-center justify-center gap-2 shrink-0"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Elimina profilo</span>
                </button>
              </div>
            </div>
          )}
          </div>
        )}

        {/* TAB 2: GESTIONE INDIRIZZI VERIFICATI */}
        {activeTab === 'addresses' && (
          <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-black italic tracking-tight mb-2 text-orange-600">I Miei Indirizzi</h3>
                <p className="text-black text-sm leading-relaxed">
                  {currentUser.role === 'chef' 
                    ? 'Indica l\'indirizzo della cucina di casa in cui prepari i tuoi capolavori.' 
                    : 'Aggiungi o rimuovi gli indirizzi per la consegna a domicilio dei tuoi ordini casalinghi.'}
                </p>
              </div>
              <div className="bg-orange-50 border border-orange-100 text-orange-800 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest self-start md:self-auto flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-600" />
                Tutti gli indirizzi richiedono convalida dell'Admin
              </div>
            </div>

            {addressActionMsg && (
              <div className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
                addressActionMsg.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{addressActionMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAddressActionMsg(null)}
                  className="text-[10px] font-black uppercase underline shrink-0"
                >
                  Chiudi
                </button>
              </div>
            )}

            {/* List of Addresses */}
            {currentUser.addresses.length === 0 ? (
              <div className="py-12 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3 shrink-0" />
                <p className="font-bold text-gray-400 text-sm">Nessun indirizzo registrato al momento.</p>
                <p className="text-xs text-gray-500 mt-1">Aggiungine uno qui sotto per abilitare gli ordini su MESA.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                {currentUser.addresses.map((address) => {
                  const isConfirming = confirmDeleteAddressId === address.id;
                  const formatted = `${address.street}, ${address.city}, ${address.zip}`.trim();
                  const isActiveSelected = Boolean(activeAddress && activeAddress.trim() === formatted);
                  return (
                  <div key={address.id} className="bg-white border border-gray-100 hover:border-orange-500/20 rounded-3xl p-5 sm:p-6 shadow-sm relative transition-all flex flex-col justify-between gap-3">
                    
                    <button 
                      type="button"
                      onClick={() => handleRequestDeleteAddress(address)}
                      className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shrink-0"
                      title="Elimina Indirizzo"
                      aria-label={`Elimina indirizzo ${address.street}`}
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                    </button>

                    <div className="flex items-start gap-3.5 pr-10">
                      <div className={`p-3 rounded-2xl shrink-0 ${address.isVerified ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700 animate-pulse'}`}>
                        <MapPin className="w-5 h-5 shrink-0" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-gray-950 text-base break-words">{address.street}</p>
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-0.5">{address.city}, {address.zip}</p>
                        
                        <div className="flex flex-wrap items-center gap-1.5 mt-3">
                          {address.isVerified ? (
                            <div className="inline-flex items-center gap-1.5 text-[10px] font-black text-green-700 uppercase tracking-widest bg-green-50 px-2.5 py-1 rounded-full border border-green-200">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>Indirizzo Verificato</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 text-[10px] font-black text-amber-700 uppercase tracking-widest bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              <span>In attesa di convalida Admin</span>
                            </div>
                          )}
                          {isActiveSelected && (
                            <span className="inline-flex items-center px-2 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-[9px] font-black uppercase tracking-wider">
                              Attivo
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="mt-1 pt-3 border-t border-red-100 bg-red-50/70 -mx-1 px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 animate-fade-in">
                        <span className="text-xs font-black text-red-900">Eliminare questo indirizzo?</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAddressId(null)}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[10px] font-black uppercase tracking-wider transition-colors"
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAddress(address.id)}
                            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-wider shadow-sm transition-colors"
                          >
                            Elimina
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}

            {/* Add Address Form */}
            <div className="border-t border-gray-100 pt-8">
              <h4 className="text-lg font-black italic mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-orange-600" /> Aggiungi Nuovo Indirizzo
              </h4>

              <form onSubmit={handleAddAddress} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Via e Numero Civico</label>
                    <input 
                      type="text" 
                      maxLength={TEXT_LIMITS.ADDRESS_STREET}
                      placeholder="es. Via dei Prati, 12"
                      value={street}
                      onChange={(e) => setStreet(sanitizeInputLive(e.target.value, TEXT_LIMITS.ADDRESS_STREET))}
                      className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">CAP</label>
                    <input 
                      type="text" 
                      placeholder="es. 33170"
                      value={zip}
                      onChange={(e) => setZip(e.target.value.replace(/[^0-9]/g, '').slice(0, TEXT_LIMITS.ADDRESS_ZIP))}
                      className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                      maxLength={TEXT_LIMITS.ADDRESS_ZIP}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Città</label>
                  <input 
                    type="text" 
                    maxLength={TEXT_LIMITS.ADDRESS_CITY}
                    placeholder="es. Pordenone (PN)"
                    value={city}
                    onChange={(e) => setCity(sanitizeInputLive(e.target.value, TEXT_LIMITS.ADDRESS_CITY))}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    required
                  />
                </div>

                {addressError && (
                  <p className="text-red-500 text-xs font-bold uppercase tracking-widest">{addressError}</p>
                )}

                <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-gray-100 pt-3.5 pb-2 -mx-6 px-6 md:mx-0 md:px-0">
                  <button 
                    type="submit" 
                    className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 bg-black text-white hover:bg-orange-600 font-black uppercase tracking-widest text-xs rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" /> Registra Indirizzo per Verifica
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: STORIA ORDINI (FOR CLIENTS) */}
        {activeTab === 'orders' && currentUser.role === 'client' && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">Storia dei tuoi Ordini</h3>
                <p className="text-black text-sm mt-1 leading-relaxed">Ecco gli ordini che hai prenotato dai nostri cuochi locali MESA.</p>
              </div>
              {onDeleteConcludedOrders && concludedUserOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderDeleteError(null);
                    setOrderDeleteConfirm({ mode: 'bulk' });
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shrink-0 self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Pulisci ordini conclusi ({concludedUserOrders.length})</span>
                </button>
              )}
            </div>
            
            {userOrders.length === 0 ? (
              <div className="py-12 bg-gray-50 rounded-3xl text-center border-2 border-dashed border-gray-200">
                <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="font-bold text-gray-400 text-sm">Non hai ancora effettuato ordini.</p>
                <p className="text-xs text-gray-500 mt-1">Esplora la Home e scopri i piatti speciali preparati oggi.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {userOrders.map((order) => {
                  const concluded = isConcludedOrder(order);
                  return (
                    <div 
                      key={order.id} 
                      onClick={() => {
                        onSelectOrder(order);
                        onNavigate(ViewState.ORDERS);
                      }}
                      className="p-6 bg-white border border-gray-100 hover:border-orange-500/20 rounded-[2rem] shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row justify-between sm:items-center gap-4 group"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Codice: #{order.id}</span>
                          <span className="text-xs font-black text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">{order.deliveryMode === 'delivery' ? 'Consegna' : 'Ritiro'}</span>
                          {(() => {
                            const pay = getOrderPaymentInfo(order);
                            return (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${pay.badgeClass}`}>
                                {pay.isPaidOnline ? <CreditCard className="w-3 h-3 shrink-0" /> : <Banknote className="w-3 h-3 shrink-0" />}
                                <span>{pay.shortLabel}</span>
                              </span>
                            );
                          })()}
                        </div>
                        <h4 className="font-bold text-xl text-gray-900 mt-1 group-hover:text-orange-600 transition-colors uppercase italic">{order.chefName}</h4>
                        <p className="text-xs text-gray-500 mt-0.5">{order.items.length} piatti ordinati • € {order.total.toFixed(2)}</p>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-auto">
                        <div className="text-right hidden sm:block">
                          <p className="text-[10px] text-gray-400 font-bold">Stato Attuale</p>
                          <p className="text-xs font-black text-gray-900 tracking-wider uppercase">{ORDER_STATUS_LABELS[order.status] || order.status}</p>
                        </div>
                        <span className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                          order.status === 'COMPLETED' || order.status === 'CONFIRMED' || order.status === 'PLACED'
                            ? 'bg-green-50 text-green-700 border-green-200' 
                            : order.status === 'REJECTED' || order.status === 'CANCELLED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : order.status === 'PENDING_CONFIRMATION'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-orange-50 text-orange-700 border-orange-200 animate-pulse'
                        }`}>
                          {ORDER_STATUS_LABELS[order.status] || order.status}
                        </span>
                        {currentUser.role === 'client' && onReorderOrder && order.items.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onReorderOrder(order);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-black text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors shrink-0"
                            title="Aggiungi nuovamente questi piatti al carrello"
                          >
                            <RotateCcw className="w-3 h-3 shrink-0" />
                            <span>Riordina</span>
                          </button>
                        )}
                        {currentUser.role === 'client' && order.status === 'COMPLETED' && (() => {
                          const existingReview = reviews.find(r => r.orderId === order.id);
                          const eligible = isOrderEligibleForReview(order, reviews) && Boolean(onRateOrder);
                          if (eligible) {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRateOrder?.(order);
                                }}
                                className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
                              >
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span>Valuta ordine</span>
                              </button>
                            );
                          }
                          if (order.hasReview || order.isReviewed || existingReview) {
                            const score = existingReview?.ratingOverall ?? order.reviewRating ?? 5;
                            return (
                              <span
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black shrink-0"
                              >
                                ★ {score.toFixed(1)}
                              </span>
                            );
                          }
                          return null;
                        })()}
                        {canClientCancelOrder(order) && onCancelOrder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onCancelOrder(order.id);
                            }}
                            className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[10px] font-black uppercase tracking-widest flex items-center gap-1 transition-all shrink-0"
                          >
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Annulla</span>
                          </button>
                        )}
                        {concluded && onDeleteOrder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOrderDeleteError(null);
                              setOrderDeleteConfirm({ mode: 'single', order });
                            }}
                            title="Elimina ordine concluso"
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
            )}
          </div>
        )}

        {/* TAB CLIENT PAYMENTS */}
        {activeTab === 'client-payments' && currentUser.role === 'client' && (
          <div className="space-y-6 animate-fade-in relative text-left">
            <h3 className="text-xl sm:text-2xl font-black italic tracking-tight mb-2 text-orange-600">Modalità di Pagamento</h3>
            <p className="text-black text-sm mb-4 leading-relaxed">
              Al momento della conferma dell&apos;ordine puoi scegliere tra le modalità abilitate sulla piattaforma MESA:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {paymentSettings.directPaymentEnabled && (
                <div className="bg-orange-50/80 rounded-3xl p-6 border border-orange-200 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                    <Banknote className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-black text-gray-900 text-base">Pagamento diretto al ritiro o alla consegna</h4>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Attivo
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                      Saldi l&apos;importo direttamente allo chef al ritiro in sede oppure alla consegna a domicilio.
                    </p>
                  </div>
                </div>
              )}

              {paymentSettings.stripeEnabled ? (
                <div className="bg-indigo-50/70 rounded-3xl p-6 border border-indigo-200 flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-black text-gray-900 text-base">Pagamento Elettronico Stripe</h4>
                      {paymentSettings.stripeMode === 'test' && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300">
                          Modalità Test
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                      Paga online in sicurezza con Carta di credito/debito, Apple Pay o Google Pay su pagina protetta Stripe Checkout.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 rounded-3xl p-6 border border-dashed border-gray-300 flex items-start gap-4 opacity-85">
                  <div className="w-12 h-12 rounded-2xl bg-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-black text-gray-700 text-base">Pagamento Online (Carta / Apple Pay / Google Pay)</h4>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-gray-200 text-gray-700">
                        In standby
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                      Il pagamento elettronico online è momentaneamente in standby e verrà attivato prossimamente.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: KITCHEN MANAGE (FOR CHEFS) */}
        {activeTab === 'kitchen' && currentUser.role === 'chef' && (() => {
          const uploadedDocsCount =
            (matchingChef?.documents?.length || 0) + (matchingApplication?.documents?.length || 0);
          const isChefApproved = Boolean(matchingChef && matchingChef.verificationStatus === 'approved');
          return (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h3 className="text-xl sm:text-2xl font-black italic tracking-tight mb-2 text-emerald-700">Pannello Direzionale Cuoco</h3>
              <p className="text-black text-sm leading-relaxed">Gestisci le informazioni sul tuo profilo pubblico di Chef partner MESA, visualizza recensioni o modifica le tue impostazioni casalinghe.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6">
              <div className={`p-6 rounded-3xl border flex items-center gap-4 ${
                isChefApproved && uploadedDocsCount > 0
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}>
                <div className={`p-3 rounded-2xl ${
                  isChefApproved && uploadedDocsCount > 0
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                }`}>
                  {isChefApproved && uploadedDocsCount > 0 ? (
                    <ShieldCheck className="w-6 h-6 shrink-0" />
                  ) : (
                    <Clock className="w-6 h-6 shrink-0" />
                  )}
                </div>
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-widest ${
                    isChefApproved && uploadedDocsCount > 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}>Documenti & HACCP</p>
                  <p className="font-bold text-gray-900">
                    {isChefApproved && uploadedDocsCount > 0
                      ? 'Documentazione Verificata'
                      : uploadedDocsCount > 0
                        ? `${uploadedDocsCount} doc. in verifica Admin`
                        : 'Documenti non ancora caricati'}
                  </p>
                </div>
              </div>

              <div className={`p-6 rounded-3xl border flex items-center gap-4 ${
                isChefApproved
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}>
                <div className={`p-3 rounded-2xl ${
                  isChefApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                }`}>
                  <Globe className="w-6 h-6 shrink-0" />
                </div>
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-widest ${
                    isChefApproved ? 'text-emerald-700' : 'text-amber-700'
                  }`}>Vetrina Condivisa</p>
                  <p className="font-bold text-gray-900">
                    {isChefApproved ? 'Vetrina Pubblica Attiva' : 'In Attesa di Approvazione'}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveChefSettings} className="space-y-6 border-t border-gray-100 pt-8 text-left">
              <h4 className="text-sm font-black text-gray-800 uppercase tracking-wider mb-2 italic">1. Dati Pubblici dello Chef</h4>
              <ImagePickerBox
                variant="avatar"
                value={chefAvatar}
                onChange={setChefAvatar}
                fallbackImage={matchingChef?.avatar}
                label="Foto Profilo Pubblica dello Chef"
                helperText="Questa foto appare sulla tua scheda cuoco nel catalogo pubblico MESA."
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Nome d'Arte o Nome Cuoco</label>
                  <input 
                    type="text" 
                    value={chefName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const capitalized = val.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                      setChefName(capitalized);
                    }}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    placeholder="es. Nonna Maria"
                    required
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Bandiera</label>
                    <div className="flex items-center gap-2 p-3 border border-gray-100 rounded-2xl bg-gray-50 focus-within:ring-2 focus-within:ring-orange-500">
                      <CountryFlag flag={chefNationality} title={chefCountryName} size="sm" />
                      <input 
                        type="text" 
                        value={chefNationality}
                        onChange={(e) => setChefNationality(e.target.value)}
                        className="w-full bg-transparent outline-none text-sm font-bold text-center"
                        placeholder="es. 🇮🇹"
                        required
                      />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Paese di Origine</label>
                    <input 
                      type="text" 
                      value={chefCountryName}
                      onChange={(e) => setChefCountryName(e.target.value)}
                      className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                      placeholder="es. Italia"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Numero Contatto Telefonico (WhatsApp)</label>
                  <input 
                    type="text" 
                    value={chefPhone}
                    onChange={(e) => setChefPhone(e.target.value)}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold font-mono"
                    placeholder="es. +39 340 1234567"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest">
                      Sede Cucina — Provincia di Pordenone (PN)
                    </label>
                    <span className="text-[9px] font-black uppercase bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">
                      Solo PN
                    </span>
                  </div>
                  <select
                    value={findPordenoneComune(chefLocation)?.name || ''}
                    onChange={(e) => {
                      const chosen = PORDENONE_COMUNI.find(c => c.name === e.target.value);
                      if (chosen) {
                        setChefLocation(`${chosen.name} (PN), Centro`);
                      }
                    }}
                    className="w-full p-3 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none bg-gray-50 text-xs font-bold text-gray-900"
                  >
                    <option value="">-- Seleziona Comune (Provincia di Pordenone) --</option>
                    {PORDENONE_COMUNI.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.name} (PN) • CAP {c.zip}
                      </option>
                    ))}
                  </select>
                  <input 
                    type="text" 
                    value={chefLocation}
                    onChange={(e) => setChefLocation(e.target.value)}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    placeholder="es. Pordenone (PN), Centro"
                    required
                  />
                </div>
              </div>

              <h4 className="text-sm font-black text-gray-800 uppercase tracking-wider mt-6 mb-2 italic">2. Credenziali di Accesso e Sicurezza</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Email di Accesso (Unica)</label>
                  <input 
                    type="email" 
                    value={chefEmail}
                    onChange={(e) => setChefEmail(e.target.value)}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    placeholder="Email..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Password di Accesso (opzionale)</label>
                  <input 
                    type="password" 
                    value={chefPassword}
                    onChange={(e) => setChefPassword(e.target.value)}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    placeholder="Gestita tramite Firebase Auth"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                  Email Notifiche Nuovi Ordini
                </label>
                <input
                  type="email"
                  value={chefNotificationEmail}
                  onChange={(e) => setChefNotificationEmail(e.target.value)}
                  className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                  placeholder="Email per ricevere gli avvisi automatici dei nuovi ordini"
                />
                <p className="text-[11px] font-semibold text-emerald-700 mt-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Email attiva su: {(chefNotificationEmail || chefEmail || currentUser.email).trim()}</span>
                </p>
              </div>

              <h4 className="text-sm font-black text-gray-800 uppercase tracking-wider mt-6 mb-2 italic">3. Informazioni Culinarie</h4>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Specialità Culinarie (separate da virgola)</label>
                  <input 
                    type="text" 
                    value={chefSpecialties}
                    onChange={(e) => setChefSpecialties(e.target.value)}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Bio dello Chef (storia della tua cucina)</label>
                  <textarea 
                    value={chefBio}
                    onChange={(e) => setChefBio(e.target.value)}
                    rows={4}
                    className="w-full p-4 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none transition-all bg-gray-50 text-sm font-bold resize-none"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input 
                  type="checkbox" 
                  id="haccp" 
                  checked={haccpStatus}
                  onChange={(e) => setHaccpStatus(e.target.checked)}
                  className="w-5 h-5 accent-orange-600 rounded cursor-pointer"
                />
                <label htmlFor="haccp" className="text-xs uppercase font-black text-gray-600 cursor-pointer select-none">
                  Cucina aperta per ricevere ordini oggi {haccpStatus ? '(Attiva)' : '(In pausa)'}
                </label>
              </div>

              <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-0 z-20 bg-white/95 backdrop-blur-md border-t border-gray-100 pt-3.5 pb-2 -mx-6 px-6 md:mx-0 md:px-0">
                <button 
                  type="submit" 
                  className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 bg-black text-white hover:bg-orange-600 font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" strokeWidth={3} /> Salva Configurazione Cucina
                </button>
              </div>
            </form>

            {/* Sezione Esempio Singolo Richiudibile (Spunto per Registrazione) */}
            {(() => {
              const otherChefs = chefs.filter(c => c.id !== matchingChef?.id);
              const pickedChef =
                otherChefs.find(c => c.verificationStatus === 'approved') || otherChefs[0];
              const sampleChef = pickedChef || {
                id: 'sample-chef',
                name: 'Cucina Nonna Giulia',
                nationality: '🇮🇹',
                countryName: 'Italia',
                continent: 'Europa' as const,
                specialties: ['Pasta fresca fatta a mano', 'Ragù tradizionale', 'Tiramisù'],
                bio: 'Piatti casalinghi preparati al momento con ingredienti locali selezionati e ricette di famiglia.',
                location: 'Pordenone (PN), Centro',
                phone: '+393475552026',
              };
              const samplePhone = sampleChef.phone || defaultNumbers[sampleChef.id] || '+393475552026';

              return (
                <div className="border-t border-gray-100 pt-6 mt-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <ChefHat className="w-4 h-4 shrink-0" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-black tracking-tight text-gray-900">
                          Modello di Spunto per la Registrazione
                        </h4>
                        <p className="text-[11px] font-medium text-gray-500">
                          Un esempio rapido già pronto da copiare o caricare nel tuo profilo.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowChefTemplateExample(prev => !prev)}
                      aria-expanded={showChefTemplateExample}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider transition-colors shrink-0"
                    >
                      <span>{showChefTemplateExample ? 'Nascondi esempio' : 'Mostra esempio'}</span>
                      {showChefTemplateExample ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </div>

                  {showChefTemplateExample && (
                    <div className="mt-4 bg-gray-50 border border-gray-200 rounded-2xl p-4 sm:p-5 text-left space-y-3 animate-fade-in">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CountryFlag flag={sampleChef.nationality} title={sampleChef.countryName} size="sm" />
                          <p className="text-xs sm:text-sm font-black text-gray-900 truncate">{sampleChef.name}</p>
                        </div>
                        <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                          {sampleChef.continent}
                        </span>
                      </div>

                      <p className="text-xs text-gray-600 italic line-clamp-2">"{sampleChef.bio}"</p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-gray-600">
                        <p className="truncate"><strong className="text-gray-800">Specialità:</strong> {sampleChef.specialties.join(', ')}</p>
                        <p className="truncate"><strong className="text-gray-800">Indirizzo:</strong> {sampleChef.location}</p>
                        <p className="truncate"><strong className="text-gray-800">Telefono:</strong> {samplePhone}</p>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200/70">
                        <button
                          type="button"
                          onClick={() => {
                            setChefSpecialties(sanitizeText(sampleChef.specialties.join(', '), 200));
                            setChefBio(sanitizeText(sampleChef.bio, TEXT_LIMITS.CHEF_BIO));
                            setChefLocation(sanitizeText(sampleChef.location, TEXT_LIMITS.ADDRESS_STREET));
                            setChefPhone(sanitizeText(samplePhone, TEXT_LIMITS.PHONE));
                            setFeedbackMsg({ type: 'success', text: 'Modello di spunto caricato! Modifica i campi e salva la configurazione.' });
                          }}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-colors inline-flex items-center gap-1.5 shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>Carica Base</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const templateText = `Nome d'Arte: ${sampleChef.name}\nSpecialità: ${sampleChef.specialties.join(', ')}\nBio: ${sampleChef.bio}\nIndirizzo: ${sampleChef.location}\nTelefono: ${samplePhone}`;
                            navigator.clipboard?.writeText(templateText).catch(() => {});
                            setFeedbackMsg({ type: 'success', text: `Dati modello di ${sampleChef.name} copiati negli appunti.` });
                          }}
                          className="px-3.5 py-2 bg-white text-gray-700 border border-gray-200 hover:bg-gray-100 text-[10px] font-black uppercase tracking-wider rounded-xl transition-colors inline-flex items-center gap-1.5 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Copia Spunto</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
          );
        })()}

        {/* TAB 5: CHEF ORDERS */}
        {activeTab === 'chef-orders' && currentUser.role === 'chef' && (
          <div className="space-y-6 animate-fade-in relative text-left">
            <div className="flex flex-col gap-3.5">
              <div>
                <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-emerald-700">
                  Ordini in Arrivo {matchingChef ? `— ${matchingChef.name}` : ''}
                </h3>
                <p className="text-black text-sm mt-1 leading-relaxed">
                  Conferma o rifiuta le prenotazioni ricevute in tempo reale. Lo stato si aggiorna subito anche per il cliente e nell'Area Admin.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {matchingChef && isRealApprovedChef(matchingChef) && onToggleChefPause && (
                  <button
                    type="button"
                    disabled={togglingKitchenPause}
                    onClick={async () => {
                      setTogglingKitchenPause(true);
                      await onToggleChefPause(matchingChef.id, !matchingChef.isPaused);
                      setTogglingKitchenPause(false);
                    }}
                    className={`px-3.5 py-2 rounded-2xl border text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shrink-0 ${
                      matchingChef.isPaused
                        ? 'bg-amber-100 border-amber-300 text-amber-900 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white'
                        : 'bg-emerald-600 border-emerald-600 text-white hover:bg-amber-500 hover:border-amber-500 hover:text-black'
                    }`}
                    title={matchingChef.isPaused ? 'La tua cucina è in pausa: tocca per riaprire gli ordini' : 'La tua cucina è aperta: tocca per metterla temporaneamente in pausa'}
                  >
                    <span>
                      {togglingKitchenPause
                        ? 'Aggiornamento...'
                        : matchingChef.isPaused
                          ? '⏸ Cucina in Pausa · Riapri'
                          : '● Cucina Aperta · Metti in pausa'}
                    </span>
                  </button>
                )}
                {onToggleSoundAlerts && (
                  <button
                    type="button"
                    onClick={onToggleSoundAlerts}
                    className={`px-3.5 py-2 rounded-2xl border text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shrink-0 ${
                      soundAlertsEnabled
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200'
                    }`}
                    title="Attiva o disattiva il segnale acustico per i nuovi ordini"
                  >
                    {soundAlertsEnabled ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
                    <span>{soundAlertsEnabled ? 'Suono Attivo' : 'Suono Disattivo'}</span>
                  </button>
                )}
                {chefPushPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={handleRequestChefBrowserPush}
                    className={`px-3.5 py-2 rounded-2xl border text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shrink-0 ${
                      chefPushPermission === 'granted'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : chefPushPermission === 'denied'
                          ? 'bg-gray-100 border-gray-200 text-gray-500'
                          : 'bg-amber-400 border-amber-500 text-black hover:bg-amber-300 shadow-sm'
                    }`}
                    title="Attiva le notifiche push del browser per i nuovi ordini"
                  >
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {chefPushPermission === 'granted'
                        ? 'Push Attive'
                        : chefPushPermission === 'denied'
                          ? 'Push Bloccate'
                          : 'Attiva Notifiche Push'}
                    </span>
                  </button>
                )}
                {onTestSound && (
                  <button
                    type="button"
                    onClick={() => void onTestSound()}
                    className="px-3.5 py-2 rounded-2xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shrink-0"
                    title="Riproduci ora il campanello per verificare il volume del telefono"
                  >
                    <BellRing className="w-3.5 h-3.5 shrink-0" />
                    <span>Testa Suono</span>
                  </button>
                )}
                {onToggleWakeLock && (
                  <button
                    type="button"
                    onClick={() => void onToggleWakeLock()}
                    className={`px-3.5 py-2 rounded-2xl border text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all shrink-0 ${
                      wakeLockEnabled
                        ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                    title={wakeLockSupported ? 'Mantieni lo schermo acceso durante il turno in cucina' : 'Schermo sempre acceso (fallback browser se non supportato)'}
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {wakeLockEnabled
                        ? wakeLockActive
                          ? 'Schermo acceso: ON'
                          : 'Turno attivo'
                        : 'Turno attivo / Schermo acceso'}
                    </span>
                  </button>
                )}
                <span className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-widest">
                  In attesa: {pendingChefOrdersCount}
                </span>
                <span className="px-3.5 py-2 rounded-2xl bg-gray-100 border border-gray-200 text-gray-800 text-[10px] font-black uppercase tracking-widest">
                  Totali: {chefOrders.length}
                </span>
                {onDeleteConcludedOrders && concludedUserOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderDeleteError(null);
                      setOrderDeleteConfirm({ mode: 'bulk' });
                    }}
                    className="px-3.5 py-2 rounded-2xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Pulisci ordini conclusi ({concludedUserOrders.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Stato servizio notifiche email & audio cuoco */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex items-start sm:items-center gap-2 min-w-0 max-w-full">
                <Mail className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span className="font-bold text-emerald-950 break-all sm:break-words">
                  Email attiva su: {(chefNotificationEmail || chefEmail || currentUser.email).trim()}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 text-[10px] font-black uppercase tracking-wider">
                <span className={`px-2.5 py-1 rounded-full border ${
                  soundAlertsEnabled && !audioAutoplayBlocked
                    ? 'bg-white text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  {soundAlertsEnabled
                    ? audioAutoplayBlocked
                      ? 'Audio da sbloccare'
                      : 'Servizio Audio Attivo'
                    : 'Audio Silenziato'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('kitchen')}
                  className="text-emerald-700 hover:underline font-black"
                >
                  Cambia email
                </button>
              </div>
            </div>

            {pendingChefOrdersCount > 0 && (
              <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-xl border-2 border-orange-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-black/20 flex items-center justify-center shrink-0">
                    <BellRing className="w-6 h-6 text-white animate-bounce" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-orange-100">
                      Sincronizzazione Firestore Live
                    </p>
                    <p className="text-sm sm:text-base font-black">
                      {pendingChefOrdersCount === 1
                        ? 'Hai 1 nuovo ordine in attesa di conferma!'
                        : `Hai ${pendingChefOrdersCount} nuovi ordini in attesa di conferma!`}
                    </p>
                  </div>
                </div>
                {soundAlertsEnabled && audioAutoplayBlocked && onUnlockAudio && (
                  <button
                    type="button"
                    onClick={() => void onUnlockAudio()}
                    className="px-4 py-2.5 bg-black hover:bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shrink-0 shadow-md"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Attiva Audio / Servizio</span>
                  </button>
                )}
              </div>
            )}

            {pendingChefOrdersCount === 0 && soundAlertsEnabled && audioAutoplayBlocked && onUnlockAudio && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-amber-900">
                  Il browser richiede un clic per attivare gli avvisi sonori automatici dei nuovi ordini.
                </p>
                <button
                  type="button"
                  onClick={() => void onUnlockAudio()}
                  className="px-3.5 py-2 bg-amber-900 hover:bg-black text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Attiva Audio / Servizio</span>
                </button>
              </div>
            )}

            {chefOrders.length === 0 ? (
              <div className="py-12 bg-gray-50 rounded-3xl text-center border-2 border-dashed border-gray-200">
                <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="font-bold text-gray-400 text-sm">Nessun ordine ricevuto al momento.</p>
                <p className="text-xs text-gray-500 mt-1">Quando un cliente prenota un tuo piatto apparirà qui in tempo reale.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {chefOrders.map((order) => {
                  const firstItem = order.items[0];
                  const statusLabel = ORDER_STATUS_LABELS[order.status] || order.status;
                  const isBusy = updatingOrderId === order.id;
                  const isConfirmed = order.status === 'CONFIRMED' || order.status === 'PLACED';

                  return (
                    <div
                      key={order.id}
                      className={`p-6 bg-white border-2 rounded-[2rem] shadow-sm transition-all space-y-4 ${
                        order.status === 'PENDING_CONFIRMATION'
                          ? 'border-amber-300 bg-amber-50/20'
                          : order.status === 'REJECTED' || order.status === 'CANCELLED'
                            ? 'border-red-200 bg-red-50/15'
                            : isConfirmed || order.status === 'COMPLETED'
                              ? 'border-green-200'
                              : 'border-gray-100'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {order.status === 'PENDING_CONFIRMATION' && (
                              <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-black uppercase tracking-widest animate-pulse">
                                Nuovo
                              </span>
                            )}
                            <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest font-mono">
                              {formatOrderCode(order.id)}
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {order.deliveryMode === 'delivery' ? 'Consegna a domicilio' : 'Ritiro in sede'}
                            </span>
                            {(() => {
                              const pay = getOrderPaymentInfo(order);
                              return (
                                <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${pay.badgeClass}`}>
                                  {pay.isPaidOnline ? <CreditCard className="w-3 h-3 shrink-0" /> : <Banknote className="w-3 h-3 shrink-0" />}
                                  <span>{pay.shortLabel}</span>
                                </span>
                              );
                            })()}
                            {order.customerName && (
                              <span className="text-[10px] font-bold text-gray-700">
                                Cliente: <strong>{order.customerName}</strong>
                              </span>
                            )}
                          </div>

                          <div className="space-y-1 pt-1">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="text-sm font-black text-gray-900">
                                {item.name} <span className="text-orange-600">x{item.quantity}</span>
                                <span className="text-xs font-mono text-gray-500 ml-2">€ {(item.price * item.quantity).toFixed(2)}</span>
                                {item.preferences?.notes && (
                                  <p className="text-xs font-medium text-black/75 mt-0.5">Note: "{item.preferences.notes}"</p>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-black pt-1">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-orange-600" />
                              {firstItem?.scheduledDate ? `${firstItem.scheduledDate} ore ${firstItem.scheduledTime}` : order.estimatedTime}
                            </span>
                            <span className="font-mono font-black text-orange-600">
                              Totale: € {order.total.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-start sm:items-end gap-3 shrink-0">
                          <span className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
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

                          {order.status === 'PENDING_CONFIRMATION' && onUpdateOrderStatus && (
                            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleChefStatusChange(order.id, 'CONFIRMED')}
                                className="min-h-[44px] px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                <span>Conferma</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleChefStatusChange(order.id, 'REJECTED')}
                                className="min-h-[44px] px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Rifiuta</span>
                              </button>
                            </div>
                          )}

                          {isConfirmed && onUpdateOrderStatus && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChefStatusChange(order.id, 'PREPARING')}
                              className="px-4 py-2 bg-orange-600 hover:bg-black text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                              Passa In Cucina
                            </button>
                          )}

                          {order.status === 'PREPARING' && onUpdateOrderStatus && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChefStatusChange(order.id, 'READY')}
                              className="px-4 py-2 bg-orange-600 hover:bg-black text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                              Segna Pronto
                            </button>
                          )}

                          {order.status === 'READY' && onUpdateOrderStatus && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChefStatusChange(order.id, order.deliveryMode === 'delivery' ? 'DELIVERING' : 'COMPLETED')}
                              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                              {order.deliveryMode === 'delivery' ? 'Avvia Consegna' : 'Segna Completato'}
                            </button>
                          )}

                          {order.status === 'DELIVERING' && onUpdateOrderStatus && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChefStatusChange(order.id, 'COMPLETED')}
                              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                              Segna Consegnato
                            </button>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectOrder(order);
                                onNavigate(ViewState.ORDERS);
                              }}
                              className="px-3.5 py-1.5 bg-gray-100 hover:bg-black hover:text-white text-gray-700 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Apri Timeline & Chat
                            </button>
                            {isConcludedOrder(order) && onDeleteOrder && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOrderDeleteError(null);
                                  setOrderDeleteConfirm({ mode: 'single', order });
                                }}
                                title="Elimina ordine concluso"
                                aria-label={`Elimina ordine ${formatOrderCode(order.id)}`}
                                className="px-3 py-1.5 bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1 transition-all"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Elimina</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: CHEF MENU */}
        {activeTab === 'chef-menu' && currentUser.role === 'chef' && (
          <div className="space-y-6 animate-fade-in relative text-left">
            {!matchingChef ? (
              <div className="py-12 bg-gray-50 rounded-3xl text-center border-2 border-dashed border-gray-200 px-6">
                <ChefHat className="w-12 h-12 text-orange-400 mx-auto mb-3" />
                <p className="font-bold text-gray-700 text-sm">Il menu sarà modificabile non appena l'Admin approverà la tua candidatura cuoco.</p>
                <p className="text-xs text-gray-500 mt-1">Puoi già aggiornare la tua candidatura e le foto dal banner qui sopra.</p>
              </div>
            ) : (
              <AdminDishesPanel
                chefs={[matchingChef]}
                singleChefMode
                chefFilter={matchingChef.id}
                onChefFilterChange={() => {}}
                onSaveChefDishes={async (chefId, dishes) => {
                  if (onSaveChefDishes) {
                    return await onSaveChefDishes(chefId, dishes);
                  }
                  if (onUpdateChef) {
                    const res = await onUpdateChef({ ...matchingChef, dishes });
                    return res !== false;
                  }
                  return false;
                }}
                title="Il Mio Menu"
                subtitle="Tocca qualsiasi piatto per cambiarne foto, nome, descrizione, ingredienti e prezzo in tempo reale."
              />
            )}
          </div>
        )}

        {/* TAB 6B: CHEF REVIEWS (SOLA LETTURA PER IL CUOCO) */}
        {activeTab === 'chef-reviews' && currentUser.role === 'chef' && (
          <div className="space-y-6 animate-fade-in relative text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl sm:text-2xl font-black italic tracking-tight text-orange-600">
                  Recensioni Clienti {matchingChef ? `— ${formatChefDisplayName(matchingChef.name)}` : ''}
                </h3>
                <p className="text-gray-600 text-xs sm:text-sm mt-1">
                  Valutazioni verificate ricevute sugli ordini completati (visualizzazione in sola lettura).
                </p>
              </div>
              {matchingChef && (() => {
                const summary = getChefRatingSummary(matchingChef, reviews);
                return (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-black text-white shadow-md shrink-0 w-fit">
                    <span className="text-amber-400 font-black text-base">★ {summary.average.toFixed(1)}</span>
                    <span className="text-xs font-bold text-gray-300">({summary.count} recensioni)</span>
                  </div>
                );
              })()}
            </div>

            {matchingChef ? (() => {
              const visibleChefReviews = reviews.filter(r => !r.isHidden && r.chefId === matchingChef.id);
              const avgDishes = visibleChefReviews.length > 0
                ? (visibleChefReviews.reduce((a, r) => a + r.ratingDishes, 0) / visibleChefReviews.length).toFixed(1)
                : '-';
              const avgService = visibleChefReviews.length > 0
                ? (visibleChefReviews.reduce((a, r) => a + r.ratingService, 0) / visibleChefReviews.length).toFixed(1)
                : '-';
              const avgPackaging = visibleChefReviews.length > 0
                ? (visibleChefReviews.reduce((a, r) => a + r.ratingPackaging, 0) / visibleChefReviews.length).toFixed(1)
                : '-';
              const displayList = formatChefDisplayReviews(matchingChef, reviews);

              return (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-orange-50 border border-orange-100">
                      <p className="text-[10px] font-black uppercase tracking-widest text-orange-700">Qualità piatti</p>
                      <p className="text-2xl font-black text-gray-900 mt-1">★ {avgDishes}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                      <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Servizio e puntualità</p>
                      <p className="text-2xl font-black text-gray-900 mt-1">★ {avgService}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-600">Packaging / cura</p>
                      <p className="text-2xl font-black text-gray-900 mt-1">★ {avgPackaging}</p>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-3xl p-5 sm:p-6 border border-gray-100">
                    <ReviewList reviews={displayList} />
                  </div>
                </div>
              );
            })() : (
              <div className="py-12 bg-gray-50 rounded-3xl text-center border-2 border-dashed border-gray-200 px-6">
                <p className="font-bold text-gray-700 text-sm">Le recensioni appariranno qui dopo l&apos;attivazione del tuo profilo cuoco.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: CHEF WALLET */}
        {activeTab === 'chef-wallet' && currentUser.role === 'chef' && (() => {
          const completedChefOrders = chefOrders.filter(o => o.status === 'COMPLETED');
          const grossRevenue = completedChefOrders.reduce((acc, o) => acc + o.total, 0);
          const commissionPct =
            typeof currentUser.commissionRate === 'number' && Number.isFinite(currentUser.commissionRate)
              ? Math.min(100, Math.max(0, currentUser.commissionRate))
              : chefTrialStatus
                ? chefTrialStatus.effectiveCommissionPct
                : DEFAULT_PLATFORM_COMMISSION_PCT;
          const netPct = 100 - commissionPct;
          const netRevenue = grossRevenue * (netPct / 100);
          const isChefApproved = Boolean(matchingChef && matchingChef.verificationStatus === 'approved');
          return (
          <div className="space-y-6 animate-fade-in relative text-left">
            <h3 className="text-2xl font-black italic tracking-tight mb-2 text-emerald-700">Guadagni e Statistiche</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
               <div className="p-6 bg-gradient-to-br from-emerald-950 to-slate-900 text-white rounded-[2rem] border border-emerald-800">
                  <p className="text-[10px] text-emerald-300 font-black uppercase tracking-widest mb-1">Netto Stimato ({netPct}%)</p>
                  <p className="text-3xl font-black">€ {netRevenue.toFixed(2)}</p>
               </div>
               <div className="p-6 bg-emerald-50 rounded-[2rem] border border-emerald-100 text-emerald-900">
                  <p className="text-[10px] text-emerald-700/80 font-black uppercase tracking-widest mb-1">Ordini Completati</p>
                  <p className="text-3xl font-black">{completedChefOrders.length}</p>
               </div>
               <div className="p-6 bg-stone-50 rounded-[2rem] border border-stone-200 text-stone-900">
                  <p className="text-[10px] text-stone-500 font-black uppercase tracking-widest mb-1">Incasso Lordo Totale</p>
                  <p className="text-3xl font-black">€ {grossRevenue.toFixed(2)}</p>
               </div>
            </div>
            
            <div className={`mt-6 border rounded-3xl p-6 text-center ${
              isChefApproved ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
            }`}>
              {isChefApproved ? (
                <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto mb-2 shrink-0" />
              ) : (
                <Clock className="w-8 h-8 text-amber-600 mx-auto mb-2 shrink-0" />
              )}
              <p className="text-sm font-bold text-gray-900">
                {isChefApproved
                  ? 'Profilo Cuoco attivo per pagamenti diretti e online (Stripe)'
                  : 'Profilo in attesa di attivazione Admin'}
              </p>
              <p className="text-xs text-gray-600 mt-1">
                {chefTrialStatus?.isClubActive
                  ? `Sei abbonato a MESA Club Cuoco: commissione piattaforma ridotta al ${commissionPct}% sugli ordini completati e piatti vendibili illimitati.`
                  : chefTrialStatus && !chefTrialStatus.isTrialExhausted
                    ? `Sei nel 1° mese di prova gratuita (${chefTrialStatus.dishesSold}/${chefTrialStatus.maxDishesAllowed} piatti venduti): ${commissionPct}% di commissione MESA sui tuoi piatti!`
                    : `La commissione MESA del ${commissionPct}% viene calcolata automaticamente sugli ordini completati. Passa a MESA Club per ridurla al ${normalizedClubSettings.clubCommissionPct}%.`}
              </p>
            </div>
          </div>
          );
        })()}

        {/* TAB MESA CLUB (Riservato ai Cuochi) */}
        {activeTab === 'mesa-club' && currentUser.role === 'chef' && (
          <MesaClubSection
            currentUser={currentUser}
            clubSettings={clubSettings}
            chefDishesSold={chefDishesSoldCount}
            standardCommissionPct={
              paymentSettings.platformCommissionPct ?? DEFAULT_PLATFORM_COMMISSION_PCT
            }
            onActivateClub={
              onActivateClub ||
              (async () => ({
                ok: false,
                error: 'Servizio MESA Club non collegato.',
              }))
            }
            onManageOrCancelClub={
              onManageOrCancelClub ||
              (async () => ({
                ok: false,
                error: 'Gestione abbonamento non disponibile.',
              }))
            }
          />
        )}

        {/* TAB 8: CHEF CONDIVIDI / QR CODE MESA */}
        {activeTab === 'chef-qr' && currentUser.role === 'chef' && (
          <MesaQrSection
            mode="chef"
            chefProfile={matchingChef}
            chefPendingBrandName={matchingApplication?.brandName || currentUser.brandName}
            onPreviewStorefront={onPreviewStorefront}
          />
        )}
      </div>

      <ConfirmDeleteOrdersModal
        isOpen={Boolean(orderDeleteConfirm)}
        mode={orderDeleteConfirm?.mode || 'single'}
        order={orderDeleteConfirm?.order}
        ordersCount={concludedUserOrders.length}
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

      <ConfirmDeleteProfileModal
        isOpen={isDeleteProfileOpen}
        userRole={currentUser.role}
        userName={`${currentUser.name} ${currentUser.lastName}`.trim() || currentUser.email}
        userEmail={currentUser.email}
        blockingOrdersCount={blockingOrdersCount}
        isDeleting={isDeletingProfile}
        errorMessage={deleteProfileError}
        onCancel={() => {
          if (!isDeletingProfile) {
            setIsDeleteProfileOpen(false);
            setDeleteProfileError(null);
          }
        }}
        onConfirm={handleConfirmDeleteProfile}
        onGoToOrders={() => {
          setIsDeleteProfileOpen(false);
          setDeleteProfileError(null);
          if (currentUser.role === 'chef') {
            setActiveTab('chef-orders');
          } else {
            setActiveTab('orders');
          }
        }}
      />

      <PushSetupModal
        isOpen={isPushModalOpen}
        onClose={() => {
          setIsPushModalOpen(false);
          const info = getPushSupportInfo();
          setChefPushPermission(info.permission);
          setHasBackgroundPushToken(info.hasSavedToken);
        }}
        user={currentUser}
        chefId={matchingChef?.id}
        onStatusChanged={(enabled) => {
          const info = getPushSupportInfo();
          setChefPushPermission(info.permission);
          setHasBackgroundPushToken(enabled && info.hasSavedToken);
        }}
      />
    </div>
  );
};
