
import React from 'react';
import { ShoppingBag, UtensilsCrossed, Home, User, ChefHat, Heart, ClipboardList, Share2, Compass, ShieldCheck, MapPin, Smartphone, Crown, Wallet, FileText, Users, Landmark, Eye } from 'lucide-react';
import { ViewState, AppUser } from '../types';
import { PersistedPersonalTab } from '../utils/navPersistence';
import { AdminTabKey } from '../utils/historyNav';
import { useLanguage } from '../utils/i18n';

interface HeaderProps {
  cartCount: number;
  orderCount: number;
  hasUnreadOrders?: boolean;
  chefAlertCount?: number;
  onCartClick: () => void;
  currentView: ViewState;
  onNavigate: (view: ViewState) => void;
  onAuthClick: () => void;
  onShareClick?: () => void;
  onPwaInstallClick?: () => void;
  onOnboardingClick?: () => void;
  currentUser?: AppUser | null;
  onQuickAdminAccess?: () => void;
  activeAddress?: string;
  onChangeAddress?: () => void;
  personalTab?: PersistedPersonalTab;
  onSelectPersonalTab?: (tab: PersistedPersonalTab) => void;
  adminTab?: AdminTabKey;
  onSelectAdminTab?: (tab: AdminTabKey) => void;
  adminPendingAppsCount?: number;
  adminUnreadClubCount?: number;
}

