import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'electric' | 'emerald' | 'rose' | 'amber' | 'midnight';
  trend?: { label: string; positive?: boolean };
  /** Tarjeta destacada (color de marca) */
  highlight?: boolean;
  onClick?: () => void;
}

const toneMap = {
  electric: 'bg-brand-50 text-brand-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-700',
  midnight: 'bg-stone-100 text-stone-700',
};

const valueTone = {
  electric: 'text-stone-900',
  emerald: 'text-emerald-700',
  rose: 'text-red-600',
  amber: 'text-stone-900',
  midnight: 'text-stone-900',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'electric',
  trend,
  highlight = false,
  onClick,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={`flex w-full items-center gap-4 rounded-3xl p-4 text-left transition-colors sm:p-5 ${
        highlight ? 'ember shadow-float' : 'card'
      } ${onClick ? 'hover:ring-brand-300' : ''}`}
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
          highlight ? 'bg-white/15 text-mustard' : toneMap[tone]
        }`}
      >
        <Icon className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className={`text-sm font-bold ${highlight ? 'text-stone-200' : 'text-stone-500'}`}>{title}</p>
        <p className={`money break-words text-2xl ${highlight ? 'text-white' : valueTone[tone]}`}>
          {value}
        </p>
        {(subtitle || trend) && (
          <p className={`text-sm ${highlight ? 'text-stone-200' : 'text-stone-500'}`}>
            {trend && (
              <span className={`font-bold ${trend.positive !== false ? 'text-emerald-700' : 'text-red-600'}`}>
                {trend.label}
                {subtitle ? ' · ' : ''}
              </span>
            )}
            {subtitle}
          </p>
        )}
      </div>
    </Tag>
  );
};
