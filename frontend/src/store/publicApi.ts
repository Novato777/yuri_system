// La tienda usa su propio cliente: nunca envía la sesión del sistema
import { API_BASE } from '../services/apiBase';
import { DeliveryType, PublicConfig, PublicProduct } from '../types';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { ...options, credentials: 'omit', cache: 'no-store' });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { error?: string } | null)?.error || 'No pudimos conectar. Inténtalo de nuevo.');
  return data as T;
}

export interface StoreData {
  config: PublicConfig;
  products: PublicProduct[];
}

export const fetchStore = () => request<StoreData>('/api/public/store');

export const sendOrder = (body: {
  customerName: string;
  customerPhone: string;
  source: 'Tienda Online';
  deliveryType: DeliveryType;
  address?: string;
  notes?: string;
  items: { productId: string; quantity: number }[];
}) =>
  request<{ order: { code: string; total: number }; products: PublicProduct[] }>('/api/public/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
