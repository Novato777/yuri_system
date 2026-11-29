import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronDown, CreditCard, Landmark, Plus, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { Credit, PaymentMethod, TimePeriod } from '../types';
import { useStore } from '../context/StoreContext';
import { calculateProductCost, formatCOP, getTodayISO, isDateInPeriod, simulateCreditPayoff } from '../utils/calculations';
import { PeriodSelector } from '../components/ui/PeriodSelector';
import { Modal, ModalActions } from '../components/ui/Modal';
import { EmptyState, Field, SegmentedControl } from '../components/ui/Controls';
import { FormError, MoneyInput, parseQty, QtyInput, useSaver } from '../components/ui/Inputs';

const PERIOD_TEXT: Record<TimePeriod, string> = { daily: 'Hoy', weekly: 'En los últimos 7 días', monthly: 'En los últimos 30 días' };

const monthlyInterest = (c: Credit) => Math.round(c.remainingBalance * (c.monthlyInterestRate / 100));

/** Barra con su nombre y valor: se lee igual de bien en pantallas angostas */
const Bar: React.FC<{ label: string; hint?: string; value: number; max: number; color: string }> = ({ label, hint, value, max, color }) => (
  <li className="space-y-1.5">
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span className="font-extrabold">{label}</span>
      <span className="money text-lg">{formatCOP(value)}</span>
    </div>
    <div className="h-3 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${max > 0 && value > 0 ? Math.max(3, (value / max) * 100) : 0}%` }} />
    </div>
    {hint && <p className="text-sm text-stone-500">{hint}</p>}
  </li>
);

