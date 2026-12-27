import React, { useState } from 'react';
import {
  Crown,
  Check,
  Sparkles,
  CreditCard,
  Calendar,
  ShieldCheck,
  Settings,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  ChefHat,
  Percent,
} from 'lucide-react';
import { AppUser, ClubBillingInterval, ClubSettings } from '../types';
import {
  DEFAULT_CLUB_SETTINGS,
  evaluateChefTrialStatus,
  formatSubscriptionEndDateIt,
  getUserSubscriptionStatus,
  normalizeClubSettings,
} from '../utils/mesaClubUtils';
import { useLanguage } from '../utils/i18n';

export type ClubManageAction =
  | 'portal'
  | 'switch_monthly'
  | 'switch_annual'
  | 'cancel_test';

interface MesaClubSectionProps {
  currentUser: AppUser;
  clubSettings?: ClubSettings;
  chefDishesSold?: number;
  standardCommissionPct?: number;
  onActivateClub: (
    interval: ClubBillingInterval,
    viaTest?: boolean
  ) => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
  onManageOrCancelClub: (
    action: ClubManageAction
  ) => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
}

export const MesaClubSection: React.FC<MesaClubSectionProps> = ({
  currentUser,
  clubSettings = DEFAULT_CLUB_SETTINGS,
  chefDishesSold = 0,
  standardCommissionPct = 12,
  onActivateClub,
  onManageOrCancelClub,
}) => {
  const { tr } = useLanguage();
  const cfg = normalizeClubSettings(clubSettings);
  const trialStatus = evaluateChefTrialStatus(
    currentUser,
    chefDishesSold,
    cfg,
    standardCommissionPct
  );
  const clubActive = trialStatus.isClubActive;
  const subStatus = getUserSubscriptionStatus(currentUser);
  const usagePct = Math.min(
    100,
    Math.round((trialStatus.dishesSold / Math.max(1, trialStatus.maxDishesAllowed)) * 100)
  );

  const [selectedInterval, setSelectedInterval] = useState<ClubBillingInterval>(
    currentUser.billingInterval === 'annual' ? 'annual' : 'monthly'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showManagePanel, setShowManagePanel] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    canFallbackToTest?: boolean;
  } | null>(null);

  const annualMonthlyEquivalent = cfg.annualPriceEur / 12;
  const savingsPct = Math.max(
    5,
    Math.round((1 - cfg.annualPriceEur / (cfg.monthlyPriceEur * 12)) * 100)
  );

  const handleSubscribe = async (viaTest = false) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await onActivateClub(selectedInterval, viaTest);
      if (!res.ok) {
        setFeedback({
          type: res.notConfigured && cfg.testActivationEnabled ? 'info' : 'error',
          text:
            res.error ||
            'Impossibile completare l\'operazione in questo momento. Riprova tra qualche istante.',
          canFallbackToTest: Boolean(!viaTest && res.notConfigured && cfg.testActivationEnabled),
        });
      } else if (viaTest) {
        setFeedback({
          type: 'success',
          text: `Abbonamento MESA Club Cuoco (${
            selectedInterval === 'annual' ? 'Annuale' : 'Mensile'
          }) attivato in modalità Test! Commissione MESA impostata al ${cfg.clubCommissionPct}% con piatti illimitati.`,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManage = async (action: ClubManageAction) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await onManageOrCancelClub(action);
      if (!res.ok) {
        setFeedback({
          type: res.notConfigured ? 'info' : 'error',
          text:
            res.error ||
            'Operazione non riuscita. Usa i comandi di gestione Test qui sotto o riprova.',
        });
      } else if (action !== 'portal') {
        setFeedback({
          type: 'success',
          text:
            action === 'cancel_test'
              ? 'Abbonamento Test disattivato: la tua cucina è tornata al piano di prova.'
              : `Formula aggiornata a ${
                  action === 'switch_annual' ? 'Annuale' : 'Mensile'
                }.`,
        });
        if (action === 'cancel_test') {
          setShowManagePanel(false);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in text-left">
      {/* Intestazione e Stato Attuale Cuoco */}
      <div
        className={`rounded-3xl p-6 sm:p-8 border-2 relative overflow-hidden ${
          clubActive
            ? 'bg-gradient-to-br from-amber-950 via-stone-900 to-black text-white border-amber-400/60 shadow-xl'
            : trialStatus.isTrialExhausted
              ? 'bg-gradient-to-br from-red-950 via-stone-900 to-black text-white border-red-500/60 shadow-xl'
              : 'bg-gradient-to-br from-emerald-950 via-stone-900 to-black text-white border-emerald-500/50 shadow-lg'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {clubActive ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400 text-black text-[10px] font-black uppercase tracking-widest shadow">
                  <Crown className="w-3.5 h-3.5" />
                  {tr(`MESA Club Cuoco • Commissione ${cfg.clubCommissionPct}%`, `MESA Club Chef • ${cfg.clubCommissionPct}% Commission`)}
                </span>
              ) : trialStatus.isTrialExhausted ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-red-500 text-white text-[10px] font-black uppercase tracking-widest">
                  {tr('Prova 1° Mese Conclusa', '1st Month Trial Ended')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest">
                  <ChefHat className="w-3.5 h-3.5" />
                  {tr(`1° Mese Gratuito • ${cfg.trialCommissionPct}% Commissione`, `Free 1st Month • ${cfg.trialCommissionPct}% Commission`)}
                </span>
              )}

              {!cfg.limitsEnabled && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  Beta Aperta: Nessun Blocco Attivo
                </span>
              )}
            </div>

            <h3 className="text-2xl sm:text-3xl font-black italic tracking-tight">
              {clubActive
                ? 'La tua cucina è in MESA Club'
                : trialStatus.isTrialExhausted
                  ? 'Hai completato il 1° mese di prova gratuita'
                  : '1° Mese di Prova Gratuita attivo per la tua cucina'}
            </h3>

            <p className="text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
              {clubActive
                ? `Piano ${
                    currentUser.billingInterval === 'annual' ? 'Annuale' : 'Mensile'
                  } attivo${
                    currentUser.subscriptionEndDate
                      ? ` fino al ${formatSubscriptionEndDateIt(currentUser.subscriptionEndDate)}`
                      : ''
                  }. Vendi piatti senza limiti con commissione MESA ridotta al ${
                    cfg.clubCommissionPct
                  }% (i clienti ordinano sempre gratis).`
                : trialStatus.isTrialExhausted
                  ? `Hai raggiunto il limite della prova gratuita (${trialStatus.dishesSold}/${trialStatus.maxDishesAllowed} piatti venduti o ${cfg.trialDurationDays} giorni trascorsi). Passa a MESA Club a € ${cfg.monthlyPriceEur.toFixed(
                      2
                    )}/mese con commissione al ${cfg.clubCommissionPct}% per continuare a vendere senza limiti.`
                  : `Nel tuo primo mese gratuito puoi vendere fino a ${trialStatus.maxDishesAllowed} piatti con ${cfg.trialCommissionPct}% di commissione MESA. Poi passi a MESA Club (€ ${cfg.monthlyPriceEur.toFixed(
                      2
                    )}/mese) con piatti illimitati e solo il ${cfg.clubCommissionPct}% di commissione.`}
            </p>
          </div>

          {/* Box Contatore Piatti Venduti & Giorni Prova */}
          <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 sm:p-5 min-w-[245px] shrink-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300 mb-1">
              {clubActive ? 'Vendite con MESA Club' : 'Stato 1° Mese di Prova'}
            </p>
            {clubActive ? (
              <div className="space-y-1">
                <p className="text-2xl font-black text-white">Piatti Illimitati</p>
                <p className="text-[11px] text-amber-200 font-bold">
                  Commissione MESA: {cfg.clubCommissionPct}% (tuo netto: {100 - cfg.clubCommissionPct}%)
                </p>
                <p className="text-[11px] text-stone-300">
                  {trialStatus.dishesSold}{' '}
                  {trialStatus.dishesSold === 1 ? 'piatto venduto' : 'piatti venduti'} finora
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-2xl font-black text-white">
                    {trialStatus.dishesSold}{' '}
                    <span className="text-sm font-bold text-stone-300">
                      / {trialStatus.maxDishesAllowed} piatti
                    </span>
                  </p>
                  <span className="text-[10px] font-black uppercase tracking-wider text-stone-200">
                    {trialStatus.daysRemaining > 0
                      ? `${trialStatus.daysRemaining} gg rimasti`
                      : '30 gg scaduti'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      trialStatus.isTrialExhausted
                        ? 'bg-red-500'
                        : usagePct >= 80
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
                <p className="text-[11px] text-emerald-300 font-bold">
                  Commissione attuale: {trialStatus.effectiveCommissionPct}% MESA
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Avvisi / Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border-2 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'info'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{feedback.text}</span>
          </div>
          {feedback.canFallbackToTest && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubscribe(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-black uppercase tracking-wider text-[10px] shrink-0 transition-colors"
            >
              Attiva subito in Modalità Test
            </button>
          )}
        </div>
      )}

      {/* Selettore Mensile / Annuale */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-stone-50 border border-stone-200 rounded-2xl p-4">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-stone-900">
            Scegli la formula MESA Club Cuoco
          </p>
          <p className="text-xs text-stone-500 font-medium">
            Predisposto per Stripe Billing (Modalità Test) • Disdici quando vuoi senza vincoli
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-stone-200">
          <button
            type="button"
            onClick={() => setSelectedInterval('monthly')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
              selectedInterval === 'monthly'
                ? 'bg-black text-white shadow'
                : 'text-stone-600 hover:text-black'
            }`}
          >
            Mensile • € {cfg.monthlyPriceEur.toFixed(2)}
          </button>
          <button
            type="button"
            onClick={() => setSelectedInterval('annual')}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
              selectedInterval === 'annual'
                ? 'bg-amber-500 text-black shadow'
                : 'text-stone-600 hover:text-black'
            }`}
          >
            <span>Annuale</span>
            <span className="px-1.5 py-0.5 rounded-md bg-black/10 text-[9px] font-black">
              -{savingsPct}%
            </span>
          </button>
        </div>
      </div>

      {/* Confronto Piani Cuoco: 1° Mese Prova Gratuita vs MESA Club Cuoco */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1° Mese Gratuito */}
        <div
          className={`rounded-3xl p-6 sm:p-7 border-2 flex flex-col justify-between ${
            !clubActive ? 'border-emerald-600 bg-white shadow-md' : 'border-stone-200 bg-stone-50/70'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  Per iniziare senza rischi
                </p>
                <h4 className="text-xl font-black text-stone-900">1° Mese di Prova</h4>
              </div>
              {!clubActive && (
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    trialStatus.isTrialExhausted
                      ? 'bg-red-100 text-red-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {trialStatus.isTrialExhausted ? 'Concluso' : 'Piano Attuale'}
                </span>
              )}
            </div>

            <div className="space-y-0.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-stone-900">Gratis</span>
                <span className="text-xs font-bold text-stone-500">
                  per {cfg.trialDurationDays} giorni
                </span>
              </div>
              <p className="text-xs font-black text-emerald-700 flex items-center gap-1">
                <Percent className="w-3.5 h-3.5" />
                {cfg.trialCommissionPct}% di commissione MESA sui tuoi piatti
              </p>
            </div>

            <ul className="space-y-3 text-xs sm:text-sm text-stone-700 font-medium">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Fino a <strong>{cfg.trialMaxDishesSold} piatti venduti</strong> nel primo mese di prova
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{cfg.trialCommissionPct}% di commissione MESA</strong>: incassi il 100% sui primi{' '}
                  {cfg.trialMaxDishesSold} piatti
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Vetrina Cuoco completa, QR Code personale e notifiche ordini</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>I tuoi clienti ordinano sempre gratuitamente senza limiti</span>
              </li>
            </ul>
          </div>

          <div className="pt-6 mt-6 border-t border-stone-200">
            <div className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-stone-100 text-stone-600 text-xs font-black uppercase tracking-wider flex items-center justify-center">
              {!clubActive
                ? trialStatus.isTrialExhausted
                  ? 'Limite prova raggiunto — Passa a MESA Club'
                  : `Attivo (${trialStatus.dishesSold}/${trialStatus.maxDishesAllowed} piatti venduti)`
                : 'Prova iniziale completata'}
            </div>
          </div>
        </div>

        {/* Card MESA Club Cuoco */}
        <div
          className={`rounded-3xl p-6 sm:p-7 border-2 flex flex-col justify-between relative overflow-hidden ${
            clubActive
              ? 'border-amber-500 bg-gradient-to-b from-amber-50/70 to-white shadow-xl'
              : 'border-amber-400 bg-gradient-to-b from-amber-50/40 to-white shadow-lg'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5" /> Piano Professionale Cuoco
                </p>
                <h4 className="text-xl font-black text-stone-900">MESA Club Cuoco</h4>
              </div>
              {clubActive ? (
                <span className="px-3 py-1 rounded-full bg-amber-500 text-black text-[10px] font-black uppercase tracking-wider">
                  Attivo
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider">
                  Piatti Illimitati
                </span>
              )}
            </div>

            <div>
              {selectedInterval === 'annual' ? (
                <div className="space-y-0.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-stone-900">
                      € {cfg.annualPriceEur.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-stone-500">/ anno</span>
                  </div>
                  <p className="text-[11px] font-bold text-emerald-700">
                    Pari a € {annualMonthlyEquivalent.toFixed(2)} / mese (risparmi il {savingsPct}%)
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-stone-900">
                      € {cfg.monthlyPriceEur.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-stone-500">/ mese</span>
                  </div>
                  <p className="text-[11px] font-medium text-stone-500">
                    Oppure € {cfg.annualPriceEur.toFixed(2)} / anno con il piano annuale
                  </p>
                </div>
              )}
              <p className="text-xs font-black text-amber-700 flex items-center gap-1 mt-1">
                <Percent className="w-3.5 h-3.5" />
                Solo {cfg.clubCommissionPct}% di commissione MESA (invece del {standardCommissionPct}%)
              </p>
            </div>

            <ul className="space-y-3 text-xs sm:text-sm text-stone-800 font-medium">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Piatti vendibili illimitati</strong> ogni mese senza alcun tetto
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Commissione dimezzata al {cfg.clubCommissionPct}%</strong>: trattieni il{' '}
                  {100 - cfg.clubCommissionPct}% di ogni ordine
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Badge ufficiale &ldquo;MESA Club&rdquo;</strong> sul tuo profilo Cuoco
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Gestione trasparente tramite <strong>Stripe Billing</strong> (disdetta in 1 clic)
                </span>
              </li>
            </ul>
          </div>

          <div className="pt-6 mt-6 border-t border-amber-200/70 space-y-2.5">
            {!clubActive ? (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSubscribe(false)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-black font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all active:scale-[0.99] disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>
                    {isSubmitting
                      ? 'Collegamento in corso...'
                      : `Attiva MESA Club (${
                          selectedInterval === 'annual' ? 'Annuale' : 'Mensile'
                        })`}
                  </span>
                </button>
                {cfg.testActivationEnabled && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSubscribe(true)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-stone-900 hover:bg-black text-amber-300 font-black uppercase tracking-wider text-[11px] flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Attiva MESA Club (Prova Test immediata)</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowManagePanel((prev) => !prev)}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-stone-900 hover:bg-black text-white font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span>{showManagePanel ? 'Chiudi gestione abbonamento' : 'Gestisci abbonamento'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pannello "Gestisci abbonamento" per i Cuochi iscritti MESA Club */}
      {clubActive && showManagePanel && (
        <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/40 p-6 space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-black text-stone-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-amber-600" />
                Gestione Abbonamento MESA Club Cuoco
              </h4>
              <p className="text-xs text-stone-600 font-medium mt-0.5">
                Stato: <strong>{subStatus === 'trial' ? 'Periodo di prova' : 'Attivo'}</strong> •
                Formula:{' '}
                <strong>
                  {currentUser.billingInterval === 'annual' ? 'Annuale' : 'Mensile'}
                </strong>
                {currentUser.subscriptionEndDate
                  ? ` • Prossimo rinnovo: ${formatSubscriptionEndDateIt(
                      currentUser.subscriptionEndDate
                    )}`
                  : ''}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-300 text-[10px] font-black uppercase tracking-wider text-amber-900 self-start sm:self-auto">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              Stripe Billing Test Ready
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleManage('portal')}
              className="min-h-[46px] px-4 py-3 rounded-2xl bg-black hover:bg-stone-800 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>Portale Stripe Billing</span>
            </button>

            {cfg.testActivationEnabled && (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    handleManage(
                      currentUser.billingInterval === 'annual'
                        ? 'switch_monthly'
                        : 'switch_annual'
                    )
                  }
                  className="min-h-[46px] px-4 py-3 rounded-2xl bg-white hover:bg-amber-100 border border-amber-300 text-stone-900 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>
                    Passa a {currentUser.billingInterval === 'annual' ? 'Mensile' : 'Annuale'} (Test)
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleManage('cancel_test')}
                  className="min-h-[46px] px-4 py-3 rounded-2xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Disattiva Abbonamento</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
