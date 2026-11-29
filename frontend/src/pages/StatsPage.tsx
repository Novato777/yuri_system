import React, { useMemo, useState } from 'react';
import { BarChart3, Boxes, Crown, Flame, Package, ShoppingCart, Sparkles, TrendingUp } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildNextMonthForecast, formatCompactCOP, formatCOP } from '../utils/calculations';
import { KpiCard } from '../components/ui/KpiCard';
import { Panel } from '../components/ui/Panel';
import { EmptyState } from '../components/ui/Controls';
import { Modal } from '../components/ui/Modal';

interface ProductRow {
  id: string;
  name: string;
  actual: number;
  next: number;
}

/** Barras horizontales: el nombre completo arriba y cada cifra escrita, sin textos encimados */
const ProductBars: React.FC<{ rows: ProductRow[]; max: number }> = ({ rows, max }) => (
  <ul className="space-y-4">
    {rows.map((r) => (
      <li key={r.id} className="space-y-1.5">
        <p className="font-extrabold leading-tight break-words">{r.name}</p>
        {(
          [
            ['Este mes', r.actual, 'bg-stone-500'],
            ['Próximo', r.next, 'bg-brand-700'],
          ] as const
        ).map(([label, value, color]) => (
          <div key={label} className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-2 text-sm">
            <span className="text-stone-600">{label}</span>
            <span className="h-3.5 overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
              <span className={`block h-full rounded-full ${color}`} style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} />
            </span>
            <span className="text-right font-extrabold">{value}</span>
          </div>
        ))}
      </li>
    ))}
  </ul>
);

const TOP = 4;

