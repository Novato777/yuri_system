import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  BusinessConfig,
  CashTransaction,
  Credit,
  Customer,
  DeliveryType,
  Ingredient,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../types';
import { INITIAL_CONFIG } from '../data/seedData';
import { apiRequest, getAuthToken, setAuthToken } from '../services/api';

export interface AuthUser {
  userId: string;
  username: string;
  fullName: string;
  role: string;
}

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
  // Auth & Connection status
  user: AuthUser | null;
  authReady: boolean;
  syncError: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshState: () => Promise<void>;

  // Inventory - Products
  addProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustProductStock: (id: string, delta: number) => Promise<void>;

  // Inventory - Ingredients
  addIngredient: (ingredient: Omit<Ingredient, 'id' | 'lastUpdated' | 'purchaseHistory'>) => Promise<void>;
  registerIngredientPurchase: (params: {
    ingredientId: string;
    quantity: number;
    unitCost: number;
    supplier: string;
    notes?: string;
    recordInCash: boolean;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;

  // Cash
  addTransaction: (
    tx: Omit<CashTransaction, 'id' | 'date' | 'time'> & { date?: string; time?: string }
  ) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  registerQuickSale: (params: {
    productId: string;
    quantity: number;
    customerId?: string;
    customerName: string;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;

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
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  markOrderPaid: (orderId: string, paymentMethod: PaymentMethod) => Promise<void>;

  // Customers
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Promise<void>;
  toggleCustomerStar: (customerId: string) => Promise<void>;

  // Credits
  addCredit: (credit: Omit<Credit, 'id' | 'payments'>) => Promise<void>;
  payCredit: (params: {
    creditId: string;
    amount: number;
    type: 'Cuota Regular' | 'Abono a Capital';
    recordInCash: boolean;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;

  // Config & Utilities
  updateConfig: (updates: Partial<BusinessConfig>) => Promise<void>;
  toggleRoadmapVote: (featureId: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const emptyState: AppState = {
  config: INITIAL_CONFIG,
  ingredients: [],
  products: [],
  transactions: [],
  orders: [],
  customers: [],
  credits: [],
  roadmapVotes: [],
};

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(emptyState);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const loadPublicStore = useCallback(async () => {
    try {
      const data = await apiRequest<{ config: BusinessConfig; products: Product[] }>('/api/public/store');
      setState((prev) => ({
        ...prev,
        config: data.config,
        products: data.products,
      }));
      setSyncError(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sin conexión con el servidor');
    }
  }, []);

  const loadAdminState = useCallback(async () => {
    const full = await apiRequest<AppState>('/api/state');
    setState(full);
    setSyncError(null);
  }, []);

  const refreshState = useCallback(async () => {
    if (getAuthToken()) {
      try {
        await loadAdminState();
      } catch {
        setUser(null);
        await loadPublicStore();
      }
    } else {
      await loadPublicStore();
    }
  }, [loadAdminState, loadPublicStore]);

  // Initial session hydration
  useEffect(() => {
    let active = true;
    (async () => {
      const token = getAuthToken();
      if (token) {
        try {
          const me = await apiRequest<{ user: AuthUser }>('/api/auth/me');
          const full = await apiRequest<AppState>('/api/state');
          if (!active) return;
          setUser(me.user);
          setState(full);
          setSyncError(null);
        } catch {
          if (!active) return;
          setAuthToken(null);
          setUser(null);
          await loadPublicStore();
        }
      } else {
        await loadPublicStore();
      }
      if (active) setAuthReady(true);
    })();
    return () => {
      active = false;
    };
  }, [loadPublicStore]);

  // Background refresh every 20s when logged in so new online orders from customers appear live
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      loadAdminState().catch(() => {});
    }, 20000);
    return () => window.clearInterval(timer);
  }, [user, loadAdminState]);

  const login: StoreContextValue['login'] = async (username, password) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    await loadAdminState();
  };

  const logout: StoreContextValue['logout'] = () => {
    setAuthToken(null);
    setUser(null);
    setState(emptyState);
    void loadPublicStore();
  };

  const changePassword: StoreContextValue['changePassword'] = async (currentPassword, newPassword) => {
    await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

  const runMutation = async (path: string, method: string, body?: unknown) => {
    const next = await apiRequest<AppState>(path, {
      method,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    setState(next);
    setSyncError(null);
  };

  const addProduct: StoreContextValue['addProduct'] = (product) =>
    runMutation('/api/products', 'POST', product);

  const updateProduct: StoreContextValue['updateProduct'] = (id, updates) =>
    runMutation(`/api/products/${encodeURIComponent(id)}`, 'PUT', updates);

  const deleteProduct: StoreContextValue['deleteProduct'] = (id) =>
    runMutation(`/api/products/${encodeURIComponent(id)}`, 'DELETE');

  const adjustProductStock: StoreContextValue['adjustProductStock'] = (id, delta) =>
    runMutation(`/api/products/${encodeURIComponent(id)}/stock`, 'PATCH', { delta });

  const addIngredient: StoreContextValue['addIngredient'] = (ing) =>
    runMutation('/api/ingredients', 'POST', ing);

  const registerIngredientPurchase: StoreContextValue['registerIngredientPurchase'] = ({
    ingredientId,
    ...rest
  }) => runMutation(`/api/ingredients/${encodeURIComponent(ingredientId)}/purchases`, 'POST', rest);

  const addTransaction: StoreContextValue['addTransaction'] = (tx) =>
    runMutation('/api/transactions', 'POST', tx);

  const deleteTransaction: StoreContextValue['deleteTransaction'] = (id) =>
    runMutation(`/api/transactions/${encodeURIComponent(id)}`, 'DELETE');

  const registerQuickSale: StoreContextValue['registerQuickSale'] = (params) =>
    runMutation('/api/sales/quick', 'POST', params);

  const createOrder: StoreContextValue['createOrder'] = async (params) => {
    if (!user && params.source === 'Tienda Online') {
      const res = await apiRequest<{ order: Order; products: Product[] }>('/api/public/orders', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setState((prev) => ({ ...prev, products: res.products }));
      return res.order;
    }

    const res = await apiRequest<{ order: Order; state: AppState }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    setState(res.state);
    return res.order;
  };

  const updateOrderStatus: StoreContextValue['updateOrderStatus'] = (orderId, status) =>
    runMutation(`/api/orders/${encodeURIComponent(orderId)}/status`, 'PATCH', { status });

  const markOrderPaid: StoreContextValue['markOrderPaid'] = (orderId, paymentMethod) =>
    runMutation(`/api/orders/${encodeURIComponent(orderId)}/pay`, 'POST', { paymentMethod });

  const addCustomer: StoreContextValue['addCustomer'] = (customer) =>
    runMutation('/api/customers', 'POST', customer);

  const toggleCustomerStar: StoreContextValue['toggleCustomerStar'] = (customerId) =>
    runMutation(`/api/customers/${encodeURIComponent(customerId)}/star`, 'PATCH');

  const addCredit: StoreContextValue['addCredit'] = (credit) =>
    runMutation('/api/credits', 'POST', credit);

  const payCredit: StoreContextValue['payCredit'] = ({ creditId, ...rest }) =>
    runMutation(`/api/credits/${encodeURIComponent(creditId)}/pay`, 'POST', rest);

  const updateConfig: StoreContextValue['updateConfig'] = (updates) =>
    runMutation('/api/config', 'PATCH', updates);

  const toggleRoadmapVote: StoreContextValue['toggleRoadmapVote'] = (featureId) =>
    runMutation(`/api/roadmap/${encodeURIComponent(featureId)}/toggle`, 'POST');

  const resetDemoData: StoreContextValue['resetDemoData'] = () =>
    runMutation('/api/reset-demo', 'POST');

  return (
    <StoreContext.Provider
      value={{
        ...state,
        user,
        authReady,
        syncError,
        login,
        logout,
        changePassword,
        refreshState,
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
