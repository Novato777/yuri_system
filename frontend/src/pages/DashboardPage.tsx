import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  ChevronRight,
  ClipboardList,
  Clock,
  DollarSign,
  ShoppingBag,
  ShoppingCart,
  ThumbsUp,
} from 'lucide-react';
import { ModuleId, TimePeriod } from '../types';
import type { QuickAction } from '../App';
import { useStore } from '../context/StoreContext';
import { formatCOP, getTodayISO, isDateInPeriod } from '../utils/calculations';
import { PeriodSelector } from '../components/ui/PeriodSelector';

interface DashboardPageProps {
  onNavigate: (module: ModuleId, action?: QuickAction) => void;
}

const periodWords: Record<TimePeriod, string> = {
  daily: 'Hoy',
  weekly: 'Esta semana',
  monthly: 'Este mes',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { transactions, orders, products, ingredients, credits, user } = useStore();
  const [period, setPeriod] = useState<TimePeriod>('monthly');
  const today = getTodayISO();

  const money = useMemo(() => {
    const txs = transactions.filter((t) => isDateInPeriod(t.date, period, today));
    const income = txs.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const expense = txs.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
    return { income, expense, left: income - expense };
  }, [transactions, period, today]);

  // Cosas por atender, en lenguaje simple
  const todo = useMemo(() => {
    const items: { key: string; icon: React.ComponentType<{ className?: string }>; text: string; detail: string; tone: string; to: ModuleId }[] = [];
    const pending = orders.filter((o) => o.status === 'Pendiente').length;
    const preparing = orders.filter((o) => o.status === 'En Preparación' || o.status === 'En Camino').length;
    const unpaid = orders.filter((o) => !o.paid && o.status !== 'Cancelado');
    const unpaidTotal = unpaid.reduce((a, o) => a + o.total, 0);

    if (pending) items.push({ key: 'pending', icon: ClipboardList, text: `${pending} pedido${pending > 1 ? 's' : ''} nuevo${pending > 1 ? 's' : ''}`, detail: 'Esperando que los prepares', tone: 'bg-amber-100 text-amber-700', to: 'orders' });
    if (preparing) items.push({ key: 'prep', icon: ShoppingBag, text: `${preparing} pedido${preparing > 1 ? 's' : ''} en curso`, detail: 'Preparando o en camino', tone: 'bg-brand-100 text-brand-700', to: 'orders' });
    if (unpaid.length) items.push({ key: 'unpaid', icon: DollarSign, text: `Te deben ${formatCOP(unpaidTotal)}`, detail: `${unpaid.length} pedido${unpaid.length > 1 ? 's' : ''} sin cobrar`, tone: 'bg-red-100 text-red-600', to: 'orders' });

    for (const p of products.filter((p) => p.stock <= p.minStock)) {
      items.push({ key: p.id, icon: AlertTriangle, text: `Quedan pocos: ${p.name}`, detail: `Solo ${p.stock} paquetes`, tone: 'bg-amber-100 text-amber-700', to: 'inventory' });
    }
    for (const i of ingredients.filter((i) => i.stock <= i.minStock)) {
      items.push({ key: i.id, icon: Boxes, text: `Comprar ${i.name}`, detail: `Solo quedan ${i.stock} ${i.unit}`, tone: 'bg-red-100 text-red-600', to: 'inventory' });
    }
    const nextCredit = credits.find((c) => c.remainingBalance > 0);
    if (nextCredit) items.push({ key: 'credit', icon: Clock, text: `Cuota de ${nextCredit.name}`, detail: `${formatCOP(nextCredit.monthlyInstallment)} el día ${nextCredit.dueDay}`, tone: 'bg-stone-100 text-stone-600', to: 'finance' });
    return items;
  }, [orders, products, ingredients, credits]);

  const actions: { label: string; icon: React.ComponentType<{ className?: string }>; style: string; to: ModuleId; action: QuickAction }[] = [
    { label: 'Anotar venta', icon: ShoppingCart, style: 'bg-linear-to-br from-brand-400 to-brand-700 text-white', to: 'cash', action: 'sale' },
    { label: 'Anotar gasto', icon: ArrowUpCircle, style: 'bg-red-100 text-red-700', to: 'cash', action: 'expense' },
    { label: 'Nuevo pedido', icon: ClipboardList, style: 'bg-mustard/30 text-coal-900', to: 'orders', action: 'new-order' },
    { label: 'Compré insumos', icon: Boxes, style: 'bg-coal-900 text-white', to: 'inventory', action: 'buy-ingredient' },
  ];

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Billetera: el dinero del negocio, en grande */}
      <section className="ember -mx-4 -mt-4 rounded-b-[2rem] px-5 pb-6 pt-3 shadow-float sm:-mx-6 lg:mx-0 lg:mt-0 lg:rounded-[2rem] lg:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Hola, {user?.fullName.split(' ')[0]} 👋</h2>
          <PeriodSelector value={period} onChange={setPeriod} tone="dark" />
        </div>

        <p className="mt-5 text-sm font-semibold text-stone-300">Quedó en caja · {periodWords[period].toLowerCase()}</p>
        <p className="money mt-1 text-[2.6rem] leading-none break-all lg:text-6xl">{formatCOP(money.left)}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:max-w-xl">
          {[
            { label: 'Entró', value: money.income, icon: ArrowDownCircle, tone: 'text-emerald-300' },
            { label: 'Salió', value: money.expense, icon: ArrowUpCircle, tone: 'text-red-300' },
          ].map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="min-w-0 rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
              <p className={`flex items-center gap-1.5 text-sm font-bold ${tone}`}>
                <Icon className="h-4 w-4" />
                {label}
              </p>
              <p className="money mt-0.5 break-words text-lg lg:text-2xl">{formatCOP(value)}</p>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="mt-4 inline-flex min-h-8 items-center gap-1 text-sm font-bold text-mustard hover:underline"
        >
          ¿Cuánto gané de verdad? Ver ganancias <ChevronRight className="h-4 w-4" />
        </button>
      </section>

      {/* Accesos rápidos tipo app */}
      <section className="card grid grid-cols-4 gap-1 p-3 lg:gap-3 lg:p-4">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.label}
              type="button"
              onClick={() => onNavigate(a.to, a.action)}
              className="flex flex-col items-center gap-2 rounded-2xl py-1 text-center transition-all active:scale-95 lg:flex-row lg:gap-3 lg:p-3 lg:text-left lg:hover:bg-stone-50"
            >
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.25rem] ${a.style}`}>
                <Icon className="h-7 w-7" />
              </span>
              <span className="text-xs font-bold leading-tight text-stone-800 sm:text-sm lg:text-base">{a.label}</span>
            </button>
          );
        })}
      </section>

      {/* Pendientes */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-lg font-extrabold text-stone-900">Para atender</h2>
          {todo.length > 0 && <span className="badge bg-red-600 text-white">{todo.length}</span>}
        </div>
        {todo.length === 0 ? (
          <div className="flex items-center gap-3 p-5">
            <ThumbsUp className="h-8 w-8 text-emerald-600" />
            <p className="text-base font-bold text-stone-700">¡Todo al día! No hay nada pendiente.</p>
          </div>
        ) : (
          <ul className="scroll-area mt-3 max-h-[min(420px,60vh)] divide-y divide-stone-100 border-t border-stone-100">
            {todo.map((t) => {
              const Icon = t.icon;
              return (
                <li key={t.key}>
                  <button
                    type="button"
                    onClick={() => onNavigate(t.to)}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-stone-50"
                  >
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${t.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-base font-bold text-stone-900">{t.text}</span>
                      <span className="block break-words text-sm text-stone-500">{t.detail}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
