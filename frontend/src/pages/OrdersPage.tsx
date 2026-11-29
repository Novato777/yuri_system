import React, { useEffect, useMemo, useState } from 'react';
import type { QuickAction } from '../App';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  DollarSign,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Store,
  StickyNote,
  Truck,
  XCircle,
} from 'lucide-react';
import { DeliveryType, Order, OrderStatus, PaymentMethod } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP, getEffectivePrice } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { EmptyState, Field, SearchInput, SegmentedControl } from '../components/ui/Controls';
import { FormError, useSaver } from '../components/ui/Inputs';

const STATUS_FLOW: OrderStatus[] = ['Pendiente', 'En Preparación', 'En Camino', 'Entregado'];

/** Color fuerte en la franja de arriba: el estado se reconoce sin leer */
const statusHeader: Record<OrderStatus, string> = {
  Pendiente: 'bg-amber-300 text-amber-950',
  'En Preparación': 'bg-brand-700 text-white',
  'En Camino': 'bg-violet-700 text-white',
  Entregado: 'bg-emerald-700 text-white',
  Cancelado: 'bg-stone-500 text-white',
};

const NEXT_STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  Pendiente: 'Empezar a preparar',
  'En Preparación': 'Ya salió a entregar',
  'En Camino': 'Marcar entregado',
};

/** Cuántas tarjetas se muestran antes de pedir "Ver más" */
const PAGE_SIZE = 12;

type StatusFilter = 'Todos' | OrderStatus;

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Pendiente', label: 'Pendientes' },
  { id: 'En Preparación', label: 'Preparando' },
  { id: 'En Camino', label: 'En camino' },
  { id: 'Entregado', label: 'Entregados' },
  { id: 'Cancelado', label: 'Cancelados' },
];

