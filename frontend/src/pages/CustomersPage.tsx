import React, { useMemo, useState } from 'react';
import { MapPin, MessageCircle, Phone, Star, UserPlus, Users } from 'lucide-react';
import { Customer } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { FormError, useSaver } from '../components/ui/Inputs';
import { EmptyState, Field, SearchInput, SegmentedControl } from '../components/ui/Controls';

export const CustomersPage: React.FC = () => {
  const { config, customers, orders, products, addCustomer, toggleCustomerStar } = useStore();
  const [search, setSearch] = useState('');
  const [onlyStars, setOnlyStars] = useState<'all' | 'stars'>('all');
  const [showModal, setShowModal] = useState(false);
  const { saving, error, run } = useSaver();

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

  const starCount = customers.filter((c) => c.isStar).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    void run(() => addCustomer({
      name: name.trim(),
      type,
      contactName: contactName.trim() || name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      weeklyTargetPacks: Number(weeklyTargetPacks) || 10,
      favoriteProductId: favoriteProductId || undefined,
      isStar: Number(weeklyTargetPacks) >= 25,
      notes: notes.trim(),
    }), () => {
      setName('');
      setContactName('');
      setPhone('');
      setAddress('');
      setNotes('');
      setShowModal(false);
    });
  };

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => setShowModal(true)} className="btn btn-primary w-full sm:w-auto">
        <UserPlus className="h-5 w-5" /> Nuevo cliente
      </button>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          size="md"
          fullWidth
          className="sm:max-w-xs"
          value={onlyStars}
          onChange={setOnlyStars}
          options={[
            { id: 'all', label: 'Todos', count: customers.length },
            { id: 'stars', label: 'Estrella', icon: Star, count: starCount },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar cliente..." className="sm:w-72" />
      </div>
      <p className="text-sm font-bold text-stone-600">Primero aparecen los que más te compran.</p>

      {enrichedCustomers.length === 0 ? (
        <div className="card">
          <EmptyState icon={Users} title="No hay clientes con este filtro" />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {enrichedCustomers.map(({ customer, orderCount, totalPacksMonth, totalSpent, avgWeeklyActual, favProd }, idx) => {
            const cleanPhone = customer.phone.replace(/\D/g, '');
            return (
              <li key={customer.id} className="card flex flex-col overflow-hidden ring-stone-900/15">
                <div className={`flex items-start gap-3 p-4 ${customer.isStar ? 'bg-amber-100' : 'bg-brand-50'}`}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-coal-900 font-display text-lg font-extrabold text-white">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-extrabold leading-tight break-words">{customer.name}</h3>
                    <p className="text-sm font-semibold text-stone-600">
                      {customer.type}
                      {customer.contactName && customer.contactName !== customer.name && ` · ${customer.contactName}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => run(() => toggleCustomerStar(customer.id))}
                    className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white"
                    aria-label={customer.isStar ? 'Quitar de clientes estrella' : 'Marcar como cliente estrella'}
                    aria-pressed={customer.isStar}
                  >
                    <Star className={`h-6 w-6 ${customer.isStar ? 'fill-amber-400 text-amber-500' : 'text-stone-400'}`} />
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
                    <p className="text-sm font-bold text-emerald-800">Te ha comprado</p>
                    <p className="money text-2xl break-words text-emerald-800">{formatCOP(totalSpent)}</p>
                    <p className="text-sm text-emerald-800">
                      en {orderCount} {orderCount === 1 ? 'pedido' : 'pedidos'}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-2xl bg-stone-100 p-2.5">
                      <dt className="text-xs font-bold text-stone-500">Por semana</dt>
                      <dd className="money text-xl">{avgWeeklyActual} paq</dd>
                    </div>
                    <div className="rounded-2xl bg-stone-100 p-2.5">
                      <dt className="text-xs font-bold text-stone-500">Total pedido</dt>
                      <dd className="money text-xl">{totalPacksMonth} paq</dd>
                    </div>
                  </dl>
                  <div className="space-y-1.5 text-sm text-stone-700">
                    {favProd && (
                      <p className="break-words">
                        Su favorito: <strong>{favProd.name}</strong>
                      </p>
                    )}
                    {customer.address && (
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                        <span className="min-w-0 break-words">{customer.address}</span>
                      </p>
                    )}
                    {customer.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-4 w-4 shrink-0 text-brand-700" />
                        <a href={`tel:${cleanPhone}`} className="font-bold underline">{customer.phone}</a>
                      </p>
                    )}
                    {customer.notes && <p className="rounded-xl bg-amber-50 p-2 break-words">{customer.notes}</p>}
                  </div>
                  {cleanPhone && (
                    <a
                      href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
                        `Hola ${customer.contactName}, ¿cómo estás? Te saludamos de ${config.businessName} para confirmar tu pedido semanal.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-success mt-auto w-full whitespace-normal"
                    >
                      <MessageCircle className="h-5 w-5" /> Recordar pedido
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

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
          <FormError message={error} />
          <ModalActions onCancel={() => setShowModal(false)}>
            <button type="submit" disabled={saving} className="btn btn-primary">
              Guardar cliente
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
