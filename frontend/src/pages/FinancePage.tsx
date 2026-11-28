import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  Landmark,
  PieChart as PieIcon,
  PiggyBank,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Credit, PaymentMethod, TimePeriod } from '../types';
import { useStore } from '../context/StoreContext';
import {
  calculateProductCost,
  formatCompactCOP,
  formatCOP,
  formatPercent,
  getTodayISO,
  isDateInPeriod,
  simulateCreditPayoff,
} from '../utils/calculations';
import { PeriodSelector } from '../components/ui/PeriodSelector';
import { Modal, ModalActions } from '../components/ui/Modal';
import { Panel } from '../components/ui/Panel';
import { EmptyState, Field, SegmentedControl, StatTile } from '../components/ui/Controls';

const PIE_COLORS = ['#C2410C', '#57534E', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6'];

const tooltipStyle = { borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 };

/** Una línea del estado de resultados */
const PnlRow: React.FC<{
  sign: '+' | '−' | '=';
  label: string;
  hint?: string;
  value: number;
  tone: 'blue' | 'slate' | 'rose' | 'amber' | 'emerald';
}> = ({ sign, label, hint, value, tone }) => {
  const tones = {
    blue: { box: 'bg-brand-50/70 ring-1 ring-brand-100', chip: 'bg-brand-700 text-white', val: 'text-brand-700' },
    slate: { box: 'bg-stone-50', chip: 'bg-stone-200 text-stone-700', val: 'text-stone-700' },
    rose: { box: 'bg-stone-50', chip: 'bg-rose-100 text-rose-700', val: 'text-rose-600' },
    amber: { box: 'bg-stone-50', chip: 'bg-amber-100 text-amber-700', val: 'text-amber-700' },
    emerald: { box: 'border border-dashed border-emerald-300 bg-emerald-50/50', chip: 'bg-emerald-600 text-white', val: 'text-emerald-700' },
  }[tone];
  return (
    <div className={`flex items-center justify-between gap-3 rounded-xl px-3 py-3 sm:px-4 ${tones.box}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${tones.chip}`}>
          {sign}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-stone-900">{label}</p>
          {hint && <p className="text-xs text-stone-500">{hint}</p>}
        </div>
      </div>
      <p className={`shrink-0 font-display text-sm font-extrabold sm:text-base ${tones.val}`}>
        {sign === '−' ? '-' : ''}
        {formatCOP(value)}
      </p>
    </div>
  );
};

export const FinancePage: React.FC = () => {
  const { transactions, orders, products, ingredients, credits, addCredit, payCredit } = useStore();

  const [activeTab, setActiveTab] = useState<'overview' | 'credits'>('overview');
  const [period, setPeriod] = useState<TimePeriod>('monthly');
  const [selectedCreditId, setSelectedCreditId] = useState(credits[0]?.id || '');
  const [extraMonthlyPayment, setExtraMonthlyPayment] = useState(350000);

  // Modals
  const [showNewCredit, setShowNewCredit] = useState(false);
  const [payTarget, setPayTarget] = useState<Credit | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payType, setPayType] = useState<'Cuota Regular' | 'Abono a Capital'>('Cuota Regular');
  const [payRecordCash, setPayRecordCash] = useState(true);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Transferencia');

  // New Credit Form
  const [cName, setCName] = useState('');
  const [cLender, setCLender] = useState('');
  const [cCategory, setCCategory] = useState<Credit['category']>('Banco');
  const [cInitial, setCInitial] = useState(5000000);
  const [cRate, setCRate] = useState(2.2);
  const [cQuota, setCQuota] = useState(450000);
  const [cDueDay, setCDueDay] = useState(15);

  const today = getTodayISO();

  const financialReport = useMemo(() => {
    const periodTxs = transactions.filter((t) => isDateInPeriod(t.date, period, today));
    const periodOrders = orders.filter((o) => o.status !== 'Cancelado' && isDateInPeriod(o.date, period, today));

    const salesIncome = periodTxs.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const cogsFromOrders = periodOrders.reduce((acc, o) => acc + o.items.reduce((s, i) => s + i.quantity * i.unitCost, 0), 0);
    const operatingExpenses = periodTxs
      .filter((t) => t.type === 'expense' && t.category !== 'Compra Insumos' && t.category !== 'Pago Crédito')
      .reduce((acc, t) => acc + t.amount, 0);
    const creditPayments = periodTxs
      .filter((t) => t.type === 'expense' && t.category === 'Pago Crédito')
      .reduce((acc, t) => acc + t.amount, 0);

    const grossProfit = salesIncome - cogsFromOrders;
    const grossMargin = salesIncome > 0 ? (grossProfit / salesIncome) * 100 : 0;
    const netOperatingProfit = grossProfit - operatingExpenses - creditPayments;
    const netMargin = salesIncome > 0 ? (netOperatingProfit / salesIncome) * 100 : 0;

    const expMap = new Map<string, number>();
    for (const tx of periodTxs.filter((t) => t.type === 'expense')) {
      expMap.set(tx.category, (expMap.get(tx.category) || 0) + tx.amount);
    }
    const expenseBreakdown = Array.from(expMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const avgProfitPerPack =
      products.length > 0
        ? products.reduce((acc, p) => acc + calculateProductCost(p, ingredients).profit, 0) / products.length
        : 12000;
    const monthlyFixedEstimate =
      operatingExpenses +
      credits.filter((c) => c.remainingBalance > 0).reduce((acc, c) => acc + c.monthlyInstallment, 0);
    const breakEvenPacks = avgProfitPerPack > 0 ? Math.ceil(monthlyFixedEstimate / avgProfitPerPack) : 0;
    const soldPacksPeriod = periodOrders.reduce((acc, o) => acc + o.items.reduce((s, i) => s + i.quantity, 0), 0);
    const breakEvenProgress =
      breakEvenPacks > 0 ? Math.min(100, Math.round((soldPacksPeriod / breakEvenPacks) * 100)) : 100;

    return {
      salesIncome,
      cogsFromOrders,
      grossProfit,
      grossMargin,
      operatingExpenses,
      creditPayments,
      netOperatingProfit,
      netMargin,
      expenseBreakdown,
      breakEvenPacks,
      soldPacksPeriod,
      breakEvenProgress,
    };
  }, [transactions, orders, products, ingredients, credits, period, today]);

  const activeCredits = credits.filter((c) => c.remainingBalance > 0);
  const totalDebt = credits.reduce((a, c) => a + c.remainingBalance, 0);
  const totalInitialDebt = credits.reduce((a, c) => a + c.initialAmount, 0);
  const totalMonthlyInstallments = activeCredits.reduce((a, c) => a + c.monthlyInstallment, 0);
  const monthlyInterestBurn = credits.reduce((a, c) => a + Math.round(c.remainingBalance * (c.monthlyInterestRate / 100)), 0);
  const paidPercentTotal = totalInitialDebt > 0 ? Math.round(((totalInitialDebt - totalDebt) / totalInitialDebt) * 100) : 0;

  const highestInterestCredit = useMemo(
    () => [...credits].filter((c) => c.remainingBalance > 0).sort((a, b) => b.monthlyInterestRate - a.monthlyInterestRate)[0],
    [credits]
  );

  const activeSimCredit = credits.find((c) => c.id === selectedCreditId) || highestInterestCredit || credits[0];

  const simulation = useMemo(() => {
    if (!activeSimCredit) return null;
    return simulateCreditPayoff(activeSimCredit, extraMonthlyPayment);
  }, [activeSimCredit, extraMonthlyPayment]);

  const handleCreateCredit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || cInitial <= 0) return;
    addCredit({
      name: cName.trim(),
      lender: cLender.trim() || 'Entidad Financiera',
      category: cCategory,
      initialAmount: Number(cInitial),
      remainingBalance: Number(cInitial),
      monthlyInterestRate: Number(cRate),
      monthlyInstallment: Number(cQuota),
      dueDay: Number(cDueDay) || 15,
      startDate: today,
    });
    setCName('');
    setCLender('');
    setShowNewCredit(false);
  };

  const openPayCreditModal = (credit: Credit, type: 'Cuota Regular' | 'Abono a Capital') => {
    setPayTarget(credit);
    setPayType(type);
    setPayAmount(type === 'Cuota Regular' ? credit.monthlyInstallment : Math.min(500000, credit.remainingBalance));
    setPayRecordCash(true);
    setPayMethod('Transferencia');
  };

  const handleConfirmCreditPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    payCredit({
      creditId: payTarget.id,
      amount: Number(payAmount),
      type: payType,
      recordInCash: payRecordCash,
      paymentMethod: payMethod,
    });
    setPayTarget(null);
  };

  const r = financialReport;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          size="md"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { id: 'overview', label: '¿Cuánto gano?', icon: Landmark },
            { id: 'credits', label: 'Lo que debo', icon: CreditCard, count: activeCredits.length },
          ]}
        />
        {activeTab === 'overview' && <PeriodSelector value={period} onChange={setPeriod} />}
        {activeTab === 'credits' && (
          <button type="button" onClick={() => setShowNewCredit(true)} className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Nuevo crédito
          </button>
        )}
      </div>

      {/* TAB 1: FINANCIAL HEALTH */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Panel
            className="lg:col-span-2"
            title="Así se calcula tu ganancia"
            subtitle="Lo que vendiste menos todo lo que costó"
            icon={DollarSign}
            
          >
            <div className="space-y-2">
              <PnlRow sign="+" tone="blue" label="Vendiste" hint={`${r.soldPacksPeriod} paquetes vendidos`} value={r.salesIncome} />
              <PnlRow sign="−" tone="slate" label="Lo que costó producirlo" hint="Carne e insumos" value={r.cogsFromOrders} />
              <PnlRow sign="=" tone="emerald" label="Ganancia antes de gastos" value={r.grossProfit} />
              <PnlRow sign="−" tone="rose" label="Gastos del negocio" hint="Arriendo, luz, sueldos, domicilios" value={r.operatingExpenses} />
              <PnlRow sign="−" tone="amber" label="Cuotas de préstamos" value={r.creditPayments} />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-700 px-4 py-4 text-white sm:px-5">
                <div>
                  <p className="text-base font-black text-white">{r.netOperatingProfit >= 0 ? 'Ganancia real' : 'Perdiste'}</p>
                  <p className="text-sm text-brand-100">Después de pagar todo</p>
                </div>
                <p
                  className={`font-display text-2xl font-extrabold ${
                    'text-white'
                  }`}
                >
                  {formatCOP(r.netOperatingProfit)}
                </p>
              </div>
            </div>
          </Panel>

          <div className="space-y-5">
            <Panel title="Meta de ventas" subtitle="Paquetes que debes vender para no perder" icon={Target}>
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <p className="font-display text-2xl font-extrabold text-stone-900">
                    {r.soldPacksPeriod} <span className="text-sm font-semibold text-stone-400">/ {r.breakEvenPacks} paq</span>
                  </p>
                  <span
                    className={`badge text-xs ${
                      r.breakEvenProgress >= 100 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {r.breakEvenProgress}%
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      r.breakEvenProgress >= 100 ? 'bg-emerald-500' : 'bg-brand-700'
                    }`}
                    style={{ width: `${r.breakEvenProgress}%` }}
                  />
                </div>
                <p className="text-xs text-stone-500">
                  {r.breakEvenProgress >= 100
                    ? '¡Meta cumplida! Cada paquete de más es ganancia.'
                    : `Te faltan ${Math.max(0, r.breakEvenPacks - r.soldPacksPeriod)} paquetes para cubrir todos tus gastos.`}
                </p>
              </div>
            </Panel>

            <Panel title="¿En qué se va el dinero?" icon={PieIcon} iconClassName="bg-stone-100 text-stone-900">
              {r.expenseBreakdown.length > 0 ? (
                <>
                  <div className="h-[160px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={r.expenseBreakdown} dataKey="value" nameKey="name" innerRadius={46} outerRadius={72} paddingAngle={3}>
                          {r.expenseBreakdown.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => formatCOP(val)} contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="scroll-area mt-2 max-h-40 space-y-1.5 pr-1">
                    {r.expenseBreakdown.map((item, idx) => (
                      <li key={item.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-2 text-stone-600">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="shrink-0 font-bold text-stone-900">{formatCompactCOP(item.value)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <EmptyState title="Sin gastos en este periodo" />
              )}
            </Panel>
          </div>
        </div>
      )}

      {/* TAB 2: CREDITS */}
      {activeTab === 'credits' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 xs:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Deuda pendiente" value={formatCOP(totalDebt)} hint={`Has pagado el ${paidPercentTotal}%`} icon={Landmark} tone="dark" />
            <StatTile label="Cuotas al mes" value={formatCOP(totalMonthlyInstallments)} hint="Compromiso fijo mensual" icon={CreditCard} />
            <StatTile label="Intereses al mes" value={formatCOP(monthlyInterestBurn)} hint="Dinero que se va en intereses" icon={DollarSign} tone="rose" />
            <div className="flex flex-col justify-center rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200">
              <p className="flex items-center gap-1.5 text-xs font-bold text-brand-700">
                <Zap className="h-4 w-4" /> Paga primero
              </p>
              {highestInterestCredit ? (
                <>
                  <p className="mt-1 truncate text-sm font-extrabold text-stone-900">{highestInterestCredit.name}</p>
                  <p className="text-xs text-stone-600">Tiene el interés más alto ({highestInterestCredit.monthlyInterestRate}%/mes)</p>
                </>
              ) : (
                <p className="mt-1 text-sm font-bold text-emerald-700">¡Libre de deudas!</p>
              )}
            </div>
          </div>

          {activeSimCredit && simulation && (
            <Panel
              title="Simulador: paga más rápido"
              subtitle="Mueve la barra para ver cuánto ahorras con un abono extra"
              icon={Sparkles}
              iconClassName="bg-brand-700 text-white"
              actions={
                <select
                  value={activeSimCredit.id}
                  onChange={(e) => setSelectedCreditId(e.target.value)}
                  className="input max-w-full py-2 font-bold sm:w-auto"
                  aria-label="Crédito a simular"
                >
                  {credits.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.monthlyInterestRate}%/mes)
                    </option>
                  ))}
                </select>
              }
            >
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="space-y-3">
                  <div className="rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200/70">
                    <label htmlFor="extra-pay" className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="text-stone-600">Abono extra al mes</span>
                      <span className="font-display text-base text-brand-700">+{formatCOP(extraMonthlyPayment)}</span>
                    </label>
                    <input
                      id="extra-pay"
                      type="range"
                      min={0}
                      max={1500000}
                      step={50000}
                      value={extraMonthlyPayment}
                      onChange={(e) => setExtraMonthlyPayment(Number(e.target.value))}
                      className="mt-3 w-full cursor-pointer accent-brand-700"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-stone-400">
                      <span>$0</span>
                      <span>$750k</span>
                      <span>$1.5M</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200">
                      <p className="text-xs font-bold text-emerald-800">Meses menos</p>
                      <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700">{simulation.monthsSaved}</p>
                      <p className="text-[11px] text-emerald-700">
                        {simulation.acceleratedMonths} meses (antes {simulation.regularMonths})
                      </p>
                    </div>
                    <div className="rounded-xl bg-brand-50 p-3.5 ring-1 ring-brand-200">
                      <p className="text-xs font-bold text-brand-800">Intereses ahorrados</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-brand-700">{formatCompactCOP(simulation.interestSaved)}</p>
                      <p className="text-[11px] text-brand-700">Se queda en tu negocio</p>
                    </div>
                  </div>
                </div>

                <div className="h-[220px] w-full lg:col-span-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulation.schedule} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E5E4" />
                      <XAxis dataKey="month" tickFormatter={(m) => `M${m}`} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} minTickGap={16} />
                      <YAxis tickFormatter={(v) => formatCompactCOP(v)} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} width={56} />
                      <Tooltip formatter={(v: number) => formatCOP(v)} labelFormatter={(m) => `Mes ${m}`} contentStyle={tooltipStyle} />
                      <Line type="monotone" dataKey="regularBalance" name="Pago normal" stroke="#A8A29E" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                      <Line type="monotone" dataKey="acceleratedBalance" name="Con abono extra" stroke="#C2410C" strokeWidth={3} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="Mis créditos" icon={CreditCard} count={credits.length} scroll="lg" padded={false}>
            {credits.length === 0 ? (
              <EmptyState icon={CreditCard} title="No hay créditos registrados" />
            ) : (
              <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
                {credits.map((cred) => {
                  const paidPercent =
                    cred.initialAmount > 0
                      ? Math.min(100, Math.round(((cred.initialAmount - cred.remainingBalance) / cred.initialAmount) * 100))
                      : 100;
                  const isPaidOff = cred.remainingBalance <= 0;
                  return (
                    <article key={cred.id} className="flex flex-col justify-between gap-4 rounded-2xl p-4 ring-1 ring-stone-200/80">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="badge bg-stone-100 text-stone-600">
                              {cred.category} · día {cred.dueDay}
                            </span>
                            <h4 className="mt-1.5 truncate font-display text-sm font-extrabold text-stone-900">{cred.name}</h4>
                            <p className="truncate text-xs text-stone-500">{cred.lender}</p>
                          </div>
                          <span className="badge shrink-0 rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-700">
                            {cred.monthlyInterestRate}% mes
                          </span>
                        </div>
                        <div className="mt-4 space-y-1.5">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs text-stone-500">Saldo</span>
                            <span className="font-display text-lg font-extrabold text-stone-900">{formatCOP(cred.remainingBalance)}</span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                            <div className={`h-full rounded-full ${isPaidOff ? 'bg-emerald-500' : 'bg-brand-700'}`} style={{ width: `${paidPercent}%` }} />
                          </div>
                          <div className="flex justify-between text-xs text-stone-500">
                            <span>Pagado {paidPercent}%</span>
                            <span>Cuota {formatCOP(cred.monthlyInstallment)}</span>
                          </div>
                        </div>
                      </div>
                      {isPaidOff ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" /> ¡Crédito pagado!
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => openPayCreditModal(cred, 'Cuota Regular')} className="btn btn-sm btn-dark">
                            Pagar cuota
                          </button>
                          <button type="button" onClick={() => openPayCreditModal(cred, 'Abono a Capital')} className="btn btn-sm btn-soft">
                            <PiggyBank className="h-3.5 w-3.5" />
                            Abono extra
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* MODAL: NEW CREDIT */}
      <Modal open={showNewCredit} onClose={() => setShowNewCredit(false)} title="Nuevo crédito o deuda" subtitle="Monto, interés mensual y cuota">
        <form onSubmit={handleCreateCredit} className="space-y-4">
          <Field label="Nombre del crédito">
            <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Ej: Préstamo congelador industrial" className="input" />
          </Field>
          <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
            <Field label="Entidad o acreedor">
              <input value={cLender} onChange={(e) => setCLender(e.target.value)} placeholder="Banco / proveedor" className="input" />
            </Field>
            <Field label="Categoría">
              <select value={cCategory} onChange={(e) => setCCategory(e.target.value as Credit['category'])} className="input">
                <option value="Banco">Banco</option>
                <option value="Maquinaria">Maquinaria</option>
                <option value="Proveedor">Proveedor</option>
                <option value="Préstamo Privado">Préstamo privado</option>
              </select>
            </Field>
            <Field label="Monto (COP)">
              <input type="number" inputMode="numeric" required min={10000} value={cInitial} onChange={(e) => setCInitial(Number(e.target.value))} className="input font-bold" />
            </Field>
            <Field label="Interés mensual (%)">
              <input type="number" inputMode="decimal" step="0.1" required min={0} value={cRate} onChange={(e) => setCRate(Number(e.target.value))} className="input font-bold" />
            </Field>
            <Field label="Cuota mensual (COP)">
              <input type="number" inputMode="numeric" required min={10000} value={cQuota} onChange={(e) => setCQuota(Number(e.target.value))} className="input font-bold" />
            </Field>
            <Field label="Día de pago (1-31)">
              <input type="number" inputMode="numeric" min={1} max={31} value={cDueDay} onChange={(e) => setCDueDay(Number(e.target.value))} className="input" />
            </Field>
          </div>
          <ModalActions onCancel={() => setShowNewCredit(false)}>
            <button type="submit" className="btn btn-primary">
              Guardar crédito
            </button>
          </ModalActions>
        </form>
      </Modal>

      {/* MODAL: PAY CREDIT */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `${payType === 'Cuota Regular' ? 'Pagar cuota' : 'Abono a capital'}: ${payTarget.name}` : ''}
        subtitle={
          payType === 'Abono a Capital'
            ? 'Todo este pago reduce la deuda y ahorra intereses'
            : 'Se descuenta el interés del periodo y el resto baja el saldo'
        }
        maxWidth="sm"
      >
        {payTarget && (
          <form onSubmit={handleConfirmCreditPayment} className="space-y-4">
            <div className="flex justify-between rounded-xl bg-stone-50 p-3.5 text-sm">
              <span className="text-stone-500">Saldo actual</span>
              <strong className="text-stone-900">{formatCOP(payTarget.remainingBalance)}</strong>
            </div>
            <Field label="Monto a pagar (COP)">
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="input text-lg font-extrabold sm:text-lg"
              />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-700">
              <input type="checkbox" checked={payRecordCash} onChange={(e) => setPayRecordCash(e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
              Registrar como gasto en caja
            </label>
            {payRecordCash && (
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="input" aria-label="Medio de pago">
                <option value="Transferencia">Transferencia</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Nequi / Daviplata">Nequi / Daviplata</option>
              </select>
            )}
            <ModalActions onCancel={() => setPayTarget(null)}>
              <button type="submit" className="btn btn-success">
                <ShieldCheck className="h-4 w-4" /> Registrar pago
              </button>
            </ModalActions>
          </form>
        )}
      </Modal>
    </div>
  );
};
