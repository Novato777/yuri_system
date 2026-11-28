import React from 'react';
import {
  Bot,
  Cloud,
  FileCheck2,
  Lock,
  MessageSquareMore,
  Scale,
  Snowflake,
  Sparkles,
  ThumbsUp,
  Truck,
  Landmark,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface FutureFeature {
  id: string;
  title: string;
  tag: string;
  quarter: string;
  summary: string;
  benefit: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FUTURE_FEATURES: FutureFeature[] = [
  {
    id: 'feat-dian',
    title: 'Facturación Electrónica DIAN y Tirilla POS',
    tag: 'Legal & Ventas',
    quarter: 'Fase 2',
    summary:
      'Emite facturas electrónicas legales y recibos térmicos por impresora Bluetooth directamente desde cada pedido o venta en caja.',
    benefit: 'Ahorra horas de papelería y vende fácil a restaurantes grandes.',
    icon: FileCheck2,
  },
  {
    id: 'feat-lotes',
    title: 'Trazabilidad de Lotes y Cadena de Frío',
    tag: 'Calidad & INVIMA',
    quarter: 'Fase 2',
    summary:
      'Control automático de fecha de producción, vencimiento por lote y alertas tempranas para rotar primero el inventario más antiguo (FEFO).',
    benefit: 'Cero pérdidas por vencimiento y cumplimiento sanitario.',
    icon: Snowflake,
  },
  {
    id: 'feat-whatsapp-bot',
    title: 'Asistente Automático de Pedidos por WhatsApp',
    tag: 'Automatización',
    quarter: 'Fase 2',
    summary:
      'Envío automático de recordatorios semanales a tus Clientes Estrella (ej. lunes 8 AM a Restaurante El Mesón) y confirmación automática de despacho.',
    benefit: 'Aumenta tus recompras sin tener que escribir uno por uno.',
    icon: MessageSquareMore,
  },
  {
    id: 'feat-mermas',
    title: 'Control de Producción, Recetas y Mermas',
    tag: 'Planta',
    quarter: 'Fase 3',
    summary:
      'Registra cuántos kilos entraron al molino y cuántos paquetes exactos salieron para detectar pérdidas ocultas o fugas de materia prima.',
    benefit: 'Protege hasta un 8% adicional de tu margen mensual.',
    icon: Scale,
  },
  {
    id: 'feat-rutas',
    title: 'App de Repartidores y Rutas de Entrega',
    tag: 'Logística',
    quarter: 'Fase 3',
    summary:
      'Vista móvil para tu domiciliario con la ruta del día, cobro contraentrega registrado en vivo y foto/firma de recibido.',
    benefit: 'Control total de entregas y recaudo en la calle.',
    icon: Truck,
  },
  {
    id: 'feat-cloud-roles',
    title: 'Multiusuario en la Nube con Permisos por Rol',
    tag: 'Seguridad',
    quarter: 'Fase 3',
    summary:
      'Accesos independientes para Dueño, Operario de Planta, Cajero y Vendedor, con respaldo en la nube en tiempo real desde cualquier celular.',
    benefit: 'Delega operaciones sin exponer tu información financiera privada.',
    icon: Cloud,
  },
  {
    id: 'feat-bancos',
    title: 'Conciliación Automática Nequi / Bancolombia',
    tag: 'Finanzas',
    quarter: 'Fase 4',
    summary:
      'Valida automáticamente transferencias recibidas de clientes y cruza extractos bancarios contra tu módulo de Caja y Créditos.',
    benefit: 'Elimina errores al verificar pagos por transferencia.',
    icon: Landmark,
  },
  {
    id: 'feat-ia-precios',
    title: 'Asesor IA de Precios y Compras Óptimas',
    tag: 'Inteligencia Artificial',
    quarter: 'Fase 4',
    summary:
      'Te avisa cuando sube el kilo de carne y te sugiere el precio exacto de venta o promociones inteligentes para nunca trabajar a pérdida.',
    benefit: 'Decisiones financieras de nivel empresarial en un clic.',
    icon: Bot,
  },
];

export const UpdatesPage: React.FC = () => {
  const { roadmapVotes, toggleRoadmapVote } = useStore();

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative rounded-2xl border border-brand-200 bg-brand-50 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
              <Sparkles className="h-3.5 w-3.5" />
              Solo anuncios · aún no disponibles
            </span>
            <h2 className="mt-2.5 font-display text-xl sm:text-2xl font-extrabold">
              Lo que viene pronto
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-stone-600 leading-relaxed">
              Estas funcionalidades avanzadas están diseñadas especialmente para hacer crecer tu fábrica de carnes.{' '}
              <strong className="text-stone-900">No están activas en esta versión demo</strong>, pero puedes votar cuáles quieres que construyamos primero.
            </p>
          </div>
          <div className="shrink-0 rounded-2xl bg-white px-4 py-3 text-center ring-1 ring-brand-200">
            <p className="text-[11px] text-stone-500 font-semibold">Tus prioridades</p>
            <p className="font-display text-2xl font-extrabold">{roadmapVotes.length}</p>
            <p className="text-[11px] text-stone-600">seleccionadas</p>
          </div>
        </div>
      </div>

      {/* Feature Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {FUTURE_FEATURES.map((feat) => {
          const Icon = feat.icon;
          const voted = roadmapVotes.includes(feat.id);
          return (
            <div
              key={feat.id}
              className="flex flex-col justify-between rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/80 hover:ring-brand-200 transition-all space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                          {feat.tag}
                        </span>
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600">
                          {feat.quarter}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-extrabold text-stone-900">
                        {feat.title}
                      </h3>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-bold text-stone-500">
                    <Lock className="h-3 w-3" /> Próximamente
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{feat.summary}</p>

                <div className="rounded-xl bg-brand-50/60 px-3.5 py-2.5 text-xs text-stone-700 ring-1 ring-brand-100">
                  <strong className="text-brand-700">Impacto para tu negocio:</strong> {feat.benefit}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                <span className="text-[11px] font-medium text-stone-400">
                  No disponible en la versión demo
                </span>
                <button
                  type="button"
                  onClick={() => toggleRoadmapVote(feat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    voted
                      ? 'bg-brand-700 text-white shadow-sm shadow-brand-700/25'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  {voted ? '¡Me interesa!' : 'Priorizar esta mejora'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
