import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Check,
  ArrowDownCircle,
  ArrowUpCircle,
  Bell,
  Camera,
  ChevronRight,
  LayoutGrid,
  Plus,
  ShoppingCart,
  ClipboardList,
  ExternalLink,
  HelpCircle,
  Home,
  KeyRound,
  Landmark,
  Link2,
  LogOut,
  Settings,
  Sparkles,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ModuleId } from '../../types';
import type { QuickAction } from '../../App';
import { useStore } from '../../context/StoreContext';
import { BrandLogo } from '../ui/BrandLogo';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Photo';
import { PhotoPicker } from '../PhotoPicker';
import { NotificationSettings } from '../NotificationSettings';
import { ChangePasswordForm } from '../ChangePasswordForm';
import { BusinessSettingsForm } from '../BusinessSettingsForm';

interface AppLayoutProps {
  activeModule: ModuleId;
  onNavigate: (module: ModuleId, action?: QuickAction) => void;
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
  const { config, orders, products, ingredients, logout, user, setUserPhoto } = useStore();
  const [photoOpen, setPhotoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);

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
    { id: 'updates', label: 'Novedades', help: 'Lo que viene pronto', icon: Sparkles, group: 'more' },
    { id: 'help', label: 'Apoyo', help: 'Aprende a usar cada módulo', icon: HelpCircle, group: 'more' },
  ];

  const active = navItems.find((n) => n.id === activeModule) || navItems[0];
  const bottomItems = navItems.slice(0, 4);
  const isHome = activeModule === 'dashboard';

  const quickActions: { label: string; help: string; icon: NavItem['icon']; tone: string; to: ModuleId; action: QuickAction }[] = [
    { label: 'Anotar una venta', help: 'Vendiste y te pagaron', icon: ShoppingCart, tone: 'bg-brand-600 text-white', to: 'cash', action: 'sale' },
    { label: 'Nuevo pedido', help: 'Para preparar y entregar', icon: ClipboardList, tone: 'bg-mustard text-coal-900', to: 'orders', action: 'new-order' },
    { label: 'Entró dinero', help: 'Abonos y otros ingresos', icon: ArrowDownCircle, tone: 'bg-emerald-600 text-white', to: 'cash', action: 'income' },
    { label: 'Salió dinero', help: 'Anotar un gasto', icon: ArrowUpCircle, tone: 'bg-red-600 text-white', to: 'cash', action: 'expense' },
    { label: 'Compré insumos', help: 'Sumar a la bodega', icon: Boxes, tone: 'bg-coal-800 text-white', to: 'inventory', action: 'buy-ingredient' },
  ];

  useEffect(() => {
    if (!menuOpen && !addOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      setAddOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen, addOpen]);

  const go = (id: ModuleId) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  // La tienda es una aplicación aparte, en /tienda/
  const storeUrl = `${window.location.origin}/tienda/`;
  const openStore = () => window.open(storeUrl, '_blank', 'noopener,noreferrer');

  const copyStoreLink = () => {
    const url = storeUrl;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const accountActions: { label: string; icon: NavItem['icon']; onClick: () => void; danger?: boolean }[] = [
    { label: 'Ver mi tienda (se abre aparte)', icon: ExternalLink, onClick: openStore },
    { label: copiedLink ? '¡Enlace copiado!' : 'Copiar enlace de mi tienda', icon: copiedLink ? Check : Link2, onClick: copyStoreLink },
    {
      label: 'Mi foto de perfil',
      icon: Camera,
      onClick: () => {
        setPhotoOpen(true);
        setMenuOpen(false);
      },
    },
    {
      label: 'Notificaciones',
      icon: Bell,
      onClick: () => {
        setNoticesOpen(true);
        setMenuOpen(false);
      },
    },
    {
      label: 'Datos de mi negocio',
      icon: Settings,
      onClick: () => {
        setSettingsOpen(true);
        setMenuOpen(false);
      },
    },
    {
      label: 'Cambiar mi contraseña',
      icon: KeyRound,
      onClick: () => {
        setPasswordOpen(true);
        setMenuOpen(false);
      },
    },
    {
      label: 'Cerrar sesión',
      icon: LogOut,
      danger: true,
      onClick: () => {
        setMenuOpen(false);
        logout();
      },
    },
  ];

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
          isActive ? 'bg-coal-900 text-white' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isActive ? 'bg-linear-to-br from-brand-400 to-brand-700' : 'bg-stone-100'}`}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold leading-tight">{item.label}</span>
          <span className={`block text-xs ${isActive ? 'text-stone-300' : 'text-stone-500'}`}>{item.help}</span>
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
        <button type="button" onClick={() => setPhotoOpen(true)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-stone-100">
          <Avatar photo={user?.photo} className="h-10 w-10" />
          <span className="min-w-0">
            <span className="block text-sm font-extrabold break-words">{user?.fullName}</span>
            <span className="block text-xs text-stone-500">Cambiar mi foto</span>
          </span>
        </button>
        <button type="button" onClick={openStore} className="btn btn-outline w-full">
          <Store className="h-5 w-5" />
          Ver mi tienda
        </button>
        <button type="button" onClick={() => setNoticesOpen(true)} className="btn btn-outline w-full">
          <Bell className="h-5 w-5" />
          Notificaciones
        </button>
        <button type="button" onClick={copyStoreLink} className="btn btn-soft w-full">
          {copiedLink ? <Check className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
          {copiedLink ? '¡Enlace copiado!' : 'Copiar enlace de mi tienda'}
        </button>
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMenuOpen(false);
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-100"
        >
          <Settings className="h-3.5 w-3.5" />
          Datos de mi negocio
        </button>
        {user && (
          <button
            type="button"
            onClick={() => {
              setPasswordOpen(true);
              setMenuOpen(false);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold text-stone-600 hover:bg-stone-100"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Cambiar mi contraseña
          </button>
        )}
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

      <div className="flex min-h-screen flex-col lg:pl-[272px]">
        {/* Cabecera: en celular es la barra carbón de la app */}
        <header
          className={`sticky top-0 z-20 pt-safe max-lg:bg-coal-900 max-lg:text-white lg:border-b lg:border-stone-900/5 lg:bg-cream/90 lg:backdrop-blur`}
        >
          <div className="mx-auto flex min-h-16 w-full max-w-[1200px] py-2 items-center justify-between gap-3 px-4 sm:px-6 lg:h-[72px] lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <BrandLogo compact />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-extrabold leading-tight break-words xs:text-xl lg:text-2xl">{isHome ? config.businessName : active.label}</h1>
                <p className="text-xs leading-tight text-stone-300 lg:text-sm lg:text-stone-500">{active.help}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-bold lg:hidden"
              aria-label="Abrir menú"
            >
              <LayoutGrid className="h-5 w-5" />
              Menú
            </button>
            <p className="hidden shrink-0 text-sm font-bold text-stone-500 lg:block">{config.businessName}</p>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-36 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
          <div key={activeModule} className="animate-fade-in">
            {!config.whatsappNumber && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="mb-4 flex w-full items-center gap-3 rounded-3xl bg-mustard/25 p-4 text-left font-bold text-coal-900 ring-1 ring-mustard"
              >
                <Settings className="h-6 w-6 shrink-0" />
                Empieza aquí: completa los datos de tu negocio (WhatsApp, dirección y domicilio).
              </button>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Barra inferior flotante (celular) */}
      <nav
        data-bottom
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-[1.75rem] bg-white shadow-float ring-1 ring-stone-900/5 lg:hidden"
        aria-label="Menú rápido"
      >
        <div className="grid grid-cols-5 items-end px-1 py-2">
          {bottomItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <React.Fragment key={item.id}>
                {index === 2 && (
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="flex flex-col items-center gap-0.5 text-xs font-extrabold text-brand-700"
                    aria-haspopup="dialog"
                  >
                    <span className="-mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-linear-to-br from-brand-400 to-brand-700 text-white shadow-[0_10px_20px_-6px_rgb(191_55_8/0.7)] ring-4 ring-cream transition-transform active:scale-95">
                      <Plus className="h-8 w-8" strokeWidth={2.75} />
                    </span>
                    Anotar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => go(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 text-xs font-bold ${
                    isActive ? 'text-coal-900' : 'text-stone-500'
                  }`}
                >
                  <span
                    className={`relative flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-coal-900 text-mustard' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {item.alert && (
                      <span className="absolute -right-0.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-extrabold text-white ring-2 ring-white">
                        {item.alert}
                      </span>
                    )}
                  </span>
                  {item.label}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </nav>

      {/* Hoja de acciones del botón + */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="¿Qué quieres anotar?">
          <div className="fixed inset-0 bg-coal-900/70" onClick={() => setAddOpen(false)} />
          <div className="relative z-10 mx-auto w-full max-w-lg rounded-t-[2rem] bg-white p-4 pb-safe animate-sheet">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300" />
            <h2 className="mb-3 px-1 text-xl font-extrabold">¿Qué quieres anotar?</h2>
            <ul className="space-y-2 pb-3">
              {quickActions.map((a) => {
                const Icon = a.icon;
                return (
                  <li key={a.action}>
                    <button
                      type="button"
                      onClick={() => {
                        setAddOpen(false);
                        onNavigate(a.to, a.action);
                      }}
                      className="flex w-full items-center gap-3.5 rounded-2xl bg-stone-100 p-3 text-left active:scale-[0.98]"
                    >
                      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${a.tone}`}>
                        <Icon className="h-6 w-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-extrabold">{a.label}</span>
                        <span className="block text-sm text-stone-500">{a.help}</span>
                      </span>
                      <ChevronRight className="h-5 w-5 text-stone-400" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Menú tipo cajón de aplicaciones (celular) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="fixed inset-0 bg-coal-900/70" onClick={() => setMenuOpen(false)} />
          <div className="sheet-height relative z-10 mx-auto flex w-full max-w-lg flex-col overflow-hidden rounded-t-[2rem] bg-cream animate-sheet">
            <div className="ember flex items-center justify-between gap-3 px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  setPhotoOpen(true);
                  setMenuOpen(false);
                }}
                aria-label="Cambiar mi foto de perfil"
                className="shrink-0"
              >
                <Avatar photo={user?.photo} className="h-14 w-14 ring-2 ring-white/40" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="break-words font-display text-xl font-extrabold">{user?.fullName}</p>
                <p className="break-words text-sm text-stone-200">{config.businessName}</p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15"
                aria-label="Cerrar menú"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="scroll-area min-h-0 flex-1 space-y-3 p-4 pb-safe">
              <div className="grid grid-cols-3 gap-2.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl p-2 text-sm font-bold active:scale-95 ${
                        isActive ? 'bg-coal-900 text-white' : 'card text-stone-800'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                          isActive ? 'bg-white/15 text-mustard' : 'bg-brand-50 text-brand-700'
                        }`}
                      >
                        <Icon className="h-6 w-6" />
                      </span>
                      {item.label}
                      {item.alert && (
                        <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-extrabold text-white">
                          {item.alert}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="card divide-y divide-stone-100 overflow-hidden">
                {accountActions.map((a) => {
                  const Icon = a.icon;
                  return (
                    <button
                      key={a.label}
                      type="button"
                      onClick={a.onClick}
                      className={`flex min-h-14 w-full items-center gap-3 px-4 text-left font-bold ${a.danger ? 'text-red-600' : 'text-stone-800'}`}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span className="flex-1">{a.label}</span>
                      <ChevronRight className="h-5 w-5 text-stone-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal open={photoOpen} onClose={() => setPhotoOpen(false)} title="Mi foto de perfil" maxWidth="sm">
        {photoOpen && (
          <PhotoPicker
            label={user?.fullName || 'Mi foto'}
            hasPhoto={Boolean(user?.photo)}
            preview={<Avatar photo={user?.photo} className="h-24 w-24" />}
            onChange={setUserPhoto}
            hint="La foto se guarda al elegirla. El logo de la tienda se cambia en “Datos de mi negocio”."
          />
        )}
      </Modal>

      <Modal open={noticesOpen} onClose={() => setNoticesOpen(false)} title="Notificaciones" maxWidth="sm">
        {noticesOpen && <NotificationSettings />}
      </Modal>

      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Datos de mi negocio">
        {settingsOpen && <BusinessSettingsForm onDone={() => setSettingsOpen(false)} />}
      </Modal>

      <Modal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title="Cambiar mi contraseña"
        subtitle="Al cambiarla, se cerrará la sesión en los otros equipos."
        maxWidth="sm"
      >
        <ChangePasswordForm onCancel={() => setPasswordOpen(false)} />
      </Modal>
    </div>
  );
};
