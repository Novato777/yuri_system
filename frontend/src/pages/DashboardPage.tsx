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
  PiggyBank,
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
  const { config, transactions, orders, products, ingredients, credits } = useStore();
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
    { label: 'Anotar una venta', icon: ShoppingCart, style: 'bg-brand-700 text-white hover:bg-brand-800', to: 'cash', action: 'sale' },
    { label: 'Anotar un gasto', icon: ArrowUpCircle, style: 'bg-white text-stone-800 border-2 border-stone-200 hover:border-red-300', to: 'cash', action: 'expense' },
    { label: 'Nuevo pedido', icon: ClipboardList, style: 'bg-white text-stone-800 border-2 border-stone-200 hover:border-brand-300', to: 'orders', action: 'new-order' },
    { label: 'Compré insumos', icon: Boxes, style: 'bg-white text-stone-800 border-2 border-stone-200 hover:border-brand-300', to: 'inventory', action: 'buy-ingredient' },
  ];

  return (
    <div className="space-y-7">
      {/* Saludo + acciones principales */}
      <section>
        <h2 className="text-xl font-black text-stone-900">Hola, {config.businessName.split(' ').slice(-1)[0]} 👋</h2>
        <p className="text-base text-stone-500">¿Qué quieres hacer?</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {actions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                onClick={() => onNavigate(a.to, a.action)}
                className={`flex min-h-[112px] flex-col items-start justify-between gap-3 rounded-3xl p-4 text-left transition-all active:scale-[0.98] ${a.style}`}
              >
                <Icon className="h-8 w-8" />
                <span className="text-lg font-extrabold leading-tight">{a.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dinero: solo 3 números */}
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-stone-900">¿Cómo te fue? · {periodWords[period]}</h2>
          <PeriodSelector value={period} onChange={setPeriod} />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4">
            <ArrowDownCircle className="h-9 w-9 shrink-0 text-emerald-700" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-emerald-800">Entró</p>
              <p className="truncate text-2xl font-black text-emerald-800">{formatCOP(money.income)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-red-50 p-4">
            <ArrowUpCircle className="h-9 w-9 shrink-0 text-red-600" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-red-700">Salió</p>
              <p className="truncate text-2xl font-black text-red-700">{formatCOP(money.expense)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-brand-700 p-4 text-white">
            <PiggyBank className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-brand-100">Quedó en caja</p>
              <p className="truncate text-2xl font-black">{formatCOP(money.left)}</p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-brand-700 hover:underline"
        >
          ¿Cuánto gané de verdad? Ver ganancias <ChevronRight className="h-4 w-4" />
        </button>
      </section>

      {/* Pendientes */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-lg font-black text-stone-900">Para atender</h2>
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
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.tone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-stone-900">{t.text}</span>
                      <span className="block truncate text-sm text-stone-500">{t.detail}</span>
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
