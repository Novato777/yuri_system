import React, { useEffect, useState } from 'react';
import type { QuickAction } from '../App';
import {
  AlertCircle,
  Boxes,
  Calculator,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Minus,
  Package,
  Pencil,
  Plus,
  Tag,
  X,
} from 'lucide-react';
import { Product, RecipeItem } from '../types';
import { useStore } from '../context/StoreContext';
import { calculateProductCost, formatCOP, formatPercent } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { EmptyState, Field, SearchInput, SegmentedControl } from '../components/ui/Controls';
import { FormError, MoneyInput, useSaver } from '../components/ui/Inputs';
import { IngredientsTab } from './inventory/IngredientsTab';
import { StockModal } from './inventory/StockModal';

const marginTone = (m: number) =>
  m >= 25
    ? { text: 'text-emerald-600', bar: 'bg-emerald-500' }
    : m >= 15
    ? { text: 'text-amber-600', bar: 'bg-amber-500' }
    : { text: 'text-rose-600', bar: 'bg-rose-500' };

interface InventoryPageProps {
  action?: QuickAction | null;
  onActionHandled?: () => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({ action, onActionHandled }) => {
  const { products, ingredients, addProduct, updateProduct, adjustProductStock } = useStore();
  const saver = useSaver();
  const [stockMove, setStockMove] = useState<{ id: string; mode: 'add' | 'remove' } | null>(null);

  const [activeTab, setActiveTab] = useState<'products' | 'ingredients'>('products');
  const [search, setSearch] = useState('');

  // Modals
  const [costDetailProduct, setCostDetailProduct] = useState<Product | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);

