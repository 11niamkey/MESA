import React from 'react';
import { ChefHat } from 'lucide-react';
import { CountryFlag } from './CountryFlag';

interface ChefPrivacyBadgeProps {
  name: string;
  nationality?: string;
  countryName?: string;
  variant?: 'sm' | 'md' | 'lg' | 'cover';
  className?: string;
}

const getChefInitials = (name: string): string => {
  const cleaned = (name || 'Chef')
    .replace(/^(chef|cucina|kitchen|nonna|mama|mamma)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || 'CH';
};

export const ChefPrivacyBadge: React.FC<ChefPrivacyBadgeProps> = ({
  name,
  nationality,
  countryName,
  variant = 'md',
  className = '',
}) => {
  const initials = getChefInitials(name);

  if (variant === 'cover') {
    return (
      <div
        className={`relative w-full h-full bg-gradient-to-br from-neutral-950 via-neutral-900 to-orange-950 flex items-center justify-center overflow-hidden select-none ${className}`}
      >
        {/* Decorazione luminosa discreta */}
        <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-orange-500/20 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 rounded-full bg-amber-500/15 blur-2xl pointer-events-none" />

        {/* Medaglione centrale elegante con Icona Chef + Iniziali + Bandiera */}
        <div className="relative z-10 flex flex-col items-center -mt-8">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-orange-500 via-orange-600 to-amber-600 border-2 border-orange-300/60 shadow-2xl shadow-orange-950/60 flex flex-col items-center justify-center text-white">
            <ChefHat className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-sm" />
            <span className="text-[11px] font-black tracking-widest uppercase text-amber-100 mt-0.5 leading-none">
              {initials}
            </span>
            {nationality && (
              <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-black border-2 border-orange-400/70 flex items-center justify-center shadow-lg">
                <CountryFlag flag={nationality} title={countryName} size="sm" />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'lg') {
    return (
      <div
        className={`relative rounded-full bg-gradient-to-br from-neutral-900 via-neutral-800 to-orange-900 border-4 border-white shadow-xl flex flex-col items-center justify-center text-white select-none shrink-0 ${className}`}
        aria-label={name}
      >
        <ChefHat className="w-9 h-9 sm:w-11 sm:h-11 text-orange-400 drop-shadow-sm" />
        <span className="text-xs sm:text-sm font-black tracking-widest uppercase text-white mt-0.5 leading-none">
          {initials}
        </span>
        {nationality && (
          <div className="absolute -bottom-1 -right-1 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white border-2 border-orange-500 flex items-center justify-center shadow-md">
            <CountryFlag flag={nationality} title={countryName} size="sm" />
          </div>
        )}
      </div>
    );
  }

  if (variant === 'sm') {
    return (
      <div
        className={`relative rounded-full bg-gradient-to-br from-neutral-900 to-orange-900 border border-orange-400/60 flex items-center justify-center text-orange-400 shrink-0 select-none ${className}`}
        title={name}
        aria-label={name}
      >
        <ChefHat className="w-3.5 h-3.5 text-orange-400 shrink-0" />
        {nationality && (
          <span className="absolute -bottom-1 -right-1 rounded-full bg-white p-[1px] shadow-sm leading-none flex items-center justify-center">
            <CountryFlag flag={nationality} title={countryName} size="xs" />
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-orange-900 border-2 border-orange-400/50 flex flex-col items-center justify-center text-white shrink-0 select-none shadow-md ${className}`}
      title={name}
      aria-label={name}
    >
      <ChefHat className="w-5 h-5 text-orange-400 shrink-0" />
      <span className="text-[9px] font-black tracking-wider uppercase text-white leading-none mt-0.5">
        {initials}
      </span>
      {nationality && (
        <span className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border border-orange-400 flex items-center justify-center shadow">
          <CountryFlag flag={nationality} title={countryName} size="xs" />
        </span>
      )}
    </div>
  );
};
