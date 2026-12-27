
import React from 'react';
import { 
  ShieldCheck, 
  ChefHat, Utensils, UtensilsCrossed,
  MapPin, ShoppingBag, Share2, Lock, ArrowRight, Smartphone
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../utils/i18n';

interface LandingPageProps {
  onEnterApp: () => void;
  onNavigateToBecomeChef: () => void;
  onShareClick: () => void;
  onAdminAccess?: () => void;
  onPwaInstallClick?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterApp,
  onNavigateToBecomeChef,
  onShareClick,
  onAdminAccess,
  onPwaInstallClick
}) => {
  const { lang, toggleLang, tr } = useLanguage();
  return (
    <div className="min-h-screen font-sans selection:bg-orange-100 bg-black text-white flex flex-col items-center justify-center px-4 py-3 sm:px-6 sm:py-5 relative overflow-hidden">
      {/* Selettore Lingua rapido IT / EN */}
      <div className="absolute top-4 right-4 z-20">
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-white/15 border border-white/20 text-white text-xs font-black uppercase tracking-wider backdrop-blur-md transition-all active:scale-95 shadow-lg"
          title={lang === 'it' ? 'Switch to English' : 'Passa all’Italiano'}
        >
          <span aria-hidden="true">{lang === 'it' ? '🇮🇹' : '🇬🇧'}</span>
          <span>{lang === 'it' ? 'IT / EN' : 'EN / IT'}</span>
        </button>
      </div>
      {/* Sfondo */}
      <motion.div 
        initial={{ opacity: 0, scale: 1.05 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.5, ease: "easeOut" }}
        className="absolute inset-0 z-0"
      >
        <img 
          src="/images/mesa_share_banner.jpg" 
          alt="Cucina Autentica" 
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
          className="w-full h-full object-cover opacity-30 object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/30"></div>
      </motion.div>

      <div className="relative z-10 text-center max-w-lg md:max-w-2xl mx-auto w-full flex flex-col items-center">
        {/* Logo MESA con fondo arancione e scritta bianca */}
        <motion.div 
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
          className="mb-2 sm:mb-3"
        >
          <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-orange-500 via-orange-600 to-amber-600 flex flex-col items-center justify-center shadow-2xl shadow-orange-600/50 border-2 border-orange-400/40 p-2 transition-transform hover:scale-105 mx-auto relative group">
            <div className="absolute -inset-2 bg-orange-600/30 rounded-3xl blur-xl opacity-60 group-hover:opacity-100 transition-opacity -z-10"></div>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-0.5 shadow-inner shrink-0">
              <UtensilsCrossed className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white drop-shadow-sm shrink-0" />
            </div>
            <span className="text-base sm:text-xl font-black tracking-widest text-white font-sans leading-none drop-shadow-md">
              MESA<span className="text-amber-200 font-extrabold">.</span>
            </span>
            <span className="text-[6.5px] sm:text-[7.5px] font-black uppercase tracking-wider bg-white text-orange-600 px-1.5 py-0.5 rounded-full mt-1 shadow-sm whitespace-nowrap">
              Home Chefs
            </span>
          </div>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.2 }}
          className="text-2xl sm:text-4xl md:text-5xl font-black italic tracking-tighter leading-tight mb-1.5 text-white drop-shadow-xl"
        >
          {tr('Sapori del mondo,', 'Flavors of the world,')}<br />
          <span className="text-orange-500">{tr('a casa tua.', 'at your doorstep.')}</span>
        </motion.h1>
        
        <motion.p 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.3 }}
          className="text-[11px] sm:text-sm md:text-base text-gray-300 font-medium max-w-xl mx-auto mb-3.5 sm:mb-5 leading-snug drop-shadow-md"
        >
          {tr(
            'Sfoglia i menu dei cuochi attorno a te, ordina piatti fatti in casa veri e riscopri i sapori autentici.',
            'Browse menus from local independent home chefs near you, order authentic homemade dishes, and discover world flavors.'
          )}
        </motion.p>

        {/* Due Card Compatte e Ben Distinte: Area Cliente (Arancione MESA) vs Area Cuoco (Verde Smeraldo) */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.45 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 w-full"
        >
          {/* Card 1: Area Cliente (Arancione MESA) */}
          <button
            type="button"
            onClick={onEnterApp}
            className="group text-left px-3.5 py-2.5 sm:px-4 sm:py-3.5 rounded-2xl bg-gradient-to-br from-orange-500 via-orange-600 to-amber-600 hover:from-orange-400 hover:to-amber-500 border-2 border-orange-300/60 shadow-[0_0_28px_rgba(234,88,12,0.3)] transition-all transform hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between gap-2.5 sm:gap-3 h-full"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-black/20 backdrop-blur-sm border border-white/25 flex items-center justify-center gap-0.5 shrink-0 shadow-inner">
                <Utensils className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
                <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white leading-tight truncate">
                    {tr('AREA CLIENTE', 'CUSTOMER AREA')}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-black text-orange-400 text-[8.5px] font-black uppercase tracking-widest shrink-0">
                    {tr('Cliente', 'Customer')}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-xs font-semibold text-orange-50/95 leading-snug">
                  {tr('Accedi o registrati per ordinare piatti fatti in casa', 'Explore menus or sign in to order homemade dishes')}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-black group-hover:translate-x-1 transition-transform shrink-0" />
          </button>

          {/* Card 2: Area Cuoco (Verde Smeraldo ben contrastato) */}
          <button
            type="button"
            onClick={onNavigateToBecomeChef}
            className="group text-left px-3.5 py-2.5 sm:px-4 sm:py-3.5 rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-800 to-emerald-950 hover:from-emerald-600 hover:to-emerald-900 border-2 border-emerald-400/60 shadow-[0_0_28px_rgba(16,185,129,0.24)] transition-all transform hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between gap-2.5 sm:gap-3 h-full"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-400/20 backdrop-blur-sm border border-emerald-300/40 flex items-center justify-center shrink-0 shadow-inner">
                <ChefHat className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-200 shrink-0" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-white leading-tight truncate">
                    {tr('AREA CUOCO', 'CHEF AREA')}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-300 text-emerald-950 text-[8.5px] font-black uppercase tracking-widest shrink-0">
                    {tr('Cuoco', 'Chef')}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-xs font-semibold text-emerald-100/95 leading-snug">
                  {tr('Accedi alla tua cucina o registrati come chef', 'Access your kitchen or apply as an independent chef')}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-200 group-hover:translate-x-1 transition-transform shrink-0" />
          </button>
        </motion.div>

        {/* Badge informativi */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.6 }}
          className="mt-3.5 sm:mt-5 flex flex-wrap items-center justify-center gap-3.5 sm:gap-8 text-[9.5px] sm:text-[10px] font-black uppercase tracking-widest text-gray-400 bg-black/40 backdrop-blur-sm px-4 py-2 rounded-full border border-white/10"
        >
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className="hidden sm:inline">{tr('Cuochi', 'Independent')}</span> {tr('Indipendenti', 'Chefs')}
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span className="hidden sm:inline">{tr('Solo Cuochi', 'Local')}</span> {tr('Locali', 'Kitchens')}
          </div>
          <button type="button" onClick={onShareClick} className="flex items-center gap-1.5 hover:text-orange-500 transition-colors">
            <Share2 className="w-3.5 h-3.5 shrink-0" /> {tr('Scopri di più', 'Learn more')}
          </button>
          {onPwaInstallClick && (
            <button
              type="button"
              onClick={onPwaInstallClick}
              className="flex items-center gap-1.5 text-orange-400 hover:text-white transition-colors"
              aria-label={tr('Salva MESA sulla schermata Home', 'Install MESA on Home Screen')}
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" /> {tr('Salva su Home', 'Install App')}
            </button>
          )}
        </motion.div>

        {/* Accesso Admin discreto e separato in fondo */}
        {onAdminAccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.7 }}
            className="mt-2.5 sm:mt-3.5"
          >
            <button
              type="button"
              onClick={onAdminAccess}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-violet-950/90 border border-violet-500/30 hover:border-violet-400/60 text-violet-200 hover:text-white text-[11px] font-bold tracking-wide transition-all"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <Lock className="w-3 h-3 text-violet-300 shrink-0" />
              <span>Area Admin (Solo Staff)</span>
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
};


