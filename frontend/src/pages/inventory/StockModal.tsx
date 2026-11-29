import React, { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { FormError, formatQty, parseQty, QtyInput, useSaver } from '../../components/ui/Inputs';

export interface StockMove {
  name: string;
  current: number;
  unit: string;
  mode: 'add' | 'remove';
}

/** Ventana de "¿cuánto vas a sumar o restar?" para un solo número */
export const StockModal: React.FC<{
  move: StockMove;
  onClose: () => void;
  onConfirm: (quantity: number) => Promise<void>;
}> = ({ move, onClose, onConfirm }) => {
  const [value, setValue] = useState('');
  const { saving, error, run } = useSaver();
  const adding = move.mode === 'add';
  const quantity = parseQty(value);
  const result = adding ? move.current + quantity : move.current - quantity;
  const tooMuch = result < 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0 || tooMuch) return;
    void run(() => onConfirm(quantity), onClose);
  };

  return (
    <Modal open onClose={onClose} title={adding ? 'Sumar al inventario' : 'Restar del inventario'} subtitle={move.name} maxWidth="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block">
          <span className="field-label">¿Cuántos {move.unit} vas a {adding ? 'sumar' : 'restar'}?</span>
          <QtyInput autoFocus decimals={false} value={value} onChange={setValue} placeholder="0" className="py-4 text-center text-3xl" />
        </label>
        <div className="grid grid-cols-4 gap-2">
          {[5, 10, 20, 50].map((n) => (
            <button key={n} type="button" onClick={() => setValue(String(n))} className="btn btn-sm btn-outline px-1">
              {n}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-stone-100 p-3">
            <p className="text-sm text-stone-500">Ahora tienes</p>
            <p className="money text-2xl">{formatQty(move.current)}</p>
          </div>
          <div className={`rounded-2xl p-3 ${tooMuch ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
            <p className="text-sm">Vas a quedar con</p>
            <p className="money text-2xl">{tooMuch ? '—' : formatQty(result)}</p>
          </div>
        </div>
        <FormError message={tooMuch ? `Solo tienes ${formatQty(move.current)} ${move.unit}.` : error} />
        <button type="submit" disabled={saving || quantity <= 0 || tooMuch} className={`btn w-full ${adding ? 'btn-success' : 'btn-dark'}`}>
          {saving ? 'Guardando...' : `${adding ? 'Sumar' : 'Restar'} ${quantity > 0 ? formatQty(quantity) : ''}`}
        </button>
      </form>
    </Modal>
  );
};
