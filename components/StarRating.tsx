import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  max?: number;
  size?: number;
}

const STAR_SIZE_CLASSES: Record<number, string> = {
  3: 'w-3 h-3',
  4: 'w-4 h-4',
  5: 'w-5 h-5',
  6: 'w-6 h-6',
};

export const StarRating: React.FC<StarRatingProps> = ({ rating, max = 5, size = 4 }) => {
  const sizeClass = STAR_SIZE_CLASSES[size] || 'w-4 h-4';

  return (
    <div className="flex items-center">
      {[...Array(max)].map((_, i) => (
        <Star
          key={i}
          className={`${sizeClass} ${
            i < Math.round(rating) ? 'text-yellow-400 fill-current' : 'text-gray-300'
          }`}
        />
      ))}
    </div>
  );
};
