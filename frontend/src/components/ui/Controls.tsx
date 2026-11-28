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
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
  size = 'sm',
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={`max-w-full gap-1 overflow-x-auto rounded-2xl bg-stone-100 p-1 ${fullWidth ? 'flex w-full' : 'inline-flex'} ${className}`}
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
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
              fullWidth ? 'flex-1' : ''
            } ${size === 'md' ? 'px-4 py-2.5 text-base' : 'px-3.5 py-2 text-sm'} ${
              active ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {opt.label}
            {opt.count !== undefined && (
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs ${
                  active ? 'bg-brand-700 text-white' : 'bg-stone-200 text-stone-600'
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
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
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
  <div className={`flex items-center gap-3 rounded-2xl border p-4 ${tone === 'dark' ? 'border-brand-200 bg-brand-50' : 'border-stone-200 bg-white'}`}>
    {Icon && (
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tileIcon[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    )}
    <div className="min-w-0">
      <p className="text-sm font-bold text-stone-500">{label}</p>
      <p className={`truncate text-xl font-black ${tone === 'rose' ? 'text-red-600' : 'text-stone-900'}`}>{value}</p>
      {hint && <p className="truncate text-sm text-stone-500">{hint}</p>}
    </div>
  </div>
);
