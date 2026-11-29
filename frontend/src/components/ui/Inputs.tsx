import React, { useState } from 'react';

/** Acepta coma o punto como decimal: "1,5" y "1.5" son lo mismo */
export const parseQty = (value: string) => Number(value.replace(',', '.')) || 0;

export const formatQty = (value: number) => value.toLocaleString('es-CO', { maximumFractionDigits: 3 });

interface MoneyInputProps {
  value: number;
  onChange: (value: number) => void;
  id?: string;
  required?: boolean;
  className?: string;
  placeholder?: string;
}

/** Pesos con separador de miles mientras se escribe, para no confundir 18.000 con 18 */
export const MoneyInput: React.FC<MoneyInputProps> = ({ value, onChange, className = '', placeholder = '0', ...rest }) => (
  <div className="relative">
    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-stone-500">$</span>
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      value={value ? value.toLocaleString('es-CO') : ''}
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 11)))}
      placeholder={placeholder}
      className={`input pl-8 font-bold ${className}`}
    />
  </div>
);

interface QtyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  onChange: (value: string) => void;
  decimals?: boolean;
}

export const QtyInput: React.FC<QtyInputProps> = ({ value, onChange, decimals = true, className = '', ...rest }) => (
  <input
    {...rest}
    type="text"
    inputMode={decimals ? 'decimal' : 'numeric'}
    value={value}
    onChange={(e) => {
      const next = e.target.value;
      if (decimals ? /^\d{0,7}([.,]\d{0,3})?$/.test(next) : /^\d{0,7}$/.test(next)) onChange(next);
    }}
    className={`input font-bold ${className}`}
  />
);

/** Guarda mostrando "Guardando..." y deja ver el error del servidor en vez de perderlo */
export function useSaver() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>, onDone?: () => void) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return { saving, error, run, clearError: () => setError(null) };
}

export const FormError: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
      {message}
    </p>
  ) : null;
