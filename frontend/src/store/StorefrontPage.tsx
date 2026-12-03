import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { DeliveryType, PublicConfig, PublicProduct } from '../types';
import { buildWhatsAppOrderUrl, formatCOP, getEffectivePrice } from '../utils/calculations';
import { logoUrl } from '../services/apiBase';
import { fetchStore, sendOrder, StoreData } from './publicApi';
import { ProductPhoto } from '../components/ui/Photo';

/** Debe coincidir con el máximo por producto que acepta el servidor */
const MAX_PER_PRODUCT = 200;
const CART_KEY = 'tienda_carrito';

type Cart = Record<string, number>;

function loadCart(): Cart {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    return saved && typeof saved === 'object' ? (saved as Cart) : {};
  } catch {
    return {};
  }
}

/** 573001234567 -> +57 300 123 4567 */
function prettyPhone(digits: string) {
  const co = /^57(\d{3})(\d{3})(\d{4})$/.exec(digits);
  return co ? `+57 ${co[1]} ${co[2]} ${co[3]}` : `+${digits}`;
}

const mapsUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

const Logo: React.FC<{ config: PublicConfig; className?: string }> = ({ config, className = 'h-11 w-11' }) =>
  config.logoVersion ? (
    <img src={logoUrl(config.logoVersion)} alt={`Logo de ${config.businessName}`} className={`${className} shrink-0 rounded-2xl bg-white object-contain`} />
  ) : (
    <span className={`${className} flex shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-brand-400 to-brand-700 text-white`}>
      <Flame className="h-1/2 w-1/2" />
    </span>
  );

const QtyStepper: React.FC<{ name: string; quantity: number; max: number; onChange: (delta: number) => void }> = ({
  name,
  quantity,
  max,
  onChange,
}) => (
  <div className="flex min-h-12 items-center justify-between rounded-2xl bg-coal-900 p-1 text-white">
    <button type="button" onClick={() => onChange(-1)} className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 xs:w-10" aria-label={`Quitar un ${name}`}>
      <Minus className="h-5 w-5" />
    </button>
    <span className="min-w-7 px-1 text-center text-base font-extrabold" aria-live="polite">{quantity}</span>
    <button
      type="button"
      onClick={() => onChange(1)}
      disabled={quantity >= max}
      className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 disabled:opacity-40 xs:w-10"
      aria-label={`Sumar un ${name}`}
    >
      <Plus className="h-5 w-5" />
    </button>
  </div>
);