  // Product Form State
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategory, setPCategory] = useState<Product['category']>('Res');
  const [pPresentation, setPPresentation] = useState('Paquete x10 und (1.5 kg)');
  const [pUnits, setPUnits] = useState(10);
  const [pStock, setPStock] = useState(20);
  const [pMinStock, setPMinStock] = useState(15);
  const [pPrice, setPPrice] = useState(45000);
  const [pIsOffer, setPIsOffer] = useState(false);
  const [pOfferPrice, setPOfferPrice] = useState(42000);
  const [pOfferLabel, setPOfferLabel] = useState('Oferta');
  const [pShowStore, setPShowStore] = useState(true);
  const [pExtraCost, setPExtraCost] = useState(2200);
  const [pImage, setPImage] = useState('/images/carne-clasica.jpg');
  const [pRecipe, setPRecipe] = useState<RecipeItem[]>([]);

  useEffect(() => {
    if (action === 'buy-ingredient') {
      setActiveTab('ingredients');
      onActionHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPDesc('Carne artesanal seleccionada, lista para plancha o parrilla.');
    setPCategory('Res');
    setPPresentation('Paquete x10 und (1.5 kg)');
    setPUnits(10);
    setPStock(25);
    setPMinStock(15);
    setPPrice(46000);
    setPIsOffer(false);
    setPOfferPrice(42000);
    setPOfferLabel('Oferta');
    setPShowStore(true);
    setPExtraCost(2200);
    setPImage('/images/carne-clasica.jpg');
    saver.clearError();
    setPRecipe(ingredients.length > 0 ? [{ ingredientId: ingredients[0].id, quantity: 1.4 }] : []);
    setShowProductModal(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPDesc(prod.shortDesc);
    setPCategory(prod.category);
    setPPresentation(prod.presentation);
    setPUnits(prod.unitsPerPack);
    setPStock(prod.stock);
    setPMinStock(prod.minStock);
    setPPrice(prod.price);
    setPIsOffer(prod.isOffer);
    setPOfferPrice(prod.offerPrice || Math.round(prod.price * 0.9));
    setPOfferLabel(prod.offerLabel || 'Oferta');
    setPShowStore(prod.showInStore);
    setPExtraCost(prod.extraProductionCost);
    setPImage(prod.image);
    setPRecipe([...prod.recipe]);
    saver.clearError();
    setShowProductModal(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const payload: Omit<Product, 'id'> = {
      name: pName.trim(),
      shortDesc: pDesc.trim(),
      category: pCategory,
      presentation: pPresentation.trim(),
      unitsPerPack: Number(pUnits) || 10,
      stock: Number(pStock) || 0,
      minStock: Number(pMinStock) || 10,
      price: Number(pPrice) || 0,
      isOffer: pIsOffer,
      offerPrice: pIsOffer ? Number(pOfferPrice) : undefined,
      offerLabel: pIsOffer ? pOfferLabel.trim() || 'Oferta' : undefined,
      showInStore: pShowStore,
      image: pImage,
      extraProductionCost: Number(pExtraCost) || 0,
      recipe: pRecipe.filter((r) => r.quantity > 0),
    };
    void saver.run(
      () => (editingProduct ? updateProduct(editingProduct.id, payload) : addProduct(payload)),
      () => setShowProductModal(false)
    );
  };

  const q = search.toLowerCase();
  const filteredProducts = products.filter(
    (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
  );
  const lowCount =
    products.filter((p) => p.stock <= p.minStock).length + ingredients.filter((i) => i.stock <= i.minStock).length;

  // Live preview of recipe cost inside product modal
  const liveModalCost =
    pRecipe.reduce((acc, r) => {
      const ing = ingredients.find((i) => i.id === r.ingredientId);
      return acc + (ing ? ing.unitCost * r.quantity : 0);
    }, 0) + (Number(pExtraCost) || 0);
  const liveModalPrice = pIsOffer && pOfferPrice > 0 ? pOfferPrice : pPrice;
  const liveModalProfit = liveModalPrice - liveModalCost;
  const liveModalMargin = liveModalPrice > 0 ? (liveModalProfit / liveModalPrice) * 100 : 0;

  const isProducts = activeTab === 'products';
  const moveProduct = stockMove ? products.find((p) => p.id === stockMove.id) : undefined;
  const detail = products.find((p) => p.id === detailId);
  const detailCost = detail ? calculateProductCost(detail, ingredients) : null;

  return (
    <div className="space-y-5">
      {lowCount > 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertCircle className="h-8 w-8 shrink-0 text-amber-600" />
          <p className="text-base text-amber-900">
            Tienes <strong className="font-black">{lowCount}</strong> {lowCount === 1 ? 'cosa' : 'cosas'} por acabarse. Están marcadas en rojo o naranja.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
          <p className="text-base font-bold text-emerald-800">Tienes suficiente de todo.</p>
        </div>
      )}

      <SegmentedControl
        size="md"
        fullWidth
        className="sm:max-w-sm"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { id: 'products', label: 'Lo que vendo', icon: Flame, count: products.length },
          { id: 'ingredients', label: 'Insumos', icon: Boxes, count: ingredients.length },
        ]}
      />

      {!isProducts && <IngredientsTab />}

      {isProducts && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Buscar producto..." className="min-w-0 flex-1 sm:max-w-xs" />
            <button type="button" onClick={openNewProduct} className="btn btn-primary shrink-0">
              <Plus className="h-5 w-5" />
              <span className="hidden xs:inline">Producto</span>
              <span className="sr-only xs:hidden">Nuevo producto</span>
            </button>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="card">
              <EmptyState icon={Package} title="No se encontraron productos" />
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const isLow = product.stock <= product.minStock;
                return (
                  <li key={product.id} className="flex min-w-0">
                    <button
                      type="button"
                      onClick={() => setDetailId(product.id)}
                      className="card flex w-full min-w-0 flex-col overflow-hidden text-left active:scale-[0.98]"
                      aria-label={`Ver ${product.name}`}
                    >
                      <span className="relative block aspect-[4/3] bg-coal-800">
                        <img src={product.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        {!product.showInStore && (
                          <span className="badge absolute right-2 top-2 bg-stone-800 text-white">
                            <EyeOff className="h-3.5 w-3.5" /> Oculto
                          </span>
                        )}
                      </span>
                      <span className="flex flex-1 flex-col gap-1.5 p-3">
                        <span className="block font-extrabold leading-tight break-words">{product.name}</span>
                        <span className="block text-sm font-bold text-stone-500">{formatCOP(calculateProductCost(product, ingredients).salePrice)}</span>
                        <span className={`mt-auto block rounded-xl px-2 py-1.5 ${isLow ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-900'}`}>
                          <span className="block text-xs font-bold">{isLow ? 'Quedan pocos' : 'Tengo'}</span>
                          <span className="money text-xl">{product.stock} paq</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Detalle del producto: se oculta mientras otra ventana está abierta */}
      <Modal
        open={Boolean(detail) && !stockMove && !costDetailProduct && !showProductModal}
        onClose={() => setDetailId(null)}
        title={detail?.name || ''}
        subtitle={detail?.presentation}
      >
        {detail && detailCost && (
          <div className="space-y-4">
            <div className="relative aspect-video overflow-hidden rounded-2xl bg-coal-800">
              <img src={detail.image} alt="" className="h-full w-full object-cover" />
              <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                <span className="badge bg-stone-900/80 text-white">{detail.category}</span>
                {detail.isOffer && (
                  <span className="badge bg-brand-700 text-white">
                    <Tag className="h-3 w-3" />
                    {detail.offerLabel || 'Oferta'}
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-stone-100 p-3 text-center">
              <p className="text-sm font-bold text-stone-500">Tengo</p>
              <p className={`money text-3xl ${detail.stock <= detail.minStock ? 'text-amber-700' : ''}`}>{detail.stock} paq</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setStockMove({ id: detail.id, mode: 'remove' })} className="btn bg-white px-2 ring-1 ring-stone-300">
                  <Minus className="h-5 w-5" /> Restar
                </button>
                <button type="button" onClick={() => setStockMove({ id: detail.id, mode: 'add' })} className="btn btn-primary px-2">
                  <Plus className="h-5 w-5" /> Sumar
                </button>
              </div>
            </div>

            <dl className="divide-y divide-stone-200 rounded-2xl ring-1 ring-stone-200">
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Te cuesta</dt>
                <dd className="font-extrabold">{formatCOP(detailCost.totalCost)}</dd>
              </div>
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Lo vendes</dt>
                <dd className="font-extrabold">{formatCOP(detailCost.salePrice)}</dd>
              </div>
              <div className="flex justify-between gap-2 px-3 py-2.5">
                <dt>Ganas por paquete</dt>
                <dd className={`font-extrabold ${marginTone(detailCost.marginPercent).text}`}>{formatCOP(detailCost.profit)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => saver.run(() => updateProduct(detail.id, { showInStore: !detail.showInStore }))}
              disabled={saver.saving}
              aria-pressed={detail.showInStore}
              className={`btn w-full whitespace-normal ${detail.showInStore ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300' : 'btn-dark'}`}
            >
              {detail.showInStore ? <Eye className="h-5 w-5 shrink-0" /> : <EyeOff className="h-5 w-5 shrink-0" />}
              {detail.showInStore ? 'Se ve en la tienda (tocar para ocultar)' : 'Oculto (tocar para mostrar)'}
            </button>
            <FormError message={saver.error} />

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setCostDetailProduct(detail)} className="btn btn-outline px-2">
                <Calculator className="h-5 w-5" /> Ver costo
              </button>
              <button type="button" onClick={() => openEditProduct(detail)} className="btn btn-soft px-2">
                <Pencil className="h-5 w-5" /> Editar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {stockMove && moveProduct && (
        <StockModal
          move={{ name: moveProduct.name, current: moveProduct.stock, unit: 'paquetes', mode: stockMove.mode }}
          onClose={() => setStockMove(null)}
          onConfirm={(q) => adjustProductStock(moveProduct.id, stockMove.mode === 'add' ? q : -q)}
        />
      )}

      {/* MODAL: PRODUCTION COST BREAKDOWN */}
      <Modal
        open={Boolean(costDetailProduct)}
        onClose={() => setCostDetailProduct(null)}
        title={costDetailProduct ? `Receta: ${costDetailProduct.name}` : ''}
        subtitle="Costo por paquete con el precio actual de los insumos"
      >
        {costDetailProduct &&
          (() => {
            const calc = calculateProductCost(costDetailProduct, ingredients);
            return (
              <div className="space-y-4">
                <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                  {calc.breakdown.map((b) => (
                    <div key={b.ingredient.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-stone-900">{b.ingredient.name}</p>
                        <p className="text-xs text-stone-500">
                          {b.quantity} {b.ingredient.unit} × {formatCOP(b.ingredient.unitCost)}
                        </p>
                      </div>
                      <p className="shrink-0 font-bold text-stone-900">{formatCOP(b.subtotal)}</p>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3 bg-stone-50 px-4 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-stone-700">Energía, frío y mano de obra</p>
                      <p className="text-xs text-stone-500">Costo indirecto por paquete</p>
                    </div>
                    <p className="shrink-0 font-bold text-stone-700">{formatCOP(costDetailProduct.extraProductionCost)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-brand-200 rounded-2xl bg-brand-50 py-4 text-center">
                  <div className="px-2">
                    <p className="text-xs text-stone-400">Costo</p>
                    <p className="mt-1 font-display text-sm font-extrabold sm:text-base">{formatCOP(calc.totalCost)}</p>
                  </div>
                  <div className="px-2">
                    <p className="text-xs text-stone-400">Precio</p>
                    <p className="mt-1 font-display text-sm font-extrabold text-brand-800 sm:text-base">{formatCOP(calc.salePrice)}</p>
                  </div>
                  <div className="px-2">
                    <p className="text-xs text-emerald-700">Ganancia ({formatPercent(calc.marginPercent)})</p>
                    <p className="mt-1 font-display text-sm font-extrabold text-emerald-700 sm:text-base">+{formatCOP(calc.profit)}</p>
                  </div>
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* MODAL: CREATE / EDIT PRODUCT */}
      <Modal
        open={showProductModal}
        onClose={() => setShowProductModal(false)}
        title={editingProduct ? 'Editar producto' : 'Nuevo producto'}
        subtitle="Precio, oferta en la tienda y receta de insumos"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveProduct} className="space-y-5">
          {/* 1. Basic info */}
          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-stone-400">1 · Información</legend>
            <Field label="Nombre del producto">
              <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Ej: Carne Clásica Res 150g" className="input" />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Categoría">
                <select value={pCategory} onChange={(e) => setPCategory(e.target.value as Product['category'])} className="input">
                  <option value="Res">Res</option>
                  <option value="Premium Angus">Premium Angus</option>
                  <option value="Pollo">Pollo</option>
                  <option value="Especiales">Especiales</option>
                </select>
              </Field>
              <Field label="Presentación">
                <input value={pPresentation} onChange={(e) => setPPresentation(e.target.value)} placeholder="Paquete x10 und (1.5 kg)" className="input" />
              </Field>
            </div>
            <Field label="Descripción corta" hint="Se muestra en la tienda online">
              <input value={pDesc} onChange={(e) => setPDesc(e.target.value)} className="input" />
            </Field>
            <Field label="Imagen">
              <select value={pImage} onChange={(e) => setPImage(e.target.value)} className="input">
                <option value="/images/carne-clasica.jpg">Carne clásica res</option>
                <option value="/images/carne-angus.jpg">Carne Angus gourmet</option>
                <option value="/images/carne-pollo.jpg">Carne pollo finas hierbas</option>
                <option value="/images/carne-bbq.jpg">Carne res & tocineta BBQ</option>
              </select>
            </Field>
          </fieldset>

          {/* 2. Price & stock */}
          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-extrabold uppercase tracking-wider text-stone-400">2 · Precio y stock</legend>
            <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
              <Field label="Precio (COP)">
                <MoneyInput required value={pPrice} onChange={setPPrice} />
              </Field>
              <Field label="Costo indirecto">
                <MoneyInput value={pExtraCost} onChange={setPExtraCost} />
              </Field>
              <Field label="Stock (paq)">
                <input type="number" inputMode="numeric" min={0} value={pStock} onChange={(e) => setPStock(Number(e.target.value))} className="input" />
              </Field>
              <Field label="Stock mínimo">
                <input type="number" inputMode="numeric" min={0} value={pMinStock} onChange={(e) => setPMinStock(Number(e.target.value))} className="input" />
              </Field>
            </div>

            <div className="space-y-3 rounded-xl bg-brand-50/70 p-3.5 ring-1 ring-brand-200/70">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-5">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-900">
                  <input type="checkbox" checked={pShowStore} onChange={(e) => setPShowStore(e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                  Visible en la tienda
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-900">
                  <input type="checkbox" checked={pIsOffer} onChange={(e) => setPIsOffer(e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                  Precio de oferta
                </label>
              </div>
              {pIsOffer && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Precio oferta">
                    <MoneyInput value={pOfferPrice} onChange={setPOfferPrice} />
                  </Field>
                  <Field label="Etiqueta">
                    <input value={pOfferLabel} onChange={(e) => setPOfferLabel(e.target.value)} placeholder="10% OFF" className="input" />
                  </Field>
                </div>
              )}
            </div>
          </fieldset>

          {/* 3. Recipe */}
          <fieldset className="space-y-2">
            <div className="flex items-center justify-between">
              <legend className="text-xs font-extrabold uppercase tracking-wider text-stone-400">3 · Insumos por paquete</legend>
              <button
                type="button"
                onClick={() => ingredients[0] && setPRecipe([...pRecipe, { ingredientId: ingredients[0].id, quantity: 0.5 }])}
                className="btn btn-sm btn-soft"
              >
                <Plus className="h-3.5 w-3.5" /> Agregar
              </button>
            </div>
            {pRecipe.length === 0 && <p className="rounded-xl bg-stone-50 p-3 text-center text-xs text-stone-500">Sin insumos asignados.</p>}
            {pRecipe.map((item, index) => {
              const selectedIng = ingredients.find((i) => i.id === item.ingredientId);
              return (
                <div key={index} className="flex flex-wrap items-center justify-end gap-2">
                  <select
                    value={item.ingredientId}
                    onChange={(e) => {
                      const copy = [...pRecipe];
                      copy[index] = { ...copy[index], ingredientId: e.target.value };
                      setPRecipe(copy);
                    }}
                    className="input w-full py-2 xs:w-auto xs:min-w-0 xs:flex-1"
                    aria-label="Insumo"
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({formatCOP(i.unitCost)}/{i.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.05"
                    min="0"
                    value={item.quantity}
                    onChange={(e) => {
                      const copy = [...pRecipe];
                      copy[index] = { ...copy[index], quantity: Number(e.target.value) };
                      setPRecipe(copy);
                    }}
                    className="input w-20 py-2 text-center font-bold"
                    aria-label="Cantidad"
                  />
                  <span className="w-7 text-xs text-stone-500">{selectedIng?.unit || ''}</span>
                  <button
                    type="button"
                    onClick={() => setPRecipe(pRecipe.filter((_, idx) => idx !== index))}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                    aria-label="Quitar insumo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </fieldset>

          {/* Live profit preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-50 px-4 py-3 text-base text-stone-800 ring-1 ring-brand-200">
            <span>
              Costo: <strong>{formatCOP(liveModalCost)}</strong>
            </span>
            <span>
              Ganancia:{' '}
              <strong className={liveModalProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                {formatCOP(liveModalProfit)} ({formatPercent(liveModalMargin)})
              </strong>
            </span>
          </div>

          <FormError message={saver.error} />

          <ModalActions onCancel={() => setShowProductModal(false)}>
            <button type="submit" disabled={saver.saving} className="btn btn-primary">
              Guardar producto
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