/* ============ ¿CUÁNTO GANO? ============ */
const Earnings: React.FC = () => {
  const { transactions, orders, products, ingredients, credits } = useStore();
  const [period, setPeriod] = useState<TimePeriod>('monthly');
  const today = getTodayISO();

  const r = useMemo(() => {
    const txs = transactions.filter((t) => isDateInPeriod(t.date, period, today));
    const periodOrders = orders.filter((o) => o.status !== 'Cancelado' && isDateInPeriod(o.date, period, today));
    const income = txs.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const production = periodOrders.reduce((a, o) => a + o.items.reduce((s, i) => s + i.quantity * i.unitCost, 0), 0);
    const expenseTxs = txs.filter((t) => t.type === 'expense');
    const expenses = expenseTxs.filter((t) => t.category !== 'Compra Insumos' && t.category !== 'Pago Crédito').reduce((a, t) => a + t.amount, 0);
    const debtPayments = expenseTxs.filter((t) => t.category === 'Pago Crédito').reduce((a, t) => a + t.amount, 0);

    const byCategory = new Map<string, number>();
    for (const t of expenseTxs) byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount);

    const avgProfit = products.length > 0 ? products.reduce((a, p) => a + calculateProductCost(p, ingredients).profit, 0) / products.length : 0;
    const fixed = expenses + credits.filter((c) => c.remainingBalance > 0).reduce((a, c) => a + c.monthlyInstallment, 0);

    return {
      income,
      production,
      expenses,
      debtPayments,
      profit: income - production - expenses - debtPayments,
      spending: Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]),
      targetPacks: avgProfit > 0 ? Math.ceil(fixed / avgProfit) : 0,
      soldPacks: periodOrders.reduce((a, o) => a + o.items.reduce((s, i) => s + i.quantity, 0), 0),
    };
  }, [transactions, orders, products, ingredients, credits, period, today]);

  const win = r.profit >= 0;
  const max = Math.max(r.income, r.production, r.expenses, r.debtPayments);
  const maxSpend = r.spending[0]?.[1] || 0;
  const targetPercent = r.targetPacks > 0 ? Math.min(100, Math.round((r.soldPacks / r.targetPacks) * 100)) : 0;

  return (
    <div className="space-y-4">
      <PeriodSelector value={period} onChange={setPeriod} />

      <section className={`rounded-3xl p-5 text-white ${win ? 'bg-emerald-800' : 'bg-red-700'}`}>
        <p className="flex items-center gap-2 text-lg font-bold">
          {win ? <TrendingUp className="h-6 w-6" /> : <TrendingDown className="h-6 w-6" />}
          {PERIOD_TEXT[period]} {win ? 'ganaste' : 'perdiste'}
        </p>
        <p className="money mt-1 text-4xl break-words sm:text-5xl">{formatCOP(Math.abs(r.profit))}</p>
        <p className="mt-2 text-white/90">
          {r.income > 0
            ? win
              ? `De cada $1.000 que entraron, te quedaron ${formatCOP(Math.round((r.profit / r.income) * 1000))}.`
              : 'Salió más dinero del que entró.'
            : 'Todavía no ha entrado dinero en este tiempo.'}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-4 p-4">
          <h3 className="text-lg font-extrabold">¿Cómo sale esa cuenta?</h3>
          <ul className="space-y-4">
            <Bar label="Entró dinero" hint="Ventas y otros ingresos cobrados" value={r.income} max={max} color="bg-emerald-600" />
            <Bar label="− Hacer los productos" hint="Carne, condimentos y empaques de lo pedido" value={r.production} max={max} color="bg-brand-600" />
            <Bar label="− Gastos del negocio" hint="Arriendo, luz, sueldos, domicilios" value={r.expenses} max={max} color="bg-amber-500" />
            <Bar label="− Pago de deudas" value={r.debtPayments} max={max} color="bg-violet-600" />
          </ul>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t-2 border-dashed border-stone-300 pt-3">
            <span className="text-lg font-extrabold">= Te queda</span>
            <span className={`money text-2xl ${win ? 'text-emerald-700' : 'text-red-600'}`}>{formatCOP(r.profit)}</span>
          </div>
        </section>

        <div className="space-y-4">
          <section className="card space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-lg font-extrabold">
              <Target className="h-5 w-5 text-brand-700" /> Meta del mes para no perder
            </h3>
            {r.targetPacks === 0 ? (
              <p className="text-stone-600">Aún faltan datos (productos y gastos) para calcularla.</p>
            ) : (
              <>
                <p className="text-stone-700">
                  Vende al menos <strong className="money text-xl">{r.targetPacks}</strong> paquetes al mes para cubrir gastos y cuotas.
                </p>
                {period === 'monthly' && (
                  <>
                    <div className="h-4 overflow-hidden rounded-full bg-stone-200">
                      <div className={`h-full rounded-full ${targetPercent >= 100 ? 'bg-emerald-600' : 'bg-brand-600'}`} style={{ width: `${targetPercent}%` }} />
                    </div>
                    <p className="font-bold">
                      {targetPercent >= 100 ? `¡Meta cumplida! Llevas ${r.soldPacks}.` : `Llevas ${r.soldPacks}. Te faltan ${r.targetPacks - r.soldPacks}.`}
                    </p>
                  </>
                )}
              </>
            )}
          </section>

          <section className="card space-y-3 p-4">
            <h3 className="text-lg font-extrabold">¿En qué se fue el dinero?</h3>
            {r.spending.length === 0 ? (
              <p className="text-stone-600">No hay gastos en este tiempo.</p>
            ) : (
              <>
                <ul className="space-y-3">
                  {r.spending.map(([name, value]) => (
                    <Bar key={name} label={name === 'Pago Crédito' ? 'Pago de deudas' : name} value={value} max={maxSpend} color="bg-coal-700" />
                  ))}
                </ul>
                <p className="text-sm text-stone-500">
                  La compra de insumos no se resta arriba: allí se cuenta lo que costó producir lo que te pidieron.
                </p>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

/* ============ LO QUE DEBO ============ */
const NewDebtForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { addCredit } = useStore();
  const { saving, error, run } = useSaver();
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [category, setCategory] = useState<Credit['category']>('Banco');
  const [amount, setAmount] = useState(0);
  const [balance, setBalance] = useState(0);
  const [quota, setQuota] = useState(0);
  const [rate, setRate] = useState('');
  const [day, setDay] = useState('15');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || amount <= 0 || quota <= 0) return;
    void run(
      () =>
        addCredit({
          name: name.trim(),
          lender: lender.trim() || 'Sin especificar',
          category,
          initialAmount: amount,
          remainingBalance: balance || amount,
          monthlyInterestRate: parseQty(rate),
          monthlyInstallment: quota,
          dueDay: Math.min(31, Math.max(1, Number(day) || 15)),
          startDate: getTodayISO(),
        }),
      onDone
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="¿Para qué fue la deuda?">
        <input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Préstamo del congelador" className="input" />
      </Field>
      <Field label="¿A quién le debes?">
        <input maxLength={120} value={lender} onChange={(e) => setLender(e.target.value)} placeholder="Banco, proveedor o persona" className="input" />
      </Field>
      <Field label="Tipo">
        <select value={category} onChange={(e) => setCategory(e.target.value as Credit['category'])} className="input">
          <option value="Banco">Banco</option>
          <option value="Maquinaria">Maquinaria</option>
          <option value="Proveedor">Proveedor</option>
          <option value="Préstamo Privado">Préstamo de una persona</option>
        </select>
      </Field>
      <Field label="¿Cuánto te prestaron?">
        <MoneyInput required value={amount} onChange={setAmount} />
      </Field>
      <Field label="¿Cuánto te falta por pagar?" hint="Déjalo vacío si todavía no has pagado nada">
        <MoneyInput value={balance} onChange={setBalance} />
      </Field>
      <Field label="¿Cuánto pagas cada mes?">
        <MoneyInput required value={quota} onChange={setQuota} />
      </Field>
      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
        <Field label="Interés al mes (%)" hint="Vacío si no cobran interés">
          <QtyInput value={rate} onChange={setRate} placeholder="0" />
        </Field>
        <Field label="Día de pago (1 a 31)">
          <QtyInput decimals={false} value={day} onChange={setDay} />
        </Field>
      </div>
      <FormError message={balance > amount ? 'Lo que falta no puede ser mayor que lo prestado.' : error} />
      <button type="submit" disabled={saving || balance > amount} className="btn btn-primary w-full">
        {saving ? 'Guardando...' : 'Guardar deuda'}
      </button>
    </form>
  );
};

const PayDebtForm: React.FC<{ credit: Credit; type: 'Cuota Regular' | 'Abono a Capital'; onDone: () => void }> = ({ credit, type, onDone }) => {
  const { payCredit } = useStore();
  const { saving, error, run } = useSaver();
  const interest = type === 'Cuota Regular' ? monthlyInterest(credit) : 0;
  const maximum = credit.remainingBalance + interest;
  const [amount, setAmount] = useState(type === 'Cuota Regular' ? Math.min(credit.monthlyInstallment, maximum) : 0);
  const [recordInCash, setRecordInCash] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>('Efectivo');
  const applied = Math.min(amount, maximum);
  const left = Math.max(0, credit.remainingBalance - Math.max(0, applied - interest));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (applied <= 0) return;
    void run(() => payCredit({ creditId: credit.id, amount: applied, type, recordInCash, paymentMethod: method }), onDone);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="¿Cuánto vas a pagar?" hint={amount > maximum ? `Solo se registran ${formatCOP(maximum)}, que es lo que falta.` : undefined}>
        <MoneyInput required value={amount} onChange={setAmount} />
      </Field>
      <dl className="space-y-1.5 rounded-2xl bg-stone-100 p-3">
        <div className="flex justify-between gap-2"><dt>Hoy debes</dt><dd className="font-bold">{formatCOP(credit.remainingBalance)}</dd></div>
        {interest > 0 && (
          <div className="flex justify-between gap-2"><dt>De tu pago es interés</dt><dd className="font-bold text-red-600">{formatCOP(Math.min(interest, applied))}</dd></div>
        )}
        <div className="flex justify-between gap-2 border-t border-stone-300 pt-1.5"><dt className="font-extrabold">Vas a quedar debiendo</dt><dd className="money text-lg">{formatCOP(left)}</dd></div>
      </dl>
      <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
        <input type="checkbox" checked={recordInCash} onChange={(e) => setRecordInCash(e.target.checked)} className="h-5 w-5 accent-brand-700" />
        Anotar como gasto en Caja
      </label>
      {recordInCash && (
        <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="input" aria-label="¿Cómo pagaste?">
          <option value="Efectivo">Efectivo</option>
          <option value="Transferencia">Transferencia</option>
          <option value="Nequi / Daviplata">Nequi / Daviplata</option>
        </select>
      )}
      <FormError message={error} />
      <ModalActions onCancel={onDone}>
        <button type="submit" disabled={saving || applied <= 0} className="btn btn-success">
          {saving ? 'Guardando...' : 'Registrar pago'}
        </button>
      </ModalActions>
    </form>
  );
};

