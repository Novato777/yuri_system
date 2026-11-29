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
import { apiRequest, getAuthToken, setAuthToken, UNAUTHORIZED_EVENT } from '../services/api';
import { disablePush } from '../services/push';

export interface AuthUser {
  userId: string;
  username: string;
  fullName: string;
  role: string;
  photo?: string;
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
  /** true cuando ya llegaron los datos del negocio (no el estado vacío inicial) */
  dataReady: boolean;
  syncError: string | null;
  /** true cuando el usuario aún usa la contraseña inicial y debe cambiarla antes de continuar */
  mustChangePassword: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshState: () => Promise<void>;

  // Inventory - Products
  addProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustProductStock: (id: string, delta: number) => Promise<void>;

  // Inventory - Ingredients
  addIngredient: (
    ingredient: Omit<Ingredient, 'id' | 'lastUpdated' | 'purchaseHistory' | 'usageHistory'> & {
      recordInCash?: boolean;
      paymentMethod?: PaymentMethod;
    }
  ) => Promise<void>;
  consumeIngredient: (params: { ingredientId: string; quantity: number; notes?: string }) => Promise<void>;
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
  uploadLogo: (dataUrl: string) => Promise<void>;
  removeLogo: () => Promise<void>;
  /** Foto de perfil de quien usa el sistema */
  setUserPhoto: (photo: string) => Promise<void>;
  toggleRoadmapVote: (featureId: string) => Promise<void>;
}

const emptyState: AppState = {
  config: {
    businessName: 'Mi negocio',
    systemBrand: 'Mi Fábrica',
    whatsappNumber: '',
    pickupAddress: '',
    storeSlogan: '',
    deliveryFee: 0,
    freeDeliveryFrom: 0,
    logoVersion: '',
  },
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
  const [dataReady, setDataReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  // Si el servidor cierra la sesión (token vencido o contraseña cambiada en otro equipo), volver al login
  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setMustChangePassword(false);
      setState(emptyState);
      setDataReady(false);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const loadPublicStore = useCallback(async () => {
    try {
      // Antes de entrar solo se necesita el nombre y el logo para la pantalla de ingreso
      const data = await apiRequest<{ config: Partial<BusinessConfig> }>('/api/public/store');
      setState((prev) => ({ ...prev, config: { ...prev.config, ...data.config } }));
      setSyncError(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sin conexión con el servidor');
    }
  }, []);

  const loadAdminState = useCallback(async () => {
    const full = await apiRequest<AppState>('/api/state');
    setState(full);
    setDataReady(true);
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
          const me = await apiRequest<{ user: AuthUser; mustChangePassword?: boolean }>('/api/auth/me');
          if (me.mustChangePassword) {
            if (!active) return;
            setUser(me.user);
            setMustChangePassword(true);
          } else {
            const full = await apiRequest<AppState>('/api/state');
            if (!active) return;
            setUser(me.user);
            setState(full);
            setDataReady(true);
            setSyncError(null);
          }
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

  // Actualiza los datos solo con el sistema a la vista: en segundo plano no gasta horas de la base de datos
  useEffect(() => {
    if (!user || mustChangePassword) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') loadAdminState().catch(() => {});
    };
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user, mustChangePassword, loadAdminState]);

  const login: StoreContextValue['login'] = async (username, password) => {
    const res = await apiRequest<{ token: string; user: AuthUser; mustChangePassword?: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    if (res.mustChangePassword) {
      setMustChangePassword(true);
      return;
    }
    await loadAdminState();
  };

  const logout: StoreContextValue['logout'] = async () => {
    // Un equipo sin sesión no debe seguir recibiendo avisos (se intenta antes de borrar la sesión)
    await Promise.race([disablePush().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 3000))]);
    setAuthToken(null);
    setUser(null);
    setMustChangePassword(false);
    setState(emptyState);
      setDataReady(false);
    void loadPublicStore();
  };

  const changePassword: StoreContextValue['changePassword'] = async (currentPassword, newPassword) => {
    const res = await apiRequest<{ token: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    // El servidor cierra las demás sesiones y entrega una nueva para este equipo
    setAuthToken(res.token);
    if (mustChangePassword) {
      setMustChangePassword(false);
      await loadAdminState();
    }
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

  const consumeIngredient: StoreContextValue['consumeIngredient'] = ({ ingredientId, ...rest }) =>
    runMutation(`/api/ingredients/${encodeURIComponent(ingredientId)}/usage`, 'POST', rest);

  const addTransaction: StoreContextValue['addTransaction'] = (tx) =>
    runMutation('/api/transactions', 'POST', tx);

  const deleteTransaction: StoreContextValue['deleteTransaction'] = (id) =>
    runMutation(`/api/transactions/${encodeURIComponent(id)}`, 'DELETE');

  const registerQuickSale: StoreContextValue['registerQuickSale'] = (params) =>
    runMutation('/api/sales/quick', 'POST', params);

  const createOrder: StoreContextValue['createOrder'] = async (params) => {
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

  const uploadLogo: StoreContextValue['uploadLogo'] = (dataUrl) => runMutation('/api/config/logo', 'PUT', { dataUrl });

  const removeLogo: StoreContextValue['removeLogo'] = () => runMutation('/api/config/logo', 'DELETE');

  const setUserPhoto: StoreContextValue['setUserPhoto'] = async (photo) => {
    await apiRequest('/api/auth/photo', { method: 'PUT', body: JSON.stringify({ photo }) });
    setUser((prev) => (prev ? { ...prev, photo } : prev));
  };

  const toggleRoadmapVote: StoreContextValue['toggleRoadmapVote'] = (featureId) =>
    runMutation(`/api/roadmap/${encodeURIComponent(featureId)}/toggle`, 'POST');


  return (
    <StoreContext.Provider
      value={{
        ...state,
        user,
        authReady,
        dataReady,
        syncError,
        login,
        logout,
        changePassword,
        mustChangePassword,
        refreshState,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustProductStock,
        addIngredient,
        consumeIngredient,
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
        uploadLogo,
        removeLogo,
        setUserPhoto,
        toggleRoadmapVote,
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
