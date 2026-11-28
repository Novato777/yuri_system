import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Flame,
  Link2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { DeliveryType, Product } from '../types';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppOrderUrl, formatCOP, getEffectivePrice } from '../utils/calculations';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Modal } from '../components/ui/Modal';

interface StorefrontPageProps {
  onBackToAdmin: () => void;
}

interface CartEntry {
  productId: string;
  quantity: number;
}

export const StorefrontPage: React.FC<StorefrontPageProps> = ({ onBackToAdmin }) => {
  const { config, products, createOrder } = useStore();

  const [category, setCategory] = useState<'Todos' | 'Ofertas' | Product['category']>('Todos');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Checkout state inside Cart Drawer
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('domicilio');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Post-order confirmation preview (shows exact WhatsApp message + direct button)
  const [confirmedOrder, setConfirmedOrder] = useState<{
    code: string;
    whatsappUrl: string;
    message: string;
    total: number;
  } | null>(null);

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.showInStore || p.stock <= 0) return false;
      if (category === 'Ofertas' && !p.isOffer) return false;
      if (category !== 'Todos' && category !== 'Ofertas' && p.category !== category) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [products, category, search]);

  const getCartQty = (productId: string) =>
    cart.find((c) => c.productId === productId)?.quantity || 0;

  const updateCart = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (!existing) {
        if (delta <= 0) return prev;
        return [...prev, { productId, quantity: Math.min(product.stock, delta) }];
      }
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) return prev.filter((c) => c.productId !== productId);
      return prev.map((c) =>
        c.productId === productId ? { ...c, quantity: Math.min(product.stock, nextQty) } : c
      );
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  };

  const cartDetails = useMemo(() => {
    const items = cart
      .map((entry) => {
        const product = products.find((p) => p.id === entry.productId);
        if (!product) return null;
        const unitPrice = getEffectivePrice(product);
        return {
          product,
          quantity: entry.quantity,
          unitPrice,
          lineTotal: unitPrice * entry.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const totalItems = items.reduce((a, i) => a + i.quantity, 0);
    const subtotal = items.reduce((a, i) => a + i.lineTotal, 0);
    const deliveryFee =
      deliveryType === 'domicilio'
        ? subtotal >= config.freeDeliveryFrom || subtotal === 0
          ? 0
          : config.deliveryFee
        : 0;
    const total = subtotal + deliveryFee;

    return { items, totalItems, subtotal, deliveryFee, total };
  }, [cart, products, deliveryType, config]);

  const handleCopyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}#tienda`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const handleCheckoutWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartDetails.items.length === 0) return;
    if (!customerName.trim()) return;
    if (deliveryType === 'domicilio' && !address.trim()) return;

    setCheckoutError(null);
    setSubmittingOrder(true);
    try {
      // 1. Register order in real SQLite backend automatically so Yuri sees it in Pedidos!
      const created = await createOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        source: 'Tienda Online',
        deliveryType,
        address: deliveryType === 'domicilio' ? address.trim() : undefined,
        notes: notes.trim(),
        items: cartDetails.items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        deliveryFee: cartDetails.deliveryFee,
        paid: false,
      });

      // 2. Build WhatsApp prewritten message URL
      const { url, message } = buildWhatsAppOrderUrl({
        whatsappNumber: config.whatsappNumber,
        businessName: config.businessName,
        orderCode: created.code,
        customerName: customerName.trim(),
        deliveryType,
        address: address.trim(),
        pickupAddress: config.pickupAddress,
        notes: notes.trim(),
        items: cartDetails.items.map((i) => ({
          name: i.product.name,
          presentation: i.product.presentation,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        subtotal: cartDetails.subtotal,
        deliveryFee: cartDetails.deliveryFee,
        total: cartDetails.total,
      });

      // 3. Clear cart, close drawer, open confirmation & launch WhatsApp
      setCart([]);
      setCartOpen(false);
      setConfirmedOrder({
        code: created.code,
        whatsappUrl: url,
        message,
        total: created.total,
      });

      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'No se pudo registrar el pedido.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream text-stone-900 pb-24">
      {/* Top Store Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-stone-900/95 text-white backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-stone-200 hover:bg-white/20 transition-colors"
              title="Volver al Panel Administrativo"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Panel Admin</span>
            </button>
            <div className="h-6 w-px bg-white/15 hidden sm:block" />
            <div className="truncate">
              <p className="font-display text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                {config.businessName}
              </p>
              <p className="text-[11px] text-brand-300 hidden xs:block">Tienda Oficial · Pedidos Directos</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? '¡Enlace copiado!' : 'Copiar enlace'}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-xl bg-brand-700 px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-brand-700/30 hover:bg-brand-800 transition-all"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Carrito</span>
              {cartDetails.totalItems > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-extrabold text-brand-700">
                  {cartDetails.totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Store Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-stone-900 to-brand-900 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-56 w-56 rounded-full bg-brand-700/15 blur-3xl" />
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-700/25 px-3 py-1 text-xs font-bold text-brand-300 ring-1 ring-brand-400/30">
                <Flame className="h-3.5 w-3.5" />
                Directo de Fábrica · Calidad Garantizada
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Carnes de Hamburguesa Artesanales para tu Negocio o Parrilla
              </h1>
              <p className="text-sm sm:text-base text-stone-300">{config.storeSlogan}</p>
              <div className="flex flex-wrap gap-3 pt-2 text-xs font-semibold text-stone-200">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5">
                  <Truck className="h-4 w-4 text-brand-400" />
                  Domicilio gratis desde {formatCOP(config.freeDeliveryFrom)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Empaque al vacío · Cadena de frío
                </span>
              </div>
            </div>

            <div className="hidden md:block">
              <div className="rounded-2xl bg-white/[0.06] p-5 backdrop-blur-xs ring-1 ring-white/15 w-72 space-y-3">
                <BrandLogo light />
                <p className="text-xs text-stone-300 leading-relaxed">
                  Elige tus paquetes, confirma si es a domicilio o recogida en punto, y envía tu pedido listo por WhatsApp en 1 clic.
                </p>
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Stock sincronizado en vivo
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Filters + Search */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(['Todos', 'Ofertas', 'Res', 'Premium Angus', 'Pollo', 'Especiales'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  category === cat
                    ? 'bg-stone-800 text-white shadow-sm'
                    : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'
                }`}
              >
                {cat === 'Ofertas' ? '🔥 Ofertas' : cat}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar carne..."
              className="input pl-9"
            />
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => {
            const effectivePrice = getEffectivePrice(product);
            const hasDiscount = effectivePrice < product.price;
            const qtyInCart = getCartQty(product.id);

            return (
              <div
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/80 hover:shadow-xl hover:ring-brand-200 transition-all duration-200"
              >
                <div className="relative h-44 sm:h-52 overflow-hidden bg-stone-800">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 via-transparent to-transparent" />
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    {product.isOffer && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1 text-xs font-extrabold text-white shadow-md">
                        <Tag className="h-3 w-3" />
                        {product.offerLabel || 'Oferta'}
                      </span>
                    )}
                    <span className="rounded-lg bg-stone-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      {product.category}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                    <span className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-stone-900 backdrop-blur-xs">
                      {product.presentation}
                    </span>
                    <span className="rounded-lg bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold text-white">
                      {product.stock} disp.
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5 space-y-3">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-stone-900">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-stone-500 leading-relaxed">{product.shortDesc}</p>
                  </div>

                  <div className="mt-auto pt-2 flex items-end justify-between gap-3 border-t border-stone-100">
                    <div>
                      {hasDiscount && (
                        <p className="text-xs font-semibold text-stone-400 line-through">
                          {formatCOP(product.price)}
                        </p>
                      )}
                      <p className="font-display text-xl font-extrabold text-stone-900">
                        {formatCOP(effectivePrice)}
                      </p>
                    </div>

                    {qtyInCart === 0 ? (
                      <button
                        type="button"
                        onClick={() => updateCart(product.id, 1)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-brand-700/25 hover:bg-brand-800 active:scale-95 transition-all"
                      >
                        <Plus className="h-4 w-4" />
                        Agregar
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-stone-800 p-1 text-white">
                        <button
                          type="button"
                          onClick={() => updateCart(product.id, -1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
                          aria-label="Quitar uno"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[24px] text-center text-sm font-extrabold">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCart(product.id, 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 hover:bg-brand-600"
                          aria-label="Sumar uno"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Bottom Cart Bar (Always visible when items > 0) */}
      {cartDetails.totalItems > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-4 z-30 mx-auto max-w-xl px-4 animate-fade-in">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-stone-900 px-5 py-3.5 text-white shadow-2xl shadow-stone-900/40 ring-1 ring-white/15 hover:bg-stone-800 transition-all"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 font-display text-sm font-extrabold">
                {cartDetails.totalItems}
              </span>
              <div className="text-left">
                <p className="text-xs font-bold text-white">Ver Carrito y Pedir</p>
                <p className="text-[11px] text-brand-300">Confirmar por WhatsApp</p>
              </div>
            </div>
            <span className="font-display text-lg font-extrabold text-emerald-400">
              {formatCOP(cartDetails.subtotal)}
            </span>
          </button>
        </div>
      )}

      {/* SLIDE-OVER SHOPPING CART & WHATSAPP CHECKOUT DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs"
            onClick={() => setCartOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-fade-in">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <ShoppingCart className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-stone-900">Tu Carrito</h3>
                  <p className="text-[11px] text-stone-500">{cartDetails.totalItems} paquetes seleccionados</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cartDetails.items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <ShoppingCart className="h-12 w-12 text-stone-300" />
                <p className="mt-3 font-display text-base font-bold text-stone-900">
                  Tu carrito está vacío
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Agrega los paquetes de carne que necesitas para hacer tu pedido.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCheckoutWhatsApp} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                  {/* Items Summary */}
                  <div className="space-y-2.5">
                    {cartDetails.items.map(({ product, quantity, unitPrice, lineTotal }) => (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 rounded-xl border border-stone-200/80 p-3"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-stone-900">{product.name}</p>
                          <p className="text-[11px] text-stone-500">{formatCOP(unitPrice)} c/u</p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateCart(product.id, -1)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-700"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="text-xs font-extrabold">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCart(product.id, 1)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-stone-900">{formatCOP(lineTotal)}</p>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            className="mt-1 rounded-lg p-1.5 text-stone-300 hover:bg-rose-50 hover:text-rose-500" aria-label="Quitar del carrito"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Mode Question (MANDATORY REQUIREMENT) */}
                  <div className="space-y-2">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
                      ¿Cómo deseas recibir tu pedido?
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setDeliveryType('domicilio')}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3.5 text-center transition-all ${
                          deliveryType === 'domicilio'
                            ? 'border-brand-700 bg-brand-50/70 text-brand-700'
                            : 'border-stone-200 text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <Truck className="h-6 w-6" />
                        <span className="text-xs font-extrabold">A Domicilio</span>
                        <span className="text-[11px] opacity-80">
                          {cartDetails.subtotal >= config.freeDeliveryFrom
                            ? '¡Envío GRATIS!'
                            : formatCOP(config.deliveryFee)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryType('recoger')}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3.5 text-center transition-all ${
                          deliveryType === 'recoger'
                            ? 'border-brand-700 bg-brand-50/70 text-brand-700'
                            : 'border-stone-200 text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <Store className="h-6 w-6" />
                        <span className="text-xs font-extrabold">Recoger en Punto</span>
                        <span className="text-[11px] opacity-80">Sin costo de envío</span>
                      </button>
                    </div>

                    {deliveryType === 'recoger' && (
                      <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 ring-1 ring-emerald-200">
                        <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Dirección del punto de fábrica:</p>
                          <p>{config.pickupAddress}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Customer Info */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-bold text-stone-700">Tu Nombre o Restaurante *</label>
                      <input
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ej: Restaurante El Mesón / Juan Pérez"
                        className="input mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700">Tu WhatsApp / Teléfono</label>
                      <input
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ej: 310 555 1234"
                        className="input mt-1"
                      />
                    </div>
                    {deliveryType === 'domicilio' && (
                      <div>
                        <label className="text-xs font-bold text-stone-700">Dirección de Domicilio *</label>
                        <input
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Calle, número, barrio o punto de referencia"
                          className="input mt-1"
                        />
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-bold text-stone-700">Notas adicionales (opcional)</label>
                      <input
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ej: Entregar en la mañana, pagar por Nequi"
                        className="input mt-1"
                      />
                    </div>
                  </div>
                </div>

                {/* Totals + WhatsApp Submit Footer */}
                <div className="border-t border-stone-200 bg-stone-50 px-5 py-4 space-y-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal ({cartDetails.totalItems} paq)</span>
                      <span className="font-semibold">{formatCOP(cartDetails.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>{deliveryType === 'domicilio' ? 'Domicilio' : 'Recoger en punto'}</span>
                      <span className="font-semibold text-emerald-600">
                        {cartDetails.deliveryFee === 0 ? 'GRATIS' : formatCOP(cartDetails.deliveryFee)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 text-base font-extrabold text-stone-900 border-t border-stone-200">
                      <span>Total a Pagar</span>
                      <span className="font-display text-lg text-brand-700">
                        {formatCOP(cartDetails.total)}
                      </span>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                      {checkoutError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 hover:bg-[#15803D] active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    <MessageCircle className="h-5 w-5" />
                    {submittingOrder ? 'Registrando pedido...' : 'Comprar y Enviar por WhatsApp'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL WITH PREWRITTEN WHATSAPP PREVIEW */}
      <Modal
        open={Boolean(confirmedOrder)}
        onClose={() => setConfirmedOrder(null)}
        title={`¡Pedido ${confirmedOrder?.code || ''} Registrado!`}
        subtitle="Tu pedido ya aparece en el Módulo de Pedidos y está listo para enviar por WhatsApp"
      >
        {confirmedOrder && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3.5 text-emerald-800 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
              <div className="text-xs">
                <p className="font-bold">Total confirmado: {formatCOP(confirmedOrder.total)}</p>
                <p>Se ha preparado el mensaje automático con el detalle completo de tus productos.</p>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold text-stone-600">Vista previa del mensaje para WhatsApp:</p>
              <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-stone-900 p-4 font-sans text-xs text-stone-200 leading-relaxed">
                {confirmedOrder.message}
              </pre>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600"
              >
                Seguir comprando
              </button>
              <a
                href={confirmedOrder.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#15803D]"
              >
                <MessageCircle className="h-4 w-4" />
                Abrir WhatsApp Ahora
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
