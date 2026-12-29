import React from 'react';
import { Chef, OrderReview } from '../types';
import { MapPin, ArrowRight, ShieldCheck, Award, Users, Star } from 'lucide-react';
import { CountryFlag } from './CountryFlag';
import { ChefPrivacyBadge } from './ChefPrivacyBadge';
import { getChefRatingSummary } from '../utils/reviewUtils';
import { isChefBookable, isRealApprovedChef } from '../utils/chefUtils';
import { useLanguage } from '../utils/i18n';
import { getLocalizedChef } from '../utils/catalogTranslationsEn';

interface MesaChefsProps {
  chefs: Chef[];
  reviews?: OrderReview[];
  onViewProfile: (chef: Chef) => void;
}

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';

export const MesaChefs: React.FC<MesaChefsProps> = ({ chefs, reviews = [], onViewProfile }) => {
  const { lang, tr } = useLanguage();
  const sortedChefs = [...chefs]
    .map((c) => getLocalizedChef(c, lang))
    .sort((a, b) => {
    const aBook = isChefBookable(a) ? 2 : isRealApprovedChef(a) ? 1 : 0;
    const bBook = isChefBookable(b) ? 2 : isRealApprovedChef(b) ? 1 : 0;
    return bBook - aBook;
  });

  return (
    <div className="animate-fade-in pb-12">
      {/* Hero Section for Chefs */}
      <div className="relative bg-black rounded-3xl p-6 md:p-10 mb-8 overflow-hidden border border-orange-900 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-orange-600 rounded-full opacity-10 blur-3xl transform translate-x-1/3 -translate-y-1/3"></div>
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-orange-500 rounded-full opacity-10 blur-3xl transform -translate-x-1/3 translate-y-1/3"></div>
        
        <div className="relative z-10 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center justify-center px-4 py-1.5 mb-4 rounded-full border border-orange-500/30 bg-orange-500/10 text-orange-400 text-xs font-bold uppercase tracking-widest">
            <ShieldCheck className="w-3 h-3 mr-2" />
            {tr('Cuochi Indipendenti • Provincia di Pordenone (PN)', 'Independent Chefs • Province of Pordenone (PN)')}
          </div>
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white mb-4 tracking-tight whitespace-nowrap truncate">
            {tr('Cuochi Indipendenti su', 'Independent Chefs on')} <span className="text-orange-500">MESA</span>
          </h2>
          <p className="text-sm sm:text-base text-gray-400 leading-relaxed mb-2">
            {tr(
              'Cuochi indipendenti presenti nella Provincia di Pordenone (PN). MESA mette a disposizione lo spazio digitale di incontro: preparazione, ingredienti e conformità restano responsabilità diretta del singolo cuoco.',
              'Independent home chefs in the Province of Pordenone (PN). MESA provides the digital marketplace: preparation, ingredients, and compliance remain the direct responsibility of each chef.'
            )}
          </p>
        </div>
      </div>

      {/* Trust Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-10">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center">
          <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mb-4 shrink-0">
            <Users className="w-6 h-6 text-orange-600 shrink-0" />
          </div>
          <h3 className="font-bold text-orange-600 mb-2">{tr('Recensioni della Comunità', 'Community Reviews')}</h3>
          <p className="text-sm text-black">{tr('I clienti condividono liberamente le proprie esperienze sugli ordini completati con i cuochi locali.', 'Customers freely share their reviews on completed orders with local chefs.')}</p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center">
          <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mb-4 shrink-0">
            <ShieldCheck className="w-6 h-6 text-orange-600 shrink-0" />
          </div>
          <h3 className="font-bold text-orange-600 mb-2">{tr('Autonomia del Cuoco', 'Chef Independence')}</h3>
          <p className="text-sm text-black">{tr('Ogni cuoco dichiara i propri documenti e opera sotto la propria responsabilità igienico-sanitaria e fiscale.', 'Each chef self-declares their documents and operates under their own sanitary and tax responsibility.')}</p>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center text-center">
          <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mb-4 shrink-0">
            <Award className="w-6 h-6 text-orange-600 shrink-0" />
          </div>
          <h3 className="font-bold text-orange-600 mb-2">{tr('Contatto Diretto', 'Direct Connection')}</h3>
          <p className="text-sm text-black">{tr('Ricette preparate su ordinazione dai cuochi locali; MESA funge solo da intermediario tecnologico.', 'Dishes cooked to order by local chefs; MESA acts strictly as a technology intermediary.')}</p>
        </div>
      </div>

      {/* Chefs Grid */}
      <h3 className="text-lg sm:text-2xl font-black text-orange-600 mb-5 border-l-4 border-orange-500 pl-4 whitespace-nowrap truncate">{tr('Esplora i Talenti', 'Explore Local Chefs')}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {sortedChefs.map((chef) => (
          <div 
            key={chef.id} 
            className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full"
          >
            {/* Privacy Header with Chef Icon + Flag Badge (no face photo shown) */}
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-950 shrink-0">
              <ChefPrivacyBadge
                name={chef.name}
                nationality={chef.nationality}
                countryName={chef.countryName}
                variant="cover"
                className="transform group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-transparent pointer-events-none"></div>
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <CountryFlag flag={chef.nationality} title={chef.countryName} size="md" />
                      {isChefBookable(chef) && !/in attesa di verifica/i.test(chef.bio || '') ? (
                        <span className="px-2 py-0.5 bg-emerald-600 text-[10px] font-bold uppercase rounded text-white tracking-wider">{tr('Attivo ora', 'Active Now')}</span>
                      ) : isRealApprovedChef(chef) && chef.isPaused ? (
                        <span className="px-2 py-0.5 bg-amber-600 text-[10px] font-bold uppercase rounded text-white tracking-wider">{tr('In pausa', 'Paused')}</span>
                      ) : (
                        <span className="px-2 py-0.5 bg-amber-600 text-[10px] font-bold uppercase rounded text-white tracking-wider">{tr('In arrivo', 'Coming Soon')}</span>
                      )}
                    </div>
                    {(() => {
                      const summary = getChefRatingSummary(chef, reviews);
                      return (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/80 backdrop-blur-sm rounded-lg text-[10px] font-black text-amber-400 shrink-0">
                          <Star className="w-3 h-3 fill-current shrink-0" />
                          <span>{summary.average.toFixed(1)}</span>
                          <span className="text-white/80">({summary.count})</span>
                        </span>
                      );
                    })()}
                </div>
                <h3 className="text-2xl font-bold text-orange-400">{chef.name}</h3>
                <div className="flex items-center text-sm text-gray-300 mt-1">
                  <MapPin className="w-3 h-3 mr-1 shrink-0" />
                  {chef.location}
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 flex flex-col flex-grow bg-white">
              <div className="mb-4">
                <h4 className="text-xs font-bold text-orange-600 uppercase tracking-wider mb-2 flex items-center">
                    <Award className="w-3 h-3 mr-1" />
                    {tr('La sua storia', 'Chef Story')}
                </h4>
                <p className="text-black text-sm leading-relaxed">
                  {chef.fullBio || chef.bio}
                </p>
              </div>

              {/* Specialties */}
              <div className="flex flex-wrap gap-2 mb-6">
                {chef.specialties.slice(0, 3).map(spec => (
                  <span key={spec} className="px-2 py-1 bg-black text-white text-xs font-medium rounded-md">
                    {spec}
                  </span>
                ))}
              </div>

              {/* Action */}
              <button 
                onClick={() => onViewProfile(chef)}
                className="mt-auto w-full py-3 bg-black text-white font-bold rounded-xl flex items-center justify-center space-x-2 border-2 border-transparent hover:border-orange-500 hover:text-orange-500 transition-all"
              >
                <span>{tr('Scopri il Menu', 'View Menu')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
