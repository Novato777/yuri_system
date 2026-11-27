import React, { useEffect, useMemo, useState } from 'react';
import type { QuickAction } from '../App';
import {
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  DollarSign,
  MapPin,
  MessageCircle,
  Plus,
  Store,
  Truck,
} from 'lucide-react';
import { DeliveryType, Order, OrderStatus, PaymentMethod } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP, getEffectivePrice } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { Panel } from '../components/ui/Panel';
import { EmptyState, Field, SearchInput, SegmentedControl, StatTile } from '../components/ui/Controls';

const STATUS_FLOW: OrderStatus[] = ['Pendiente', 'En Preparación', 'En Camino', 'Entregado'];

const statusStyle: Record<OrderStatus, string> = {
  Pendiente: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  'En Preparación': 'bg-brand-50 text-brand-700 ring-1 ring-brand-200',
  'En Camino': 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  Entregado: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  Cancelado: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
};

type StatusFilter = 'Todos' | OrderStatus;

const NEXT_STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  Pendiente: 'Empezar a preparar',
  'En Preparación': 'Ya salió a entregar',
  'En Camino': 'Marcar entregado',
};

interface OrdersPageProps {
  action?: QuickAction | null;
  onActionHandled?: () => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({ action, onActionHandled }) => {
  const { orders, products, customers, createOrder, updateOrderStatus, markOrderPaid } = useStore();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [search, setSearch] = useState('');
  const [payModalOrder, setPayModalOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Transferencia');
  const [showNewOrder, setShowNewOrder] = useState(false);

  // New Order Form
  const [customerId, setCustomerId] = useState(customers[0]?.id || 'custom');
  const [customName, setCustomName] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('domicilio');
  const [address, setAddress] = useState('');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [qty, setQty] = useState(10);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'Todos' && o.status !== statusFilter) return false;
      if (q && !o.customerName.toLowerCase().includes(q) && !o.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, statusFilter, search]);

  const counts = useMemo(() => {
    const by = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
    return {
      all: orders.length,
      pending: by('Pendiente'),
      prep: by('En Preparación'),
      transit: by('En Camino'),
      delivered: by('Entregado'),
      unpaidTotal: orders.filter((o) => !o.paid && o.status !== 'Cancelado').reduce((a, o) => a + o.total, 0),
    };
  }, [orders]);

