import React, { useState } from 'react';
import {
  X,
  Crown,
  Check,
  Sparkles,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { AppUser, ClubBillingInterval, ClubSettings } from '../types';
import {
  DEFAULT_CLUB_SETTINGS,
  getCurrentMonthLabelIt,
  getEffectiveMonthlyRequestsUsed,
  getUserFreeMonthlyLimit,
  normalizeClubSettings,
} from '../utils/mesaClubUtils';
import { useBackOverlay } from '../utils/backOverlay';

interface MesaClubLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AppUser | null;
  clubSettings?: ClubSettings;
  onUpgradeAndContinue: (
    interval: ClubBillingInterval,
    viaTest?: boolean
  ) => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
  onOpenClubSection?: () => void;
}

export const MesaClubLimitModal: React.FC<MesaClubLimitModalProps> = ({
  isOpen,
  onClose,
  user,
  clubSettings = DEFAULT_CLUB_SETTINGS,
  onUpgradeAndContinue,
  onOpenClubSection,
}) => {
  const cfg = normalizeClubSettings(clubSettings);
  const [selectedInterval, setSelectedInterval] = useState<ClubBillingInterval>('monthly');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{
    text: string;
    canFallbackToTest?: boolean;
  } | null>(null);

  useBackOverlay('mesa-club-limit-modal', isOpen, () => {
    if (!isProcessing) onClose();
  });

  if (!isOpen || !user) return null;

  const freeLimit = getUserFreeMonthlyLimit(user, cfg);
  const usedCount = getEffectiveMonthlyRequestsUsed(user);
  const savingsPct = Math.max(
    5,
    Math.round((1 - cfg.annualPriceEur / (cfg.monthlyPriceEur * 12)) * 100)
  );

  const handleUpgrade = async (viaTest = false) => {
    setIsProcessing(true);
    setErrorInfo(null);
    try {
      const res = await onUpgradeAndContinue(selectedInterval, viaTest);
      if (!res.ok) {
        setErrorInfo({
          text:
            res.error ||
            'Impossibile avviare Stripe Billing in questo momento. Riprova tra qualche istante.',
          canFallbackToTest: Boolean(!viaTest && res.notConfigured && cfg.testActivationEnabled),
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Limite mensile Piano Base raggiunto"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => {
          if (!isProcessing) onClose();
        }}
      />

      <div className="relative z-10 bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden border-t-8 border-amber-500 animate-fade-in-up">
        {/* Header fisso */}
        <div className="shrink-0 px-5 sm:px-6 py-4 bg-gradient-to-r from-stone-950 to-stone-900 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black uppercase tracking-widest">
                <Crown className="w-3 h-3" /> MESA Club
              </span>
              <span className="text-[11px] text-amber-200 font-bold truncate">
                {usedCount} / {freeLimit} richieste usate a {getCurrentMonthLabelIt()}
              </span>
            </div>
            <h2 className="text-base sm:text-xl font-black tracking-tight truncate">
              Hai raggiunto il limite mensile del Piano Base
            </h2>
          </div>

          <button
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            aria-label="Chiudi"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo scorrevole */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-left">
          {/* Rassicurazione: nessuna perdita di carrello o prenotazione */}
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <ShoppingBag className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950">
              <p className="font-black">Non hai perso ciò che stavi facendo</p>
              <p className="font-medium text-emerald-800 mt-0.5">
                Il tuo carrello e tutti i dettagli selezionati sono rimasti salvati. Passando ora a{' '}
                <strong>MESA Club</strong> riprenderai subito da dove eri rimasto.
              </p>
            </div>
          </div>

          {/* Selettore ciclo fatturazione */}
          <div className="grid grid-cols-2 gap-2 bg-stone-100 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setSelectedInterval('monthly')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                selectedInterval === 'monthly'
                  ? 'bg-black text-white shadow'
                  : 'text-stone-600 hover:text-black'
              }`}
            >
              Mensile • € {cfg.monthlyPriceEur.toFixed(2)}/mese
            </button>
            <button
              type="button"
              onClick={() => setSelectedInterval('annual')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                selectedInterval === 'annual'
                  ? 'bg-amber-500 text-black shadow'
                  : 'text-stone-600 hover:text-black'
              }`}
            >
              <span>Annuale • € {cfg.annualPriceEur.toFixed(2)}</span>
              <span className="px-1.5 py-0.5 rounded bg-black/10 text-[9px] font-black">
                -{savingsPct}%
              </span>
            </button>
          </div>

          {/* Confronto Base vs MESA Club */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Piano Base */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-stone-900">Piano Base</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-black uppercase">
                  {usedCount}/{freeLimit} esaurite
                </span>
              </div>
              <p className="text-xl font-black text-stone-900">
                € 0 <span className="text-xs font-bold text-stone-500">/ mese</span>
              </p>
              <ul className="space-y-2 text-xs text-stone-600 font-medium">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                  <span>Massimo {freeLimit} richieste/ordini al mese</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                  <span>Il contatore si azzera all&apos;inizio del prossimo mese</span>
                </li>
              </ul>
            </div>

            {/* MESA Club */}
            <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-50/80 to-white p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-stone-900 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-600" />
                  MESA Club
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black uppercase">
                  Sblocca ora
                </span>
              </div>
              <p className="text-xl font-black text-stone-900">
                €{' '}
                {selectedInterval === 'annual'
                  ? cfg.annualPriceEur.toFixed(2)
                  : cfg.monthlyPriceEur.toFixed(2)}{' '}
                <span className="text-xs font-bold text-stone-500">
                  / {selectedInterval === 'annual' ? 'anno' : 'mese'}
                </span>
              </p>
              <ul className="space-y-2 text-xs text-stone-800 font-medium">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Richieste e ordini illimitati</strong> ogni mese
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Badge MESA Club</strong> sul tuo profilo
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>Disdetta libera in qualsiasi momento con Stripe Billing</span>
                </li>
              </ul>
            </div>
          </div>

          {errorInfo && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{errorInfo.text}</span>
              </div>
              {errorInfo.canFallbackToTest && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleUpgrade(true)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-stone-900 hover:bg-black text-amber-300 font-black uppercase tracking-wider text-[11px] flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Attiva subito MESA Club in Modalità Test e prosegui</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 font-medium pt-1">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Stripe Billing Modalità Test pronta
            </span>
            {onOpenClubSection && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenClubSection();
                }}
                className="font-black text-amber-700 hover:underline"
              >
                Vedi dettagli nel profilo →
              </button>
            )}
          </div>
        </div>

        {/* Sticky Action Bar inferiore sempre visibile */}
        <div className="shrink-0 sticky bottom-0 z-20 bg-white border-t border-stone-200 px-5 sm:px-6 py-4 space-y-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onClose}
              className="min-h-[46px] px-4 py-2.5 rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 font-black uppercase tracking-wider text-xs transition-colors"
            >
              Continua dopo
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleUpgrade(false)}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 transition-all disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>
                {isProcessing ? 'Attivazione...' : 'Passa a MESA Club'}
              </span>
            </button>
          </div>

          {cfg.testActivationEnabled && (
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleUpgrade(true)}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-stone-900 hover:bg-black text-amber-300 font-black uppercase tracking-wider text-[11px] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Attiva MESA Club (Prova Test) e riprendi subito l&apos;ordine</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
