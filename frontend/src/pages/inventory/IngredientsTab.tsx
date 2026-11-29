import React, { useState } from 'react';
import { Boxes, ChevronRight, History, MinusCircle, Plus, PlusCircle } from 'lucide-react';
import { Ingredient, PaymentMethod } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatCOP } from '../../utils/calculations';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, Field, SearchInput } from '../../components/ui/Controls';
import { FormError, formatQty, MoneyInput, parseQty, QtyInput, useSaver } from '../../components/ui/Inputs';

const UNIT_NAME: Record<Ingredient['unit'], string> = { kg: 'kilos', und: 'unidades', g: 'gramos', lt: 'litros' };
const UNIT_ONE: Record<Ingredient['unit'], string> = { kg: 'kilo', und: 'unidad', g: 'gramo', lt: 'litro' };

const CashCheck: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  method: PaymentMethod;
  onMethod: (v: PaymentMethod) => void;
}> = ({ checked, onChange, method, onMethod }) => (
  <div className="space-y-2 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200">
    <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-brand-700" />
      Anotar esta compra como gasto en Caja
    </label>
    {checked && (
      <select value={method} onChange={(e) => onMethod(e.target.value as PaymentMethod)} className="input" aria-label="¿Cómo pagaste?">
        <option value="Efectivo">Pagué en efectivo</option>
        <option value="Transferencia">Pagué por transferencia</option>
        <option value="Nequi / Daviplata">Pagué por Nequi / Daviplata</option>
        <option value="Crédito">Quedé debiendo al proveedor</option>
      </select>
    )}
  </div>
);

/* ---------- Nuevo insumo ---------- */
const NewIngredientForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { addIngredient } = useStore();
  const { saving, error, run } = useSaver();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<Ingredient['unit']>('kg');
  const [qty, setQty] = useState('');
  const [paid, setPaid] = useState(0);
  const [minStock, setMinStock] = useState('');
  const [category, setCategory] = useState<Ingredient['category']>('Carne');
  const [supplier, setSupplier] = useState('');
  const [recordInCash, setRecordInCash] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>('Efectivo');
  const quantity = parseQty(qty);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || quantity <= 0 || paid <= 0) return;
    void run(
      () =>
        addIngredient({
          name: name.trim(),
          category,
          unit,
          stock: quantity,
          minStock: parseQty(minStock),
          unitCost: paid / quantity,
          supplier: supplier.trim() || 'Proveedor General',
          recordInCash,
          paymentMethod: method,
        }),
      onDone
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="1. ¿Qué compraste?">
        <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Carne molida, sal, bolsas" className="input" />
      </Field>
      <div>
        <span className="field-label">2. ¿Cuánto?</span>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <QtyInput required value={qty} onChange={setQty} placeholder="0" aria-label="Cantidad" />
          <select value={unit} onChange={(e) => setUnit(e.target.value as Ingredient['unit'])} className="input w-36" aria-label="Se mide en">
            <option value="kg">kilos</option>
            <option value="und">unidades</option>
            <option value="g">gramos</option>
            <option value="lt">litros</option>
          </select>
        </div>
      </div>
      <Field label="3. ¿Cuánto pagaste en total?" hint={quantity > 0 && paid > 0 ? `Te sale a ${formatCOP(paid / quantity)} por ${UNIT_ONE[unit]}` : undefined}>
        <MoneyInput required value={paid} onChange={setPaid} />
      </Field>
      <CashCheck checked={recordInCash} onChange={setRecordInCash} method={method} onMethod={setMethod} />
      <details className="rounded-2xl ring-1 ring-stone-200">
        <summary className="flex min-h-12 cursor-pointer items-center px-3 text-sm font-bold text-stone-600">Más opciones (no es obligatorio)</summary>
        <div className="space-y-3 p-3">
          <Field label={`Avisarme cuando queden menos de (${UNIT_NAME[unit]})`}>
            <QtyInput value={minStock} onChange={setMinStock} placeholder="0" />
          </Field>
          <Field label="Tipo">
            <select value={category} onChange={(e) => setCategory(e.target.value as Ingredient['category'])} className="input">
              <option value="Carne">Carne</option>
              <option value="Condimentos">Condimentos</option>
              <option value="Empaque">Empaque</option>
              <option value="Complementos">Complementos</option>
            </select>
          </Field>
          <Field label="¿A quién le compraste?">
            <input maxLength={120} value={supplier} onChange={(e) => setSupplier(e.target.value)} className="input" />
          </Field>
        </div>
      </details>
      <FormError message={error} />
      <button type="submit" disabled={saving} className="btn btn-primary w-full">{saving ? 'Guardando...' : 'Guardar insumo'}</button>
    </form>
  );
};