export const StatsPage: React.FC = () => {
  const { orders, products, ingredients, customers } = useStore();

  const forecast = useMemo(() => buildNextMonthForecast(orders, products, ingredients), [orders, products, ingredients]);

  const customerRanking = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'Cancelado');
    const totalAll = valid.reduce((a, o) => a + o.total, 0);
    const map = new Map<string, { name: string; packs: number; total: number; orderCount: number }>();
    for (const o of valid) {
      const key = o.customerId || o.customerName;
      const existing = map.get(key) || { name: o.customerName, packs: 0, total: 0, orderCount: 0 };
      existing.packs += o.items.reduce((s, i) => s + i.quantity, 0);
      existing.total += o.total;
      existing.orderCount += 1;
      map.set(key, existing);
    }
    return Array.from(map.entries())
      .map(([key, item]) => ({ key, ...item, sharePercent: totalAll > 0 ? Math.round((item.total / totalAll) * 100) : 0 }))
      .sort((a, b) => b.total - a.total);
  }, [orders]);

  const [showAll, setShowAll] = useState(false);
  const productRows: ProductRow[] = forecast.productForecasts.map((pf) => ({
    id: pf.product.id,
    name: pf.product.name,
    actual: pf.currentPacks,
    next: pf.projectedPacks,
  }));
  const maxPacks = Math.max(0, ...productRows.map((r) => Math.max(r.actual, r.next)));

  const toBuy = forecast.ingredientRequirements.filter((r) => r.deficit > 0).length;

  return (
    <div className="space-y-5">
      {/* Intro */}
      <div className="relative rounded-2xl border border-brand-200 bg-brand-50 p-5">
        <span className="badge bg-white text-brand-700 ring-1 ring-brand-200">
          <Sparkles className="h-3.5 w-3.5" />
          Se actualiza con cada venta
        </span>
        <p className="relative mt-2 max-w-2xl text-base text-stone-700">
          Con tus <strong className="text-stone-900">{orders.length} pedidos</strong>, <strong className="text-stone-900">{customers.length} clientes</strong> e
          inventario actual calculamos cuánto venderás el próximo mes y qué insumos debes comprar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          highlight
          title="Venta estimada próximo mes"
          value={formatCOP(forecast.projectedMonthlyRevenue)}
          subtitle={`~${forecast.projectedMonthlyPacks} paquetes`}
          icon={TrendingUp}
        />
        <KpiCard title="Ventas de este mes" value={formatCOP(forecast.currentRevenue)} subtitle={`${forecast.currentPacks} paquetes`} icon={Package} tone="electric" />
        <KpiCard title="Compra de insumos" value={formatCOP(forecast.totalEstimatedIngredientBudget)} subtitle="Para la producción estimada" icon={ShoppingCart} tone="amber" />
        <KpiCard
          title="Producto más vendido"
          value={forecast.productForecasts[0]?.product.name || '—'}
          subtitle={`${forecast.productForecasts[0]?.currentPacks || 0} paquetes`}
          icon={Flame}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Este mes y el próximo" subtitle="Paquetes por producto" icon={BarChart3}>
          {productRows.length === 0 ? (
            <EmptyState icon={BarChart3} title="Aún no hay ventas para analizar" />
          ) : (
            <div className="space-y-4">
              <ProductBars rows={productRows.slice(0, TOP)} max={maxPacks} />
              {productRows.length > TOP && (
                <button type="button" onClick={() => setShowAll(true)} className="btn btn-outline w-full">
                  Ver los {productRows.length} productos
                </button>
              )}
            </div>
          )}
        </Panel>

        <Panel
          title="Clientes que más compran"
          subtitle="Participación en las ventas"
          icon={Crown}
          iconClassName="bg-amber-50 text-amber-500"
          count={customerRanking.length}
          scroll="sm"
        >
          {customerRanking.length === 0 ? (
            <EmptyState title="Sin datos aún" />
          ) : (
            <ol className="space-y-3.5">
              {customerRanking.map((c, idx) => (
                <li key={c.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="min-w-0 pr-2 font-bold break-words text-stone-900">
                      {idx + 1}. {c.name}
                    </span>
                    <span className="shrink-0 font-extrabold text-brand-700">{formatCompactCOP(c.total)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(6, c.sharePercent)}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-500">
                    <span>
                      {c.packs} paq · {c.orderCount} pedidos
                    </span>
                    <span className="font-semibold text-stone-700">{c.sharePercent}%</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel
        title="Insumos para el próximo mes"
        subtitle="Según la receta de cada producto y las ventas estimadas"
        icon={Boxes}
        count={forecast.ingredientRequirements.length}
        padded={false}
        scroll="md"
        actions={
          <span className="badge rounded-lg bg-brand-50 px-3 py-1.5 text-sm text-brand-900 ring-1 ring-brand-200">
            {toBuy} por comprar · <span className="font-black">{formatCOP(forecast.totalEstimatedIngredientBudget)}</span>
          </span>
        }
      >
        {/* Desktop table */}
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="table-head">
            <tr>
              <th className="px-5 py-3">Insumo</th>
              <th className="px-4 py-3 text-right">Requerido</th>
              <th className="px-4 py-3 text-right">En stock</th>
              <th className="px-4 py-3 text-right">Faltante</th>
              <th className="px-4 py-3 text-right">Inversión</th>
              <th className="px-5 py-3 text-right">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {forecast.ingredientRequirements.map((req) => {
              const needMore = req.deficit > 0;
              const u = req.ingredient.unit;
              return (
                <tr key={req.ingredient.id} className="hover:bg-stone-50/70">
                  <td className="px-5 py-3">
                    <p className="font-bold text-stone-900">{req.ingredient.name}</p>
                    <p className="text-xs text-stone-500">{req.ingredient.supplier}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-stone-900">
                    {req.required} {u}
                  </td>
                  <td className="px-4 py-3 text-right text-stone-600">
                    {req.inStock} {u}
                  </td>
                  <td className={`px-4 py-3 text-right font-bold ${needMore ? 'text-amber-700' : 'text-stone-400'}`}>
                    {req.deficit} {u}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-brand-700">{formatCOP(req.estimatedPurchaseCost)}</td>
                  <td className="px-5 py-3 text-right">
                    <span className={`badge ${needMore ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {needMore ? 'Comprar' : 'Cubierto'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Mobile list */}
        <ul className="divide-y divide-stone-100 md:hidden">
          {forecast.ingredientRequirements.map((req) => {
            const needMore = req.deficit > 0;
            const u = req.ingredient.unit;
            return (
              <li key={req.ingredient.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold break-words text-stone-900">{req.ingredient.name}</p>
                    <p className="text-xs break-words text-stone-500">{req.ingredient.supplier}</p>
                  </div>
                  <span className={`badge shrink-0 ${needMore ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {needMore ? 'Comprar' : 'Cubierto'}
                  </span>
                </div>
                <dl className="grid grid-cols-3 divide-x divide-stone-200 rounded-lg bg-stone-50 py-1.5 text-center text-xs">
                  <div>
                    <dt className="text-[11px] text-stone-500">Requerido</dt>
                    <dd className="font-extrabold text-stone-900">
                      {req.required} {u}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-stone-500">En stock</dt>
                    <dd className="font-bold text-stone-700">
                      {req.inStock} {u}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-amber-700">Faltante</dt>
                    <dd className="font-extrabold text-amber-700">
                      {req.deficit} {u}
                    </dd>
                  </div>
                </dl>
                {needMore && (
                  <p className="flex justify-between text-xs">
                    <span className="text-stone-500">Inversión estimada</span>
                    <span className="font-extrabold text-brand-700">{formatCOP(req.estimatedPurchaseCost)}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      <Modal open={showAll} onClose={() => setShowAll(false)} title="Todos los productos" subtitle="Paquetes este mes y estimado del próximo">
        <ProductBars rows={productRows} max={maxPacks} />
      </Modal>
    </div>
  );
};
