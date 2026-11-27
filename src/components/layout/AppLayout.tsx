import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Check,
  ClipboardList,
  Home,
  Landmark,
  Link2,
  LogOut,
  Menu,
  RotateCcw,
  Sparkles,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ModuleId } from '../../types';
import { useStore } from '../../context/StoreContext';
import { BrandLogo } from '../ui/BrandLogo';

interface AppLayoutProps {
  activeModule: ModuleId;
  onNavigate: (module: ModuleId) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: ModuleId;
  label: string;
  help: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'main' | 'more';
  alert?: number;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ activeModule, onNavigate, children }) => {
  const { config, orders, products, ingredients, resetDemoData, logout, user } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const pendingOrders = orders.filter((o) => o.status === 'Pendiente' || o.status === 'En Preparación').length;
  const lowStock =
    products.filter((p) => p.stock <= p.minStock).length + ingredients.filter((i) => i.stock <= i.minStock).length;

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Inicio', help: '¿Qué quieres hacer hoy?', icon: Home, group: 'main' },
    { id: 'cash', label: 'Caja', help: 'Anota lo que entra y lo que sale', icon: Wallet, group: 'main' },
    { id: 'orders', label: 'Pedidos', help: 'Pedidos por preparar y entregar', icon: ClipboardList, group: 'main', alert: pendingOrders || undefined },
    { id: 'inventory', label: 'Inventario', help: 'Lo que tienes en bodega', icon: Boxes, group: 'main', alert: lowStock || undefined },
    { id: 'customers', label: 'Clientes', help: 'Quién te compra y cuánto', icon: Users, group: 'main' },
    { id: 'finance', label: 'Ganancias', help: 'Cuánto ganas y cuánto debes', icon: Landmark, group: 'more' },
    { id: 'stats', label: 'Pronóstico', help: 'Lo que venderás el próximo mes', icon: BarChart3, group: 'more' },
    { id: 'store', label: 'Mi tienda', help: 'La tienda que ven tus clientes', icon: Store, group: 'more' },
    { id: 'updates', label: 'Novedades', help: 'Lo que viene pronto', icon: Sparkles, group: 'more' },
  ];

  const active = navItems.find((n) => n.id === activeModule) || navItems[0];
  const bottomItems = navItems.slice(0, 4);
  const inBottom = bottomItems.some((i) => i.id === activeModule);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const go = (id: ModuleId) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  const copyStoreLink = () => {
    const url = `${window.location.origin}${window.location.pathname}#tienda`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const navButton = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeModule === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => go(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
          isActive ? 'bg-brand-700 text-white' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isActive ? 'bg-white/20' : 'bg-stone-100'}`}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold leading-tight">{item.label}</span>
          <span className={`block truncate text-xs ${isActive ? 'text-brand-100' : 'text-stone-500'}`}>{item.help}</span>
        </span>
        {item.alert && (
          <span
            className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-black ${
              isActive ? 'bg-white text-brand-800' : 'bg-red-600 text-white'
            }`}
          >
            {item.alert}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Menú">
        {navItems.filter((i) => i.group === 'main').map(navButton)}
        <div className="mx-3 my-3 border-t border-stone-200" />
        {navItems.filter((i) => i.group === 'more').map(navButton)}
      </nav>
      <div className="space-y-2 border-t border-stone-200 p-3 pb-safe">
        <button type="button" onClick={copyStoreLink} className="btn btn-soft w-full">
          {copiedLink ? <Check className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
          {copiedLink ? '¡Enlace copiado!' : 'Copiar enlace de mi tienda'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('¿Volver a los datos de ejemplo? Se borrará lo que hayas anotado.')) {
              void resetDemoData();
              setMenuOpen(false);
            }
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold text-stone-400 hover:text-stone-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar datos de ejemplo
        </button>
        {user && (
          <button
            type="button"
            onClick={() => {
              logout();
              setMenuOpen(false);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión ({user.username})
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-cream text-stone-900">
      {/* Menú lateral (computador) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col border-r border-stone-200 bg-white lg:flex">
        <div className="flex h-[72px] items-center px-5">
          <BrandLogo />
        </div>
        {sidebarContent}
      </aside>

      {/* Menú deslizable (celular) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="fixed inset-0 bg-stone-950/50" onClick={() => setMenuOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-10 flex w-[300px] max-w-[88vw] flex-col bg-white shadow-2xl animate-fade-in">
            <div className="flex h-[72px] items-center justify-between px-5">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-600"
                aria-label="Cerrar menú"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-[272px]">
        <header className="sticky top-0 z-20 border-b border-stone-200 bg-cream/95 backdrop-blur">
          <div className="mx-auto flex h-[72px] w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-stone-200 bg-white text-stone-700 lg:hidden"
                aria-label="Abrir menú"
              >
                <Menu className="h-6 w-6" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-black tracking-tight text-stone-900">{active.label}</h1>
                <p className="truncate text-sm text-stone-500">{active.help}</p>
              </div>
            </div>
            <p className="hidden shrink-0 text-sm font-bold text-stone-500 md:block">{config.businessName}</p>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-32 pt-5 sm:px-6 lg:px-8 lg:pb-10">
          <div key={activeModule} className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white pb-safe lg:hidden" aria-label="Menú rápido">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
          {bottomItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-1 text-xs font-bold ${isActive ? 'text-brand-700' : 'text-stone-500'}`}
              >
                <span className={`relative flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'bg-brand-100' : ''}`}>
                  <Icon className="h-6 w-6" />
                  {item.alert && (
                    <span className="absolute -top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-black text-white">
                      {item.alert}
                    </span>
                  )}
                </span>
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={`flex flex-col items-center gap-0.5 py-1 text-xs font-bold ${inBottom ? 'text-stone-500' : 'text-brand-700'}`}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full ${inBottom ? '' : 'bg-brand-100'}`}>
              <Menu className="h-6 w-6" />
            </span>
            Más
          </button>
        </div>
      </nav>
    </div>
  );
};
