
import React, { useState } from 'react';
import { Chef, Dish, OrderReview } from '../types';
import { ChefCard } from './ChefCard';
import { ArrowRight, Globe } from 'lucide-react';
import { isChefBookable } from '../utils/chefUtils';

interface ChefGroupSectionProps {
  title: string;
  chefs: Chef[];
  reviews?: OrderReview[];
  onAddDish: (dish: Dish) => void;
  onViewProfile: (chef: Chef) => void;
  favorites: string[];
  onToggleFavorite: (dishId: string) => void;
}

export const ChefGroupSection: React.FC<ChefGroupSectionProps> = ({ 
  title, chefs, reviews = [], onAddDish, onViewProfile, favorites, onToggleFavorite 
}) => {
  const [showAll, setShowAll] = useState(false);

  if (chefs.length === 0) return null;

  const orderedChefs = [...chefs].sort((a, b) => (isChefBookable(b) ? 1 : 0) - (isChefBookable(a) ? 1 : 0));
  const displayedChefs = showAll ? orderedChefs : orderedChefs.slice(0, 4);

  return (
    <div className="mb-10">
      <div className="flex items-center justify-between gap-3 mb-5 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 bg-black rounded-xl flex items-center justify-center text-white shrink-0">
            <Globe className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          </div>
          <h2 className="text-lg sm:text-2xl font-black text-orange-600 tracking-tight whitespace-nowrap truncate">{title}</h2>
        </div>
        {chefs.length > 4 && (
          <button
            type="button"
            onClick={() => setShowAll(prev => !prev)}
            className="text-xs font-black text-orange-600 uppercase tracking-widest flex items-center gap-1.5 hover:translate-x-1 transition-transform shrink-0 whitespace-nowrap"
          >
            {showAll ? 'Mostra meno' : `Vedi tutti (${chefs.length})`} <ArrowRight className={`w-4 h-4 shrink-0 transition-transform ${showAll ? '-rotate-90' : ''}`} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {displayedChefs.map(chef => (
          <ChefCard 
            key={chef.id} 
            chef={chef} 
            reviews={reviews}
            onAddDish={onAddDish} 
            onViewProfile={onViewProfile} 
            favorites={favorites} 
            onToggleFavorite={onToggleFavorite} 
          />
        ))}
      </div>
    </div>
  );
};