/** "¿Y si pago un poco más?": el resultado en una frase, sin gráficas */
const ExtraPayment: React.FC<{ credit: Credit }> = ({ credit }) => {
  const [extra, setExtra] = useState(100000);
  const sim = simulateCreditPayoff(credit, extra);

  return (
    <details className="group rounded-2xl bg-brand-50 ring-1 ring-brand-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 font-bold text-brand-800">
        ¿Y si pago un poco más cada mes?
        <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-3 pb-3">
        <div className="grid grid-cols-2 gap-2">
          {[50000, 100000, 200000, 500000].map((v) => (
            <button key={v} type="button" onClick={() => setExtra(v)} aria-pressed={extra === v} className={`btn btn-sm px-2 ${extra === v ? 'btn-dark' : 'btn-outline'}`}>
              +{formatCOP(v)}
            </button>
          ))}
        </div>
        <p className="text-stone-800">
          {sim.isStuck ? (
            <>Con tu cuota actual la deuda no baja porque solo alcanza para el interés. Habla con quien te prestó.</>
          ) : (
            <>
              Terminas de pagar en <strong>{sim.acceleratedMonths} meses</strong> en vez de {sim.regularMonths}
              {sim.interestSaved > 0 && (
                <>
                  {' '}y te ahorras <strong className="text-emerald-700">{formatCOP(sim.interestSaved)}</strong> en intereses
                </>
              )}
              .
            </>
          )}
        </p>
      </div>
    </details>
  );
};

