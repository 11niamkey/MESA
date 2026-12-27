import React from 'react';
import {
  Home,
  ChefHat,
  Heart,
  ClipboardList,
  Compass,
  UtensilsCrossed,
  Crown,
  FileText,
  Landmark,
} from 'lucide-react';
import { AppUser, ViewState } from '../types';
import { PersistedPersonalTab } from '../utils/navPersistence';
import { AdminTabKey } from '../utils/historyNav';
import { useLanguage } from '../utils/i18n';

interface BottomNavProps {
  currentView: ViewState;
  onNavigate: (view: ViewState) => void;
  orderCount?: number;
  hasUnreadOrders?: boolean;
  isCartOpen?: boolean;
  userRole?: AppUser['role'];
  personalTab?: PersistedPersonalTab;
  onSelectPersonalTab?: (tab: PersistedPersonalTab) => void;
  adminTab?: AdminTabKey;
  onSelectAdminTab?: (tab: AdminTabKey) => void;
  adminPendingAppsCount?: number;
  adminUnreadClubCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentView,
  onNavigate,
  orderCount = 0,
  hasUnreadOrders = false,
  isCartOpen = false,
  userRole,
  personalTab,
  onSelectPersonalTab,
  adminTab,
  onSelectAdminTab,
  adminPendingAppsCount = 0,
  adminUnreadClubCount = 0,
}) => {
  const { tr } = useLanguage();
  const isAdminMode = userRole === 'admin';
  const isChefMode = userRole === 'chef';

  if (isAdminMode && onSelectAdminTab) {
    const adminNavItems: Array<{
      tab: AdminTabKey;
      label: string;
      icon: typeof ClipboardList;
      badge?: number;
      pulse?: boolean;
      isClub?: boolean;
    }> = [
      { tab: 'orders', label: tr('Ordini', 'Orders'), icon: ClipboardList, badge: orderCount },
      {
        tab: 'club-chefs',
        label: tr('Abbonati', 'Club'),
        icon: Crown,
        badge: adminUnreadClubCount,
        pulse: adminUnreadClubCount > 0,
        isClub: true,
      },
      {
        tab: 'applications',
        label: tr('Richieste', 'Apps'),
        icon: FileText,
        badge: adminPendingAppsCount,
        pulse: adminPendingAppsCount > 0,
      },
      { tab: 'chefs', label: tr('Cuochi', 'Chefs'), icon: ChefHat },
      { tab: 'accounting', label: tr('Conti', 'Finance'), icon: Landmark },
    ];

    return (
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-xl border-t border-violet-500/30 px-1 pb-safe-area-inset-bottom md:hidden shadow-[0_-10px_30px_-5px_rgba(0,0,0,0.5)]">
        <div className="grid grid-cols-5 items-center h-16 w-full max-w-lg mx-auto">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === ViewState.ADMIN_DASHBOARD && adminTab === item.tab;
            const showBadge = Boolean(item.badge && item.badge > 0);
            const activeColor = item.isClub ? 'text-amber-400' : 'text-violet-300';

            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  onSelectAdminTab(item.tab);
                  onNavigate(ViewState.ADMIN_DASHBOARD);
                }}
                aria-label={showBadge ? `${item.label} (${item.badge})` : item.label}
                className={`min-w-0 flex flex-col items-center justify-center h-full px-0.5 transition-all duration-200 active:scale-90 select-none ${
                  isActive ? activeColor : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <div className={`relative transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
                  <Icon className="w-5 h-5 shrink-0" />
                  {showBadge ? (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[9px] font-black leading-none text-white rounded-full border border-black shadow-md ${
                        item.pulse ? 'bg-red-600 animate-pulse' : 'bg-orange-600'
                      }`}
                    >
                      {item.isClub ? `+${item.badge}` : item.badge}
                    </span>
                  ) : (
                    isActive && (
                      <span
                        className={`absolute -top-1 -right-1 w-2 h-2 rounded-full animate-pulse ${
                          item.isClub
                            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                            : 'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]'
                        }`}
                      />
                    )
                  )}
                </div>
                <span
                  className={`text-[8.5px] min-[375px]:text-[9.5px] font-black uppercase tracking-tight leading-none mt-1.5 whitespace-nowrap transition-opacity ${
                    isActive || showBadge ? 'opacity-100' : 'opacity-75'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  if (isChefMode && onSelectPersonalTab) {
    const chefNavItems: Array<{
      tab: PersistedPersonalTab;
      label: string;
      icon: typeof ClipboardList;
      isOrders?: boolean;
      isClub?: boolean;
    }> = [
      { tab: 'chef-orders', label: tr('Ordini', 'Orders'), icon: ClipboardList, isOrders: true },
      { tab: 'chef-menu', label: tr('Miei Piatti', 'My Dishes'), icon: UtensilsCrossed },
      { tab: 'kitchen', label: tr('Cucina', 'Kitchen'), icon: ChefHat },
      { tab: 'mesa-club', label: 'MESA Club', icon: Crown, isClub: true },
    ];

    return (
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-xl border-t border-emerald-500/20 px-1 pb-safe-area-inset-bottom md:hidden shadow-[0_-10px_30px_-5px_rgba(0,0,0,0.5)]">
        <div className="grid grid-cols-4 items-center h-16 w-full max-w-lg mx-auto">
          {chefNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === ViewState.PROFILE && personalTab === item.tab;
            const showOrdersBadge = Boolean(item.isOrders && orderCount > 0);
            const activeColor = item.isClub ? 'text-amber-400' : 'text-emerald-400';

            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  onSelectPersonalTab(item.tab);
                  onNavigate(ViewState.PROFILE);
                }}
                aria-label={item.isOrders && orderCount > 0 ? `Ordini (${orderCount})` : item.label}
                className={`min-w-0 flex flex-col items-center justify-center h-full px-0.5 transition-all duration-200 active:scale-90 select-none ${
                  isActive ? activeColor : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <div className={`relative transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
                  <Icon className="w-5 h-5 shrink-0" />
                  {showOrdersBadge ? (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[9px] font-black leading-none text-white rounded-full border border-black shadow-md ${
                        hasUnreadOrders ? 'bg-red-600 animate-pulse' : 'bg-emerald-600'
                      }`}
                    >
                      {orderCount}
                    </span>
                  ) : (
                    isActive && (
                      <span
                        className={`absolute -top-1 -right-1 w-2 h-2 rounded-full animate-pulse ${
                          item.isClub
                            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                            : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                        }`}
                      />
                    )
                  )}
                </div>
                <span
                  className={`text-[8.5px] min-[375px]:text-[9.5px] font-black uppercase tracking-tight leading-none mt-1.5 whitespace-nowrap transition-opacity ${
                    isActive || showOrdersBadge ? 'opacity-100' : 'opacity-75'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  const navItems = [
    { view: ViewState.HOME, label: 'Home', icon: Home },
    { view: ViewState.CHEFS, label: tr('Cuochi', 'Chefs'), icon: ChefHat },
    { view: ViewState.HERITAGE, label: tr('Radici', 'Heritage'), icon: Compass },
    { view: ViewState.ORDERS, label: tr('Ordini', 'Orders'), icon: ClipboardList },
    { view: ViewState.FAVORITES, label: tr('Preferiti', 'Favorites'), icon: Heart },
  ];

  const activeTextClass = 'text-orange-500';
  const activeDotClass = 'bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.8)]';

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-xl border-t border-white/10 px-1 pb-safe-area-inset-bottom md:hidden shadow-[0_-10px_30px_-5px_rgba(0,0,0,0.5)]">
      <div className="grid grid-cols-5 items-center h-16 w-full max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = !isCartOpen && currentView === item.view;
          const isOrdersItem = item.view === ViewState.ORDERS;
          const showOrdersBadge = isOrdersItem && orderCount > 0;

          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              aria-label={isOrdersItem && orderCount > 0 ? `Ordini (${orderCount})` : item.label}
              className={`min-w-0 flex flex-col items-center justify-center h-full px-0.5 transition-all duration-200 active:scale-90 select-none ${
                isActive ? activeTextClass : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <div className={`relative transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'fill-orange-500/10' : ''}`} />
                {showOrdersBadge ? (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 inline-flex items-center justify-center text-[9px] font-black leading-none text-white rounded-full border border-black shadow-md ${
                      hasUnreadOrders ? 'bg-red-600 animate-pulse' : 'bg-orange-600'
                    }`}
                  >
                    {orderCount}
                  </span>
                ) : (
                  isActive && (
                    <span className={`absolute -top-1 -right-1 w-2 h-2 rounded-full animate-pulse ${activeDotClass}`} />
                  )
                )}
              </div>
              <span
                className={`text-[8.5px] min-[375px]:text-[9.5px] font-black uppercase tracking-tight leading-none mt-1.5 whitespace-nowrap transition-opacity ${
                  isActive || showOrdersBadge ? 'opacity-100' : 'opacity-75'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
