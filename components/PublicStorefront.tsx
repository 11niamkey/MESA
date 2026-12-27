
import React, { useState } from 'react';
import { Chef, Dish, OrderReview } from '../types';
import { Star, MapPin, Utensils, Share2, ShoppingBag, ShieldCheck, ArrowLeft, Heart, Compass, Clock, Info } from 'lucide-react';
import { HeritageJourney } from './HeritageJourney';
import { CountryFlag } from './CountryFlag';
import { AllergensRow } from './Allergens';
import { ReviewList } from './ReviewList';
import { isChefBookable, isDishBookable, getDishUnavailableLabel } from '../utils/chefUtils';
import { formatChefDisplayReviews, getChefRatingSummary } from '../utils/reviewUtils';
import { shareUrlWithFallback } from '../utils/qrUtils';
import { DISH_IMAGE_PLACEHOLDER } from '../utils/dishImage';

interface PublicStorefrontProps {
  chef: Chef;
  reviews?: OrderReview[];
  onAddDish: (dish: Dish) => void;
  onExit: () => void;
  exitLabel?: string;
}

const DEFAULT_FOOD_IMAGE = DISH_IMAGE_PLACEHOLDER;

export const PublicStorefront: React.FC<PublicStorefrontProps> = ({
  chef,
  reviews = [],
  onAddDish,
  onExit,
  exitLabel = 'Esplora altri chef',
}) => {
  const [heritageDish, setHeritageDish] = useState<Dish | null>(null);
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'shared'>('idle');
  const canBook = isChefBookable(chef);
  const ratingSummary = getChefRatingSummary(chef, reviews);
  const displayReviews = formatChefDisplayReviews(chef, reviews);

  const handleShare = async () => {
    const result = await shareUrlWithFallback({
      title: `MESA - La cucina di ${chef.name}`,
      text: `Scopri i piatti autentici di ${chef.name} su MESA!`,
      url: typeof window !== 'undefined' ? window.location.href : '',
    });
    if (result === 'copied' || result === 'shared') {
      setShareStatus(result);
      window.setTimeout(() => setShareStatus('idle'), 2600);
    }
  };

  return (
    <div className="animate-fade-in bg-white min-h-screen pb-[calc(6rem+env(safe-area-inset-bottom))]">
      {/* Top Bar Minimalista */}
      <nav className="bg-black/95 backdrop-blur-md py-4 px-6 sticky top-0 z-50 flex justify-between items-center shadow-xl border-b border-white/10">
        <div className="flex items-center gap-3 cursor-pointer" onClick={onExit}>
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
            <Utensils className="w-5 h-5 text-black" />
          </div>
          <span className="text-white font-black italic tracking-tighter text-xl">MESA</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            type="button"
            onClick={handleShare}
            aria-label="Condividi Vetrina"
            className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all flex items-center gap-1.5"
            title="Condividi Vetrina"
          >
            <Share2 className="w-5 h-5" />
            {shareStatus !== 'idle' && (
              <span className="text-[10px] font-black uppercase tracking-wider">
                {shareStatus === 'copied' ? 'Copiato' : 'Condiviso'}
              </span>
            )}
          </button>
          <button 
            type="button"
            onClick={onExit}
            className="text-[10px] font-black uppercase tracking-widest text-orange-500 hover:text-white px-3 sm:px-4 py-2 bg-white/10 hover:bg-orange-600 rounded-xl transition-colors whitespace-nowrap"
          >
            {exitLabel}
          </button>
        </div>
      </nav>

      {/* Hero Header Evoluto */}
      <div className="relative h-[45dvh] md:h-[55dvh] overflow-hidden bg-neutral-900">
        <img 
          src={chef.dishes[0]?.image || chef.avatar || DEFAULT_FOOD_IMAGE} 
          alt={chef.name} 
          onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_FOOD_IMAGE; }}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/80 to-black/35"></div>
        
        <div className="absolute bottom-0 left-0 w-full p-6 md:p-12">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-end gap-6 md:gap-10">
            <div className="relative shrink-0">
              <img 
                src={chef.avatar || DEFAULT_FOOD_IMAGE} 
                onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_FOOD_IMAGE; }}
                className="w-32 h-32 md:w-44 md:h-44 rounded-[3rem] border-8 border-white shadow-2xl object-cover -rotate-2" 
                alt={chef.name} 
              />
              <span className="absolute -bottom-2 -right-2 bg-white rounded-2xl p-2.5 shadow-xl border border-gray-100 flex items-center justify-center">
                <CountryFlag flag={chef.nationality} title={chef.countryName} size="lg" />
              </span>
            </div>
            <div className="flex-1 mb-2">
              <div className="flex items-center gap-3 mb-3">
                 <span className="bg-black text-white text-[9px] font-black px-3 py-1 rounded-lg uppercase tracking-widest border border-white/20">
                   {chef.verificationStatus === 'approved' ? 'Chef Verificato' : 'In attesa di verifica'}
                 </span>
                 <div className="flex items-center gap-1 bg-yellow-400 text-black px-2.5 py-0.5 rounded-lg text-[10px] font-black">
                    <Star className="w-3 h-3 fill-current shrink-0" />
                    <span>{ratingSummary.average.toFixed(1)}</span>
                    <span className="text-black/75">({ratingSummary.count})</span>
                 </div>
              </div>
              <h1 className="text-4xl md:text-6xl font-black italic text-orange-600 tracking-tighter leading-[0.9] mb-4">
                La Cucina <br/>di {chef.name}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-[10px] font-black uppercase tracking-widest text-black">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-orange-600" />
                  {chef.location}
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-green-600" />
                  Cuoco Indipendente Registrato
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          
          {/* Menu Section */}
          <div className="lg:col-span-8 space-y-8">
            <div className="flex items-center justify-between gap-3 mb-2">
               <h2 className="text-lg sm:text-2xl font-black italic tracking-tight border-l-4 sm:border-l-8 border-orange-600 pl-3 sm:pl-6 text-orange-600 min-w-0">I Piatti dello Chef</h2>
               <span className="text-[10px] font-black text-black uppercase tracking-[0.2em] shrink-0">{chef.dishes.length} Proposte</span>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:gap-8">
              {chef.dishes.map(dish => (
                <div key={dish.id} className="group bg-gray-50 rounded-[2rem] sm:rounded-[3rem] border border-gray-100 overflow-hidden flex flex-col md:flex-row hover:shadow-2xl transition-all duration-500 border-b-8 border-b-orange-600/10">
                  <div className="w-full aspect-[16/10] md:aspect-auto md:w-56 md:h-48 shrink-0 relative overflow-hidden">
                    <img 
                      src={dish.image || DEFAULT_FOOD_IMAGE} 
                      alt={dish.name} 
                      onError={(e) => { (e.target as HTMLImageElement).src = DEFAULT_FOOD_IMAGE; }}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                    />
                    <div className="absolute top-4 left-4 bg-black/80 backdrop-blur-md px-3 py-1 rounded-xl text-[11px] font-black text-white uppercase tracking-widest">
                       € {dish.price.toFixed(2)}
                    </div>
                    <button 
                      onClick={() => setHeritageDish(dish)}
                      className="absolute bottom-4 right-4 p-2.5 bg-orange-600 text-white rounded-2xl shadow-xl hover:scale-110 transition-all flex items-center gap-2"
                    >
                      <Compass className="w-5 h-5 shrink-0" />
                      <span className="text-[10px] font-black uppercase">Scopri Eredità</span>
                    </button>
                  </div>
                  <div className="p-5 sm:p-6 flex flex-col justify-between flex-1 gap-3">
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black italic text-orange-600 group-hover:text-orange-700 transition-colors mb-2 truncate">{dish.name}</h3>
                      <p className="text-black text-xs sm:text-sm leading-snug sm:leading-relaxed mb-3 italic font-medium">
                        "{dish.description}"
                      </p>
                      <AllergensRow allergens={dish.allergens} className="mb-3" />
                      <div className="flex flex-wrap gap-2">
                         {dish.tags.map(tag => (
                           <span key={tag} className="px-3 py-1 bg-white border border-gray-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-400">{tag}</span>
                         ))}
                      </div>
                    </div>
                    {canBook && isDishBookable(dish, [chef]) ? (
                      <button 
                        type="button"
                        onClick={() => onAddDish(dish)}
                        className="w-full min-h-[44px] py-3.5 sm:py-4 bg-orange-600 hover:bg-orange-700 text-white rounded-[1.5rem] font-black uppercase tracking-widest text-[11px] flex items-center justify-center gap-3 transition-all shadow-xl active:scale-95 shadow-orange-950/15 border-b-4 border-orange-850 hover:border-orange-950"
                      >
                        <ShoppingBag className="w-5 h-5 shrink-0" /> Prenota questo piatto
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-full py-1.5 px-3 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{getDishUnavailableLabel(dish, [chef])}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddDish(dish)}
                          className="w-full min-h-[44px] py-3.5 sm:py-4 bg-gray-100 hover:bg-orange-50 text-gray-800 hover:text-orange-700 border border-gray-200 rounded-[1.5rem] font-black uppercase tracking-widest text-[11px] flex items-center justify-center gap-3 transition-all active:scale-95"
                        >
                          <Info className="w-5 h-5 shrink-0" /> Scopri la ricetta
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Ultime Recensioni Verificate */}
            <div className="pt-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg sm:text-xl font-black italic tracking-tight border-l-8 border-orange-600 pl-4 text-orange-600">
                  Ultime Recensioni ({ratingSummary.count})
                </h3>
                <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 px-3 py-1 rounded-full text-xs font-black">
                  <Star className="w-3.5 h-3.5 fill-current text-amber-500 shrink-0" />
                  {ratingSummary.average.toFixed(1)}
                </span>
              </div>
              <div className="bg-gray-50 rounded-[2rem] p-5 sm:p-6 border border-gray-100">
                <ReviewList reviews={displayReviews.slice(0, 5)} />
              </div>
            </div>
          </div>

          {/* Sidebar Section */}
          <div className="lg:col-span-4 space-y-10">
            <div className="bg-orange-600 rounded-[3.5rem] p-10 text-black shadow-xl relative overflow-hidden group">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-black/5 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
              <h3 className="text-2xl font-black italic mb-6 flex items-center gap-3">
                <Utensils className="w-6 h-6" /> Lo Chef
              </h3>
              <p className="text-sm font-bold leading-relaxed italic mb-8 text-black/80">
                "{chef.fullBio || chef.bio}"
              </p>
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-black/40 mb-2">Specialità</p>
                <div className="flex flex-wrap gap-2">
                  {chef.specialties.map(spec => (
                    <span key={spec} className="px-4 py-2 bg-black text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-md">
                      {spec}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-gray-900 rounded-[3.5rem] p-10 text-white relative overflow-hidden">
               <div className="absolute top-0 right-0 p-8 opacity-10">
                  <ShieldCheck className="w-24 h-24" />
               </div>
               <h3 className="text-xl font-black italic mb-4 text-orange-500">Piattaforma Intermediaria</h3>
               <p className="text-xs text-gray-400 font-medium leading-relaxed mb-8">
                 I piatti sono preparati e venduti in totale autonomia dal cuoco. MESA funge esclusivamente da intermediario tecnologico e non risponde della preparazione, degli allergeni o della consegna.
               </p>
               <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-orange-500">
                  <div className="w-2 h-2 bg-orange-600 rounded-full animate-pulse"></div>
                  Rapporto Diretto Cuoco–Cliente
               </div>
            </div>
            
            <button 
              onClick={onExit}
              className="w-full py-6 bg-white border-2 border-gray-100 text-gray-400 rounded-[2.5rem] font-black uppercase tracking-widest text-[10px] hover:border-orange-500 hover:text-black transition-all flex items-center justify-center gap-3 shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" /> Torna al Marketplace
            </button>
          </div>

        </div>
      </div>

      {heritageDish && (
        <HeritageJourney 
          dish={heritageDish} 
          chef={chef} 
          onClose={() => setHeritageDish(null)} 
        />
      )}
    </div>
  );
};
