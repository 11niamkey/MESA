import React, { useState, useEffect } from 'react';
import {
  MapPin,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Navigation,
  Compass,
  Search,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  ShieldCheck
} from 'lucide-react';
import { Chef } from '../types';
import {
  PORDENONE_COMUNI,
  PordenoneComune,
  UK_CITIES,
  UkCity,
  findPordenoneComune,
  findUkCity,
  isPordenoneLocation,
  isUkLocation
} from './italianTerritoryData';
import { useLanguage } from '../utils/i18n';

interface AddressGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddressVerified: (address: string) => void;
  availableChefs: Chef[];
}

const FEATURED_PN_COMUNI = [
  'Pordenone',
  'Sacile',
  'Cordenons',
  'Porcia',
  'San Vito al Tagliamento',
  'Spilimbergo',
  'Maniago',
  'Azzano Decimo'
];

const FEATURED_UK_CITIES = [
  'London',
  'Manchester',
  'Birmingham',
  'Bristol',
  'Liverpool',
  'Leeds',
  'Edinburgh',
  'Oxford'
];

export const AddressGateModal: React.FC<AddressGateModalProps> = ({
  isOpen,
  onClose,
  onAddressVerified,
  availableChefs
}) => {
  const { isEn, tr } = useLanguage();
  const [addressInput, setAddressInput] = useState('');
  const [suggestions, setSuggestions] = useState<Array<{ label: string; zip: string; zoneExample?: string; isUk?: boolean }>>([]);
  const [selectedMatch, setSelectedMatch] = useState<{
    name: string;
    zip: string;
    zoneExample?: string;
    localChefCount: number;
  } | null>(null);

  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'checking' | 'active' | 'inactive'>('idle');
  const [showComuniBrowser, setShowComuniBrowser] = useState(false);

  const getChefCountForComune = (comuneName: string) => {
    const normalized = comuneName.toLowerCase();
    return availableChefs.filter(c => c.location.toLowerCase().includes(normalized)).length;
  };

  useEffect(() => {
    const query = addressInput.trim().toLowerCase();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    const pnMatches = PORDENONE_COMUNI.filter(
      comune =>
        comune.name.toLowerCase().includes(query) ||
        comune.zip.includes(query) ||
        (comune.zoneExample || '').toLowerCase().includes(query)
    ).map((c) => ({
      label: `${c.name} (PN)`,
      zip: c.zip,
      zoneExample: c.zoneExample,
      isUk: false,
    }));

    const ukMatches = UK_CITIES.filter(
      (city) =>
        city.name.toLowerCase().includes(query) ||
        city.postcodePrefix.toLowerCase().includes(query) ||
        city.region.toLowerCase().includes(query)
    ).map((c) => ({
      label: `${c.name}, UK`,
      zip: c.postcodePrefix,
      zoneExample: c.region,
      isUk: true,
    }));

    const combined = isEn ? [...ukMatches, ...pnMatches] : [...pnMatches, ...ukMatches];
    setSuggestions(combined.slice(0, 6));
  }, [addressInput, isEn]);

  const activateLocation = (label: string, zip: string, zoneExample?: string, matchName?: string) => {
    setAddressInput(label);
    setSuggestions([]);
    setSelectedMatch({
      name: label,
      zip,
      zoneExample,
      localChefCount: getChefCountForComune(matchName || label)
    });
    setVerificationStatus('active');
  };

  const activateComune = (comune: PordenoneComune, displayLabel?: string) => {
    const label = displayLabel || `${comune.name} (PN)`;
    activateLocation(label, comune.zip, comune.zoneExample, comune.name);
  };

  const activateUkCity = (city: UkCity, displayLabel?: string) => {
    const label = displayLabel || `${city.name}, UK`;
    activateLocation(label, city.postcodePrefix, city.region, city.name);
  };

  const handleVerify = (input: string) => {
    if (!input.trim()) return;

    setVerificationStatus('checking');
    setSuggestions([]);

    setTimeout(() => {
      const matchedUk = findUkCity(input);
      if (matchedUk) {
        activateUkCity(matchedUk, input.trim().length > matchedUk.name.length ? input.trim() : `${matchedUk.name}, UK`);
        return;
      }

      if (isUkLocation(input)) {
        activateLocation(input.trim(), 'UK', 'United Kingdom', input.trim());
        return;
      }

      const matchedComune = findPordenoneComune(input);
      if (matchedComune) {
        activateComune(matchedComune, input.includes('(PN)') ? input.trim() : `${matchedComune.name} (PN)`);
        return;
      }

      const zipMatch = PORDENONE_COMUNI.find(c => input.trim().includes(c.zip));
      if (zipMatch) {
        activateComune(zipMatch, `${zipMatch.name} (PN) • CAP ${zipMatch.zip}`);
        return;
      }

      if (isPordenoneLocation(input)) {
        activateLocation(input.trim(), '33170', 'Provincia di Pordenone', 'Pordenone');
        return;
      }

      setSelectedMatch(null);
      setVerificationStatus('inactive');
    }, 350);
  };

  const handleQuickSelectUk = (cityName: string) => {
    const city = UK_CITIES.find((c) => c.name === cityName);
    if (!city) return;
    setVerificationStatus('checking');
    setTimeout(() => {
      activateUkCity(city);
    }, 200);
  };

  const handleQuickSelect = (comuneName: string) => {
    const comune = PORDENONE_COMUNI.find(c => c.name === comuneName);
    if (!comune) return;
    setVerificationStatus('checking');
    setTimeout(() => {
      activateComune(comune);
    }, 250);
  };

  const handleGeolocate = () => {
    setVerificationStatus('checking');
    setTimeout(() => {
      const pordenone = PORDENONE_COMUNI[0];
      activateComune(pordenone, 'Pordenone (PN), Centro');
    }, 600);
  };

  const handleProceed = () => {
    const finalAddress = selectedMatch?.name || addressInput.trim();
    if (finalAddress) {
      onAddressVerified(finalAddress);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div
        className="fixed inset-0 bg-black/95 backdrop-blur-xl transition-opacity animate-fade-in"
        onClick={onClose}
      />

      <div className="relative bg-[#0b0b0b] text-white w-full max-w-2xl max-h-[90dvh] rounded-[2rem] sm:rounded-[2.5rem] border border-orange-950/40 overflow-hidden shadow-[0_0_80px_rgba(234,88,12,0.18)] z-10 flex flex-col">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-600/10 rounded-full blur-3xl -mr-24 -mt-24 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-600/5 rounded-full blur-3xl -ml-24 -mb-24 pointer-events-none"></div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">

        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-gradient-to-tr from-orange-500 to-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-orange-950/30">
            <MapPin className="w-8 h-8 text-black" />
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-orange-600/15 text-orange-400 border border-orange-500/30 px-3 py-1 rounded-full mb-3">
            <ShieldCheck className="w-3.5 h-3.5" /> {tr('Zone Attive: Italia (PN) & Regno Unito (UK)', 'Active Areas: United Kingdom (UK) & Italy (PN)')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black italic tracking-tight uppercase">
            {tr('Seleziona la Tua Località', 'Choose Your Location')}
          </h2>
          <p className="text-gray-400 text-xs sm:text-sm mt-1 max-w-md mx-auto">
            {tr(
              'MESA è attivo nella Provincia di Pordenone (IT) e nel Regno Unito (UK). Inserisci la tua città o codice postale.',
              'MESA is available across the United Kingdom (UK) and Pordenone (Italy). Enter your city or UK postcode.'
            )}
          </p>
        </div>

        <div className="space-y-5">
          <div className="relative">
            <div className="flex bg-neutral-900/90 rounded-2xl border border-white/10 overflow-hidden focus-within:border-orange-500/50 transition-all">
              <div className="flex items-center pl-4 text-gray-400">
                <Search className="w-4 h-4 text-orange-500" />
              </div>
              <input
                type="text"
                value={addressInput}
                onChange={(e) => {
                  setAddressInput(e.target.value);
                  if (verificationStatus !== 'idle') setVerificationStatus('idle');
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleVerify(addressInput)}
                placeholder={tr(
                  'Cerca città o CAP / Postcode (es. London, SW1A 1AA, Pordenone, 33170)...',
                  'Search UK city or postcode (e.g. London, SW1A 1AA, Manchester, M1 1AE)...'
                )}
                className="w-full bg-transparent px-3 py-4 text-xs sm:text-sm font-bold outline-none text-white placeholder-gray-500"
              />
              <button
                type="button"
                onClick={() => handleVerify(addressInput)}
                disabled={!addressInput.trim() || verificationStatus === 'checking'}
                className="bg-orange-600 hover:bg-orange-700 text-black px-5 min-h-[44px] text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40 shrink-0"
              >
                {verificationStatus === 'checking' ? tr('Analisi...', 'Checking...') : tr('Verifica', 'Verify')}
              </button>
            </div>

            {suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-neutral-900 border border-white/10 rounded-2xl overflow-hidden z-20 shadow-2xl">
                {suggestions.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => activateLocation(item.label, item.zip, item.zoneExample, item.label)}
                    className="w-full text-left px-4 py-3 hover:bg-orange-600/10 border-b border-white/5 last:border-0 flex items-center justify-between text-xs transition-all"
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-orange-500" />
                      <span className="font-bold text-gray-200">{item.label}</span>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-neutral-800 text-gray-400 font-bold uppercase tracking-widest">
                        {item.isUk ? item.zip : `CAP ${item.zip}`}
                      </span>
                    </div>
                    <span className="text-[10px] text-orange-500 font-black">{tr('Seleziona ▸', 'Select ▸')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="min-h-[120px] flex flex-col justify-center">
            {verificationStatus === 'idle' && (
              <div className="space-y-4">
                <button
                  onClick={handleGeolocate}
                  className="w-full py-3.5 px-4 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/5 text-[10px] font-bold uppercase tracking-widest text-center flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                >
                  <Navigation className="w-3.5 h-3.5 text-orange-500 animate-pulse" />
                  Imposta Pordenone (PN) da Posizione Attuale
                </button>

                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-400 mb-2">
                    🇬🇧 {tr('Città principali nel Regno Unito (UK):', 'Main Cities in the United Kingdom (UK):')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {FEATURED_UK_CITIES.map((cityName) => (
                      <button
                        key={cityName}
                        type="button"
                        onClick={() => handleQuickSelectUk(cityName)}
                        className="py-1.5 px-3 bg-neutral-900 hover:bg-orange-600/20 border border-white/10 hover:border-orange-500/40 rounded-xl text-[10px] font-bold text-gray-200 hover:text-orange-400 transition-all"
                      >
                        {cityName}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-400 mb-2">
                    🇮🇹 {tr('Comuni principali in Provincia di Pordenone:', 'Main Towns in Pordenone (Italy):')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {FEATURED_PN_COMUNI.map((comuneName) => (
                      <button
                        key={comuneName}
                        onClick={() => handleQuickSelect(comuneName)}
                        className="py-1.5 px-3 bg-neutral-900 hover:bg-orange-600/20 border border-white/10 hover:border-orange-500/40 rounded-xl text-[10px] font-bold text-gray-200 hover:text-orange-400 transition-all"
                      >
                        {comuneName}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-neutral-900/30 rounded-2xl border border-white/5 p-4">
                  <button
                    onClick={() => setShowComuniBrowser(!showComuniBrowser)}
                    className="w-full flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-orange-500 hover:text-orange-400 transition-colors"
                  >
                    <span>Sfoglia Tutti i {PORDENONE_COMUNI.length} Comuni della Provincia di Pordenone</span>
                    {showComuniBrowser ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showComuniBrowser && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto scrollbar-none pt-1">
                      {PORDENONE_COMUNI.map((comune) => {
                        const localChefs = getChefCountForComune(comune.name);
                        return (
                          <button
                            key={comune.name}
                            onClick={() => handleQuickSelect(comune.name)}
                            className="w-full text-left p-2.5 rounded-xl text-[10px] font-black transition-all border bg-neutral-900/80 border-white/5 hover:border-orange-500/40 text-gray-300 hover:text-white flex items-center justify-between gap-1"
                          >
                            <span className="truncate">{comune.name}</span>
                            <span className="text-[8px] font-mono text-orange-500 shrink-0">
                              {localChefs > 0 ? `${localChefs} ch.` : comune.zip}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {verificationStatus === 'checking' && (
              <div className="text-center py-6 space-y-3 animate-pulse bg-neutral-900/20 rounded-2xl border border-white/5">
                <Compass className="w-10 h-10 text-orange-500 animate-spin mx-auto" />
                <p className="text-[10px] font-black uppercase tracking-widest text-orange-500">
                  Verifica copertura nella Provincia di Pordenone...
                </p>
              </div>
            )}

            {verificationStatus === 'active' && selectedMatch && (
              <div className="bg-green-500/10 border border-green-500/20 rounded-3xl p-5 sm:p-6 space-y-4 animate-fade-in relative overflow-hidden">
                <div className="flex items-start gap-3.5 relative z-10">
                  <CheckCircle2 className="w-6 h-6 text-green-400 shrink-0 mt-0.5 animate-bounce" />
                  <div>
                    <h4 className="font-extrabold text-sm sm:text-md text-green-400">
                      MESA è Attivo a {selectedMatch.name}!
                    </h4>

                    <p className="text-[11px] sm:text-xs text-gray-300 mt-1 leading-relaxed">
                      {selectedMatch.localChefCount > 0
                        ? `Copertura confermata! A ${selectedMatch.name} ci sono ${selectedMatch.localChefCount} cuochi attivi direttamente in zona e tutti i ${availableChefs.length} cuochi della Provincia di Pordenone (PN) sono disponibili per consegna o ritiro.`
                        : `Copertura attiva in tutta la Provincia di Pordenone! Tutti i ${availableChefs.length} cuochi casalinghi della provincia di Pordenone possono servire ${selectedMatch.name} (CAP ${selectedMatch.zip}).`}
                    </p>

                    <div className="mt-3 bg-black/40 rounded-xl p-3 border border-green-500/10">
                      <div className="flex items-center gap-1.5 text-orange-400 text-[8px] sm:text-[9px] font-black uppercase tracking-widest mb-1.5">
                        <UtensilsCrossed className="w-3.5 h-3.5" />
                        Zone e Specialità in Provincia di Pordenone:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedMatch.zoneExample ? [selectedMatch.zoneExample, 'Frico Friulano', 'Cucine dal Mondo'] : ['Provincia di Pordenone (PN)', 'Consegna a Domicilio', 'Ritiro in Cucina']).map((tag, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-bold bg-neutral-800 text-white px-2.5 py-1 rounded-lg border border-white/5"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleProceed}
                  className="w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-black font-black uppercase tracking-widest text-[10px] rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95"
                >
                  Entra e Ordina in Provincia di Pordenone <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {verificationStatus === 'inactive' && (
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-3xl p-5 sm:p-6 space-y-3 animate-fade-in">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-orange-400 shrink-0 mt-0.5 animate-bounce" />
                  <div>
                    <h4 className="font-extrabold text-sm text-orange-500">Area fuori dalla Provincia di Pordenone (PN)</h4>
                    <p className="text-[11px] text-gray-300 mt-1 leading-relaxed">
                      Al momento tutti i cuochi MESA sono attivi esclusivamente nella <strong>Provincia di Pordenone (PN)</strong>. Seleziona un comune pordenonese qui sotto per esplorare i menu.
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/5">
                  <p className="text-[8px] font-black uppercase tracking-widest text-gray-400 mb-1.5">Comuni in Provincia di Pordenone:</p>
                  <div className="flex flex-wrap gap-2">
                    {['Pordenone', 'Sacile', 'Cordenons', 'Porcia', 'San Vito al Tagliamento', 'Spilimbergo'].map((city) => (
                      <button
                        key={city}
                        onClick={() => handleQuickSelect(city)}
                        className="py-1.5 px-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg text-[9px] font-black uppercase tracking-wider text-orange-400 transition-all"
                      >
                        {city} (PN)
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        </div>

        <div className="shrink-0 sticky bottom-0 z-20 bg-[#0b0b0b] border-t border-white/10 px-5 sm:px-8 pt-3.5 pb-sticky-safe shadow-[0_-8px_24px_rgba(0,0,0,0.45)] space-y-2.5">
          {verificationStatus === 'active' && selectedMatch ? (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-gray-200 font-black uppercase tracking-wider text-[11px] transition-colors"
              >
                Chiudi
              </button>
              <button
                type="button"
                onClick={handleProceed}
                className="flex-1 min-h-[44px] py-2.5 px-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-black font-black uppercase tracking-widest text-[11px] rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95"
              >
                <span>{tr('Conferma', 'Confirm')} {selectedMatch.name}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-[10px] text-gray-400 font-medium min-w-0">
                <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span className="truncate">{tr('Attivo in Italia (PN) & Regno Unito (UK)', 'Available in UK & Italy (PN)')}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-black uppercase tracking-wider text-[11px] transition-colors shrink-0 ml-auto"
              >
                {tr('Chiudi', 'Close')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
