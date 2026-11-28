import React, { useEffect, useMemo, useState } from 'react';
import type { QuickAction } from '../App';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  History,
  MinusCircle,
  PlusCircle,
  ShoppingBag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { CashCategory, PaymentMethod, TimePeriod } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP, getEffectivePrice, getTodayISO, isDateInPeriod } from '../utils/calculations';
import { PeriodSelector } from '../components/ui/PeriodSelector';
import { Modal, ModalActions } from '../components/ui/Modal';
import { Panel } from '../components/ui/Panel';
import { EmptyState, Field, SearchInput, SegmentedControl } from '../components/ui/Controls';

const SALE_CATEGORIES: CashCategory[] = ['Venta Directa', 'Pedido Tienda'];
const isSale = (c: CashCategory) => SALE_CATEGORIES.includes(c);

const PAYMENT_OPTIONS: PaymentMethod[] = ['Efectivo', 'Transferencia', 'Nequi / Daviplata'];

interface CashPageProps {
  action?: QuickAction | null;
  onActionHandled?: () => void;
}

export const CashPage: React.FC<CashPageProps> = ({ action, onActionHandled }) => {
  const { transactions, products, customers, addTransaction, deleteTransaction, registerQuickSale } =
    useStore();

  const [period, setPeriod] = useState<TimePeriod>('monthly');
  const [filterType, setFilterType] = useState<'all' | 'sales' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');

  // Modals
  const [txModalType, setTxModalType] = useState<'income' | 'expense' | null>(null);
  const [showQuickSale, setShowQuickSale] = useState(false);

  // Manual Income/Expense state
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CashCategory>('Otros Gastos');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');

  // Quick Sale state
  const [saleProductId, setSaleProductId] = useState(products[0]?.id || '');
  const [saleQty, setSaleQty] = useState(5);
  const [saleCustomerId, setSaleCustomerId] = useState(customers[0]?.id || '');
  const [saleCustomName, setSaleCustomName] = useState('');
  const [salePayment, setSalePayment] = useState<PaymentMethod>('Efectivo');

  const today = getTodayISO();

  const periodTxs = useMemo(
    () => transactions.filter((t) => isDateInPeriod(t.date, period, today)),
    [transactions, period, today]
  );

  const filteredTxs = useMemo(() => {
    const q = search.toLowerCase();
    return periodTxs.filter((t) => {
      if (filterType === 'sales') {
        if (t.type !== 'income' || !isSale(t.category)) return false;
      } else if (filterType !== 'all' && t.type !== filterType) return false;
      if (q && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [periodTxs, filterType, search]);

  const totals = useMemo(() => {
    const income = periodTxs.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expense = periodTxs.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    return { income, expense, net: income - expense };
  }, [periodTxs]);

  const counts = useMemo(
    () => ({
      all: periodTxs.length,
      sales: periodTxs.filter((t) => t.type === 'income' && isSale(t.category)).length,
      income: periodTxs.filter((t) => t.type === 'income').length,
      expense: periodTxs.filter((t) => t.type === 'expense').length,
    }),
    [periodTxs]
  );

  const openTxModal = (type: 'income' | 'expense') => {
    setTxModalType(type);
    setAmount('');
    setDescription('');
    setCategory(type === 'income' ? 'Venta Directa' : 'Arriendo y Servicios');
    setPaymentMethod('Efectivo');
  };

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!txModalType || num <= 0 || !description.trim()) return;
    addTransaction({
      type: txModalType,
      category,
      description: description.trim(),
      amount: num,
      paymentMethod,
    });
    setTxModalType(null);
  };

  const handleConfirmQuickSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleProductId || saleQty <= 0) return;
    const customer = customers.find((c) => c.id === saleCustomerId);
    registerQuickSale({
      productId: saleProductId,
      quantity: Number(saleQty),
      customerId: saleCustomerId === 'walkin' ? undefined : saleCustomerId,
      customerName:
        saleCustomerId === 'walkin' ? saleCustomName || 'Cliente Mostrador' : customer?.name || 'Cliente',
      paymentMethod: salePayment,
    });
    setShowQuickSale(false);
    setSaleQty(5);
    setSaleCustomName('');
  };

  const handleDelete = (id: string, label: string) => {
    if (window.confirm(`¿Eliminar el movimiento "${label}"?`)) deleteTransaction(id);
  };

  const selectedQuickProduct = products.find((p) => p.id === saleProductId);
  const quickSaleTotal = selectedQuickProduct ? getEffectivePrice(selectedQuickProduct) * saleQty : 0;
  const filteredTotal = filteredTxs.reduce((a, t) => a + (t.type === 'income' ? t.amount : -t.amount), 0);

  const openQuickSale = () => {
    setSaleProductId(products[0]?.id || '');
    setShowQuickSale(true);
  };

  // Abrir directamente el formulario cuando se llega desde el Inicio
  useEffect(() => {
    if (!action) return;
    if (action === 'sale') openQuickSale();
    if (action === 'income' || action === 'expense') openTxModal(action);
    onActionHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  const actions = [
    { label: 'Anotar venta', icon: ShoppingBag, className: 'bg-brand-700 text-white hover:bg-brand-800', onClick: openQuickSale },
    { label: 'Entró dinero', icon: PlusCircle, className: 'bg-white text-emerald-800 border-2 border-emerald-200 hover:bg-emerald-50', onClick: () => openTxModal('income') },
    { label: 'Salió dinero', icon: MinusCircle, className: 'bg-white text-red-700 border-2 border-red-200 hover:bg-red-50', onClick: () => openTxModal('expense') },
  ];

  return (
    <div className="space-y-5">
      {/* Botones principales */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.label}
              type="button"
              onClick={a.onClick}
              className={`flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-3xl px-2 py-4 text-center transition-all active:scale-[0.98] ${a.className}`}
            >
              <Icon className="h-8 w-8 shrink-0" />
              <span className="text-sm font-extrabold leading-tight sm:text-base">{a.label}</span>
            </button>
          );
        })}
      </div>

      {/* Resumen en una sola tarjeta */}
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-stone-900">Resumen</h2>
          <PeriodSelector value={period} onChange={setPeriod} />
        </div>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-stone-200 text-center">
          <div className="px-1">
            <dt className="text-sm font-bold text-emerald-700">Entró</dt>
            <dd className="truncate text-lg font-black text-emerald-700 sm:text-2xl">{formatCOP(totals.income)}</dd>
          </div>
          <div className="px-1">
            <dt className="text-sm font-bold text-red-600">Salió</dt>
            <dd className="truncate text-lg font-black text-red-600 sm:text-2xl">{formatCOP(totals.expense)}</dd>
          </div>
          <div className="px-1">
            <dt className="text-sm font-bold text-stone-600">En caja</dt>
            <dd className={`truncate text-lg font-black sm:text-2xl ${totals.net >= 0 ? 'text-stone-900' : 'text-red-600'}`}>
              {formatCOP(totals.net)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Movements history (bounded with internal scroll) */}
      <Panel
        title="Lo que has anotado"
        icon={History}
        count={filteredTxs.length}
        padded={false}
        scroll="md"
        toolbar={
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              value={filterType}
              onChange={setFilterType}
              options={[
                { id: 'all', label: 'Todo', count: counts.all },
                { id: 'sales', label: 'Ventas', count: counts.sales },
                { id: 'income', label: 'Entradas', count: counts.income },
                { id: 'expense', label: 'Salidas', count: counts.expense },
              ]}
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar..."
              className="sm:w-72"
            />
          </div>
        }
        footer={
          filteredTxs.length > 0 && (
            <div className="flex items-center justify-between">
              <span>{filteredTxs.length} registros</span>
              <span className={`font-bold ${filteredTotal >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                Total: {formatCOP(filteredTotal)}
              </span>
            </div>
          )
        }
      >
        {filteredTxs.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Todavía no hay nada anotado"
            description="Usa los botones de arriba para anotar una venta o un gasto."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {filteredTxs.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <li
                  key={tx.id}
                  className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-stone-50/70 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isIncome ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {isIncome ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-stone-900">{tx.description}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
                        <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-600">
                          {tx.category}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {tx.paymentMethod === 'Efectivo' ? (
                            <Banknote className="h-3 w-3" />
                          ) : (
                            <CreditCard className="h-3 w-3" />
                          )}
                          {tx.paymentMethod}
                        </span>
                        <span>
                          {tx.date} · {tx.time}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <p
                      className={`font-display text-sm font-extrabold sm:text-base ${
                        isIncome ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIncome ? '+' : '−'}
                      {formatCOP(tx.amount)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDelete(tx.id, tx.description)}
                      className="rounded-lg p-2 text-stone-300 transition-colors hover:bg-rose-50 hover:text-rose-500"
                      aria-label="Eliminar movimiento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* MODAL: QUICK SALE */}
      <Modal
        open={showQuickSale}
        onClose={() => setShowQuickSale(false)}
        title="Anotar venta"
        subtitle="Se descuenta del inventario y se suma a la caja"
      >
        <form onSubmit={handleConfirmQuickSale} className="space-y-4">
          <Field label="¿Qué vendiste?">
            <select value={saleProductId} onChange={(e) => setSaleProductId(e.target.value)} className="input font-semibold">
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCOP(getEffectivePrice(p))} (stock {p.stock})
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="¿Cuántos paquetes?">
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                value={saleQty}
                onChange={(e) => setSaleQty(Number(e.target.value))}
                className="input font-bold"
              />
            </Field>
            <Field label="¿Cómo pagó?">
              <select value={salePayment} onChange={(e) => setSalePayment(e.target.value as PaymentMethod)} className="input">
                {PAYMENT_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="¿A quién?">
            <select value={saleCustomerId} onChange={(e) => setSaleCustomerId(e.target.value)} className="input">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
              <option value="walkin">Otro / cliente de mostrador</option>
            </select>
          </Field>
          {saleCustomerId === 'walkin' && (
            <Field label="Nombre del cliente (opcional)">
              <input
                value={saleCustomName}
                onChange={(e) => setSaleCustomName(e.target.value)}
                placeholder="Ej: Tienda La Esquina"
                className="input"
              />
            </Field>
          )}

          <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3.5 ring-1 ring-emerald-200">
            <span className="text-base font-bold text-emerald-800">Total a recibir</span>
            <span className="text-2xl font-black text-emerald-800">{formatCOP(quickSaleTotal)}</span>
          </div>

          <ModalActions onCancel={() => setShowQuickSale(false)}>
            <button type="submit" className="btn btn-primary">
              Confirmar venta
            </button>
          </ModalActions>
        </form>
      </Modal>

      {/* MODAL: INCOME / EXPENSE */}
      <Modal
        open={Boolean(txModalType)}
        onClose={() => setTxModalType(null)}
        title={txModalType === 'income' ? 'Entró dinero' : 'Salió dinero'}
        subtitle="Escribe cuánto y por qué"
      >
        <form onSubmit={handleSaveTx} className="space-y-4">
          <Field label="¿Cuánto dinero?">
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ej: 250000"
              className="input py-3 text-lg font-extrabold sm:text-lg"
            />
          </Field>
          <Field label="¿Por qué?">
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                txModalType === 'income' ? 'Ej: Pago factura Restaurante El Mesón' : 'Ej: Recibo de energía cuarto frío'
              }
              className="input"
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
            <Field label="Categoría">
              <select value={category} onChange={(e) => setCategory(e.target.value as CashCategory)} className="input">
                {txModalType === 'income' ? (
                  <>
                    <option value="Venta Directa">Venta directa</option>
                    <option value="Pago Cliente">Abono / pago cliente</option>
                    <option value="Otros Ingresos">Otros ingresos</option>
                  </>
                ) : (
                  <>
                    <option value="Compra Insumos">Compra insumos</option>
                    <option value="Arriendo y Servicios">Arriendo y servicios</option>
                    <option value="Nómina y Mano de Obra">Nómina y mano de obra</option>
                    <option value="Transporte y Domicilios">Transporte y domicilios</option>
                    <option value="Pago Crédito">Pago crédito</option>
                    <option value="Otros Gastos">Otros gastos</option>
                  </>
                )}
              </select>
            </Field>
            <Field label="¿Cómo se pagó?">
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="input">
                {PAYMENT_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <ModalActions onCancel={() => setTxModalType(null)}>
            <button type="submit" className={`btn ${txModalType === 'income' ? 'btn-success' : 'btn-dark'}`}>
              Guardar
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
