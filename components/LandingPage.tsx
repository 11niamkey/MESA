
import React, { useState } from 'react';
import { 
  ShieldCheck, 
  ChefHat, Utensils, UtensilsCrossed,
  MapPin, ShoppingBag, Share2, Lock, ArrowRight, Smartphone, HelpCircle, X, Mail, CheckCircle2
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
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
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

        {/* Barra Pulsanti Ben Visibili: Come funziona MESA?, Salva su Home, Condividi */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.55 }}
          className="mt-4 sm:mt-6 w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3"
        >
          <button
            type="button"
            onClick={() => setIsHowItWorksOpen(true)}
            className="flex-1 sm:flex-none min-h-[46px] px-5 py-2.5 rounded-2xl bg-white hover:bg-orange-50 text-black border-2 border-orange-400 shadow-[0_0_24px_rgba(249,115,22,0.28)] font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:scale-95"
          >
            <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600 shrink-0" />
            <span>{tr('Come funziona MESA?', 'How MESA Works?')}</span>
          </button>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            {onPwaInstallClick && (
              <button
                type="button"
                onClick={onPwaInstallClick}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-orange-600/20 hover:bg-orange-600/35 border border-orange-400/60 text-orange-200 hover:text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2 transition-all active:scale-95"
                aria-label={tr('Salva MESA sulla schermata Home', 'Install MESA on Home Screen')}
              >
                <Smartphone className="w-4 h-4 text-orange-400 shrink-0" />
                <span>{tr('Salva su Home', 'Install App')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onShareClick}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs tracking-wide flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Share2 className="w-4 h-4 text-orange-400 shrink-0" />
              <span>{tr('Condividi QR', 'Share QR')}</span>
            </button>
          </div>
        </motion.div>

        {/* Badge informativi essenziali */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: "easeOut", delay: 0.65 }}
          className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400"
        >
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>{tr('Cuochi Indipendenti', 'Independent Chefs')}</span>
          </div>
          <span className="text-white/20" aria-hidden="true">•</span>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>{tr('Solo Cucine Locali', 'Local Kitchens')}</span>
          </div>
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

      {/* Modale "Come funziona MESA?" per chi visita il sito per la prima volta */}
      {isHowItWorksOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={tr('Come funziona MESA Home', 'How MESA Home Works')}
        >
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setIsHowItWorksOpen(false)} />
          <div className="relative z-10 w-full max-w-xl max-h-[90dvh] flex flex-col bg-white text-gray-900 rounded-[2rem] shadow-2xl overflow-hidden border border-gray-200 text-left animate-fade-in-up">
            {/* Header */}
            <div className="shrink-0 px-5 sm:px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-widest text-orange-600">
                    MESA Home · mesahome.app
                  </p>
                  <h3 className="text-base sm:text-lg font-black text-gray-900 truncate">
                    {tr('Come funziona MESA?', 'How MESA Works?')}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHowItWorksOpen(false)}
                aria-label={tr('Chiudi', 'Close')}
                className="p-2 rounded-full bg-white hover:bg-gray-100 text-gray-500 hover:text-gray-900 border border-gray-200 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs sm:text-sm">
              <p className="text-gray-700 font-medium leading-relaxed">
                {tr(
                  'MESA Home mette in contatto chi ama il cibo autentico fatto in casa con i cuochi indipendenti della propria zona, su prenotazione.',
                  'MESA Home connects food lovers with independent local home chefs for authentic homemade dishes cooked to order.'
                )}
              </p>

              {/* Per chi ordina */}
              <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-orange-900 flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-orange-600 shrink-0" />
                  {tr('Per chi vuole ordinare (Clienti)', 'For Customers')}
                </h4>
                <ul className="space-y-1.5 text-xs text-gray-800">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <span>{tr('Sfoglia i piatti autentici dal mondo preparati dai cuochi della tua zona.', 'Browse authentic world dishes cooked by independent local chefs near you.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <span>{tr('Scegli giorno, orario e modalità (ritiro o consegna), verificando ingredienti e allergeni.', 'Choose your date, time slot, and pickup or delivery, checking ingredients and allergens.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <span>{tr('Ricevi notifiche in tempo reale sullo stato del tuo ordine fino alla consegna.', 'Get real-time push updates on your order status from confirmation to pickup/delivery.')}</span>
                  </li>
                </ul>
              </div>

              {/* Per i cuochi */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-950 flex items-center gap-2">
                  <ChefHat className="w-4 h-4 text-emerald-700 shrink-0" />
                  {tr('Per chi vuole cucinare (Cuochi Indipendenti)', 'For Independent Chefs')}
                </h4>
                <ul className="space-y-1.5 text-xs text-gray-800">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tr('Crea la tua vetrina cucina con i tuoi piatti, foto, prezzi, orari e allergeni.', 'Set up your kitchen profile with your dishes, photos, prices, schedule, and allergens.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tr('1° mese di prova gratuito (fino a 10 piatti senza commissioni), poi puoi passare a MESA Club.', 'Free 1st-month trial (up to 10 dishes with 0% commission), then flexible MESA Club plan.')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tr('Ricevi subito una notifica sul telefono (anche a schermo spento) appena arriva un ordine.', 'Receive instant push alerts on your phone (even with screen locked) on every new order.')}</span>
                  </li>
                </ul>
              </div>

              {/* Politica intermediario + Contatti */}
              <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2 text-[11px] text-gray-600 leading-relaxed">
                <p>
                  <strong className="text-gray-900">{tr('Ruolo di MESA:', 'MESA Role:')}</strong>{' '}
                  {tr(
                    'MESA opera esclusivamente come piattaforma tecnologica intermediaria. Ogni cuoco è indipendente ed è l\'unico responsabile della preparazione, conservazione, allergeni e conformità igienico-sanitaria e fiscale dei propri piatti.',
                    'MESA operates strictly as a technology intermediary platform. Every chef is independent and solely responsible for food preparation, hygiene compliance, allergens, and taxes.'
                  )}
                </p>
                <div className="flex items-center gap-1.5 pt-1 text-gray-800 font-bold">
                  <Mail className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>{tr('Informazioni e supporto:', 'Info & support:')}</span>
                  <a href="mailto:info@mesahome.app" className="text-orange-600 hover:underline">
                    info@mesahome.app
                  </a>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsHowItWorksOpen(false);
                  onEnterApp();
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-orange-600 hover:bg-black text-white font-black uppercase tracking-wider text-xs transition-colors"
              >
                {tr('Esplora i Piatti', 'Explore Dishes')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsHowItWorksOpen(false);
                  onNavigateToBecomeChef();
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-900 text-white font-black uppercase tracking-wider text-xs transition-colors"
              >
                {tr('Diventa Cuoco', 'Become a Chef')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