export const StorefrontPage: React.FC = () => {
  const [data, setData] = useState<StoreData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Cart>(loadCart);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('domicilio');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmed, setConfirmed] = useState<{ code: string; total: number; url: string } | null>(null);

  const load = useCallback(() => {
    setLoadError(null);
    fetchStore()
      .then(setData)
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'No pudimos cargar la tienda.'));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    if (data) document.title = data.config.businessName;
  }, [data]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Sin almacenamiento: el carrito solo dura mientras la página esté abierta
    }
  }, [cart]);

  // El carrito bloquea el fondo y el botón "atrás" de Android lo cierra sin salir de la tienda
  useEffect(() => {
    if (!cartOpen) return;
    const close = () => setCartOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.history.pushState({ cart: true }, '');
    window.addEventListener('popstate', close);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', close);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (window.history.state?.cart) window.history.back();
    };
  }, [cartOpen]);

  const config = data?.config;
  const products = useMemo(() => (data?.products ?? []).filter((p) => p.stock > 0), [data]);
  const maxFor = (p: PublicProduct) => Math.min(p.stock, MAX_PER_PRODUCT);

  const categories = useMemo(() => {
    const present = Array.from(new Set(products.map((p) => p.category)));
    return ['Todos', ...(products.some((p) => p.isOffer) ? ['Ofertas'] : []), ...present];
  }, [products]);

  const visible = products.filter((p) => {
    if (category === 'Ofertas' && !p.isOffer) return false;
    if (category !== 'Todos' && category !== 'Ofertas' && p.category !== category) return false;
    return p.name.toLowerCase().includes(search.trim().toLowerCase());
  });

  const changeQty = (product: PublicProduct, delta: number) => {
    setCart((prev) => {
      const next = { ...prev };
      const qty = Math.min(maxFor(product), (next[product.id] || 0) + delta);
      if (qty <= 0) delete next[product.id];
      else next[product.id] = qty;
      return next;
    });
  };

  const items = products
    .filter((p) => cart[p.id] > 0)
    .map((product) => {
      const quantity = Math.min(cart[product.id], maxFor(product));
      const unitPrice = getEffectivePrice(product);
      return { product, quantity, unitPrice, lineTotal: unitPrice * quantity };
    });
  const totalItems = items.reduce((a, i) => a + i.quantity, 0);
  const subtotal = items.reduce((a, i) => a + i.lineTotal, 0);
  const freeDelivery = Boolean(config && config.freeDeliveryFrom > 0 && subtotal >= config.freeDeliveryFrom);
  const deliveryFee = !config || deliveryType === 'recoger' || freeDelivery || subtotal === 0 ? 0 : config.deliveryFee;
  const total = subtotal + deliveryFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || items.length === 0) return;
    setCheckoutError(null);
    if (!config.whatsappNumber) {
      setCheckoutError('Esta tienda todavía no está recibiendo pedidos.');
      return;
    }
    setSending(true);
    try {
      const res = await sendOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        source: 'Tienda Online',
        deliveryType,
        address: deliveryType === 'domicilio' ? address.trim() : undefined,
        notes: notes.trim(),
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      });
      const { url } = buildWhatsAppOrderUrl({
        whatsappNumber: config.whatsappNumber,
        businessName: config.businessName,
        orderCode: res.order.code,
        customerName: customerName.trim(),
        deliveryType,
        address: address.trim(),
        pickupAddress: config.pickupAddress,
        notes: notes.trim(),
        items: items.map((i) => ({
          name: i.product.name,
          presentation: i.product.presentation,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        subtotal,
        deliveryFee,
        total: res.order.total,
      });
      setData({ config, products: res.products });
      setCart({});
      setNotes('');
      setCartOpen(false);
      setConfirmed({ code: res.order.code, total: res.order.total, url });
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'No se pudo enviar el pedido.');
      load();
    } finally {
      setSending(false);
    }
  };

  if (!config) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        {loadError ? (
          <>
            <p className="font-bold text-stone-700">{loadError}</p>
            <button type="button" onClick={load} className="btn btn-primary">Reintentar</button>
          </>
        ) : (
          <>
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-700" />
            <p className="font-bold text-stone-600">Abriendo la tienda...</p>
          </>
        )}
      </div>
    );
  }

  const waLink = config.whatsappNumber
    ? `https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(`Hola ${config.businessName}, quiero hacer una consulta.`)}`
    : '';

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-coal-900 pt-safe text-white">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Logo config={config} />
            <p className="min-w-0 font-display text-base font-extrabold leading-tight break-words sm:text-lg">{config.businessName}</p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10"
            aria-label={`Ver mi carrito, ${totalItems} productos`}
          >
            <ShoppingBag className="h-6 w-6" />
            {totalItems > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-mustard px-1 text-xs font-extrabold text-coal-900">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      <section className="ember rounded-b-[2rem]">
        <div className="mx-auto max-w-6xl px-5 pb-8 pt-5 sm:px-6 sm:pb-12 sm:pt-10">
          <div className="flex items-start gap-4 sm:items-center">
            <Logo config={config} className="h-20 w-20 ring-4 ring-white/15 sm:h-28 sm:w-28" />
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold leading-tight break-words sm:text-4xl">{config.businessName}</h1>
              {config.storeSlogan && <p className="mt-1.5 text-base text-stone-200 sm:text-lg">{config.storeSlogan}</p>}
            </div>
          </div>

          <ul className="mt-5 grid gap-2 text-sm font-bold sm:grid-cols-3">
            {config.freeDeliveryFrom > 0 && (
              <li className="flex items-center gap-2.5 rounded-2xl bg-mustard px-3.5 py-3 text-coal-900">
                <Truck className="h-5 w-5 shrink-0" /> Domicilio gratis desde {formatCOP(config.freeDeliveryFrom)}
              </li>
            )}
            {config.pickupAddress && (
              <li>
                <a href={mapsUrl(config.pickupAddress)} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-2xl bg-white/12 px-3.5 py-3">
                  <MapPin className="h-5 w-5 shrink-0 text-mustard" /> <span className="min-w-0 break-words">{config.pickupAddress}</span>
                </a>
              </li>
            )}
            {waLink && (
              <li>
                <a href={waLink} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-2xl bg-white/12 px-3.5 py-3">
                  <MessageCircle className="h-5 w-5 shrink-0 text-mustard" /> Escríbenos: {prettyPhone(config.whatsappNumber)}
                </a>
              </li>
            )}
          </ul>
        </div>
      </section>

      <main className={`mx-auto w-full max-w-6xl flex-1 space-y-4 px-3 pt-5 sm:px-6 ${totalItems > 0 ? 'pb-28' : 'pb-10'}`}>
        <div className="space-y-3 sm:flex sm:flex-row-reverse sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="¿Qué estás buscando?"
              aria-label="Buscar productos"
              className="input bg-white pl-12 shadow-card"
            />
          </div>
          {categories.length > 2 && (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={category === cat}
                  className={`min-h-11 rounded-full px-4 text-sm font-bold ${
                    category === cat ? 'bg-coal-900 text-white' : 'bg-white text-stone-700 shadow-card ring-1 ring-stone-900/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <h2 className="pt-1 text-xl font-extrabold">Nuestros productos</h2>

        {visible.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-stone-300" />
            <p className="mt-3 font-bold text-stone-800">
              {products.length === 0 ? 'Pronto tendremos productos disponibles.' : 'No encontramos ese producto.'}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 lg:gap-5">
            {visible.map((product) => {
              const price = getEffectivePrice(product);
              const quantity = cart[product.id] || 0;
              return (
                <li key={product.id} className="card flex min-w-0 flex-col overflow-hidden">
                  <div className="relative aspect-square bg-stone-200 sm:aspect-[4/3]">
                    <ProductPhoto image={product.image} alt={product.name} />
                    {product.isOffer && (
                      <span className="absolute left-2 top-2 inline-flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-full bg-mustard px-2 py-1 text-xs font-extrabold text-coal-900 shadow sm:left-3 sm:top-3 sm:px-3 sm:text-sm">
                        <Tag className="h-3.5 w-3.5 shrink-0" /> {product.offerLabel || 'Oferta'}
                      </span>
                    )}
                    {product.stock <= 5 && (
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-coal-900/85 px-2 py-1 text-xs font-bold text-white">
                        <Clock className="h-3.5 w-3.5" /> ¡Quedan {product.stock}!
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2.5 p-2.5 sm:gap-3 sm:p-4">
                    <div>
                      <h3 className="text-[15px] font-extrabold leading-tight break-words sm:text-lg">{product.name}</h3>
                      <p className="mt-1 text-xs font-semibold leading-snug text-stone-600 sm:text-sm">{product.presentation}</p>
                      {product.shortDesc && <p className="mt-1 text-xs leading-snug text-stone-500 sm:text-sm">{product.shortDesc}</p>}
                    </div>
                    <div className="mt-auto space-y-2">
                      <p className="flex flex-col sm:flex-row sm:items-baseline sm:gap-x-2">
                        {/* El precio anterior va encima en celular para que ambos se lean completos */}
                        <span className="money order-2 text-xl text-brand-700 sm:order-none sm:text-2xl">{formatCOP(price)}</span>
                        {price < product.price && <span className="text-xs text-stone-400 line-through sm:text-sm">{formatCOP(product.price)}</span>}
                      </p>
                      {quantity === 0 ? (
                        <button type="button" onClick={() => changeQty(product, 1)} className="btn btn-primary w-full gap-1.5 px-2">
                          <Plus className="h-5 w-5 shrink-0" /> Agregar
                        </button>
                      ) : (
                        <QtyStepper name={product.name} quantity={quantity} max={maxFor(product)} onChange={(d) => changeQty(product, d)} />
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <footer className={`rounded-t-[2rem] bg-coal-900 text-stone-200 ${totalItems > 0 ? 'pb-24' : ''}`}>
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-8 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <Logo config={config} className="h-14 w-14" />
            <div className="min-w-0">
              <p className="font-display text-lg font-extrabold text-white break-words">{config.businessName}</p>
              {config.storeSlogan && <p className="text-sm">{config.storeSlogan}</p>}
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-extrabold text-mustard">Contáctanos</p>
            {waLink && (
              <>
                <a href={waLink} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5">
                  <MessageCircle className="h-5 w-5 shrink-0" /> WhatsApp {prettyPhone(config.whatsappNumber)}
                </a>
                <a href={`tel:+${config.whatsappNumber}`} className="flex min-h-11 items-center gap-2.5">
                  <Phone className="h-5 w-5 shrink-0" /> Llamar
                </a>
              </>
            )}
            {config.pickupAddress && (
              <a href={mapsUrl(config.pickupAddress)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5">
                <MapPin className="h-5 w-5 shrink-0" /> <span className="min-w-0 break-words">{config.pickupAddress}</span>
              </a>
            )}
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-extrabold text-mustard">Entregas</p>
            <p className="flex items-start gap-2.5">
              <Truck className="h-5 w-5 shrink-0" />
              <span>
                {config.deliveryFee > 0 ? `Domicilio: ${formatCOP(config.deliveryFee)}` : 'Domicilio sin costo'}
                {config.deliveryFee > 0 && config.freeDeliveryFrom > 0 && `. Gratis desde ${formatCOP(config.freeDeliveryFrom)}`}
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <Store className="h-5 w-5 shrink-0" /> También puedes recoger tu pedido.
            </p>
          </div>
        </div>
        <p className="border-t border-white/10 px-6 py-4 text-center text-xs text-stone-400">
          © {new Date().getFullYear()} {config.businessName}
        </p>
      </footer>

      {totalItems > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl px-3">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-[1.75rem] bg-brand-700 px-4 py-3 text-white shadow-float"
          >
            <span className="flex items-center gap-3 font-extrabold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-brand-800">{totalItems}</span>
              Ver mi pedido
            </span>
            <span className="money text-lg">{formatCOP(subtotal)}</span>
          </button>
        </div>
      )}

      {/* Carrito: panel lateral que deja ver la tienda detrás */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Mi carrito">
          <div className="absolute inset-0 bg-coal-900/35 backdrop-blur-[3px] animate-backdrop" onClick={() => setCartOpen(false)} />
          <div className="relative z-10 flex h-full w-[87%] max-w-md flex-col rounded-l-[1.75rem] bg-cream shadow-2xl animate-drawer">
            <div className="flex items-center justify-between gap-3 rounded-tl-[1.75rem] bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div>
                <h2 className="text-xl font-extrabold">Mi pedido</h2>
                <p className="text-sm text-stone-500">{totalItems} {totalItems === 1 ? 'paquete' : 'paquetes'}</p>
              </div>
              <button type="button" onClick={() => setCartOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100" aria-label="Cerrar carrito">
                <X className="h-6 w-6" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                <ShoppingBag className="h-14 w-14 text-stone-300" />
                <p className="font-bold">Tu carrito está vacío</p>
                <button type="button" onClick={() => setCartOpen(false)} className="btn btn-primary">Ver productos</button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="scroll-area min-h-0 flex-1 space-y-4 p-3 pb-safe">
                <ul className="space-y-2.5">
                  {items.map(({ product, quantity, unitPrice, lineTotal }) => (
                    <li key={product.id} className="card space-y-2.5 p-3">
                      <div className="flex gap-3">
                        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                          <ProductPhoto image={product.image} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-extrabold leading-tight break-words">{product.name}</p>
                          <p className="text-xs text-stone-500">{formatCOP(unitPrice)} c/u</p>
                          <p className="money text-base">{formatCOP(lineTotal)}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <QtyStepper name={product.name} quantity={quantity} max={maxFor(product)} onChange={(d) => changeQty(product, d)} />
                        <button
                          type="button"
                          onClick={() => changeQty(product, -quantity)}
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                          aria-label={`Quitar ${product.name}`}
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <fieldset className="card space-y-3 p-3">
                  <legend className="sr-only">¿Cómo quieres recibirlo?</legend>
                  <p className="text-sm font-extrabold">¿Cómo quieres recibirlo?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'domicilio', label: 'A domicilio', icon: Truck },
                        { id: 'recoger', label: 'Lo recojo', icon: Store },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDeliveryType(id)}
                        aria-pressed={deliveryType === id}
                        className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-sm font-extrabold ${
                          deliveryType === id ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-stone-200 text-stone-600'
                        }`}
                      >
                        <Icon className="h-6 w-6" />
                        {label}
                      </button>
                    ))}
                  </div>
                  {deliveryType === 'recoger' && config.pickupAddress && (
                    <p className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                      <MapPin className="h-5 w-5 shrink-0" />
                      <span className="min-w-0 break-words">Recoges en: <strong>{config.pickupAddress}</strong></span>
                    </p>
                  )}
                </fieldset>

                <div className="card space-y-3 p-3">
                  <label className="block">
                    <span className="field-label">Tu nombre *</span>
                    <input required maxLength={120} autoComplete="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">Tu celular</span>
                    <input type="tel" maxLength={40} autoComplete="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="input" />
                  </label>
                  {deliveryType === 'domicilio' && (
                    <label className="block">
                      <span className="field-label">Dirección de entrega *</span>
                      <input required maxLength={200} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle, número y barrio" className="input" />
                    </label>
                  )}
                  <label className="block">
                    <span className="field-label">Nota (opcional)</span>
                    <input maxLength={250} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
                  </label>
                </div>

                <dl className="card space-y-1.5 p-3 text-sm">
                  <div className="flex justify-between gap-2"><dt>Productos</dt><dd className="font-bold">{formatCOP(subtotal)}</dd></div>
                  <div className="flex justify-between gap-2">
                    <dt>{deliveryType === 'domicilio' ? 'Domicilio' : 'Recoges tú'}</dt>
                    <dd className="font-bold text-emerald-700">{deliveryFee === 0 ? 'Gratis' : formatCOP(deliveryFee)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-t border-stone-200 pt-2">
                    <dt className="text-base font-extrabold">Total</dt>
                    <dd className="money text-2xl text-brand-700">{formatCOP(total)}</dd>
                  </div>
                </dl>

                {checkoutError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{checkoutError}</p>}

                <button type="submit" disabled={sending} className="btn w-full bg-emerald-700 whitespace-normal text-white">
                  <MessageCircle className="h-5 w-5 shrink-0" />
                  {sending ? 'Enviando...' : 'Pedir por WhatsApp'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {confirmed && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-coal-900/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Pedido registrado">
          <div className="w-full max-w-md space-y-4 rounded-t-[2rem] bg-white p-6 pb-safe text-center animate-sheet sm:rounded-3xl">
            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600" />
            <div>
              <h2 className="text-2xl font-extrabold">¡Pedido #{confirmed.code} listo!</h2>
              <p className="mt-1 text-stone-600">
                Total: <strong>{formatCOP(confirmed.total)}</strong>. Ahora toca el botón verde y envía el mensaje para confirmarlo.
              </p>
            </div>
            {/* Enlace tocado por la persona: los celulares bloquean las ventanas que se abren solas */}
            <a href={confirmed.url} target="_blank" rel="noreferrer" className="btn w-full bg-emerald-700 text-white">
              <MessageCircle className="h-5 w-5" /> Enviar por WhatsApp
            </a>
            <button type="button" onClick={() => setConfirmed(null)} className="btn btn-outline w-full">Seguir mirando</button>
          </div>
        </div>
      )}
    </div>
  );
};
