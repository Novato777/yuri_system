# PrimeCore — Sistema Integral de Gestión Cárnica, Finanzas y Tienda Online

**PrimeCore** es una aplicación web **Full-Stack** (Frontend React + Backend API REST + SQLite + autenticación JWT) para fábricas de carnes de hamburguesa (configurada para **Fábrica de Carnes Yuri**). Reemplaza el control en papel con control real del negocio: costos de producción por receta, caja, pedidos, clientes estrella, finanzas, créditos, pronóstico y una **Tienda Online pública** que registra pedidos y los envía por WhatsApp.

El proyecto está dividido en **dos aplicaciones independientes**, cada una con su propio `package.json`, para desplegarlas por separado.

```text
Sistema_Yuri/
├── backend/        # API REST Express + SQLite + JWT   (despliegue independiente)
├── frontend/       # App React + Vite + Tailwind        (despliegue independiente)
├── package.json    # Scripts de conveniencia para desarrollo local (dev / build / start)
├── InformacionSYS.txt
└── README.md
```

---

## Módulos

1. **Inicio:** KPIs de ganancia real, ventas, gastos y deudas (Hoy / 7 Días / Mes), alertas y accesos rápidos.
2. **Inventario y Costos:** productos de venta con ofertas y visibilidad en tienda; recetas ligadas a insumos que calculan costo y margen en vivo; historial de compras.
3. **Caja:** venta rápida, ingresos y egresos por categoría y medio de pago.
4. **Pedidos:** recibe automáticamente los pedidos de la tienda; estados `Pendiente → En Preparación → En Camino → Entregado`; cobro que alimenta Caja.
5. **Clientes Estrella:** volumen semanal/mensual por cliente y recordatorios por WhatsApp.
6. **Ganancias y Créditos:** estado de resultados, punto de equilibrio y simulador de abonos extra a capital.
7. **Pronóstico:** ventas del próximo mes e insumos a comprar según recetas y stock.
8. **Tienda Online (`#tienda`):** pública, sin login; carrito, domicilio o recoger en punto y mensaje preescrito a WhatsApp.
9. **Novedades:** hoja de ruta de futuras mejoras.

## Seguridad

- Panel administrativo protegido con login (`bcryptjs` + JWT).
- La tienda pública nunca expone recetas, costos ni finanzas; el servidor recalcula precios, valida stock y lo descuenta de forma transaccional.
- Validación con Zod, cabeceras Helmet, rate limiting en login y pedidos públicos, y CORS configurable.

---

## Estructura

```text
backend/
├── package.json
├── tsconfig.json
├── .env.example              # PORT, JWT_SECRET, DB_PATH, CORS_ORIGIN, ADMIN_INITIAL_PASSWORD
├── data/                     # Base SQLite (primecore.db, ignorada en Git)
└── src/
    ├── index.ts              # Rutas API públicas y protegidas
    ├── db.ts                 # Esquema (13 tablas), seed y consultas
    ├── auth.ts               # JWT y rate limiter
    └── shared/               # types, seedData y calculations (copia propia: el backend no depende del frontend)

frontend/
├── package.json
├── vite.config.ts            # Proxy /api -> localhost:4000 en desarrollo
├── .env.example              # VITE_API_URL
├── index.html
├── public/images/            # Fotos de productos
└── src/
    ├── App.tsx  main.tsx  index.css
    ├── services/api.ts       # Cliente HTTP con JWT (usa VITE_API_URL)
    ├── context/StoreContext.tsx
    ├── components/           # layout/ y ui/
    ├── pages/                # Login + 9 módulos
    ├── types/  data/  utils/
```

> `backend/src/shared/*` y `frontend/src/{types,data,utils}` contienen el mismo modelo de dominio. Si cambias un tipo o una fórmula, actualiza ambas copias.

---

## Desarrollo local

Requisitos: **Node.js 22.5+** (incluye `node:sqlite`).

```bash
git clone https://github.com/Novato777/yuri_system.git
cd yuri_system
npm run install:all     # instala backend, frontend y raíz
npm run dev             # levanta API (4000) y web (5173) juntos
```

- Panel: http://localhost:5173/  ·  Tienda: http://localhost:5173/#tienda  ·  API: http://localhost:4000/api/health
- Acceso inicial: usuario `admin`, contraseña `yuri2026` (cámbiala con `ADMIN_INITIAL_PASSWORD` antes del primer arranque o con `POST /api/auth/change-password`).

También se puede trabajar cada app por separado: `npm run dev --prefix backend` y `npm run dev --prefix frontend`.

---

## Despliegue

### Opción A — Separado (recomendado)

**Backend** (Render, Railway, Fly.io, VPS...), carpeta raíz `backend/`:

```bash
npm install
npm start
```

Variables: `PORT`, `JWT_SECRET` (obligatoria, larga y aleatoria), `ADMIN_INITIAL_PASSWORD`, `DB_PATH` (apuntando a un **volumen persistente**), `CORS_ORIGIN` (URL del frontend, p. ej. `https://tutienda.com`).

**Frontend** (Vercel, Netlify, Cloudflare Pages...), carpeta raíz `frontend/`:

```bash
npm install
npm run build        # genera frontend/dist
```

Variable de build: `VITE_API_URL=https://api.tudominio.com` (URL del backend, sin `/` final). Configura la redirección SPA a `index.html`.

### Opción B — Un solo servidor

```bash
npm run build        # compila el frontend
npm start            # el backend sirve la API y frontend/dist
```

Usa `FRONTEND_DIST` si la carpeta compilada está en otra ruta.
