import React, { useMemo, useState } from 'react';
import { Building2, MapPin, MessageCircle, Package, Star, TrendingUp, UserPlus, Users } from 'lucide-react';
import { Customer } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { Panel } from '../components/ui/Panel';
import { EmptyState, Field, SearchInput, SegmentedControl, StatTile } from '../components/ui/Controls';

export const CustomersPage: React.FC = () => {
  const { config, customers, orders, products, addCustomer, toggleCustomerStar } = useStore();
  const [search, setSearch] = useState('');
  const [onlyStars, setOnlyStars] = useState<'all' | 'stars'>('all');
  const [showModal, setShowModal] = useState(false);

  // New Customer Form
  const [name, setName] = useState('');
  const [type, setType] = useState<Customer['type']>('Restaurante');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [weeklyTargetPacks, setWeeklyTargetPacks] = useState(20);
  const [favoriteProductId, setFavoriteProductId] = useState(products[0]?.id || '');
  const [notes, setNotes] = useState('');

  const enrichedCustomers = useMemo(() => {
    const q = search.toLowerCase();
    return customers
      .map((c) => {
        const custOrders = orders.filter((o) => o.customerId === c.id && o.status !== 'Cancelado');
        const totalPacksMonth = custOrders.reduce((acc, o) => acc + o.items.reduce((s, i) => s + i.quantity, 0), 0);
        const totalSpent = custOrders.reduce((acc, o) => acc + o.total, 0);
        const avgWeeklyActual = Math.max(c.weeklyTargetPacks, Math.round(totalPacksMonth / 4));
        const favProd = products.find((p) => p.id === c.favoriteProductId);
        return { customer: c, orderCount: custOrders.length, totalPacksMonth, totalSpent, avgWeeklyActual, favProd };
      })
      .filter(({ customer }) => {
        if (onlyStars === 'stars' && !customer.isStar) return false;
        if (q && !customer.name.toLowerCase().includes(q) && !customer.contactName.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [customers, orders, products, search, onlyStars]);

  const totalWeeklyVolume = customers.reduce((acc, c) => acc + c.weeklyTargetPacks, 0);
  const starCount = customers.filter((c) => c.isStar).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addCustomer({
      name: name.trim(),
      type,
      contactName: contactName.trim() || name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      weeklyTargetPacks: Number(weeklyTargetPacks) || 10,
      favoriteProductId: favoriteProductId || undefined,
      isStar: Number(weeklyTargetPacks) >= 25,
      notes: notes.trim(),
    });
    setName('');
    setContactName('');
    setPhone('');
    setAddress('');
    setNotes('');
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <Panel
        title="Mis clientes"
        subtitle="Primero los que más te compran"
        icon={Users}
        count={enrichedCustomers.length}
        padded={false}
        scroll="lg"
        actions={
          <button type="button" onClick={() => setShowModal(true)} className="btn btn-primary btn-sm">
            <UserPlus className="h-4 w-4" />
            Nuevo cliente
          </button>
        }
        toolbar={
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              value={onlyStars}
              onChange={setOnlyStars}
              options={[
                { id: 'all', label: 'Todos', count: customers.length },
                { id: 'stars', label: 'Estrella', icon: Star, count: starCount },
              ]}
            />
            <SearchInput value={search} onChange={setSearch} placeholder="Buscar cliente o contacto..." className="sm:w-72" />
          </div>
        }
      >
        {enrichedCustomers.length === 0 ? (
          <EmptyState icon={Users} title="No hay clientes con este filtro" />
        ) : (
          <ul className="divide-y divide-stone-100">
            {enrichedCustomers.map(({ customer, orderCount, totalPacksMonth, totalSpent, avgWeeklyActual, favProd }, idx) => {
              const cleanPhone = customer.phone.replace(/\D/g, '');
              return (
                <li
                  key={customer.id}
                  className="grid gap-3 px-4 py-4 transition-colors hover:bg-stone-50/60 sm:px-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-6"
                >
                  {/* Identity */}
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50">
                      <Building2 className="h-5 w-5 text-brand-700" />
                      <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-stone-900 ring-1 ring-stone-200">
                        {idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate font-display text-[15px] font-extrabold text-stone-900">{customer.name}</h3>
                        <span className="badge bg-brand-50 text-brand-700">{customer.type}</span>
                      </div>
                      <p className="truncate text-xs text-stone-500">
                        {customer.contactName}
                        {favProd && <> · Favorito: <strong className="text-stone-700">{favProd.name}</strong></>}
                      </p>
                      {customer.address && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-stone-400">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{customer.address}</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCustomerStar(customer.id)}
                      className="-mr-1 rounded-xl p-2 transition-colors hover:bg-amber-50 lg:hidden"
                      aria-label={customer.isStar ? 'Quitar de clientes estrella' : 'Marcar como cliente estrella'}
                    >
                      <Star className={`h-5 w-5 ${customer.isStar ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                    </button>
                  </div>

                  {/* Volume */}
                  <dl className="grid grid-cols-3 divide-x divide-stone-200 rounded-xl bg-stone-50 py-2 text-center">
                    <div>
                      <dt className="text-[11px] font-semibold text-stone-500">Por semana</dt>
                      <dd className="font-display text-sm font-extrabold text-brand-700">{avgWeeklyActual} paq</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-stone-500">Este mes</dt>
                      <dd className="font-display text-sm font-extrabold text-stone-900">{totalPacksMonth} paq</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-stone-500">{orderCount} pedidos</dt>
                      <dd className="font-display text-sm font-extrabold text-emerald-600">{formatCOP(totalSpent)}</dd>
                    </div>
                  </dl>

                  {/* Actions */}
                  <div className="flex items-center gap-2 lg:justify-end">
                    <button
                      type="button"
                      onClick={() => toggleCustomerStar(customer.id)}
                      className="hidden rounded-xl p-2 transition-colors hover:bg-amber-50 lg:block"
                      aria-label={customer.isStar ? 'Quitar de clientes estrella' : 'Marcar como cliente estrella'}
                      title="Cliente estrella"
                    >
                      <Star className={`h-5 w-5 ${customer.isStar ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`} />
                    </button>
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                          `Hola ${customer.contactName}, ¿cómo estás? Te saludamos de ${config.businessName} para confirmar tu pedido semanal.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm w-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 lg:w-auto"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Recordar pedido
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* MODAL: ADD CUSTOMER */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Nuevo cliente" subtitle="Restaurantes, hamburgueserías o distribuidores">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Nombre del negocio o cliente">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Restaurante El Mesón" className="input" />
          </Field>
          <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
            <Field label="Tipo">
              <select value={type} onChange={(e) => setType(e.target.value as Customer['type'])} className="input">
                <option value="Restaurante">Restaurante</option>
                <option value="Hamburguesería">Hamburguesería</option>
                <option value="Distribuidor">Distribuidor</option>
                <option value="Particular">Particular</option>
              </select>
            </Field>
            <Field label="Paquetes por semana" hint="25 o más lo marca como estrella">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={weeklyTargetPacks}
                onChange={(e) => setWeeklyTargetPacks(Number(e.target.value))}
                className="input font-bold"
              />
            </Field>
            <Field label="Persona de contacto">
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Ej: Carlos Mendoza" className="input" />
            </Field>
            <Field label="WhatsApp">
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="573001234567" className="input" />
            </Field>
          </div>
          <Field label="Dirección de entrega">
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Dirección completa" className="input" />
          </Field>
          <Field label="Producto que más compra">
            <select value={favoriteProductId} onChange={(e) => setFavoriteProductId(e.target.value)} className="input">
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <ModalActions onCancel={() => setShowModal(false)}>
            <button type="submit" className="btn btn-primary">
              Guardar cliente
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
