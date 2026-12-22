import React from 'react';
import { ShoppingBag, AlertCircle, X } from 'lucide-react';
import { useBackOverlay } from '../utils/backOverlay';

interface SwitchChefCartModalProps {
  isOpen: boolean;
  currentChefName: string;
  newChefName: string;
  newDishName: string;
  onCancel: () => void;
  onConfirmSwitch: () => void;
}

export const SwitchChefCartModal: React.FC<SwitchChefCartModalProps> = ({
  isOpen,
  currentChefName,
  newChefName,
  newDishName,
  onCancel,
  onConfirmSwitch,
}) => {
  useBackOverlay('switch-chef-cart', isOpen, onCancel);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Inizia un nuovo carrello">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-orange-100 overflow-hidden flex flex-col max-h-[90dvh] animate-fade-in-up">
        <div className="px-6 py-4 bg-orange-50/70 border-b border-orange-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-gray-900 truncate">
              Iniziare un nuovo carrello?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Chiudi"
            className="p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-3 text-left">
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs font-semibold text-amber-950 leading-relaxed">
              Ogni ordine su MESA viene preparato da un solo cuoco alla volta.
            </p>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed">
            Nel carrello hai già piatti di <strong className="text-gray-900">{currentChefName}</strong>. Vuoi svuotare il carrello attuale e aggiungere <strong className="text-orange-600">&ldquo;{newDishName}&rdquo;</strong> di <strong className="text-gray-900">{newChefName}</strong>?
          </p>
        </div>

        <div className="sticky bottom-0 z-20 px-6 pt-3.5 pb-sticky-safe bg-gray-50 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-black uppercase tracking-wider text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Mantieni attuale
          </button>
          <button
            type="button"
            onClick={onConfirmSwitch}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-xs font-black uppercase tracking-wider text-white shadow-md transition-colors"
          >
            Svuota e aggiungi
          </button>
        </div>
      </div>
    </div>
  );
};
