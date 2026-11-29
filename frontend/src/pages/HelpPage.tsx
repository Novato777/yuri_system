import React from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronDown,
  ClipboardList,
  Home,
  Landmark,
  Plus,
  Settings,
  Sparkles,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface Topic {
  title: string;
  icon: LucideIcon;
  color: string;
  what: string;
  steps: string[];
}

const TOPICS: Topic[] = [
  {
    title: 'Inicio',
    icon: Home,
    color: 'bg-brand-700',
    what: 'Te muestra cómo va tu negocio apenas entras.',
    steps: ['Mira cuánto has vendido y gastado.', 'Revisa los avisos: te dicen qué falta o qué está pendiente.'],
  },
  {
    title: 'El botón Anotar (+)',
    icon: Plus,
    color: 'bg-brand-600',
    what: 'El camino más rápido para anotar algo desde el celular.',
    steps: ['Toca el botón naranja de abajo.', 'Elige: una venta, un pedido, dinero que entró, dinero que salió o insumos.'],
  },
  {
    title: 'Caja',
    icon: Wallet,
    color: 'bg-emerald-700',
    what: 'Es tu cuaderno de dinero: lo que entra y lo que sale.',
    steps: ['Si vendiste, anota la venta.', 'Si pagaste algo, anota el gasto.', 'Anótalo el mismo día para que las cuentas salgan bien.'],
  },
  {
    title: 'Pedidos',
    icon: ClipboardList,
    color: 'bg-amber-600',
    what: 'Los encargos que debes preparar y entregar, incluidos los de la tienda.',
    steps: [
      'Para crear uno toca “Nuevo pedido”, elige el cliente y las cantidades.',
      'Toca un pedido para ver todo y avanzarlo: Pendiente, Preparando, En camino y Entregado.',
      'Cuando te paguen, toca “Cobrar”. El dinero pasa solo a la Caja.',
      'Si un pedido no va, toca “Cancelar pedido”: los paquetes vuelven al inventario.',
    ],
  },
  {
    title: 'Inventario: lo que vendo',
    icon: Boxes,
    color: 'bg-coal-700',
    what: 'Los paquetes listos para vender.',
    steps: [
      'Toca un producto y luego “Sumar” o “Restar”, escribe la cantidad y confirma.',
      'Al crear o “Editar” un producto toca “Agregar foto” para tomarla o elegirla del celular.',
      'En “Editar” también cambias precio, oferta y si se muestra en la tienda.',
      '“Ver costo” te dice cuánto te cuesta hacer un paquete.',
    ],
  },
  {
    title: 'Inventario: insumos',
    icon: Boxes,
    color: 'bg-coal-800',
    what: 'Lo que usas para producir (carne, sal, bolsas). Los clientes no lo ven.',
    steps: [
      'Agrega el insumo, cuánto compraste y cuánto pagaste.',
      'Toca un insumo. Cuando produzcas usa “Usé” y escribe cuánto gastaste.',
      'Cuando compres más toca “Compré”.',
      'Esto no se descuenta solo al vender: lo descuentas tú.',
    ],
  },
  {
    title: 'Clientes',
    icon: Users,
    color: 'bg-violet-700',
    what: 'Quién te compra y cuánto.',
    steps: [
      'Toca “Nuevo cliente” para guardar sus datos.',
      'Toca la estrella para marcar a los más importantes.',
      '“Recordar pedido” abre WhatsApp con el mensaje escrito.',
    ],
  },
  {
    title: 'Ganancias',
    icon: Landmark,
    color: 'bg-emerald-800',
    what: 'Te dice si estás ganando o perdiendo, y cuánto debes.',
    steps: [
      'En “¿Cuánto gano?” elige hoy, 7 días o 30 días.',
      'Verde es que ganas. Rojo es que salió más de lo que entró.',
      'En “Lo que debo” anota tus deudas y registra cada pago.',
    ],
  },
  {
    title: 'Pronóstico',
    icon: BarChart3,
    color: 'bg-sky-700',
    what: 'Calcula cuánto podrías vender el próximo mes.',
    steps: ['Es una guía según tus pedidos recientes, no una promesa.', 'Mira la lista de insumos que deberías comprar.'],
  },
  {
    title: 'Mi tienda',
    icon: Store,
    color: 'bg-brand-800',
    what: 'La página que ven tus clientes. Está separada de este sistema.',
    steps: [
      'En el menú toca “Copiar enlace de mi tienda” y compártelo.',
      'El cliente arma su pedido y lo envía por WhatsApp.',
      'El pedido aparece en tu módulo de Pedidos.',
    ],
  },
  {
    title: 'Datos de mi negocio',
    icon: Settings,
    color: 'bg-stone-600',
    what: 'La información que aparece en tu tienda.',
    steps: [
      'Abre el menú y toca “Datos de mi negocio”.',
      'Agrega la foto de tu logo.',
      'Escribe nombre, WhatsApp, dirección y valor del domicilio. Toca “Guardar”.',
    ],
  },
  {
    title: 'Notificaciones',
    icon: Bell,
    color: 'bg-red-700',
    what: 'El celular te avisa cuando pasa algo importante.',
    steps: [
      'Abre el menú, toca “Notificaciones” y luego “Activar”. Acepta el permiso.',
      'Te avisa de pedidos nuevos, productos por acabarse y cuotas por pagar.',
      'Para abrirlo como una app: en Chrome toca ⋮ y “Agregar a pantalla principal”.',
    ],
  },
  {
    title: 'Novedades',
    icon: Sparkles,
    color: 'bg-fuchsia-700',
    what: 'Ideas de mejoras que podrían venir.',
    steps: ['Vota por las que te gustaría tener.'],
  },
];

export const HelpPage: React.FC = () => (
  <div className="space-y-3">
    <p className="text-lg font-bold text-stone-700">Toca una tarjeta para ver cómo se usa.</p>
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {TOPICS.map(({ title, icon: Icon, color, what, steps }) => (
        <details key={title} className="card group overflow-hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white ${color}`}>
              <Icon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-extrabold leading-tight">{title}</span>
              <span className="block text-sm text-stone-600">{what}</span>
            </span>
            <ChevronDown className="h-6 w-6 shrink-0 text-stone-400 transition-transform group-open:rotate-180" />
          </summary>
          <ol className="space-y-2.5 border-t border-stone-200 bg-stone-50 p-4">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-coal-900 text-sm font-extrabold text-white">
                  {i + 1}
                </span>
                <span className="pt-0.5 text-base text-stone-800">{step}</span>
              </li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  </div>
);