export const Header: React.FC<HeaderProps> = ({ 
  cartCount, 
  orderCount, 
  hasUnreadOrders = false,
  chefAlertCount = 0,
  onCartClick, 
  currentView, 
  onNavigate, 
  onAuthClick, 
  onShareClick,
  onPwaInstallClick,
  currentUser,
  activeAddress,
  onChangeAddress,
  personalTab,
  onSelectPersonalTab,
  adminTab,
  onSelectAdminTab,
  adminPendingAppsCount = 0,
  adminUnreadClubCount = 0,
}) => {
  const { lang, toggleLang, tr } = useLanguage();
  const roleTheme = (() => {
    if (
      currentView === ViewState.ADMIN_DASHBOARD ||
      (currentUser?.role === 'admin' && currentView === ViewState.PROFILE)
    ) {
      return {
        label: 'ADMIN',
        pillClass:
          'bg-gradient-to-r from-[#312E81] via-[#4C1D95] to-slate-900 hover:from-[#4C1D95] hover:to-[#312E81] border-violet-400/50 shadow-violet-950/60',
        badgeClass: 'bg-violet-300 text-slate-950',
        headerBorderClass: 'border-violet-800/50',
        Icon: ShieldCheck,
      };
    }
    if (currentUser?.role === 'chef' || currentView === ViewState.BECOME_CHEF) {
      return {
        label: tr('CUOCO', 'CHEF'),
        pillClass:
          'bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-500 hover:to-teal-600 border-emerald-300/50 shadow-emerald-950/60',
        badgeClass: 'bg-emerald-200 text-emerald-950',
        headerBorderClass: 'border-emerald-700/50',
        Icon: ChefHat,
      };
    }
    return {
      label: currentUser?.role === 'client' ? tr('CLIENTE', 'GUEST') : tr('OSPITE', 'GUEST'),
      pillClass:
        'bg-gradient-to-r from-orange-500 via-orange-600 to-amber-600 hover:from-orange-400 hover:to-amber-500 border-orange-300/50 shadow-orange-950/50',
      badgeClass: 'bg-black text-orange-400',
      headerBorderClass: 'border-orange-900/30',
      Icon: UtensilsCrossed,
    };
  })();

  const RoleIcon = roleTheme.Icon;
  const isChefMode = currentUser?.role === 'chef' || currentView === ViewState.BECOME_CHEF;
  const activeNavClass = isChefMode ? 'text-emerald-400' : 'text-orange-500';

  return (
    <header className={`sticky top-0 z-50 bg-black text-white border-b shadow-lg transition-all duration-300 ${roleTheme.headerBorderClass}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center gap-2 sm:gap-3 lg:gap-4 h-16 md:h-20">
          
          {/* Left Group: Dynamic Role Brand Logo + Active Coverage Location */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <button
              type="button"
              className="flex items-center gap-2 cursor-pointer group py-1 shrink-0 focus:outline-none"
              onClick={() => onNavigate(ViewState.LANDING)}
              title="Torna alla schermata di benvenuto per cambiare ruolo"
              aria-label="Torna alla schermata di benvenuto MESA"
            >
              <div
                className={`flex items-center gap-1.5 sm:gap-2 text-white px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-2xl shadow-lg border transition-all duration-300 group-hover:scale-105 shrink-0 ${roleTheme.pillClass}`}
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <RoleIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base sm:text-lg font-black tracking-wider text-white font-sans leading-none whitespace-nowrap drop-shadow-sm">
                    MESA<span className="text-amber-200 font-black">.</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[8px] sm:text-[9px] font-black uppercase tracking-wider leading-none whitespace-nowrap shadow-sm ${roleTheme.badgeClass}`}
                  >
                    {roleTheme.label}
                  </span>
                </div>
              </div>
            </button>

            {activeAddress && currentUser?.role !== 'chef' && currentUser?.role !== 'admin' && (() => {
              const fullCity = activeAddress.replace('(Posizione GPS)', '').split(',')[0].trim() || activeAddress;
              const shortCity = fullCity.replace(/\s*\(PN\)\s*/i, '').trim() || fullCity;
              return (
                <button
                  type="button"
                  onClick={onChangeAddress}
                  className="flex flex-col justify-center text-left py-1.5 px-2.5 sm:px-3 bg-neutral-900 hover:bg-neutral-800 border border-white/10 hover:border-orange-500/40 rounded-xl cursor-pointer transition-all min-w-0 max-w-[135px] sm:max-w-[175px] overflow-hidden shrink"
                  title={`Zona attiva: ${fullCity} (tocca per cambiare)`}
                  aria-label={`Cambia località (${fullCity})`}
                >
                  <div className="hidden sm:flex items-center gap-1 min-w-0">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shrink-0"></span>
                    <span className="text-[8px] font-black uppercase tracking-widest text-green-400 whitespace-nowrap">{tr('Copertura', 'Area')}</span>
                  </div>
                  <div className="flex items-center gap-1 min-w-0 w-full">
                    <span className="sm:hidden w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shrink-0"></span>
                    <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span className="sm:hidden text-[11px] font-black text-gray-100 font-sans truncate min-w-0">
                      {shortCity}
                    </span>
                    <span className="hidden sm:inline text-[11px] font-black text-gray-100 font-sans truncate min-w-0">
                      {fullCity}
                    </span>
                  </div>
                </button>
              );
            })()}
          </div>

          {/* Center Nav (Tablet & Desktop) */}
          {currentUser?.role === 'admin' && onSelectAdminTab ? (
            <nav className="hidden md:flex items-center gap-2.5 lg:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('orders');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'orders'
                    ? 'text-violet-300'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Ordini</span>
                {orderCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none rounded-full bg-orange-500 text-black shrink-0">
                    {orderCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('club-chefs');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'club-chefs'
                    ? 'text-amber-400'
                    : 'text-amber-300/80 hover:text-amber-300'
                }`}
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Abbonamenti</span>
                {adminUnreadClubCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none rounded-full bg-red-600 text-white animate-pulse shrink-0">
                    +{adminUnreadClubCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('applications');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'applications'
                    ? 'text-violet-300'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Candidature</span>
                {adminPendingAppsCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none rounded-full bg-red-600 text-white animate-pulse shrink-0">
                    {adminPendingAppsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('chefs');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'chefs'
                    ? 'text-violet-300'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <ChefHat className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Cuochi</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('users');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'users'
                    ? 'text-violet-300'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Utenti</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab('accounting');
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.ADMIN_DASHBOARD && adminTab === 'accounting'
                    ? 'text-violet-300'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Landmark className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Conti</span>
              </button>
            </nav>
          ) : currentUser?.role === 'chef' && onSelectPersonalTab ? (
            <nav className="hidden md:flex items-center gap-3 lg:gap-5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSelectPersonalTab('chef-orders');
                  onNavigate(ViewState.PROFILE);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.PROFILE && personalTab === 'chef-orders'
                    ? 'text-emerald-400'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Ordini</span>
                {orderCount > 0 && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none rounded-full shrink-0 ${
                      hasUnreadOrders ? 'bg-red-600 text-white animate-pulse' : 'bg-emerald-500 text-black'
                    }`}
                  >
                    {orderCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectPersonalTab('chef-menu');
                  onNavigate(ViewState.PROFILE);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.PROFILE && personalTab === 'chef-menu'
                    ? 'text-emerald-400'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <UtensilsCrossed className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">I Miei Piatti</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectPersonalTab('kitchen');
                  onNavigate(ViewState.PROFILE);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.PROFILE && personalTab === 'kitchen'
                    ? 'text-emerald-400'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <ChefHat className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">La Mia Cucina</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectPersonalTab('mesa-club');
                  onNavigate(ViewState.PROFILE);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.PROFILE && personalTab === 'mesa-club'
                    ? 'text-amber-400'
                    : 'text-amber-300/80 hover:text-amber-300'
                }`}
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">MESA Club</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectPersonalTab('chef-wallet');
                  onNavigate(ViewState.PROFILE);
                }}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  currentView === ViewState.PROFILE && personalTab === 'chef-wallet'
                    ? 'text-emerald-400'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Wallet className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Guadagni</span>
              </button>
            </nav>
          ) : (
            <nav className="hidden md:flex items-center gap-3 lg:gap-5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(ViewState.HOME)}
                title="Home"
                aria-label="Home"
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${currentView === ViewState.HOME ? activeNavClass : 'text-gray-400 hover:text-white'}`}
              >
                <Home className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">Home</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(ViewState.CHEFS)}
                title={tr('Cuochi', 'Chefs')}
                aria-label={tr('Cuochi', 'Chefs')}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${currentView === ViewState.CHEFS ? activeNavClass : 'text-gray-400 hover:text-white'}`}
              >
                <ChefHat className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">{tr('Cuochi', 'Chefs')}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(ViewState.HERITAGE)}
                title={tr('Radici', 'Heritage')}
                aria-label={tr('Radici', 'Heritage')}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${currentView === ViewState.HERITAGE ? activeNavClass : 'text-gray-400 hover:text-white'}`}
              >
                <Compass className={`w-4 h-4 shrink-0 ${currentView === ViewState.HERITAGE ? 'animate-spin-slow' : ''}`} />
                <span className="hidden lg:inline whitespace-nowrap">{tr('Radici', 'Heritage')}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate(ViewState.ORDERS)}
                title={tr('Ordini', 'Orders')}
                aria-label={orderCount > 0 ? `${tr('Ordini', 'Orders')} (${orderCount})` : tr('Ordini', 'Orders')}
                className={`flex items-center gap-1.5 px-1.5 py-1 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 transition-colors ${currentView === ViewState.ORDERS ? activeNavClass : 'text-gray-400 hover:text-white'}`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline whitespace-nowrap">{tr('Ordini', 'Orders')}</span>
                {orderCount > 0 && (
                  <span className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none rounded-full shrink-0 ${
                    hasUnreadOrders ? 'bg-red-600 text-white animate-pulse' : isChefMode ? 'bg-emerald-500 text-black' : 'bg-orange-500 text-black'
                  }`}>
                    {orderCount}
                  </span>
                )}
              </button>
            </nav>
          )}

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-full bg-neutral-900 hover:bg-white/15 border border-white/15 text-white text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shrink-0"
              title={lang === 'it' ? 'Switch to English' : 'Passa all’Italiano'}
              aria-label={lang === 'it' ? 'Switch language to English' : 'Cambia lingua in Italiano'}
            >
              <span aria-hidden="true">{lang === 'it' ? '🇮🇹' : '🇬🇧'}</span>
              <span>{lang.toUpperCase()}</span>
            </button>

            {onPwaInstallClick && (
              <button
                type="button"
                onClick={onPwaInstallClick}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2 rounded-full bg-neutral-900 hover:bg-orange-600 border border-white/10 hover:border-orange-500 text-gray-200 hover:text-black text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shrink-0"
                title={tr('Salva MESA sulla schermata Home', 'Install MESA on Home Screen')}
                aria-label={tr('Salva su Home', 'Install App')}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline whitespace-nowrap">{tr('Salva su Home', 'Install App')}</span>
              </button>
            )}

            {onShareClick && (
              <button
                type="button"
                onClick={onShareClick}
                className="hidden lg:flex items-center justify-center p-2.5 rounded-full bg-neutral-900 hover:bg-orange-600 border border-white/10 hover:border-orange-500 text-gray-300 hover:text-black transition-all active:scale-95 shrink-0"
                title="Condividi MESA"
                aria-label="Condividi MESA"
              >
                <Share2 className="w-4 h-4 shrink-0" />
              </button>
            )}

            {currentUser?.role !== 'chef' && currentUser?.role !== 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate(ViewState.FAVORITES)}
                className={`hidden sm:flex items-center justify-center p-2.5 rounded-full transition-all duration-200 hover:scale-105 active:scale-95 shrink-0 ${currentView === ViewState.FAVORITES ? 'text-red-500 bg-white/10 shadow-sm ring-1 ring-white/10' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}
                title="Preferiti"
                aria-label="Preferiti"
              >
                <Heart className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${currentView === ViewState.FAVORITES ? 'fill-current' : ''}`} />
              </button>
            )}

            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    currentView === ViewState.ADMIN_DASHBOARD
                      ? ViewState.HOME
                      : ViewState.ADMIN_DASHBOARD
                  )
                }
                className={`flex px-2.5 py-1.5 sm:px-3 sm:py-2 border leading-none font-black uppercase tracking-wider rounded-xl transition-all shadow-md hover:scale-105 active:scale-95 items-center gap-1.5 text-[9px] sm:text-[10px] whitespace-nowrap shrink-0 ${
                  currentView === ViewState.ADMIN_DASHBOARD
                    ? 'bg-white/10 hover:bg-white/20 border-violet-400/40 text-violet-200'
                    : 'bg-orange-500 hover:bg-orange-600 border-orange-600 text-black'
                }`}
                title={
                  currentView === ViewState.ADMIN_DASHBOARD
                    ? 'Anteprima Vetrina Cliente'
                    : 'Torna alla Dashboard Amministratore'
                }
              >
                {currentView === ViewState.ADMIN_DASHBOARD ? (
                  <>
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden xl:inline whitespace-nowrap">Anteprima Sito</span>
                    <span className="inline xl:hidden whitespace-nowrap">Sito</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-black shrink-0" />
                    <span className="hidden xl:inline whitespace-nowrap">Area Admin</span>
                    <span className="inline xl:hidden whitespace-nowrap">Admin</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={currentUser ? () => onNavigate(ViewState.PROFILE) : onAuthClick}
              className={`relative rounded-full transition-all duration-200 hover:scale-105 active:scale-95 flex items-center justify-center gap-1.5 shrink-0 ${
                currentUser
                  ? isChefMode
                    ? 'text-emerald-400 bg-white/5 border border-emerald-500/30 hover:bg-white/10 px-2 py-1.5 sm:px-3 sm:py-1.5 max-w-[140px]'
                    : 'text-orange-500 bg-white/5 border border-orange-500/20 hover:bg-white/10 px-2 py-1.5 sm:px-3 sm:py-1.5 max-w-[140px]'
                  : 'p-2 sm:p-2.5 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
              title={currentUser ? "Area Personale MESA" : "Accedi o Registrati"}
              aria-label={currentUser ? "Area Personale MESA" : "Accedi o Registrati"}
            >
              {currentUser ? (
                <>
                  {currentUser.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      className={`w-6 h-6 rounded-lg object-cover shadow-md shrink-0 border ${isChefMode ? 'border-emerald-500/50' : 'border-orange-500/40'}`}
                    />
                  ) : (
                    <span className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center uppercase leading-none shadow-md shrink-0 ${
                      isChefMode ? 'bg-emerald-500 text-black' : 'bg-orange-600 text-black'
                    }`}>
                      {currentUser.name?.[0] || 'U'}{currentUser.lastName?.[0] || ''}
                    </span>
                  )}
                  <span className="hidden sm:inline text-[10px] font-black uppercase tracking-wider text-white truncate max-w-[72px]">
                    {currentUser.name}
                  </span>
                  {currentUser.role === 'chef' && chefAlertCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none text-white bg-red-600 rounded-full border border-black animate-pulse shrink-0">
                      {chefAlertCount}
                    </span>
                  )}
                </>
              ) : (
                <User className="w-5 h-5 shrink-0" />
              )}
            </button>

            {currentUser?.role !== 'chef' && (
              <button
                type="button"
                className="hidden md:flex items-center justify-center relative p-2.5 bg-white hover:bg-orange-50 rounded-full text-black transition-all duration-200 shadow-md hover:scale-105 active:scale-95 shrink-0"
                onClick={onCartClick}
                title="Carrello"
                aria-label="Carrello"
              >
                <ShoppingBag className="w-5 h-5 shrink-0" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[9px] font-black leading-none text-white bg-orange-600 rounded-full border-2 border-black">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
