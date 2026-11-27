import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  BusinessConfig,
  CashCategory,
  CashTransaction,
  Credit,
  Customer,
  DeliveryType,
  Ingredient,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../types';
import {
  INITIAL_CONFIG,
  INITIAL_CREDITS,
  INITIAL_CUSTOMERS,
  INITIAL_INGREDIENTS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_TRANSACTIONS,
} from '../data/seedData';
import { calculateProductCost, getCurrentTime, getEffectivePrice, getTodayISO } from '../utils/calculations';

const STORAGE_KEY = 'primecore_yuri_state_v1';

interface AppState {
  config: BusinessConfig;
  ingredients: Ingredient[];
  products: Product[];
  transactions: CashTransaction[];
  orders: Order[];
  customers: Customer[];
  credits: Credit[];
  roadmapVotes: string[];
}

interface StoreContextValue extends AppState {
  // Inventory - Products
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustProductStock: (id: string, delta: number) => void;

  // Inventory - Ingredients
  addIngredient: (ingredient: Omit<Ingredient, 'id' | 'lastUpdated' | 'purchaseHistory'>) => void;
  registerIngredientPurchase: (params: {
    ingredientId: string;
    quantity: number;
    unitCost: number;
    supplier: string;
    notes?: string;
    recordInCash: boolean;
    paymentMethod: PaymentMethod;
  }) => void;

  // Cash
  addTransaction: (tx: Omit<CashTransaction, 'id' | 'date' | 'time'> & { date?: string; time?: string }) => void;
  deleteTransaction: (id: string) => void;
  registerQuickSale: (params: {
    productId: string;
    quantity: number;
    customerId?: string;
    customerName: string;
    paymentMethod: PaymentMethod;
  }) => void;

  // Orders
  createOrder: (params: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    source: Order['source'];
    deliveryType: DeliveryType;
    address?: string;
    notes?: string;
    items: { productId: string; quantity: number }[];
    paymentMethod?: PaymentMethod;
    paid?: boolean;
    deliveryFee?: number;
  }) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  markOrderPaid: (orderId: string, paymentMethod: PaymentMethod) => void;

  // Customers
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => void;
  toggleCustomerStar: (customerId: string) => void;

  // Credits
  addCredit: (credit: Omit<Credit, 'id' | 'payments'>) => void;
  payCredit: (params: {
    creditId: string;
    amount: number;
    type: 'Cuota Regular' | 'Abono a Capital';
    recordInCash: boolean;
    paymentMethod: PaymentMethod;
  }) => void;

  // Config & Utilities
  updateConfig: (updates: Partial<BusinessConfig>) => void;
  toggleRoadmapVote: (featureId: string) => void;
  resetDemoData: () => void;
}

const defaultState: AppState = {
  config: INITIAL_CONFIG,
  ingredients: INITIAL_INGREDIENTS,
  products: INITIAL_PRODUCTS,
  transactions: INITIAL_TRANSACTIONS,
  orders: INITIAL_ORDERS,
  customers: INITIAL_CUSTOMERS,
  credits: INITIAL_CREDITS,
  roadmapVotes: ['feat-whatsapp-bot', 'feat-lotes'],
};

