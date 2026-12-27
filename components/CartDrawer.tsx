import React, { useMemo, useEffect, useState } from 'react';
import { X, Minus, Plus, ShoppingBag, CalendarClock, Truck, Store, Info, Sparkles, ArrowLeft, UtensilsCrossed, Clock, AlertCircle, Banknote, CreditCard, CheckCircle } from 'lucide-react';
import { CartItem, Dish, Chef, PaymentSettings } from '../types';
import { isChefBookable, isItemAvailableSoon, validateBetaOrderSubmission, BetaOrderValidationResult } from '../utils/chefUtils';
import { DEFAULT_PAYMENT_SETTINGS } from '../utils/orderUtils';
import { DISH_IMAGE_PLACEHOLDER, resolveAuthenticDishImage } from '../utils/dishImage';
import { useLanguage } from '../utils/i18n';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onCheckout: (total: number) => Promise<void> | void;
  onAddDish: (dish: Dish) => void;
  availableChefs: Chef[];
  paymentSettings?: PaymentSettings;
}

const DEFAULT_FOOD_IMAGE = DISH_IMAGE_PLACEHOLDER;

export const CartDrawer: React.FC<CartDrawerProps> = ({ 
  isOpen, 
  onClose, 
  cart, 
  onUpdateQuantity, 
  onCheckout,
  onAddDish,
  availableChefs,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
}) => {
  const { tr } = useLanguage();
  const deliveryFeeBase = 2.50;
  const [checkoutError, setCheckoutError] = useState<BetaOrderValidationResult | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  const hasDeliveryItem = cart.some(item => item.deliveryMode === 'delivery');
  const deliveryTotal = hasDeliveryItem ? deliveryFeeBase : 0;
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const total = subtotal + deliveryTotal;

  useEffect(() => {
    setCheckoutError(null);
  }, [isOpen, cart]);

  // Lock body scroll and listen for Escape key when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = 'auto';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  const suggestedDishes = useMemo(() => {
    if (cart.length === 0) return [];
    const activeChefIds = Array.from(new Set(cart.map(item => item.chefId).filter(Boolean)));
    if (activeChefIds.length !== 1) return [];

    const sameChef = availableChefs.find(c => c.id === activeChefIds[0]);
    if (!sameChef || !isChefBookable(sameChef)) return [];

    const cartDishIds = new Set(cart.map(i => i.id));
    return sameChef.dishes
      .filter(d => !cartDishIds.has(d.id) && !isItemAvailableSoon(d, availableChefs))
      .slice(0, 3);
  }, [cart, availableChefs]);

  const hasAvailableSoonItems = useMemo(
    () => cart.some(item => isItemAvailableSoon(item, availableChefs)),
    [cart, availableChefs]
  );

  const handleConfirmOrderClick = async () => {
    const validation = validateBetaOrderSubmission(cart, availableChefs, 'cart');
    if (!validation.ok) {
      setCheckoutError(validation);
      await onCheckout(total);
      return;
    }
    setCheckoutError(null);
    setIsSubmittingOrder(true);
    try {
      await onCheckout(total);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
        onClick={onClose} 
        aria-label="Chiudi carrello"
      />
      
      <div className="relative z-10 w-full max-w-lg max-h-[90dvh] flex flex-col bg-white rounded-[2rem] shadow-2xl overflow-hidden animate-fade-in-up">
          
          <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-100 bg-white shadow-sm">
            <div className="flex items-center space-x-3 min-w-0">
              <button 
                onClick={onClose} 
                className="p-2 hover:bg-gray-100 rounded-xl text-gray-600 transition-colors flex items-center gap-1.5 text-xs font-black uppercase tracking-wider shrink-0"
                title="Torna alla navigazione"
              >
                <ArrowLeft className="w-4 h-4 text-orange-600 shrink-0" />
                <span className="hidden xs:inline">Menu</span>
              </button>
              <h2 className="text-lg sm:text-xl font-black text-gray-900 flex items-center min-w-0">
                <ShoppingBag className="w-5 h-5 mr-2 text-orange-600 shrink-0" />
                <span className="truncate">{tr('Prenotazioni', 'Your Cart')}</span>
              </h2>
            </div>
            <button 
              onClick={onClose} 
              className="p-2 hover:bg-orange-50 rounded-full text-gray-400 hover:text-orange-600 transition-colors shrink-0"
              title="Chiudi"
            >
              <X className="w-6 h-6 shrink-0" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-gray-50/50">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-5 py-12">
                <div className="w-20 h-20 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center shadow-inner">
                  <ShoppingBag className="w-10 h-10" />
                </div>
                <div className="text-center space-y-1">
                  <h3 className="text-lg font-black text-gray-800">{tr('Carrello MESA Vuoto', 'Your MESA Cart is Empty')}</h3>
                  <p className="text-xs text-gray-500 font-medium max-w-xs">{tr('Non hai ancora aggiunto piatti. Esplora le specialità dei nostri cuochi autentici!', "You haven't added any dishes yet. Explore authentic homemade specialties from local chefs!")}</p>
                </div>
                <button
                  onClick={onClose}
                  className="mt-2 px-6 py-3.5 bg-orange-600 hover:bg-black text-white text-xs font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-orange-200 transition-all transform active:scale-95 flex items-center gap-2"
                >
                  <UtensilsCrossed className="w-4 h-4" />
                  {tr('Sfoglia il Menu Ora', 'Browse Menu Now')}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center text-xs font-black text-gray-400 uppercase tracking-widest px-1">
                  <span>{tr('Piatti Selezionati', 'Selected Dishes')} ({cart.reduce((a, c) => a + c.quantity, 0)})</span>
                  <button onClick={onClose} className="text-orange-600 hover:underline">{tr('Aggiungi altri piatti +', 'Add more dishes +')}</button>
                </div>
                
                {cart.map((item, idx) => {
                  const itemAvailableSoon = isItemAvailableSoon(item, availableChefs);
                  return (
                  <div key={`${item.id}-${idx}`} className="flex flex-col bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-start space-x-4">
                      <img 
                        src={resolveAuthenticDishImage(item) || resolveAuthenticDishImage({ id: item.id, image: availableChefs.find(c => c.id === item.chefId)?.dishes.find(d => d.id === item.id)?.image }) || DEFAULT_FOOD_IMAGE} 
                        alt={item.name} 
                        onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_FOOD_IMAGE; }}
                        className="w-16 h-16 rounded-xl object-cover shrink-0" 
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start gap-2">
                           <h3 className="text-sm font-bold text-gray-900 line-clamp-1">{item.name}</h3>
                           {item.deliveryMode === 'delivery' ? (
                             <Truck className="w-4 h-4 text-orange-500 shrink-0" />
                           ) : (
                             <Store className="w-4 h-4 text-gray-400 shrink-0" />
                           )}
                        </div>
                        <p className="text-sm font-medium text-orange-600 mb-1">€ {item.price.toFixed(2)}</p>
                        {itemAvailableSoon && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider mb-1.5">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{tr('Disponibile a breve', 'Coming Soon')}</span>
                          </div>
                        )}
                        
                        <div className="flex items-center text-xs text-gray-500 mb-2 bg-gray-50 px-2 py-1 rounded-md w-fit">
                          <CalendarClock className="w-3 h-3 mr-1.5 shrink-0" />
                          <span>{item.scheduledDate} - {item.scheduledTime}</span>
                        </div>
                        
                        {/* Customizations display */}
                        {(item.preferences.spiceLevel > 0 || item.preferences.notes) && (
                          <div className="text-[10px] text-gray-400 bg-gray-50 p-2 rounded mb-2 space-y-1">
                            {item.preferences.spiceLevel > 0 && <div>🌶️ Piccantezza: {item.preferences.spiceLevel}/3</div>}
                            {item.preferences.notes && <div className="italic">"{item.preferences.notes}"</div>}
                          </div>
                        )}

                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center space-x-2 bg-gray-50 rounded-lg p-1">
                            <button 
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, -1)}
                              aria-label="Diminuisci quantità"
                              className="w-9 h-9 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:text-orange-600 shadow-sm shrink-0"
                            >
                              <Minus className="w-3.5 h-3.5 shrink-0" />
                            </button>
                            <span className="text-sm font-bold w-6 text-center">{item.quantity}</span>
                            <button 
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, 1)}
                              aria-label="Aumenta quantità"
                              className="w-9 h-9 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:text-orange-600 shadow-sm shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          </div>
                          <div className="font-bold text-gray-900 text-sm">
                            € {(item.price * item.quantity).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            {/* Suggested Dishes Section */}
            {suggestedDishes.length > 0 && (
              <div className="mt-8 pt-6 border-t border-gray-200">
                <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center">
                  <Sparkles className="w-4 h-4 mr-2 text-yellow-500" />
                  {tr('Completa il tuo ordine', 'Complete your order')}
                </h3>
                <div className="space-y-3">
                  {suggestedDishes.map((dish) => (
                    <div key={dish.id} className="flex items-center bg-white p-2 rounded-xl border border-gray-100 hover:border-orange-200 transition-colors">
                      <img 
                        src={dish.image || DEFAULT_FOOD_IMAGE} 
                        alt={dish.name} 
                        onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_FOOD_IMAGE; }}
                        className="w-12 h-12 rounded-lg object-cover mr-3" 
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-gray-900 truncate">{dish.name}</h4>
                        <p className="text-xs text-orange-600 font-medium">€ {dish.price.toFixed(2)}</p>
                      </div>
                      <button 
                        onClick={() => onAddDish(dish)}
                        className="p-2 bg-gray-100 hover:bg-orange-600 hover:text-white rounded-lg text-gray-600 transition-colors ml-2"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div className="shrink-0 sticky bottom-0 z-20 border-t border-gray-200 px-5 sm:px-6 pt-4 pb-sticky-safe bg-white shadow-[0_-6px_20px_-8px_rgba(0,0,0,0.12)]">
              <div className="space-y-3 mb-5">
                <div className="flex justify-between text-sm text-gray-600 font-medium">
                  <span>{tr('Subtotale', 'Subtotal')}</span>
                  <span>€ {subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-600 font-medium">
                  <span className="flex items-center">
                    {tr('Costi di Consegna', 'Delivery Fee')}
                    <Info className="w-3 h-3 ml-1 text-gray-400" />
                  </span>
                  <span>€ {deliveryTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xl font-extrabold text-gray-900 pt-3 border-t border-dashed border-gray-200">
                  <span>{tr('Totale', 'Total')}</span>
                  <span className="text-orange-600">€ {total.toFixed(2)}</span>
                </div>
              </div>
              {hasAvailableSoonItems && (
                <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-left">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <p className="text-[11px] font-semibold text-amber-900 leading-snug">
                    Alcuni piatti nel carrello sono contrassegnati come "Disponibile a breve": potrai procedere all'invio definitivo solo per i cuochi verificati e attivi nella public beta.
                  </p>
                </div>
              )}
              {checkoutError && !checkoutError.ok && (
                <div className="mb-3 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-left">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    {checkoutError.title && (
                      <p className="text-[11px] font-black uppercase tracking-wider text-red-900">
                        {checkoutError.title}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-red-950 leading-snug">
                      {checkoutError.message}
                    </p>
                  </div>
                </div>
              )}
              <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-orange-50 border border-orange-200 flex items-center gap-2.5 text-left">
                {paymentSettings.stripeEnabled ? (
                  <CreditCard className="w-4 h-4 text-orange-600 shrink-0" />
                ) : (
                  <Banknote className="w-4 h-4 text-orange-600 shrink-0" />
                )}
                <p className="text-xs font-bold text-orange-950 leading-snug">
                  {paymentSettings.stripeEnabled && paymentSettings.directPaymentEnabled
                    ? tr(
                        'Paga online (Carta / Apple Pay / Google Pay) o direttamente al ritiro/consegna',
                        'Pay online (Card / Apple Pay / Google Pay) or directly on pickup/delivery'
                      )
                    : paymentSettings.stripeEnabled
                      ? tr(
                          'Pagamento elettronico sicuro con Stripe (Carta, Apple Pay, Google Pay)',
                          'Secure online payment via Stripe (Card, Apple Pay, Google Pay)'
                        )
                      : tr(
                          'Pagamento diretto al ritiro o alla consegna',
                          'Direct payment upon pickup or delivery'
                        )}
                </p>
              </div>
              <button 
                type="button"
                disabled={isSubmittingOrder}
                onClick={() => void handleConfirmOrderClick()}
                className="w-full min-h-[48px] py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black text-base uppercase tracking-wider rounded-2xl shadow-xl transition-all active:scale-95 flex items-center justify-center space-x-2 border-b-4 border-orange-800 disabled:opacity-60"
              >
                <CheckCircle className="w-5 h-5 shrink-0" />
                <span>{isSubmittingOrder ? tr('Apertura...', 'Opening...') : tr('Procedi al Pagamento', 'Proceed to Checkout')}</span>
              </button>
              
              <button
                type="button"
                onClick={onClose}
                className="w-full mt-2 min-h-[44px] py-2 text-center text-xs font-bold text-gray-500 hover:text-orange-600 transition-colors"
              >
                ← Continua a sfogliare il menu
              </button>
            </div>
          )}
      </div>
    </div>
  );
};
