import React from 'react';
import { Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/* ---------------- Pestañas / filtros ---------------- */

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  /** 'dark' = sobre la superficie carbón */
  tone?: 'light' | 'dark';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
  size = 'sm',
  tone = 'light',
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={`no-scrollbar max-w-full gap-1 overflow-x-auto rounded-full p-1 ${tone === 'dark' ? 'bg-white/10' : 'bg-stone-200/60'} ${fullWidth ? 'flex w-full' : 'inline-flex'} ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        const Icon = opt.icon;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-bold transition-colors ${
              fullWidth ? 'min-w-0 flex-auto leading-tight' : 'whitespace-nowrap'
            } ${size === 'md' ? (fullWidth ? 'min-h-12 px-2 py-2 text-sm xs:text-base' : 'px-4 py-2.5 text-base') : 'min-h-10 px-3.5 py-2 text-sm'} ${
              active
                ? tone === 'dark'
                  ? 'bg-white text-coal-900'
                  : 'bg-coal-900 text-white shadow-sm'
                : tone === 'dark'
                  ? 'text-stone-200 hover:text-white'
                  : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {opt.label}
            {opt.count !== undefined && (
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs ${
                  active ? 'bg-mustard text-coal-900' : 'bg-white text-stone-600'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Buscador ---------------- */

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({ value, onChange, placeholder = 'Buscar...', className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="input py-2.5 pl-11 pr-10"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        aria-label="Borrar búsqueda"
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

/* ---------------- Estado vacío ---------------- */

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
    {Icon && (
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-600">
        <Icon className="h-7 w-7" />
      </div>
    )}
    <p className="text-base font-bold text-stone-800">{title}</p>
    {description && <p className="mt-1 max-w-xs text-sm text-stone-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/* ---------------- Campo de formulario ---------------- */

interface FieldProps {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({ label, hint, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="field-label">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-sm text-stone-500">{hint}</span>}
  </label>
);

/* ---------------- Dato pequeño ---------------- */

interface StatTileProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: 'default' | 'dark' | 'blue' | 'emerald' | 'rose' | 'amber';
}

const tileIcon = {
  default: 'bg-stone-100 text-stone-700',
  dark: 'bg-brand-700 text-white',
  blue: 'bg-brand-50 text-brand-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-700',
};

export const StatTile: React.FC<StatTileProps> = ({ label, value, hint, icon: Icon, tone = 'default' }) => (
  <div className={`card flex items-center gap-3 p-4 ${tone === 'dark' ? 'bg-brand-50' : ''}`}>
    {Icon && (
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tileIcon[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    )}
    <div className="min-w-0">
      <p className="text-sm font-bold text-stone-500">{label}</p>
      <p className={`money break-words text-xl ${tone === 'rose' ? 'text-red-600' : 'text-stone-900'}`}>{value}</p>
      {hint && <p className="text-sm text-stone-500">{hint}</p>}
    </div>
  </div>
);