const StoreContext = createContext<StoreContextValue | null>(null);

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      config: { ...INITIAL_CONFIG, ...(parsed.config || {}) },
      ingredients: parsed.ingredients?.length ? parsed.ingredients : INITIAL_INGREDIENTS,
      products: parsed.products?.length ? parsed.products : INITIAL_PRODUCTS,
      transactions: parsed.transactions || INITIAL_TRANSACTIONS,
      orders: parsed.orders || INITIAL_ORDERS,
      customers: parsed.customers || INITIAL_CUSTOMERS,
      credits: parsed.credits || INITIAL_CREDITS,
      roadmapVotes: parsed.roadmapVotes || defaultState.roadmapVotes,
    };
  } catch {
    return defaultState;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const addProduct: StoreContextValue['addProduct'] = (product) => {
    const id = `prod-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      products: [{ ...product, id }, ...prev.products],
    }));
  };

  const updateProduct: StoreContextValue['updateProduct'] = (id, updates) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    }));
  };

  const deleteProduct: StoreContextValue['deleteProduct'] = (id) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const adjustProductStock: StoreContextValue['adjustProductStock'] = (id, delta) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      ),
    }));
  };

  const addIngredient: StoreContextValue['addIngredient'] = (ing) => {
    const today = getTodayISO();
    const id = `ing-${Date.now()}`;
    const newIng: Ingredient = {
      ...ing,
      id,
      lastUpdated: today,
      purchaseHistory:
        ing.stock > 0
          ? [
              {
                id: `pur-${Date.now()}`,
                date: today,
                quantity: ing.stock,
                unitCost: ing.unitCost,
                totalCost: Math.round(ing.stock * ing.unitCost),
                supplier: ing.supplier,
                notes: 'Inventario inicial registrado',
              },
            ]
          : [],
    };
    setState((prev) => ({
      ...prev,
      ingredients: [newIng, ...prev.ingredients],
    }));
  };

  const registerIngredientPurchase: StoreContextValue['registerIngredientPurchase'] = ({
    ingredientId,
    quantity,
    unitCost,
    supplier,
    notes,
    recordInCash,
    paymentMethod,
  }) => {
    const today = getTodayISO();
    const time = getCurrentTime();
    const totalCost = Math.round(quantity * unitCost);

    setState((prev) => {
      const target = prev.ingredients.find((i) => i.id === ingredientId);
      if (!target) return prev;

      const updatedIngredients = prev.ingredients.map((i) => {
        if (i.id !== ingredientId) return i;
        return {
          ...i,
          stock: Number((i.stock + quantity).toFixed(2)),
          unitCost,
          supplier: supplier || i.supplier,
          lastUpdated: today,
          purchaseHistory: [
            {
              id: `pur-${Date.now()}`,
              date: today,
              quantity,
              unitCost,
              totalCost,
              supplier: supplier || i.supplier,
              notes,
            },
            ...i.purchaseHistory,
          ],
        };
      });

      const newTransactions = recordInCash
        ? [
            {
              id: `tx-${Date.now()}`,
              date: today,
              time,
              type: 'expense' as const,
              category: 'Compra Insumos' as CashCategory,
              description: `Compra ${quantity} ${target.unit} ${target.name} (${supplier || target.supplier})`,
              amount: totalCost,
              paymentMethod,
            },
            ...prev.transactions,
          ]
        : prev.transactions;

      return {
        ...prev,
        ingredients: updatedIngredients,
        transactions: newTransactions,
      };
    });
  };

  const addTransaction: StoreContextValue['addTransaction'] = (tx) => {
    const newTx: CashTransaction = {
      ...tx,
      id: `tx-${Date.now()}`,
      date: tx.date || getTodayISO(),
      time: tx.time || getCurrentTime(),
    };
    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
  };

  const deleteTransaction: StoreContextValue['deleteTransaction'] = (id) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const registerQuickSale: StoreContextValue['registerQuickSale'] = ({
    productId,
    quantity,
    customerId,
    customerName,
    paymentMethod,
  }) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product || quantity <= 0) return;

    const unitPrice = getEffectivePrice(product);
    const { totalCost } = calculateProductCost(product, state.ingredients);
    const total = unitPrice * quantity;
    const today = getTodayISO();
    const time = getCurrentTime();
    const code = `PED-${1049 + state.orders.length}`;
    const orderId = `ord-${Date.now()}`;

    const newOrder: Order = {
      id: orderId,
      code,
      date: today,
      time,
      customerId,
      customerName: customerName || 'Cliente Mostrador',
      customerPhone: '',
      source: 'App / Directo',
      deliveryType: 'recoger',
      items: [
        {
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice,
          unitCost: totalCost,
        },
      ],
      total,
      status: 'Entregado',
      paid: true,
      paymentMethod,
    };

    const newTx: CashTransaction = {
      id: `tx-${Date.now()}`,
      date: today,
      time,
      type: 'income',
      category: 'Venta Directa',
      description: `Venta rápida ${code} — ${quantity}x ${product.name} (${customerName || 'Mostrador'})`,
      amount: total,
      paymentMethod,
      relatedOrderId: orderId,
      relatedCustomerId: customerId,
    };

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
      transactions: [newTx, ...prev.transactions],
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock - quantity) } : p
      ),
    }));
  };

  const createOrder: StoreContextValue['createOrder'] = (params) => {
    const today = getTodayISO();
    const time = getCurrentTime();
    const code = `PED-${1049 + state.orders.length}`;
    const orderId = `ord-${Date.now()}`;

    const orderItems: OrderItem[] = params.items
      .map((item) => {
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod) return null;
        const unitPrice = getEffectivePrice(prod);
        const { totalCost } = calculateProductCost(prod, state.ingredients);
        return {
          productId: prod.id,
          productName: prod.name,
          quantity: item.quantity,
          unitPrice,
          unitCost: totalCost,
        };
      })
      .filter((x): x is OrderItem => Boolean(x));

    const itemsTotal = orderItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
    const total = itemsTotal + (params.deliveryFee || 0);

    const newOrder: Order = {
      id: orderId,
      code,
      date: today,
      time,
      customerId: params.customerId,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      source: params.source,
      deliveryType: params.deliveryType,
      address: params.address,
      notes: params.notes,
      items: orderItems,
      total,
      status: 'Pendiente',
      paid: Boolean(params.paid),
      paymentMethod: params.paymentMethod || 'Transferencia',
    };

    setState((prev) => {
      const updatedProducts = prev.products.map((prod) => {
        const ordered = orderItems.find((i) => i.productId === prod.id);
        if (!ordered) return prod;
        return { ...prod, stock: Math.max(0, prod.stock - ordered.quantity) };
      });

      const updatedTxs = params.paid
        ? [
            {
              id: `tx-${Date.now()}`,
              date: today,
              time,
              type: 'income' as const,
              category: (params.source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa') as CashCategory,
              description: `Pedido #${code} — ${params.customerName}`,
              amount: total,
              paymentMethod: params.paymentMethod || 'Transferencia',
              relatedOrderId: orderId,
              relatedCustomerId: params.customerId,
            },
            ...prev.transactions,
          ]
        : prev.transactions;

      return {
        ...prev,
        orders: [newOrder, ...prev.orders],
        products: updatedProducts,
        transactions: updatedTxs,
      };
    });

    return newOrder;
  };

  const updateOrderStatus: StoreContextValue['updateOrderStatus'] = (orderId, status) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
  };

  const markOrderPaid: StoreContextValue['markOrderPaid'] = (orderId, paymentMethod) => {
    const today = getTodayISO();
    const time = getCurrentTime();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target || target.paid) return prev;

      const newTx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: today,
        time,
        type: 'income',
        category: target.source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa',
        description: `Pago pedido #${target.code} — ${target.customerName}`,
        amount: target.total,
        paymentMethod,
        relatedOrderId: target.id,
        relatedCustomerId: target.customerId,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, paid: true, paymentMethod } : o
        ),
        transactions: [newTx, ...prev.transactions],
      };
    });
  };

  const addCustomer: StoreContextValue['addCustomer'] = (customer) => {
    const newCustomer: Customer = {
      ...customer,
      id: `cli-${Date.now()}`,
      createdAt: getTodayISO(),
    };
    setState((prev) => ({
      ...prev,
      customers: [newCustomer, ...prev.customers],
    }));
  };

  const toggleCustomerStar: StoreContextValue['toggleCustomerStar'] = (customerId) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId ? { ...c, isStar: !c.isStar } : c
      ),
    }));
  };

  const addCredit: StoreContextValue['addCredit'] = (credit) => {
    const newCredit: Credit = {
      ...credit,
      id: `cred-${Date.now()}`,
      payments: [],
    };
    setState((prev) => ({
      ...prev,
      credits: [newCredit, ...prev.credits],
    }));
  };

  const payCredit: StoreContextValue['payCredit'] = ({
    creditId,
    amount,
    type,
    recordInCash,
    paymentMethod,
  }) => {
    const today = getTodayISO();
    const time = getCurrentTime();

    setState((prev) => {
      const target = prev.credits.find((c) => c.id === creditId);
      if (!target || amount <= 0) return prev;

      // For regular installment, deduct monthly interest first; for extra capital payment, 100% goes to principal!
      const interestPart =
        type === 'Cuota Regular'
          ? Math.round(target.remainingBalance * (target.monthlyInterestRate / 100))
          : 0;
      const principalReduction = Math.max(0, amount - interestPart);
      const newBalance = Math.max(0, target.remainingBalance - principalReduction);

      const updatedCredits = prev.credits.map((c) =>
        c.id === creditId
          ? {
              ...c,
              remainingBalance: newBalance,
              payments: [
                { id: `cp-${Date.now()}`, date: today, amount, type },
                ...c.payments,
              ],
            }
          : c
      );

      const updatedTransactions = recordInCash
        ? [
            {
              id: `tx-${Date.now()}`,
              date: today,
              time,
              type: 'expense' as const,
              category: 'Pago Crédito' as CashCategory,
              description: `${type} — ${target.name} (${target.lender})`,
              amount,
              paymentMethod,
              relatedCreditId: creditId,
            },
            ...prev.transactions,
          ]
        : prev.transactions;

      return {
        ...prev,
        credits: updatedCredits,
        transactions: updatedTransactions,
      };
    });
  };

  const updateConfig: StoreContextValue['updateConfig'] = (updates) => {
    setState((prev) => ({
      ...prev,
      config: { ...prev.config, ...updates },
    }));
  };

  const toggleRoadmapVote: StoreContextValue['toggleRoadmapVote'] = (featureId) => {
    setState((prev) => {
      const exists = prev.roadmapVotes.includes(featureId);
      return {
        ...prev,
        roadmapVotes: exists
          ? prev.roadmapVotes.filter((id) => id !== featureId)
          : [...prev.roadmapVotes, featureId],
      };
    });
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(defaultState);
  };

  return (
    <StoreContext.Provider
      value={{
        ...state,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustProductStock,
        addIngredient,
        registerIngredientPurchase,
        addTransaction,
        deleteTransaction,
        registerQuickSale,
        createOrder,
        updateOrderStatus,
        markOrderPaid,
        addCustomer,
        toggleCustomerStar,
        addCredit,
        payCredit,
        updateConfig,
        toggleRoadmapVote,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
