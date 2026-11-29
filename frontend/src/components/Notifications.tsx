import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CalendarDays, ShoppingBag, X } from 'lucide-react';
import { ModuleId } from '../types';
import { useStore } from '../context/StoreContext';
import { formatCOP } from '../utils/calculations';
import { syncPush } from '../services/push';
import { ChimeKind, playChime, unlockSoundOnFirstTouch } from '../services/chime';

interface Notice {
  title: string;
  body: string;
  tag: string;
  module: ModuleId;
}

const MODULES: ModuleId[] = ['dashboard', 'orders', 'inventory', 'finance'];
const asModule = (value: unknown): ModuleId => (MODULES.includes(value as ModuleId) ? (value as ModuleId) : 'dashboard');

/** Si el sistema se abrió tocando una notificación, entra directo a ese módulo */
export function takeInitialModule(): ModuleId {
  const target = new URLSearchParams(window.location.search).get('ir');
  if (target) window.history.replaceState(null, '', window.location.pathname);
  return asModule(target);
}

const icons = { orders: ShoppingBag, inventory: AlertTriangle, finance: CalendarDays, dashboard: ShoppingBag };

/** Aviso en pantalla con sonido mientras el sistema está abierto */
export const Notifications: React.FC<{ onNavigate: (module: ModuleId) => void }> = ({ onNavigate }) => {
  const { orders, dataReady, refreshState } = useStore();
  const [notices, setNotices] = useState<Notice[]>([]);
  const knownOrders = useRef<Set<string> | null>(null);
  const shownTags = useRef(new Set<string>());

  const refresh = useRef(refreshState);
  refresh.current = refreshState;
  const navigate = useRef(onNavigate);
  navigate.current = onNavigate;

  const show = useCallback((notice: Notice) => {
    // El mismo pedido puede llegar por la notificación y por la actualización periódica: suena una vez
    if (notice.tag !== 'test' && shownTags.current.has(notice.tag)) return;
    shownTags.current.add(notice.tag);
    const kind: ChimeKind = notice.module === 'orders' || notice.tag === 'test' ? 'order' : 'alert';
    playChime(kind);
    setNotices((prev) => [notice, ...prev.filter((n) => n.tag !== notice.tag)].slice(0, 3));
  }, []);

  useEffect(unlockSoundOnFirstTouch, []);

  useEffect(() => {
    void syncPush().catch(() => {});
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; notice?: Notice; module?: string };
      if (data?.type === 'open') navigate.current(asModule(data.module));
      if (data?.type === 'notice' && data.notice) {
        show({ ...data.notice, module: asModule(data.notice.module) });
        void refresh.current().catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [show]);

  // Respaldo sin notificaciones activadas: pedidos de la tienda que aparecen al actualizar los datos
  useEffect(() => {
    // Los pedidos que ya existían al entrar no son nuevos
    if (!dataReady) return;
    if (knownOrders.current === null) {
      knownOrders.current = new Set(orders.map((o) => o.id));
      return;
    }
    for (const order of orders) {
      if (knownOrders.current.has(order.id)) continue;
      knownOrders.current.add(order.id);
      if (order.source !== 'Tienda Online') continue;
      show({
        title: `🛒 Pedido nuevo ${order.code}`,
        body: `${order.customerName} · ${formatCOP(order.total)}\n${order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}`,
        tag: `order-${order.code}`,
        module: 'orders',
      });
    }
  }, [orders, dataReady, show]);

  const dismiss = (tag: string) => setNotices((prev) => prev.filter((n) => n.tag !== tag));

  if (notices.length === 0) return null;

  return (
    <div className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] mx-auto max-w-md space-y-2" aria-live="assertive">
      {notices.map((n) => {
        const Icon = icons[n.module as keyof typeof icons] ?? ShoppingBag;
        return (
          <div key={n.tag} className="flex items-start gap-2 rounded-3xl bg-coal-900 p-3 text-white shadow-float animate-fade-in">
            <button
              type="button"
              onClick={() => {
                dismiss(n.tag);
                onNavigate(n.module);
              }}
              className="flex min-w-0 flex-1 items-start gap-3 text-left"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600">
                <Icon className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <span className="block font-extrabold break-words">{n.title}</span>
                <span className="block text-sm break-words whitespace-pre-line text-stone-200">{n.body}</span>
              </span>
            </button>
            <button type="button" onClick={() => dismiss(n.tag)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10" aria-label="Cerrar aviso">
              <X className="h-5 w-5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