const Debts: React.FC = () => {
  const { credits } = useStore();
  const [showNew, setShowNew] = useState(false);
  const [payment, setPayment] = useState<{ id: string; type: 'Cuota Regular' | 'Abono a Capital' } | null>(null);
  const payTarget = payment ? credits.find((c) => c.id === payment.id) : undefined;

  const dayToday = Number(getTodayISO().slice(8, 10));
  const daysLeft = (c: Credit) => (c.dueDay - dayToday + 31) % 31;

  const active = credits.filter((c) => c.remainingBalance > 0).sort((a, b) => daysLeft(a) - daysLeft(b));
  const paidOff = credits.filter((c) => c.remainingBalance <= 0);
  const totalDebt = active.reduce((a, c) => a + c.remainingBalance, 0);
  const monthly = active.reduce((a, c) => a + Math.min(c.monthlyInstallment, c.remainingBalance + monthlyInterest(c)), 0);
  const interest = active.reduce((a, c) => a + monthlyInterest(c), 0);
  const costliest = [...active].sort((a, b) => b.monthlyInterestRate - a.monthlyInterestRate)[0];

  return (
    <div className="space-y-4">
      <section className="ember rounded-3xl p-5">
        {active.length === 0 ? (
          <p className="text-2xl font-extrabold">No debes nada. ¡Muy bien!</p>
        ) : (
          <>
            <p className="font-bold text-stone-200">En total debes</p>
            <p className="money text-4xl break-words sm:text-5xl">{formatCOP(totalDebt)}</p>
            <div className="mt-4 grid grid-cols-1 gap-2 xs:grid-cols-2">
              <div className="rounded-2xl bg-white/15 p-3">
                <p className="text-sm">Cada mes pagas</p>
                <p className="money text-xl">{formatCOP(monthly)}</p>
              </div>
              <div className="rounded-2xl bg-white/15 p-3">
                <p className="text-sm">Solo en intereses</p>
                <p className="money text-xl">{formatCOP(interest)}</p>
              </div>
            </div>
            {costliest && costliest.monthlyInterestRate > 0 && active.length > 1 && (
              <p className="mt-3 rounded-2xl bg-mustard p-3 text-sm font-bold text-coal-900">
                Consejo: si te sobra dinero, abona primero a “{costliest.name}”. Es la que más interés cobra.
              </p>
            )}
          </>
        )}
      </section>

      <button type="button" onClick={() => setShowNew(true)} className="btn btn-primary w-full sm:w-auto">
        <Plus className="h-5 w-5" /> Anotar una deuda
      </button>

      {credits.length === 0 ? (
        <div className="card">
          <EmptyState icon={CreditCard} title="No hay deudas anotadas" />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...active, ...paidOff].map((c) => {
            const done = c.remainingBalance <= 0;
            const percent = c.initialAmount > 0 ? Math.min(100, Math.max(0, Math.round(((c.initialAmount - c.remainingBalance) / c.initialAmount) * 100))) : 100;
            const days = daysLeft(c);
            return (
              <li key={c.id} className="card flex flex-col gap-3 p-4">
                <div>
                  <h3 className="text-lg font-extrabold leading-tight break-words">{c.name}</h3>
                  <p className="text-sm text-stone-500">Le debes a {c.lender}</p>
                </div>
                {done ? (
                  <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 font-extrabold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" /> Ya está pagada
                  </p>
                ) : (
                  <>
                    <div>
                      <p className="text-sm text-stone-500">Te falta pagar</p>
                      <p className="money text-3xl break-words">{formatCOP(c.remainingBalance)}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="h-4 overflow-hidden rounded-full bg-stone-200">
                        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} />
                      </div>
                      <p className="text-sm font-bold text-stone-600">
                        Llevas pagado el {percent}% de {formatCOP(c.initialAmount)}
                      </p>
                    </div>
                    <p className={`flex items-start gap-2 rounded-2xl p-3 text-sm ${days <= 5 ? 'bg-amber-100 text-amber-950' : 'bg-stone-100'}`}>
                      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Cuota de <strong>{formatCOP(c.monthlyInstallment)}</strong> el día <strong>{c.dueDay}</strong> de cada mes
                        {days === 0 ? ' (¡es hoy!)' : days <= 5 ? ` (en ${days} días)` : ''}. Interés: {c.monthlyInterestRate}% al mes.
                      </span>
                    </p>
                    <ExtraPayment credit={c} />
                    <div className="mt-auto grid grid-cols-1 gap-2 xs:grid-cols-2">
                      <button type="button" onClick={() => setPayment({ id: c.id, type: 'Cuota Regular' })} className="btn btn-dark px-3">
                        Pagar cuota
                      </button>
                      <button type="button" onClick={() => setPayment({ id: c.id, type: 'Abono a Capital' })} className="btn btn-soft px-3">
                        Abonar extra
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Anotar una deuda">
        <NewDebtForm onDone={() => setShowNew(false)} />
      </Modal>
      <Modal
        open={Boolean(payment && payTarget)}
        onClose={() => setPayment(null)}
        title={payment?.type === 'Cuota Regular' ? 'Pagar cuota' : 'Abonar extra'}
        subtitle={payTarget ? `${payTarget.name} · ${payment?.type === 'Cuota Regular' ? 'primero se cubre el interés' : 'todo baja la deuda'}` : ''}
        maxWidth="sm"
      >
        {payment && payTarget && <PayDebtForm credit={payTarget} type={payment.type} onDone={() => setPayment(null)} />}
      </Modal>
    </div>
  );
};

export const FinancePage: React.FC = () => {
  const { credits } = useStore();
  const [tab, setTab] = useState<'earnings' | 'debts'>('earnings');

  return (
    <div className="space-y-4">
      <SegmentedControl
        size="md"
        fullWidth
        className="sm:max-w-md"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'earnings', label: '¿Cuánto gano?', icon: Landmark },
          { id: 'debts', label: 'Lo que debo', icon: CreditCard, count: credits.filter((c) => c.remainingBalance > 0).length },
        ]}
      />
      {tab === 'earnings' ? <Earnings /> : <Debts />}
    </div>
  );
};