/* ---------- Formulario de pedido nuevo ---------- */
const NewOrderForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { products, customers, createOrder } = useStore();
  const { saving, error, run } = useSaver();
  const [customerId, setCustomerId] = useState(customers[0]?.id || 'custom');
  const [customName, setCustomName] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('domicilio');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const customer = customers.find((c) => c.id === customerId);
  const items = products.filter((p) => quantities[p.id] > 0).map((p) => ({ product: p, quantity: quantities[p.id] }));
  const total = items.reduce((a, i) => a + getEffectivePrice(i.product) * i.quantity, 0);
  const packs = items.reduce((a, i) => a + i.quantity, 0);

  const setQty = (id: string, qty: number) => setQuantities((prev) => ({ ...prev, [id]: Math.max(0, Math.min(10000, qty)) }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customerId === 'custom' ? customName.trim() : customer?.name || '';
    if (!name || items.length === 0) return;
    void run(
      () =>
        createOrder({
          customerId: customerId === 'custom' ? undefined : customerId,
          customerName: name,
          customerPhone: customerId === 'custom' ? customPhone.trim() : customer?.phone || '',
          source: 'App / Directo',
          deliveryType,
          address: deliveryType === 'domicilio' ? address.trim() || customer?.address : undefined,
          notes: notes.trim(),
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
          paid: false,
        }),
      onDone
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="1. ¿Para quién es?">
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
          <option value="custom">+ Cliente nuevo</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      {customerId === 'custom' && (
        <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
          <Field label="Nombre">
            <input required maxLength={120} value={customName} onChange={(e) => setCustomName(e.target.value)} className="input" />
          </Field>
          <Field label="WhatsApp">
            <input type="tel" maxLength={40} value={customPhone} onChange={(e) => setCustomPhone(e.target.value)} placeholder="57300..." className="input" />
          </Field>
        </div>
      )}

      <div>
        <span className="field-label">2. ¿Qué va a llevar?</span>
        <ul className="space-y-2">
          {products.map((p) => {
            const qty = quantities[p.id] || 0;
            return (
              <li key={p.id} className={`space-y-2 rounded-2xl p-3 ${qty > 0 ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-stone-100'}`}>
                <div>
                  <p className="font-extrabold leading-tight break-words">{p.name}</p>
                  <p className="text-sm text-stone-600">
                    {formatCOP(getEffectivePrice(p))} · hay {p.stock}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setQty(p.id, qty - 1)} disabled={qty === 0} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white ring-1 ring-stone-300 disabled:opacity-40" aria-label={`Quitar ${p.name}`}>
                    <Minus className="h-5 w-5" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={qty || ''}
                    placeholder="0"
                    onChange={(e) => setQty(p.id, Number(e.target.value.replace(/\D/g, '')))}
                    className="h-12 w-20 rounded-xl bg-white text-center text-lg font-extrabold ring-1 ring-stone-300"
                    aria-label={`Cantidad de ${p.name}`}
                  />
                  <button type="button" onClick={() => setQty(p.id, qty + 1)} className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-700 text-white" aria-label={`Sumar ${p.name}`}>
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <span className="field-label">3. ¿Cómo se entrega?</span>
        <SegmentedControl<DeliveryType>
          fullWidth
          size="md"
          value={deliveryType}
          onChange={setDeliveryType}
          options={[
            { id: 'domicilio', label: 'Domicilio', icon: MapPin },
            { id: 'recoger', label: 'Recoge', icon: Store },
          ]}
        />
      </div>
      {deliveryType === 'domicilio' && (
        <Field label="Dirección" hint={customer?.address ? `Si la dejas vacía se usa: ${customer.address}` : undefined}>
          <input maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} className="input" />
        </Field>
      )}
      <Field label="Nota (opcional)">
        <input maxLength={250} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: antes de las 10 AM" className="input" />
      </Field>

      <div className="flex items-baseline justify-between gap-3 rounded-2xl bg-coal-900 px-4 py-3 text-white">
        <span className="font-bold">{packs} paquetes</span>
        <span className="money text-2xl text-mustard">{formatCOP(total)}</span>
      </div>
      <FormError message={error} />
      <button type="submit" disabled={saving || items.length === 0} className="btn btn-primary w-full">
        {saving ? 'Guardando...' : items.length === 0 ? 'Elige al menos un producto' : 'Crear pedido'}
      </button>
    </form>
  );
};

const nextStatusOf = (order: Order): OrderStatus | undefined =>
  order.status === 'Cancelado' ? undefined : STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1];

const PaidBadge: React.FC<{ paid: boolean }> = ({ paid }) => (
  <span className={`badge ${paid ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
    {paid ? (
      <>
        <CheckCircle2 className="h-3.5 w-3.5" /> Pagado
      </>
    ) : (
      'Falta cobrar'
    )}
  </span>
);

/* ---------- Detalle de un pedido (se abre al tocar la tarjeta) ---------- */
const OrderDetail: React.FC<{ order: Order; onPay: () => void }> = ({ order, onPay }) => {
  const { updateOrderStatus } = useStore();
  const { saving, error, run } = useSaver();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = nextStatusOf(order);
  const phone = order.customerPhone.replace(/\D/g, '');
  const active = order.status !== 'Cancelado';
  // Un pedido cobrado o entregado ya movió dinero o mercancía: no se cancela desde aquí
  const canCancel = active && !order.paid && order.status !== 'Entregado';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-extrabold ${statusHeader[order.status]}`}>{order.status}</span>
        {active && <PaidBadge paid={order.paid} />}
      </div>
      <div>
        <h4 className="text-xl font-extrabold leading-tight break-words">{order.customerName}</h4>
        <p className="text-sm text-stone-500">
          {order.date} · {order.time} · {order.source}
        </p>
      </div>

      <ul className="divide-y divide-stone-200 rounded-2xl bg-stone-100 px-3">
        {order.items.map((i) => (
          <li key={i.productId} className="flex items-start gap-2 py-2.5">
            <span className="min-w-9 font-extrabold">{i.quantity} ×</span>
            <span className="min-w-0 flex-1 break-words">{i.productName}</span>
            <span className="shrink-0 text-sm font-bold">{formatCOP(i.quantity * i.unitPrice)}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-2 text-stone-700">
        <p className="flex items-start gap-2">
          {order.deliveryType === 'domicilio' ? (
            <>
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
              <span className="min-w-0 break-words">{order.address || 'Domicilio (pedir dirección)'}</span>
            </>
          ) : (
            <>
              <Store className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <span>Recoge en el punto</span>
            </>
          )}
        </p>
        {order.notes && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5">
            <StickyNote className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <span className="min-w-0 break-words">{order.notes}</span>
          </p>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3 border-t border-stone-200 pt-3">
        <span className="font-extrabold">Total</span>
        <span className="money text-3xl">{formatCOP(order.total)}</span>
      </div>

      <FormError message={error} />
      <div className="space-y-2">
        {next && (
          <button type="button" onClick={() => run(() => updateOrderStatus(order.id, next))} disabled={saving} className="btn btn-dark w-full whitespace-normal">
            {saving ? 'Guardando...' : NEXT_STEP_LABEL[order.status] ?? next}
          </button>
        )}
        {active && !order.paid && (
          <button type="button" onClick={onPay} className="btn btn-success w-full">
            <DollarSign className="h-5 w-5" /> Cobrar
          </button>
        )}
        {phone && (
          <a
            href={`https://wa.me/${phone}?text=${encodeURIComponent(
              `Hola ${order.customerName}, te escribimos sobre tu pedido ${order.code} (Estado: ${order.status}).`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="btn w-full bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300"
          >
            <MessageCircle className="h-5 w-5" /> WhatsApp
          </a>
        )}
        {canCancel && !confirmCancel && (
          <button type="button" onClick={() => setConfirmCancel(true)} className="btn w-full text-red-700 ring-1 ring-red-300">
            <XCircle className="h-5 w-5" /> Cancelar pedido
          </button>
        )}
        {canCancel && confirmCancel && (
          <div className="space-y-3 rounded-2xl bg-red-50 p-3 ring-1 ring-red-300">
            <p className="font-bold text-red-800">¿Seguro que quieres cancelarlo? Los paquetes vuelven al inventario y no se puede deshacer.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmCancel(false)} className="btn btn-outline px-2">
                No, volver
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => run(() => updateOrderStatus(order.id, 'Cancelado'))}
                className="btn bg-red-700 px-2 whitespace-normal text-white"
              >
                Sí, cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- Página ---------- */
interface OrdersPageProps {
  action?: QuickAction | null;
  onActionHandled?: () => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({ action, onActionHandled }) => {
  const { orders, markOrderPaid } = useStore();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [search, setSearch] = useState('');
  const [payOrder, setPayOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Efectivo');
  const [showNew, setShowNew] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const paySaver = useSaver();

  useEffect(() => {
    if (action === 'new-order') {
      setShowNew(true);
      onActionHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  const countOf = (f: StatusFilter) => (f === 'Todos' ? orders.length : orders.filter((o) => o.status === f).length);
  const detail = orders.find((o) => o.id === detailId);
  const unpaidTotal = orders.filter((o) => !o.paid && o.status !== 'Cancelado').reduce((a, o) => a + o.total, 0);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const matches = orders.filter(
      (o) =>
        (statusFilter === 'Todos' || o.status === statusFilter) &&
        (!q || o.customerName.toLowerCase().includes(q) || o.code.toLowerCase().includes(q))
    );
    // Primero lo que falta por entregar o cobrar
    const open = (o: Order) => o.status !== 'Cancelado' && (o.status !== 'Entregado' || !o.paid);
    return [...matches.filter(open), ...matches.filter((o) => !open(o))];
  }, [orders, statusFilter, search]);

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setShowNew(true)} className="btn btn-primary w-full sm:w-auto">
        <Plus className="h-5 w-5" /> Nuevo pedido
      </button>

      {unpaidTotal > 0 && (
        <div className="flex items-center gap-3 rounded-3xl bg-red-100 p-4 text-red-900 ring-1 ring-red-300">
          <DollarSign className="h-8 w-8 shrink-0" />
          <p>
            Te deben <strong className="money text-xl">{formatCOP(unpaidTotal)}</strong> en pedidos sin cobrar.
          </p>
        </div>
      )}

      {/* Filtros en rejilla: se ven todos sin deslizar */}
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6" role="group" aria-label="Filtrar pedidos">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setStatusFilter(f.id);
              setLimit(PAGE_SIZE);
            }}
            aria-pressed={statusFilter === f.id}
            className={`flex min-h-16 flex-col items-center justify-center rounded-2xl px-1 py-1.5 ring-1 ${
              statusFilter === f.id ? 'bg-coal-900 text-white ring-coal-900' : 'bg-white text-stone-700 ring-stone-900/10'
            }`}
          >
            <span className="money text-xl">{countOf(f.id)}</span>
            <span className="text-xs font-bold">{f.label}</span>
          </button>
        ))}
      </div>

      <SearchInput value={search} onChange={setSearch} placeholder="Buscar cliente o número..." className="sm:max-w-sm" />

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState icon={ClipboardList} title="No hay pedidos aquí" description="Prueba con otro filtro o crea un pedido nuevo." />
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {filtered.slice(0, limit).map((order) => {
            const packs = order.items.reduce((a, i) => a + i.quantity, 0);
            return (
              <li key={order.id} className="flex min-w-0">
                <button
                  type="button"
                  onClick={() => setDetailId(order.id)}
                  className="card flex w-full min-w-0 flex-col overflow-hidden text-left ring-stone-900/15 active:scale-[0.98]"
                  aria-label={`Ver pedido ${order.code} de ${order.customerName}`}
                >
                  <span className={`block px-3 py-2 font-display text-sm font-extrabold ${statusHeader[order.status]}`}>{order.status}</span>
                  <span className="flex flex-1 flex-col gap-1.5 p-3">
                    <span className="block font-extrabold leading-tight break-words">{order.customerName}</span>
                    <span className="flex items-center gap-1.5 text-xs text-stone-500">
                      {order.deliveryType === 'domicilio' ? <Truck className="h-4 w-4 shrink-0" /> : <Store className="h-4 w-4 shrink-0" />}
                      {packs} paq · {order.code}
                    </span>
                    <span className="money mt-auto block text-lg break-words">{formatCOP(order.total)}</span>
                    <span className="flex items-center justify-between gap-1">
                      {order.status !== 'Cancelado' ? <PaidBadge paid={order.paid} /> : <span />}
                      <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className="btn btn-outline w-full">
          Ver más pedidos ({filtered.length - limit})
        </button>
      )}

      {/* El detalle se oculta mientras se cobra y vuelve ya actualizado */}
      <Modal open={Boolean(detail) && !payOrder} onClose={() => setDetailId(null)} title={`Pedido ${detail?.code || ''}`}>
        {detail && (
          <OrderDetail
            key={detail.id}
            order={detail}
            onPay={() => {
              paySaver.clearError();
              setPayOrder(detail);
            }}
          />
        )}
      </Modal>

      <Modal open={Boolean(payOrder)} onClose={() => setPayOrder(null)} title={`Cobrar pedido ${payOrder?.code || ''}`} subtitle="El dinero entra solo a la caja" maxWidth="sm">
        {payOrder && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-stone-100 p-4 text-center">
              <p className="text-sm text-stone-600">{payOrder.customerName}</p>
              <p className="money text-3xl">{formatCOP(payOrder.total)}</p>
            </div>
            <Field label="¿Cómo pagó?">
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="input">
                <option value="Efectivo">Efectivo</option>
                <option value="Nequi / Daviplata">Nequi / Daviplata</option>
                <option value="Transferencia">Transferencia bancaria</option>
              </select>
            </Field>
            <FormError message={paySaver.error} />
            <ModalActions onCancel={() => setPayOrder(null)}>
              <button
                type="button"
                disabled={paySaver.saving}
                onClick={() => paySaver.run(() => markOrderPaid(payOrder.id, payMethod), () => setPayOrder(null))}
                className="btn btn-success"
              >
                Confirmar pago
              </button>
            </ModalActions>
          </div>
        )}
      </Modal>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Nuevo pedido" subtitle="Tres pasos y listo">
        <NewOrderForm onDone={() => setShowNew(false)} />
      </Modal>
    </div>
  );
};
