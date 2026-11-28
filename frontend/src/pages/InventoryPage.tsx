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
  History,
  Minus,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Tag,
  X,
} from 'lucide-react';
import { Ingredient, PaymentMethod, Product, RecipeItem } from '../types';
import { useStore } from '../context/StoreContext';
import { calculateProductCost, formatCOP, formatPercent } from '../utils/calculations';
import { Modal, ModalActions } from '../components/ui/Modal';
import { Panel } from '../components/ui/Panel';
import { EmptyState, Field, SearchInput, SegmentedControl, StatTile } from '../components/ui/Controls';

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
  const {
    products,
    ingredients,
    addProduct,
    updateProduct,
    adjustProductStock,
    addIngredient,
    registerIngredientPurchase,
  } = useStore();

  const [activeTab, setActiveTab] = useState<'products' | 'ingredients'>('products');
  const [search, setSearch] = useState('');

  // Modals
  const [costDetailProduct, setCostDetailProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);

  const [purchaseTarget, setPurchaseTarget] = useState<Ingredient | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Ingredient | null>(null);
  const [showNewIngredientModal, setShowNewIngredientModal] = useState(false);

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

  // Purchase Ingredient Form
  const [buyQty, setBuyQty] = useState(25);
  const [buyUnitCost, setBuyUnitCost] = useState(0);
  const [buySupplier, setBuySupplier] = useState('');
  const [buyNotes, setBuyNotes] = useState('');
  const [buyRecordCash, setBuyRecordCash] = useState(true);
  const [buyPayment, setBuyPayment] = useState<PaymentMethod>('Transferencia');

  // New Ingredient Form
  const [iName, setIName] = useState('');
  const [iCategory, setICategory] = useState<Ingredient['category']>('Carne');
  const [iUnit, setIUnit] = useState<Ingredient['unit']>('kg');
  const [iStock, setIStock] = useState(20);
  const [iMinStock, setIMinStock] = useState(10);
  const [iUnitCost, setIUnitCost] = useState(18000);
  const [iSupplier, setISupplier] = useState('');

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
    if (editingProduct) {
      updateProduct(editingProduct.id, payload);
    } else {
      addProduct(payload);
    }
    setShowProductModal(false);
  };

  const openPurchaseModal = (ing: Ingredient) => {
    setPurchaseTarget(ing);
    setBuyQty(30);
    setBuyUnitCost(ing.unitCost);
    setBuySupplier(ing.supplier);
    setBuyNotes('');
    setBuyRecordCash(true);
    setBuyPayment('Transferencia');
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseTarget || buyQty <= 0 || buyUnitCost <= 0) return;
    registerIngredientPurchase({
      ingredientId: purchaseTarget.id,
      quantity: Number(buyQty),
      unitCost: Number(buyUnitCost),
      supplier: buySupplier.trim() || purchaseTarget.supplier,
      notes: buyNotes.trim(),
      recordInCash: buyRecordCash,
      paymentMethod: buyPayment,
    });
    setPurchaseTarget(null);
  };

  const handleCreateIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!iName.trim()) return;
    addIngredient({
      name: iName.trim(),
      category: iCategory,
      unit: iUnit,
      stock: Number(iStock) || 0,
      minStock: Number(iMinStock) || 5,
      unitCost: Number(iUnitCost) || 0,
      supplier: iSupplier.trim() || 'Proveedor General',
    });
    setIName('');
    setISupplier('');
    setShowNewIngredientModal(false);
  };

  const q = search.toLowerCase();
  const filteredProducts = products.filter(
    (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
  );
  const filteredIngredients = ingredients.filter(
    (i) => i.name.toLowerCase().includes(q) || i.supplier.toLowerCase().includes(q)
  );

  const totalInventoryValue = products.reduce((acc, p) => {
    const { totalCost } = calculateProductCost(p, ingredients);
    return acc + totalCost * p.stock;
  }, 0);
  const totalRawMaterialValue = ingredients.reduce((acc, i) => acc + i.stock * i.unitCost, 0);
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

      <Panel
        padded={false}
        scroll="lg"
        toolbar={
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedControl
              size="md"
              value={activeTab}
              onChange={(t) => {
                setActiveTab(t);
                setSearch('');
              }}
              options={[
                { id: 'products', label: 'Lo que vendo', icon: Flame, count: products.length },
                { id: 'ingredients', label: 'Insumos', icon: Boxes, count: ingredients.length },
              ]}
            />
            <div className="flex gap-2">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={isProducts ? 'Buscar producto...' : 'Buscar insumo o proveedor...'}
                className="min-w-0 flex-1 lg:w-64 lg:flex-none"
              />
              <button
                type="button"
                onClick={isProducts ? openNewProduct : () => setShowNewIngredientModal(true)}
                className="btn btn-primary shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden xs:inline">{isProducts ? 'Producto' : 'Insumo'}</span>
              </button>
            </div>
          </div>
        }
      >
        {/* TAB 1: PRODUCTS */}
        {isProducts &&
          (filteredProducts.length === 0 ? (
            <EmptyState icon={Package} title="No se encontraron productos" />
          ) : (
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const cost = calculateProductCost(product, ingredients);
                const isLow = product.stock <= product.minStock;
                const tone = marginTone(cost.marginPercent);
                return (
                  <article
                    key={product.id}
                    className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/80 transition-shadow hover:shadow-md"
                  >
                    <div className="relative h-28 w-full overflow-hidden bg-stone-800">
                      <img src={product.image} alt="" className="h-full w-full object-cover opacity-90" loading="lazy" />
                      <div className="absolute inset-0 bg-gradient-to-t from-stone-900/90 via-stone-900/30 to-transparent" />
                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        <span className="badge bg-stone-900/80 text-white">{product.category}</span>
                        {product.isOffer && (
                          <span className="badge bg-brand-700 text-white">
                            <Tag className="h-3 w-3" />
                            {product.offerLabel || 'Oferta'}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => updateProduct(product.id, { showInStore: !product.showInStore })}
                        className={`badge absolute right-3 top-3 py-1 transition-colors ${
                          product.showInStore ? 'bg-emerald-500 text-white' : 'bg-stone-700 text-stone-200'
                        }`}
                        title="Mostrar u ocultar en la tienda online"
                      >
                        {product.showInStore ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        {product.showInStore ? 'En tienda' : 'Oculto'}
                      </button>
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <h3 className="truncate font-display text-base font-extrabold text-white">{product.name}</h3>
                        <p className="truncate text-xs text-stone-300">{product.presentation}</p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <dl className="grid grid-cols-3 divide-x divide-stone-200 rounded-xl bg-stone-50 py-2 text-center">
                        <div>
                          <dt className="text-xs font-bold text-stone-500">Te cuesta</dt>
                          <dd className="text-sm font-extrabold text-stone-700">{formatCOP(cost.totalCost)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-bold text-stone-500">Lo vendes</dt>
                          <dd className="text-sm font-extrabold text-stone-900">{formatCOP(cost.salePrice)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-bold text-stone-500">Ganas</dt>
                          <dd className={`text-sm font-extrabold ${tone.text}`}>{formatCOP(cost.profit)}</dd>
                        </div>
                      </dl>

                      {/* Ajustar stock */}
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-stone-500">Tengo</p>
                          <p className={`text-lg font-black ${isLow ? 'text-amber-600' : 'text-stone-900'}`}>
                            {product.stock} paq {isLow && <span className="text-xs font-bold">· pocos</span>}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustProductStock(product.id, -1)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200"
                            aria-label="Quitar 1 paquete"
                          >
                            <Minus className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProductStock(product.id, 1)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white hover:bg-brand-800"
                            aria-label="Sumar 1 paquete"
                          >
                            <Plus className="h-5 w-5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-auto grid grid-cols-2 gap-2 border-t border-stone-100 pt-3">
                        <button type="button" onClick={() => setCostDetailProduct(product)} className="btn btn-sm btn-ghost bg-stone-50">
                          <Calculator className="h-3.5 w-3.5 text-brand-700" />
                          Ver costo
                        </button>
                        <button type="button" onClick={() => openEditProduct(product)} className="btn btn-sm btn-soft">
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}

        {/* TAB 2: INGREDIENTS */}
        {!isProducts &&
          (filteredIngredients.length === 0 ? (
            <EmptyState icon={Boxes} title="No se encontraron insumos" />
          ) : (
            <>
              {/* Desktop table */}
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="table-head">
                  <tr>
                    <th className="px-5 py-3">Insumo</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Costo unitario</th>
                    <th className="px-4 py-3">Proveedor</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredIngredients.map((ing) => {
                    const low = ing.stock <= ing.minStock;
                    return (
                      <tr key={ing.id} className="transition-colors hover:bg-stone-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                low ? 'bg-rose-50 text-rose-600' : 'bg-brand-50 text-brand-700'
                              }`}
                            >
                              {low ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                            </div>
                            <div>
                              <p className="font-bold text-stone-900">{ing.name}</p>
                              <p className="text-xs text-stone-500">
                                {ing.category} · act. {ing.lastUpdated}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`badge rounded-lg px-2.5 py-1 text-xs ${
                              low ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {ing.stock} {ing.unit}
                          </span>
                          <p className="mt-0.5 text-[11px] text-stone-400">
                            mín. {ing.minStock} {ing.unit}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-stone-900">
                          {formatCOP(ing.unitCost)} <span className="text-xs font-medium text-stone-500">/ {ing.unit}</span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-stone-600">{ing.supplier}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setHistoryTarget(ing)} className="btn btn-sm btn-outline">
                              <History className="h-3.5 w-3.5" />
                              Historial
                            </button>
                            <button type="button" onClick={() => openPurchaseModal(ing)} className="btn btn-sm btn-primary">
                              <ShoppingCart className="h-3.5 w-3.5" />
                              Comprar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Mobile list */}
              <ul className="divide-y divide-stone-100 md:hidden">
                {filteredIngredients.map((ing) => {
                  const low = ing.stock <= ing.minStock;
                  return (
                    <li key={ing.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-stone-900">{ing.name}</p>
                          <p className="truncate text-xs text-stone-500">
                            {ing.supplier} · {formatCOP(ing.unitCost)}/{ing.unit}
                          </p>
                        </div>
                        <span
                          className={`badge shrink-0 rounded-lg px-2.5 py-1 text-xs ${
                            low ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {ing.stock} {ing.unit}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setHistoryTarget(ing)} className="btn btn-sm btn-outline">
                          <History className="h-3.5 w-3.5" />
                          Historial
                        </button>
                        <button type="button" onClick={() => openPurchaseModal(ing)} className="btn btn-sm btn-primary">
                          <ShoppingCart className="h-3.5 w-3.5" />
                          Comprar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ))}
      </Panel>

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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Precio (COP)">
                <input type="number" inputMode="numeric" required min={0} value={pPrice} onChange={(e) => setPPrice(Number(e.target.value))} className="input font-bold" />
              </Field>
              <Field label="Costo indirecto">
                <input type="number" inputMode="numeric" min={0} value={pExtraCost} onChange={(e) => setPExtraCost(Number(e.target.value))} className="input" />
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
                    <input type="number" inputMode="numeric" value={pOfferPrice} onChange={(e) => setPOfferPrice(Number(e.target.value))} className="input font-bold" />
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
                <div key={index} className="flex items-center gap-2">
                  <select
                    value={item.ingredientId}
                    onChange={(e) => {
                      const copy = [...pRecipe];
                      copy[index] = { ...copy[index], ingredientId: e.target.value };
                      setPRecipe(copy);
                    }}
                    className="input min-w-0 flex-1 py-2"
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

          <ModalActions onCancel={() => setShowProductModal(false)}>
            <button type="submit" className="btn btn-primary">
              Guardar producto
            </button>
          </ModalActions>
        </form>
      </Modal>

      {/* MODAL: REGISTER INGREDIENT PURCHASE */}
      <Modal
        open={Boolean(purchaseTarget)}
        onClose={() => setPurchaseTarget(null)}
        title={purchaseTarget ? `Compra: ${purchaseTarget.name}` : ''}
        subtitle="Suma al stock y actualiza el costo unitario"
      >
        {purchaseTarget && (
          <form onSubmit={handleConfirmPurchase} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Cantidad (${purchaseTarget.unit})`}>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  required
                  min={0.1}
                  value={buyQty}
                  onChange={(e) => setBuyQty(Number(e.target.value))}
                  className="input font-bold"
                />
              </Field>
              <Field label={`Costo por ${purchaseTarget.unit}`}>
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  value={buyUnitCost}
                  onChange={(e) => setBuyUnitCost(Number(e.target.value))}
                  className="input font-bold"
                />
              </Field>
            </div>
            <Field label="Proveedor">
              <input value={buySupplier} onChange={(e) => setBuySupplier(e.target.value)} className="input" />
            </Field>
            <Field label="Nota (opcional)">
              <input value={buyNotes} onChange={(e) => setBuyNotes(e.target.value)} placeholder="Ej: lote fresco, descuento por volumen" className="input" />
            </Field>

            <div className="space-y-3 rounded-xl bg-stone-50 p-3.5 ring-1 ring-stone-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-stone-500">Total compra</span>
                <span className="font-display text-lg font-extrabold text-stone-900">{formatCOP(buyQty * buyUnitCost)}</span>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-stone-700">
                <input type="checkbox" checked={buyRecordCash} onChange={(e) => setBuyRecordCash(e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                Registrar como gasto en caja
              </label>
              {buyRecordCash && (
                <select value={buyPayment} onChange={(e) => setBuyPayment(e.target.value as PaymentMethod)} className="input" aria-label="Medio de pago">
                  <option value="Transferencia">Transferencia</option>
                  <option value="Efectivo">Efectivo</option>
                  <option value="Nequi / Daviplata">Nequi / Daviplata</option>
                  <option value="Crédito">Crédito proveedor</option>
                </select>
              )}
            </div>

            <ModalActions onCancel={() => setPurchaseTarget(null)}>
              <button type="submit" className="btn btn-primary">
                Confirmar compra
              </button>
            </ModalActions>
          </form>
        )}
      </Modal>

      {/* MODAL: INGREDIENT PURCHASE HISTORY */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={historyTarget ? `Historial: ${historyTarget.name}` : ''}
        subtitle="Cómo ha cambiado el precio de compra"
      >
        {historyTarget &&
          (historyTarget.purchaseHistory.length === 0 ? (
            <EmptyState icon={History} title="Sin compras registradas" />
          ) : (
            <ul className="space-y-2">
              {historyTarget.purchaseHistory.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-stone-200/80 p-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900">
                      +{h.quantity} {historyTarget.unit} · {formatCOP(h.unitCost)}/{historyTarget.unit}
                    </p>
                    <p className="truncate text-xs text-stone-500">
                      {h.date} · {h.supplier}
                    </p>
                    {h.notes && <p className="mt-0.5 text-xs text-brand-600">{h.notes}</p>}
                  </div>
                  <p className="shrink-0 text-sm font-extrabold text-stone-900">{formatCOP(h.totalCost)}</p>
                </li>
              ))}
            </ul>
          ))}
      </Modal>

      {/* MODAL: NEW INGREDIENT */}
      <Modal
        open={showNewIngredientModal}
        onClose={() => setShowNewIngredientModal(false)}
        title="Nuevo insumo"
        subtitle="Materia prima o empaque con su costo"
      >
        <form onSubmit={handleCreateIngredient} className="space-y-4">
          <Field label="Nombre">
            <input required value={iName} onChange={(e) => setIName(e.target.value)} placeholder="Ej: Queso cheddar" className="input" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría">
              <select value={iCategory} onChange={(e) => setICategory(e.target.value as Ingredient['category'])} className="input">
                <option value="Carne">Carne</option>
                <option value="Condimentos">Condimentos</option>
                <option value="Empaque">Empaque</option>
                <option value="Complementos">Complementos</option>
              </select>
            </Field>
            <Field label="Unidad">
              <select value={iUnit} onChange={(e) => setIUnit(e.target.value as Ingredient['unit'])} className="input">
                <option value="kg">Kilos (kg)</option>
                <option value="g">Gramos (g)</option>
                <option value="und">Unidades</option>
                <option value="lt">Litros (lt)</option>
              </select>
            </Field>
            <Field label="Stock inicial">
              <input type="number" inputMode="decimal" min={0} value={iStock} onChange={(e) => setIStock(Number(e.target.value))} className="input" />
            </Field>
            <Field label="Stock mínimo">
              <input type="number" inputMode="decimal" min={0} value={iMinStock} onChange={(e) => setIMinStock(Number(e.target.value))} className="input" />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
            <Field label="Costo unitario (COP)">
              <input type="number" inputMode="numeric" required min={1} value={iUnitCost} onChange={(e) => setIUnitCost(Number(e.target.value))} className="input font-bold" />
            </Field>
            <Field label="Proveedor">
              <input value={iSupplier} onChange={(e) => setISupplier(e.target.value)} placeholder="Ej: Distribuidora Cárnica" className="input" />
            </Field>
          </div>
          <ModalActions onCancel={() => setShowNewIngredientModal(false)}>
            <button type="submit" className="btn btn-primary">
              Guardar insumo
            </button>
          </ModalActions>
        </form>
      </Modal>
    </div>
  );
};
