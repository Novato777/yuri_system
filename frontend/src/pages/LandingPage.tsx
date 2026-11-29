import React, { useEffect } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  HelpCircle,
  Landmark,
  LogIn,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';

const FEATURES: { title: string; icon: LucideIcon; color: string; text: string }[] = [
  { title: 'Tienda en línea', icon: Store, color: 'bg-brand-700', text: 'Tus clientes ven tus productos con foto, arman el pedido y lo envían por WhatsApp.' },
  { title: 'Pedidos', icon: ClipboardList, color: 'bg-amber-600', text: 'Sigue cada pedido: pendiente, preparando, en camino y entregado. Cobra con un toque.' },
  { title: 'Caja', icon: Wallet, color: 'bg-emerald-700', text: 'Anota ventas, ingresos y gastos, y mira cuánto dinero entra y sale.' },
  { title: 'Inventario', icon: Boxes, color: 'bg-coal-800', text: 'Controla lo que vendes y los insumos que usas. Te avisa cuando algo se está acabando.' },
  { title: 'Clientes', icon: Users, color: 'bg-violet-700', text: 'Guarda sus datos, mira quién te compra más y recuérdales su pedido.' },
  { title: 'Ganancias y deudas', icon: Landmark, color: 'bg-emerald-800', text: 'Sabe en palabras sencillas si estás ganando y cuánto te falta por pagar.' },
  { title: 'Pronóstico', icon: BarChart3, color: 'bg-sky-700', text: 'Una guía de lo que podrías vender el próximo mes y qué comprar.' },
  { title: 'Notificaciones', icon: Bell, color: 'bg-red-700', text: 'Avisos en el celular de pedidos nuevos, productos por acabarse y cuotas por vencer.' },
  { title: 'Apoyo', icon: HelpCircle, color: 'bg-fuchsia-700', text: 'Guías cortas dentro del sistema para aprender a usar cada módulo.' },
];

const STEPS: { title: string; icon: LucideIcon; text: string }[] = [
  { title: 'El cliente pide', icon: Store, text: 'Entra a tu tienda desde el celular, elige los productos y la forma de entrega.' },
  { title: 'Te enteras', icon: MessageCircle, text: 'El pedido llega por WhatsApp, queda guardado en el sistema y puedes recibir un aviso.' },
  { title: 'Lo preparas y cobras', icon: ClipboardList, text: 'Avanzas el pedido y, al cobrarlo, el dinero queda anotado en la Caja.' },
  { title: 'Ves cómo vas', icon: Landmark, text: 'El inventario y las cuentas se actualizan para que decidas con datos.' },
];

/** Presentación del sistema. Se abre desde el login; el enlace principal sigue siendo el login. */
export const LandingPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  // El botón "atrás" de Android vuelve al login en vez de salir de la página
  useEffect(() => {
    window.scrollTo(0, 0);
    window.history.pushState({ landing: true }, '');
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [onBack]);

  const goToLogin = () => window.history.back();

  return (
    <div className="min-h-dvh bg-cream text-stone-900">
      <header className="sticky top-0 z-20 bg-coal-900 pt-safe">
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <BrandLogo light />
          <button type="button" onClick={goToLogin} className="btn btn-sm btn-primary shrink-0">
            <LogIn className="h-4 w-4" /> Entrar
          </button>
        </div>
      </header>

      <section className="ember rounded-b-[2rem]">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:py-16">
          <h1 className="max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">Tu fábrica y tu tienda, en un solo lugar</h1>
          <p className="mt-4 max-w-xl text-base text-stone-200 sm:text-lg">
            Un sistema para fábricas de carne de hamburguesa: recibe pedidos en línea y lleva el control de ventas, inventario, clientes y dinero
            desde el celular.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm font-bold">
            <li className="flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-2">
              <Smartphone className="h-4 w-4 text-mustard" /> Pensado para celular
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-2">
              <MessageCircle className="h-4 w-4 text-mustard" /> Pedidos por WhatsApp
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-2">
              <ShieldCheck className="h-4 w-4 text-mustard" /> Acceso con contraseña
            </li>
          </ul>
        </div>
      </section>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-8">
        <section>
          <h2 className="text-2xl font-extrabold">¿Qué hace?</h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, icon: Icon, color, text }) => (
              <li key={title} className="card flex items-start gap-3 p-4">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${color}`}>
                  <Icon className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold leading-tight">{title}</h3>
                  <p className="mt-1 text-sm text-stone-600">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-extrabold">¿Cómo funciona?</h2>
          <ol className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {STEPS.map(({ title, icon: Icon, text }, i) => (
              <li key={title} className="card p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-coal-900 font-extrabold text-white">{i + 1}</span>
                  <h3 className="flex-1 text-lg font-extrabold leading-tight">{title}</h3>
                  <Icon className="h-6 w-6 shrink-0 text-brand-700" />
                </div>
                <p className="mt-2 text-sm text-stone-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ember rounded-3xl p-6 text-center">
          <h2 className="text-2xl font-extrabold">Dos espacios separados</h2>
          <p className="mx-auto mt-2 max-w-xl text-stone-200">
            La <strong>tienda</strong> es lo único que ven tus clientes. El <strong>sistema</strong> es privado: solo entran las personas con
            usuario y contraseña.
          </p>
          <button type="button" onClick={goToLogin} className="btn mt-5 w-full bg-white text-coal-900 sm:w-auto">
            <ArrowLeft className="h-5 w-5" /> Volver al inicio de sesión
          </button>
        </section>
      </main>

      <footer className="px-4 pb-8 text-center text-sm text-stone-500">© {new Date().getFullYear()} Mi Fábrica</footer>
    </div>
  );
};
