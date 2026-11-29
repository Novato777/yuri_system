import React, { useEffect } from 'react';
import { Factory } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { logoUrl } from '../services/apiBase';
import './LandingPage.css';

const AREAS: { name: string; items: { title: string; text: string }[] }[] = [
  {
    name: 'Vender',
    items: [
      { title: 'Tienda en línea', text: 'Tus clientes ven tus productos con foto, arman el pedido y lo envían por WhatsApp.' },
      { title: 'Pedidos', text: 'Sigue cada pedido: pendiente, preparando, en camino y entregado. Cobra con un toque.' },
      { title: 'Clientes', text: 'Guarda sus datos, mira quién te compra más y recuérdales su pedido.' },
    ],
  },
  {
    name: 'Controlar',
    items: [
      { title: 'Caja', text: 'Anota ventas, ingresos y gastos, y mira cuánto dinero entra y sale.' },
      { title: 'Inventario', text: 'Controla lo que vendes y los insumos que usas. Te avisa cuando algo se está acabando.' },
      { title: 'Ganancias y deudas', text: 'Sabe en palabras sencillas si estás ganando y cuánto te falta por pagar.' },
    ],
  },
  {
    name: 'Anticiparte',
    items: [
      { title: 'Pronóstico', text: 'Una guía de lo que podrías vender el próximo mes y qué comprar.' },
      { title: 'Notificaciones', text: 'Avisos en el celular de pedidos nuevos, productos por acabarse y cuotas por vencer.' },
      { title: 'Apoyo', text: 'Guías cortas dentro del sistema para aprender a usar cada módulo.' },
    ],
  },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'El cliente pide', text: 'Entra a tu tienda desde el celular, elige los productos y la forma de entrega.' },
  { title: 'Te enteras', text: 'El pedido llega por WhatsApp, queda guardado en el sistema y puedes recibir un aviso.' },
  { title: 'Lo preparas y cobras', text: 'Avanzas el pedido y, al cobrarlo, el dinero queda anotado en la Caja.' },
  { title: 'Ves cómo vas', text: 'El inventario y las cuentas se actualizan para que decidas con datos.' },
];

/** Presentación del sistema. Se abre desde el login; el enlace principal sigue siendo el login. */
export const LandingPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { config } = useStore();

  // El botón "atrás" de Android vuelve al login en vez de salir de la página
  useEffect(() => {
    window.scrollTo(0, 0);
    window.history.pushState({ landing: true }, '');
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [onBack]);

  // La barra del navegador en el celular toma el color de la portada
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const previous = meta?.getAttribute('content');
    meta?.setAttribute('content', '#000a1f');
    return () => {
      if (previous) meta?.setAttribute('content', previous);
    };
  }, []);

  const goToLogin = () => window.history.back();

  return (
    <div className="landing">
      <div className="landing-night pt-safe">
        <header className="landing-wrap landing-bar">
          <div className="landing-brand">
            {config.logoVersion ? <img src={logoUrl(config.logoVersion)} alt="" /> : <Factory size={28} strokeWidth={1.75} aria-hidden />}
            Mi Fábrica
          </div>
          <button type="button" onClick={goToLogin} className="landing-btn landing-btn-line">
            Iniciar sesión
          </button>
        </header>

        <div className="landing-wrap landing-hero">
          <h1>Tu fábrica y tu tienda, en un solo lugar</h1>
          <div className="landing-lead">
            <p>
              Un sistema para fábricas de carne de hamburguesa. Recibe pedidos en línea y lleva ventas, inventario, clientes y dinero desde el
              celular o el computador.
            </p>
            <button type="button" onClick={goToLogin} className="landing-btn landing-btn-solid">
              Entrar al sistema
            </button>
          </div>
        </div>

        <figure className="landing-shot">
          <picture>
            <source media="(max-width: 47.99rem)" srcSet="/images/panel-fabrica-movil.webp" width={1160} height={700} />
            <img
              src="/images/panel-fabrica.webp"
              width={1672}
              height={941}
              alt="El sistema Mi Fábrica en un computador portátil y en un celular, con pedidos, inventario y ventas."
            />
          </picture>
          <figcaption className="landing-note">Imagen ilustrativa con datos de ejemplo.</figcaption>
        </figure>
      </div>

      <main>
        <section className="landing-wrap landing-section">
          <h2>Todo lo que mueve tu negocio</h2>
          <div className="landing-areas">
            {AREAS.map((area) => (
              <div key={area.name} className="landing-area">
                <p className="landing-area-name">{area.name}</p>
                <ul>
                  {area.items.map((item) => (
                    <li key={item.title}>
                      <h3>{item.title}</h3>
                      <p className="landing-text">{item.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-flow">
          <div className="landing-wrap landing-section">
            <h2>El recorrido de un pedido</h2>
            <ol className="landing-steps">
              {STEPS.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p className="landing-text">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <div className="landing-night">
        <section className="landing-wrap" style={{ paddingTop: 'clamp(4rem, 9vw, 7rem)' }}>
          <h2>Dos espacios separados</h2>
          <div className="landing-spaces">
            <div>
              <h3>La tienda</h3>
              <p>Es lo único que ven tus clientes: tus productos y su pedido.</p>
            </div>
            <div>
              <h3>El sistema</h3>
              <p>Es privado. Solo entran las personas con usuario y contraseña.</p>
            </div>
          </div>
          <button type="button" onClick={goToLogin} className="landing-btn landing-btn-solid" style={{ marginTop: '2.5rem' }}>
            Entrar al sistema
          </button>
        </section>
        <footer className="landing-wrap landing-footer">© {new Date().getFullYear()} Mi Fábrica</footer>
      </div>
    </div>
  );
};