  useEffect(() => {
    if (action === 'new-order') {
      setShowNewOrder(true);
      onActionHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  const getNextStatus = (current: OrderStatus): OrderStatus | null => {
    const idx = STATUS_FLOW.indexOf(current);
    if (idx === -1 || idx === STATUS_FLOW.length - 1) return null;
    return STATUS_FLOW[idx + 1];
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === customerId);
    const finalName = customerId === 'custom' ? customName.trim() : cust?.name || 'Cliente';
    if (!finalName || !productId || qty <= 0) return;

    createOrder({
      customerId: customerId === 'custom' ? undefined : customerId,
      customerName: finalName,
      customerPhone: customerId === 'custom' ? customPhone : cust?.phone || '',
      source: 'App / Directo',
      deliveryType,
      address: deliveryType === 'domicilio' ? address || cust?.address : undefined,
      notes: notes.trim(),
      items: [{ productId, quantity: Number(qty) }],
      paid: false,
    });
    setShowNewOrder(false);
    setCustomName('');
    setNotes('');
  };

  const handleConfirmPayment = () => {
    if (!payModalOrder) return;
    markOrderPaid(payModalOrder.id, payMethod);
    setPayModalOrder(null);
  };

  return (
    <div className="space-y-5">
      {counts.unpaidTotal > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <DollarSign className="h-8 w-8 shrink-0 text-red-600" />
          <p className="text-base text-red-800">
            Te deben <strong className="font-black">{formatCOP(counts.unpaidTotal)}</strong> en pedidos sin cobrar.
          </p>
        </div>
      )}

      <Panel
        title="Mis pedidos"
        icon={ClipboardList}
        count={filtered.length}
        padded={false}
        scroll="lg"
        actions={
          <button type="button" onClick={() => setShowNewOrder(true)} className="btn btn-primary btn-sm">
            <Plus className="h-4 w-4" />
            Nuevo pedido
          </button>
        }
        toolbar={
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
            <SegmentedControl<StatusFilter>
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: 'Todos', label: 'Todos', count: counts.all },
                { id: 'Pendiente', label: 'Pendientes', count: counts.pending },
                { id: 'En Preparación', label: 'Preparando', count: counts.prep },
                { id: 'En Camino', label: 'En camino', count: counts.transit },
                { id: 'Entregado', label: 'Entregados', count: counts.delivered },
              ]}
            />
            <SearchInput value={search} onChange={setSearch} placeholder="Buscar cliente..." className="md:w-64" />
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No hay pedidos con este filtro" description="Prueba con otro estado o crea un pedido nuevo." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {filtered.map((order) => {
              const nextStatus = getNextStatus(order.status);
              const cleanPhone = order.customerPhone.replace(/\D/g, '');
              const packs = order.items.reduce((s, i) => s + i.quantity, 0);
              return (
                <li
                  key={order.id}
                  className="grid gap-3 px-4 py-4 transition-colors hover:bg-stone-50/60 sm:px-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_auto] lg:items-center lg:gap-5"
                >
                  {/* Who / when */}
                  <div className="flex items-start justify-between gap-3 lg:block">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-extrabold text-brand-700">{order.code}</span>
                        <span className={`badge ${statusStyle[order.status]}`}>{order.status}</span>
                        <span className={`badge ${order.paid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                          {order.paid ? 'Pagado' : 'Por cobrar'}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-bold text-stone-900">{order.customerName}</p>
                      <p className="text-xs text-stone-500">
                        {order.date} · {order.time} · {order.source}
                      </p>
                    </div>
                    <p className="shrink-0 font-display text-base font-extrabold text-stone-900 lg:hidden">
                      {formatCOP(order.total)}
                    </p>
                  </div>

                  {/* What / where */}
                  <div className="min-w-0 space-y-1 text-xs text-stone-600">
                    <p className="line-clamp-2">
                      <strong className="text-stone-900">{packs} paq:</strong>{' '}
                      {order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                    </p>
                    <p className="flex items-start gap-1.5">
                      {order.deliveryType === 'domicilio' ? (
                        <>
                          <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                          <span className="truncate">{order.address || 'Domicilio (dirección por WhatsApp)'}</span>
                        </>
                      ) : (
                        <>
                          <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>Recoge en el punto</span>
                        </>
                      )}
                    </p>
                    {order.notes && <p className="truncate italic text-stone-500">Nota: {order.notes}</p>}
                  </div>

                  {/* Total + actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:justify-end">
                    <p className="hidden min-w-[110px] text-right font-display text-base font-extrabold text-stone-900 lg:block">
                      {formatCOP(order.total)}
                    </p>
                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, nextStatus)}
                        className="btn btn-sm btn-dark flex-1 lg:flex-none"
                      >
                        {NEXT_STEP_LABEL[order.status] ?? nextStatus}
                      </button>
                    )}
                    {!order.paid && (
                      <button type="button" onClick={() => setPayModalOrder(order)} className="btn btn-sm btn-success flex-1 lg:flex-none">
                        <DollarSign className="h-3.5 w-3.5" />
                        Cobrar
                      </button>
                    )}
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                          `Hola ${order.customerName}, te escribimos sobre tu pedido ${order.code} (Estado: ${order.status}).`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        aria-label={`WhatsApp a ${order.customerName}`}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span className="lg:hidden xl:inline">WhatsApp</span>
                      </a>
                    )}
                    {!nextStatus && order.paid && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" /> Completo
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* MODAL: MARK ORDER PAID */}
      <Modal
        open={Boolean(payModalOrder)}
        onClose={() => setPayModalOrder(null)}
        title={`Cobrar pedido ${payModalOrder?.code || ''}`}
        subtitle="El dinero entra automáticamente a la caja"
        maxWidth="sm"
      >
        {payModalOrder && (
          <div className="space-y-4">
            <div className="rounded-xl bg-stone-50 p-4 text-center">
              <p className="text-xs text-stone-500">{payModalOrder.customerName}</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-stone-900">{formatCOP(payModalOrder.total)}</p>
            </div>
            <Field label="¿Cómo pagó el cliente?">
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="input font-semibold">
                <option value="Transferencia">Transferencia bancaria</option>
                <option value="Nequi / Daviplata">Nequi / Daviplata</option>
                <option value="Efectivo">Efectivo</option>
              </select>
            </Field>
            <ModalActions onCancel={() => setPayModalOrder(null)}>
              <button type="button" onClick={handleConfirmPayment} className="btn btn-success">
                Confirmar pago
              </button>
            </ModalActions>
          </div>
        )}
      </Modal>

      {/* MODAL: NEW MANUAL ORDER */}
      <Modal
        open={showNewOrder}
        onClose={() => setShowNewOrder(false)}
        title="Nuevo pedido"
        subtitle="Llena los datos y toca Crear pedido"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <Field label="Cliente">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
              <option value="custom">+ Cliente nuevo</option>
            </select>
          </Field>
          {customerId === 'custom' && (
            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
              <Field label="Nombre">
                <input required value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Nombre del cliente" className="input" />
              </Field>
              <Field label="WhatsApp">
                <input
                  type="tel"
                  value={customPhone}
                  onChange={(e) => setCustomPhone(e.target.value)}
                  placeholder="57300..."
                  className="input"
                />
              </Field>
            </div>
          )}
          <div className="grid grid-cols-[1fr_96px] gap-3">
            <Field label="¿Qué producto?">
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className="input">
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCOP(getEffectivePrice(p))}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Paquetes">
              <input
                type="number"
                inputMode="numeric"
                required
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="input text-center font-bold"
              />
            </Field>
          </div>

          <div>
            <span className="field-label">¿Cómo se entrega?</span>
            <SegmentedControl<DeliveryType>
              fullWidth
              size="md"
              value={deliveryType}
              onChange={setDeliveryType}
              options={[
                { id: 'domicilio', label: 'Domicilio', icon: MapPin },
                { id: 'recoger', label: 'Recoge en punto', icon: Store },
              ]}
            />
          </div>

          {deliveryType === 'domicilio' && (
            <Field label="Dirección" hint="Opcional si el cliente ya tiene una guardada">
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Dirección de entrega" className="input" />
            </Field>
          )}

          <Field label="Notas (opcional)">
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: entregar antes de las 10 AM" className="input" />
          </Field>

          <ModalActions onCancel={() => setShowNewOrder(false)}>
            <button type="submit" className="btn btn-primary">
              Crear pedido
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