/* ---------- Usé ---------- */
const UseForm: React.FC<{ ingredient: Ingredient; onDone: () => void }> = ({ ingredient, onDone }) => {
  const { consumeIngredient } = useStore();
  const { saving, error, run } = useSaver();
  const [qty, setQty] = useState('');
  const [notes, setNotes] = useState('');
  const quantity = parseQty(qty);
  const left = Number((ingredient.stock - quantity).toFixed(3));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0 || left < 0) return;
    void run(() => consumeIngredient({ ingredientId: ingredient.id, quantity, notes: notes.trim() || undefined }), onDone);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label={`¿Cuántos ${UNIT_NAME[ingredient.unit]} usaste?`}>
        <QtyInput autoFocus value={qty} onChange={setQty} placeholder="0" className="py-4 text-center text-3xl" />
      </Field>
      <button type="button" onClick={() => setQty(String(ingredient.stock))} className="btn btn-sm btn-outline w-full">
        Usé todo ({formatQty(ingredient.stock)} {ingredient.unit})
      </button>
      <div className={`rounded-2xl p-3 text-center ${left < 0 ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
        <p className="text-sm">Te van a quedar</p>
        <p className="money text-2xl">{left < 0 ? '—' : `${formatQty(left)} ${ingredient.unit}`}</p>
      </div>
      <Field label="Nota (opcional)">
        <input maxLength={250} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: producción del lunes" className="input" />
      </Field>
      <FormError message={left < 0 ? `Solo tienes ${formatQty(ingredient.stock)} ${ingredient.unit}.` : error} />
      <button type="submit" disabled={saving || quantity <= 0 || left < 0} className="btn btn-dark w-full">
        {saving ? 'Guardando...' : 'Descontar'}
      </button>
    </form>
  );
};

/* ---------- Compré más ---------- */
const BuyForm: React.FC<{ ingredient: Ingredient; onDone: () => void }> = ({ ingredient, onDone }) => {
  const { registerIngredientPurchase } = useStore();
  const { saving, error, run } = useSaver();
  const [qty, setQty] = useState('');
  const [paid, setPaid] = useState(0);
  const [supplier, setSupplier] = useState(ingredient.supplier);
  const [recordInCash, setRecordInCash] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>('Efectivo');
  const quantity = parseQty(qty);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0 || paid <= 0) return;
    void run(
      () =>
        registerIngredientPurchase({
          ingredientId: ingredient.id,
          quantity,
          unitCost: paid / quantity,
          supplier: supplier.trim() || ingredient.supplier,
          recordInCash,
          paymentMethod: method,
        }),
      onDone
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label={`¿Cuántos ${UNIT_NAME[ingredient.unit]} compraste?`}>
        <QtyInput autoFocus required value={qty} onChange={setQty} placeholder="0" />
      </Field>
      <Field
        label="¿Cuánto pagaste en total?"
        hint={quantity > 0 && paid > 0 ? `Sale a ${formatCOP(paid / quantity)} por ${UNIT_ONE[ingredient.unit]} (antes ${formatCOP(ingredient.unitCost)})` : undefined}
      >
        <MoneyInput required value={paid} onChange={setPaid} />
      </Field>
      <Field label="¿A quién le compraste?">
        <input maxLength={120} value={supplier} onChange={(e) => setSupplier(e.target.value)} className="input" />
      </Field>
      <CashCheck checked={recordInCash} onChange={setRecordInCash} method={method} onMethod={setMethod} />
      <FormError message={error} />
      <button type="submit" disabled={saving} className="btn btn-success w-full">{saving ? 'Guardando...' : 'Sumar a lo que tengo'}</button>
    </form>
  );
};

/* ---------- Historial ---------- */
const IngredientHistory: React.FC<{ ingredient: Ingredient }> = ({ ingredient }) => {
  const rows = [
    ...ingredient.purchaseHistory.map((p) => ({
      id: p.id,
      date: p.date,
      title: `Compraste ${formatQty(p.quantity)} ${ingredient.unit}`,
      detail: `${formatCOP(p.totalCost)} · ${p.supplier}${p.notes ? ` · ${p.notes}` : ''}`,
      bought: true,
    })),
    ...ingredient.usageHistory.map((u) => ({
      id: u.id,
      date: u.date,
      title: `Usaste ${formatQty(u.quantity)} ${ingredient.unit}`,
      detail: u.notes || '',
      bought: false,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  if (rows.length === 0) return <EmptyState icon={History} title="Todavía no hay movimientos" />;

  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className={`rounded-2xl border-l-4 bg-stone-50 p-3 ${r.bought ? 'border-emerald-500' : 'border-coal-700'}`}>
          <p className="font-bold">{r.title}</p>
          <p className="text-sm text-stone-500">
            {r.date}
            {r.detail && ` · ${r.detail}`}
          </p>
        </li>
      ))}
    </ul>
  );
};

type Dialog = { kind: 'new' } | { kind: 'detail' | 'use' | 'buy' | 'history'; id: string } | null;

export const IngredientsTab: React.FC = () => {
  const { ingredients } = useStore();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const target = dialog && dialog.kind !== 'new' ? ingredients.find((i) => i.id === dialog.id) : undefined;
  /** Al terminar una acción se vuelve al detalle del insumo, ya actualizado */
  const back = () => setDialog(target ? { kind: 'detail', id: target.id } : null);

  const filtered = ingredients.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));
  const totalValue = ingredients.reduce((acc, i) => acc + i.stock * i.unitCost, 0);

  return (
    <div className="space-y-4">
      <div className="card space-y-1 p-4">
        <p className="font-extrabold">Lo que usas para producir. No se ve en la tienda.</p>
        <p className="text-sm text-stone-600">
          Toca un insumo. Cuando produzcas usa <strong>Usé</strong> y cuando compres, <strong>Compré</strong>.
        </p>
        {ingredients.length > 0 && (
          <p className="pt-1 text-sm text-stone-600">
            Tienes guardado en insumos: <strong className="money text-lg text-stone-900">{formatCOP(totalValue)}</strong>
          </p>
        )}
      </div>

      <button type="button" onClick={() => setDialog({ kind: 'new' })} className="btn btn-primary w-full sm:w-auto">
        <Plus className="h-5 w-5" /> Agregar insumo
      </button>
      {ingredients.length > 5 && <SearchInput value={search} onChange={setSearch} placeholder="Buscar insumo..." className="sm:max-w-xs" />}

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState icon={Boxes} title={ingredients.length === 0 ? 'Aún no tienes insumos' : 'No se encontraron insumos'} />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {filtered.map((ing) => {
            const low = ing.stock <= ing.minStock;
            return (
              <li key={ing.id} className="flex min-w-0">
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'detail', id: ing.id })}
                  className={`card flex w-full min-w-0 flex-col gap-1.5 border-l-8 p-3 text-left active:scale-[0.98] ${low ? 'border-amber-500' : 'border-emerald-500'}`}
                  aria-label={`Ver ${ing.name}`}
                >
                  <span className="block font-extrabold leading-tight break-words">{ing.name}</span>
                  <span className="money mt-auto block text-2xl break-words">
                    {formatQty(ing.stock)} <span className="text-base text-stone-500">{ing.unit}</span>
                  </span>
                  <span className="flex items-center justify-between gap-1">
                    <span className={`badge ${low ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                      {ing.stock <= 0 ? 'Se acabó' : low ? 'Quedan pocos' : 'Hay'}
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={dialog?.kind === 'detail' && Boolean(target)} onClose={close} title={target?.name || ''}>
        {target && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-stone-100 p-4 text-center">
              <p className="text-sm font-bold text-stone-500">Te quedan</p>
              <p className={`money text-4xl break-words ${target.stock <= target.minStock ? 'text-amber-700' : ''}`}>
                {formatQty(target.stock)} {target.unit}
              </p>
            </div>
            <dl className="divide-y divide-stone-200 rounded-2xl ring-1 ring-stone-200">
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Te salió el {UNIT_ONE[target.unit]} a</dt>
                <dd className="font-extrabold">{formatCOP(target.unitCost)}</dd>
              </div>
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Lo que queda vale</dt>
                <dd className="font-extrabold">{formatCOP(target.stock * target.unitCost)}</dd>
              </div>
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Proveedor</dt>
                <dd className="min-w-0 text-right font-bold break-words">{target.supplier}</dd>
              </div>
            </dl>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDialog({ kind: 'use', id: target.id })} disabled={target.stock <= 0} className="btn btn-dark px-2">
                <MinusCircle className="h-5 w-5" /> Usé
              </button>
              <button type="button" onClick={() => setDialog({ kind: 'buy', id: target.id })} className="btn btn-success px-2">
                <PlusCircle className="h-5 w-5" /> Compré
              </button>
            </div>
            <button type="button" onClick={() => setDialog({ kind: 'history', id: target.id })} className="btn btn-outline w-full">
              <History className="h-5 w-5" /> Ver movimientos
            </button>
          </div>
        )}
      </Modal>

      <Modal open={dialog?.kind === 'new'} onClose={close} title="Agregar insumo">
        <NewIngredientForm onDone={close} />
      </Modal>
      <Modal open={dialog?.kind === 'use' && Boolean(target)} onClose={back} title="Usé insumo" subtitle={target?.name} maxWidth="sm">
        {target && <UseForm ingredient={target} onDone={back} />}
      </Modal>
      <Modal open={dialog?.kind === 'buy' && Boolean(target)} onClose={back} title="Compré más" subtitle={target?.name}>
        {target && <BuyForm ingredient={target} onDone={back} />}
      </Modal>
      <Modal open={dialog?.kind === 'history' && Boolean(target)} onClose={back} title="Movimientos" subtitle={target?.name}>
        {target && <IngredientHistory ingredient={target} />}
      </Modal>
    </div>
  );
};
