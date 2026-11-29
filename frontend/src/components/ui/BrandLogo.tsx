import React from 'react';
import { Flame } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { logoUrl } from '../../services/apiBase';

interface BrandLogoProps {
  compact?: boolean;
  /** true = texto blanco (para fondos oscuros) */
  light?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, light = false }) => {
  const { config } = useStore();
  return (
  <div className="flex select-none items-center gap-2.5">
    {config.logoVersion ? (
      <img src={logoUrl(config.logoVersion)} alt="" className="h-10 w-10 shrink-0 rounded-2xl bg-white object-contain" />
    ) : (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-brand-400 to-brand-700 text-white">
        <Flame className="h-6 w-6" />
      </div>
    )}
    {!compact && (
      <div className="leading-tight">
        <div className={`font-display text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-stone-900'}`}>Mi Fábrica</div>
        <div className={`text-xs font-semibold ${light ? 'text-stone-300' : 'text-stone-500'}`}>Ventas y dinero, fácil</div>
      </div>
    )}
  </div>
  );
};
