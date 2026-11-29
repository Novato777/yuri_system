export type ModuleId =
  | 'dashboard'
  | 'inventory'
  | 'cash'
  | 'orders'
  | 'customers'
  | 'finance'
  | 'stats'
  | 'updates'
  | 'help';

export type TimePeriod = 'daily' | 'weekly' | 'monthly';

export interface IngredientPurchase {
  id: string;
  date: string; // ISO date YYYY-MM-DD
  quantity: number;
  unitCost: number;
  totalCost: number;
  supplier: string;
  notes?: string;
}

export interface IngredientUsage {
  id: string;
  date: string; // YYYY-MM-DD
  quantity: number;
  notes?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  category: 'Carne' | 'Condimentos' | 'Empaque' | 'Complementos';
  unit: 'kg' | 'g' | 'und' | 'lt';
  stock: number;
  minStock: number;
  unitCost: number; // Cost per unit in COP
  supplier: string;
  lastUpdated: string;
  purchaseHistory: IngredientPurchase[];
  usageHistory: IngredientUsage[];
}

export interface RecipeItem {
  ingredientId: string;
  quantity: number; // In the ingredient's unit (e.g., 1.5 kg per package)
}

export interface Product {
  id: string;
  name: string;
  shortDesc: string;
  category: 'Res' | 'Premium Angus' | 'Pollo' | 'Especiales';
  presentation: string; // e.g. "Paquete x10 und (150g c/u)"
  unitsPerPack: number;
  stock: number;
  minStock: number;
  price: number; // Regular sale price
  offerPrice?: number; // Optional promotional price shown in store
  isOffer: boolean;
  offerLabel?: string; // e.g. "15% OFF" or "Más Vendido"
  showInStore: boolean;
  image: string;
  recipe: RecipeItem[];
  extraProductionCost: number; // Indirect energy/labor per pack
}

export type CashCategory =
  | 'Venta Directa'
  | 'Pedido Tienda'
  | 'Pago Cliente'
  | 'Compra Insumos'
  | 'Arriendo y Servicios'
  | 'Nómina y Mano de Obra'
  | 'Transporte y Domicilios'
  | 'Pago Crédito'
  | 'Otros Gastos'
  | 'Otros Ingresos';

export type PaymentMethod = 'Efectivo' | 'Transferencia' | 'Nequi / Daviplata' | 'Crédito';

export interface CashTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type: 'income' | 'expense';
  category: CashCategory;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  relatedOrderId?: string;
  relatedCustomerId?: string;
  relatedCreditId?: string;
}

export type OrderStatus = 'Pendiente' | 'En Preparación' | 'En Camino' | 'Entregado' | 'Cancelado';
export type DeliveryType = 'domicilio' | 'recoger';

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  unitCost: number; // Snapshot of production cost at order time
}

export interface Order {
  id: string;
  code: string; // e.g., PED-1048
  date: string; // YYYY-MM-DD
  time: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  source: 'Tienda Online' | 'App / Directo' | 'WhatsApp';
  deliveryType: DeliveryType;
  address?: string;
  notes?: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  paid: boolean;
  paymentMethod: PaymentMethod;
}

export interface Customer {
  id: string;
  name: string;
  type: 'Restaurante' | 'Hamburguesería' | 'Distribuidor' | 'Particular';
  contactName: string;
  phone: string;
  address: string;
  weeklyTargetPacks: number; // e.g. 80 paquetes semanales
  favoriteProductId?: string;
  isStar: boolean;
  notes?: string;
  createdAt: string;
}

export interface CreditPayment {
  id: string;
  date: string;
  amount: number;
  type: 'Cuota Regular' | 'Abono a Capital';
}

export interface Credit {
  id: string;
  name: string;
  lender: string;
  category: 'Banco' | 'Proveedor' | 'Préstamo Privado' | 'Maquinaria';
  initialAmount: number;
  remainingBalance: number;
  monthlyInterestRate: number; // Percentage, e.g. 2.1 for 2.1% monthly
  monthlyInstallment: number;
  dueDay: number; // Day of month (1-31)
  startDate: string;
  payments: CreditPayment[];
}

export interface BusinessConfig {
  businessName: string;
  systemBrand: string;
  whatsappNumber: string; // digits only with country code e.g. 573001234567
  pickupAddress: string;
  storeSlogan: string;
  deliveryFee: number;
  freeDeliveryFrom: number;
  /** Cambia cada vez que se sube un logo; vacío = sin logo */
  logoVersion: string;
}

/** Lo único que la tienda pública recibe del servidor */
export type PublicConfig = Pick<
  BusinessConfig,
  'businessName' | 'whatsappNumber' | 'pickupAddress' | 'storeSlogan' | 'deliveryFee' | 'freeDeliveryFrom' | 'logoVersion'
>;

export type PublicProduct = Pick<
  Product,
  'id' | 'name' | 'shortDesc' | 'category' | 'presentation' | 'stock' | 'price' | 'offerPrice' | 'isOffer' | 'offerLabel' | 'image'
>;
