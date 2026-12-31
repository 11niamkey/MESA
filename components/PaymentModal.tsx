import React, { useState, useEffect } from 'react';
import {
  X,
  Banknote,
  CreditCard,
  CheckCircle,
  AlertCircle,
  ShoppingBag,
  Truck,
  Store,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { CartItem, Chef, PaymentMethod, PaymentSettings } from '../types';
import { BetaOrderValidationResult, validateBetaOrderSubmission } from '../utils/chefUtils';
import { DEFAULT_PAYMENT_SETTINGS } from '../utils/orderUtils';
import { useBackOverlay } from '../utils/backOverlay';
import { useLanguage } from '../utils/i18n';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  total: number;
  cart: CartItem[];
  availableChefs: Chef[];
  paymentSettings?: PaymentSettings;
  onConfirmDirect: () => Promise<void> | void;
  onConfirmStripe: () => Promise<{ ok: boolean; error?: string; notConfigured?: boolean }>;
  onBackToCart?: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  total,
  cart,
  availableChefs,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  onConfirmDirect,
  onConfirmStripe,
  onBackToCart,
}) => {
  const { tr } = useLanguage();
  const stripeEnabled = paymentSettings.stripeEnabled;
  const directEnabled = paymentSettings.directPaymentEnabled;

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(() =>
    stripeEnabled ? 'stripe' : 'direct'
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [validationError, setValidationError] = useState<BetaOrderValidationResult | null>(null);
  const [stripeError, setStripeError] = useState<string | null>(null);

  useBackOverlay('payment-checkout-modal', isOpen, () => {
    if (!isProcessing) onClose();
  });

  useEffect(() => {
    if (isOpen) {
      setValidationError(null);
      setStripeError(null);
      setIsProcessing(false);
      if (stripeEnabled && !directEnabled) {
        setSelectedMethod('stripe');
      } else if (!stripeEnabled && directEnabled) {
        setSelectedMethod('direct');
      } else {
        setSelectedMethod(stripeEnabled ? 'stripe' : 'direct');
      }
    }
  }, [isOpen, stripeEnabled, directEnabled]);

  if (!isOpen) return null;

  const isDelivery = cart.some((i) => i.deliveryMode === 'delivery');
  const itemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const chefName = availableChefs.find((c) => c.id === cart[0]?.chefId)?.name || 'Chef MESA';

  const handleConfirm = async () => {
    const validation = validateBetaOrderSubmission(cart, availableChefs, 'cart');
    if (!validation.ok) {
      setValidationError(validation);
      return;
    }

    setValidationError(null);
    setStripeError(null);
    setIsProcessing(true);

    try {
      if (selectedMethod === 'stripe') {
        const res = await onConfirmStripe();
        if (!res.ok) {
          setStripeError(
            res.error ||
              'Impossibile avviare il pagamento online con Stripe. Riprova o scegli il pagamento diretto.'
          );
          setIsProcessing(false);
        }
        // Se ok === true il browser sta già reindirizzando a Stripe Checkout
        return;
      }

      await onConfirmDirect();
      setIsProcessing(false);
      onClose();
    } catch {
      setStripeError('Si è verificato un errore durante l\'invio dell\'ordine. Riprova.');
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Scelta modalità di pagamento"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => {
          if (!isProcessing) onClose();
        }}
      />

      <div className="relative z-10 bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden border-t-8 border-orange-600 animate-fade-in-up">
        {/* Header fisso */}
        <div className="shrink-0 px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight truncate">
              {tr('Conferma & Modalità di Pagamento', 'Confirm & Payment Method')}
            </h2>
            <p className="text-xs text-gray-500 font-medium truncate">
              {tr(`Cucina di ${chefName}`, `${chefName}'s Kitchen`)}
            </p>
          </div>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            aria-label="Chiudi"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white border border-gray-200 text-gray-400 hover:text-gray-700 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenuto scorrevole */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 text-left">
          {/* Riepilogo importo */}
          <div className="bg-orange-50/80 border border-orange-200 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-black text-orange-700 uppercase tracking-widest">
                {tr('Totale Ordine', 'Order Total')}
              </p>
              <div className="text-3xl font-black text-orange-700 mt-0.5">
                € {total.toFixed(2)}
              </div>
              <p className="text-xs font-semibold text-orange-900/80 mt-1 flex items-center gap-1.5">
                {isDelivery ? <Truck className="w-3.5 h-3.5 shrink-0" /> : <Store className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  {itemsCount} {itemsCount === 1 ? tr('piatto', 'dish') : tr('piatti', 'dishes')} •{' '}
                  {isDelivery
                    ? tr('Consegna a domicilio (incl. €2,50)', 'Home delivery (incl. €2.50)')
                    : tr('Ritiro presso il cuoco', 'Pickup from chef')}
                </span>
              </p>
            </div>
            <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-white border border-orange-100 items-center justify-center text-orange-600 shrink-0 shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>

          {/* Scelta metodo di pagamento */}
          <div className="space-y-3">
            <p className="text-[11px] font-black uppercase tracking-widest text-gray-500">
              {tr('Scegli come pagare', 'Choose how to pay')}
            </p>

            {stripeEnabled && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setSelectedMethod('stripe');
                  setStripeError(null);
                }}
                className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                  selectedMethod === 'stripe'
                    ? 'border-orange-600 bg-orange-50/50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    selectedMethod === 'stripe'
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-black text-sm text-gray-900">
                      {tr('Paga online con Carta, Apple Pay o Google Pay', 'Pay online with Card, Apple Pay or Google Pay')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {paymentSettings.stripeMode === 'test' && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                          {tr('Modalità Test', 'Test Mode')}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Stripe
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                    {tr(
                      'Pagamento elettronico crittografato su pagina sicura Stripe Checkout. Nessun dato della carta transita dai server MESA.',
                      'Encrypted online payment via secure Stripe Checkout. No card details ever touch MESA servers.'
                    )}
                  </p>
                </div>
              </button>
            )}

            {directEnabled && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setSelectedMethod('direct');
                  setStripeError(null);
                }}
                className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3.5 ${
                  selectedMethod === 'direct'
                    ? 'border-orange-600 bg-orange-50/50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-orange-300'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    selectedMethod === 'direct'
                      ? 'bg-orange-600 text-white'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="font-black text-sm text-gray-900 block">
                    {tr(
                      `Pagamento diretto ${isDelivery ? 'alla consegna' : 'al ritiro'}`,
                      `Direct payment ${isDelivery ? 'on delivery' : 'on pickup'}`
                    )}
                  </span>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                    {tr(
                      `Saldi l'importo direttamente allo chef al momento ${isDelivery ? 'della consegna a domicilio' : 'del ritiro in sede'}.`,
                      `Pay the chef directly upon ${isDelivery ? 'home delivery' : 'pickup'}.`
                    )}
                  </p>
                </div>
              </button>
            )}

            {!stripeEnabled && (
              <div className="p-3.5 rounded-2xl border border-dashed border-gray-200 bg-gray-50 flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-xl bg-gray-200/80 text-gray-500 flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-gray-700">
                    {tr('Pagamento online — In standby', 'Online payment — On standby')}
                  </p>
                  <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
                    {tr(
                      'Carta, Apple Pay e Google Pay saranno attivati prossimamente.',
                      'Card, Apple Pay and Google Pay will be activated soon.'
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Eventuale errore validazione beta */}
          {validationError && !validationError.ok && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {validationError.title && (
                    <p className="text-xs font-black uppercase tracking-wider text-amber-900">
                      {validationError.title}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-amber-950 leading-relaxed">
                    {validationError.message}
                  </p>
                </div>
              </div>
              {onBackToCart && (
                <button
                  type="button"
                  onClick={onBackToCart}
                  className="w-full min-h-[44px] py-2.5 px-3 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Torna al Carrello</span>
                </button>
              )}
            </div>
          )}

          {/* Eventuale errore Stripe */}
          {stripeError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-black uppercase tracking-wider text-red-900">
                    Pagamento online non avviato
                  </p>
                  <p className="text-xs font-medium text-red-950 leading-relaxed">
                    {stripeError}
                  </p>
                </div>
              </div>
              {directEnabled && selectedMethod === 'stripe' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMethod('direct');
                    setStripeError(null);
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white border border-red-200 hover:bg-orange-50 hover:border-orange-300 text-xs font-black uppercase tracking-wider text-gray-900 transition-colors"
                >
                  Usa invece il Pagamento Diretto {isDelivery ? 'alla consegna' : 'al ritiro'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sticky Action Bar fissa in basso */}
        <div className="shrink-0 sticky bottom-0 z-20 px-5 sm:px-6 pt-3 pb-sticky-safe bg-gray-50 border-t border-gray-200 space-y-2.5 shadow-[0_-6px_20px_-8px_rgba(0,0,0,0.12)]">
          <p className="text-[10px] text-gray-500 font-medium leading-snug text-center">
            {tr(
              'MESA agisce solo come piattaforma intermediaria: preparazione, qualità, allergeni e ritiro/consegna sono sotto esclusiva responsabilità del cuoco indipendente.',
              'MESA acts strictly as a technology intermediary platform: food preparation, quality, allergens, and pickup/delivery are the sole responsibility of the independent chef.'
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-black uppercase tracking-wider text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {tr('Annulla', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => void handleConfirm()}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isProcessing ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                  <span>{selectedMethod === 'stripe' ? tr('Apertura Stripe...', 'Opening Stripe...') : tr('Invio ordine...', 'Sending order...')}</span>
                </>
              ) : selectedMethod === 'stripe' ? (
                <>
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>{tr(`Paga € ${total.toFixed(2)} con Stripe`, `Pay € ${total.toFixed(2)} with Stripe`)}</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>{tr(`Conferma Ordine (€ ${total.toFixed(2)})`, `Confirm Order (€ ${total.toFixed(2)})`)}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
