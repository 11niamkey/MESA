import React, { useMemo, useState } from 'react';
import { Chef, Dish, OrderReview } from '../types';
import { CountryFlag } from './CountryFlag';
import { getChefRatingSummary } from '../utils/reviewUtils';
import { isChefBookable } from '../utils/chefUtils';
import { isDemoSeedRecord } from '../utils/demoSeedCatalog';

interface ItalianChefsSidebarProps {
  chefs: Chef[];
  reviews?: OrderReview[];
  favorites: string[];
  onToggleFavorite: (chefId: string) => void;
  onViewProfile: (chef: Chef) => void;
  onAddDish: (dish: Dish) => void;
}

const INITIAL_VISIBLE_COUNT = 6;

export const isItalianChef = (chef: Pick<Chef, 'nationality' | 'countryName'>): boolean => {
  const nat = chef.nationality?.trim();
  const country = chef.countryName?.trim().toLowerCase();
  return nat === '🇮🇹' || nat?.toUpperCase() === 'IT' || country === 'italia' || country === 'italy';
};

export const ItalianChefsSidebar: React.FC<ItalianChefsSidebarProps> = ({
  chefs,
  reviews = [],
  favorites,
  onToggleFavorite,
  onViewProfile,
  onAddDish,
}) => {
  const [expanded, setExpanded] = useState(false);

  const italianChefs = useMemo(() => {
    return chefs
      .filter(isItalianChef)
      .sort((a, b) => {
        const aBookable = isChefBookable(a) ? 1 : 0;
        const bBookable = isChefBookable(b) ? 1 : 0;
        if (aBookable !== bBookable) return bBookable - aBookable;
        const aRating = getChefRatingSummary(a, reviews).average;
        const bRating = getChefRatingSummary(b, reviews).average;
        if (aRating !== bRating) return bRating - aRating;
        return a.name.localeCompare(b.name, 'it');
      });
  }, [chefs, reviews]);

  if (italianChefs.length === 0) {
    return null;
  }

  const visibleChefs = expanded ? italianChefs : italianChefs.slice(0, INITIAL_VISIBLE_COUNT);
  const hasMore = italianChefs.length > INITIAL_VISIBLE_COUNT;

  return (
    <section
      aria-label="Cuochi Italiani"
      className="bg-white rounded-3xl border border-orange-100 shadow-sm overflow-hidden"
    >
      {/* Header pannello */}
      <div className="px-5 py-4 bg-gradient-to-br from-orange-50/90 via-white to-emerald-50/40 border-b border-orange-100/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white border border-orange-100 shadow-xs flex items-center justify-center shrink-0">
            <CountryFlag flag="🇮🇹" title="Italia" size="md" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-orange-600">
                Cucina di Casa
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                {italianChefs.length} {italianChefs.length === 1 ? 'cuoco' : 'cuochi'}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-gray-900 tracking-tight truncate">
              Cuochi Italiani
            </h2>
          </div>
        </div>
      </div>

      {/* Lista compatta cuochi italiani */}
      <div className="divide-y divide-gray-100 max-h-[calc(100dvh-14rem)] lg:overflow-y-auto">
        {visibleChefs.map((chef) => {
          const rating = getChefRatingSummary(chef, reviews);
          const bookable = isChefBookable(chef);
          const isFav = favorites.includes(chef.id);
          const isDemo = isDemoSeedRecord(chef);
          const featuredDish = chef.dishes?.[0];

          return (
            <article
              key={chef.id}
              className="p-4 hover:bg-orange-50/30 transition-colors"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onViewProfile(chef)}
                  className="relative shrink-0 rounded-2xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-orange-500"
                  aria-label={`Apri profilo di ${chef.name}`}
                >
                  <img
                    src={chef.avatar}
                    alt={chef.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-gray-100"
                    loading="lazy"
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                      bookable ? 'bg-emerald-500' : 'bg-gray-300'
                    }`}
                    title={bookable ? 'Attivo ora' : 'Momentaneamente non disponibile'}
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(chef)}
                      className="text-left min-w-0 group focus:outline-none"
                    >
                      <h3 className="text-sm font-extrabold text-gray-900 group-hover:text-orange-600 transition-colors truncate">
                        {chef.name}
                      </h3>
                      <p className="text-[11px] font-medium text-gray-500 truncate">
                        {chef.location}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(chef.id)}
                      aria-label={isFav ? `Rimuovi ${chef.name} dai preferiti` : `Aggiungi ${chef.name} ai preferiti`}
                      className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                        isFav
                          ? 'bg-rose-50 text-rose-500'
                          : 'text-gray-300 hover:text-rose-400 hover:bg-gray-50'
                      }`}
                    >
                      <svg
                        className="w-4 h-4"
                        fill={isFav ? 'currentColor' : 'none'}
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                        />
                      </svg>
                    </button>
                  </div>

                  {/* Rating e badge */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                      <span>★</span>
                      <span>{rating.average > 0 ? rating.average.toFixed(1) : 'Nuovo'}</span>
                      {rating.count > 0 && (
                        <span className="text-amber-500/80 font-medium">({rating.count})</span>
                      )}
                    </span>
                    {chef.dishes.length > 0 && (
                      <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        {chef.dishes.length} {chef.dishes.length === 1 ? 'piatto' : 'piatti'}
                      </span>
                    )}
                    {isDemo && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded-full border border-orange-200/70">
                        Demo
                      </span>
                    )}
                  </div>

                  {/* Piatto in evidenza + azione rapida */}
                  {featuredDish && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 bg-gray-50/90 rounded-xl px-2.5 py-2 border border-gray-100">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 truncate">
                          {featuredDish.name}
                        </p>
                        <p className="text-[11px] font-extrabold text-orange-600">
                          €{featuredDish.price.toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onViewProfile(chef)}
                          className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold text-gray-600 bg-white border border-gray-200 hover:border-gray-300 hover:text-gray-900 transition-colors"
                        >
                          Profilo
                        </button>
                        {bookable && (
                          <button
                            type="button"
                            onClick={() => onAddDish(featuredDish)}
                            className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold text-white bg-orange-600 hover:bg-orange-700 transition-colors shadow-xs"
                          >
                            + Ordina
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Footer espandi/comprimi */}
      {hasMore && (
        <div className="p-3 bg-gray-50/70 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full min-h-[44px] rounded-xl bg-white border border-gray-200 hover:border-orange-300 hover:text-orange-600 text-xs font-extrabold text-gray-700 transition-colors flex items-center justify-center gap-1.5"
          >
            {expanded
              ? 'Mostra meno cuochi italiani'
              : `Mostra tutti i ${italianChefs.length} cuochi italiani`}
          </button>
        </div>
      )}
    </section>
  );
};
