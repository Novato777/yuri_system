# PrimeCore — Sistema Integral de Gestión Cárnica, Finanzas y Tienda Online

**PrimeCore** es una aplicación web **Full-Stack** (Frontend React + Backend API REST + SQLite + autenticación JWT) para fábricas de carnes de hamburguesa. Reemplaza el control en papel con control real del negocio: costos de producción por receta, caja, pedidos, clientes estrella, finanzas, créditos, pronóstico y una **Tienda Online pública** que registra pedidos y los envía por WhatsApp.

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
8. **Tienda Online (`/tienda/`):** aplicación aparte, pública y sin login; logo y datos del negocio, carrito, domicilio o recoger en punto y mensaje a WhatsApp.
9. **Novedades:** hoja de ruta de futuras mejoras.
10. **Apoyo:** explicación sencilla de cada módulo.

El sistema administrativo vive en la raíz **`/`** (abre el login). La tienda no tiene enlaces hacia él ni carga su código.

## Notificaciones al celular

- Se activan en el menú, opción **Notificaciones**. Avisan pedidos nuevos de la tienda, productos agotados o por acabarse y cuotas que vencen hoy o mañana.
- Requieren **HTTPS** (o localhost). En iPhone hay que agregar antes la página a la pantalla de inicio.
- Con el sistema abierto suena un timbre propio; cerrado, el tono de notificaciones del celular.
- Las claves se generan solas y se guardan en la base de datos. Opcional: `VAPID_SUBJECT=mailto:tu-correo`.
- Los recordatorios de cuotas necesitan que el servidor esté encendido (un hosting que se duerma no los envía).

---

## Seguridad

- **Sesiones:** login con `bcryptjs` + JWT (HS256, 7 días). Cambiar la contraseña **cierra la sesión en todos los demás equipos**.
- **Sin usuarios ni contraseñas por defecto:** el sistema arranca vacío. En producción el servidor no arranca sin `JWT_SECRET`.
- **Roles separados:** el super administrador solo gestiona usuarios (no ve datos del negocio) y su sesión dura 30 minutos.
- **Fuerza bruta:** límite de intentos por IP y bloqueo de 15 min por usuario tras 5 contraseñas erradas.
- **Tienda pública:** nunca expone recetas, costos ni finanzas; el servidor recalcula precios, descuenta el stock de forma atómica (nunca vende de más), limita cantidades por pedido y pedidos por hora. Cancelar un pedido devuelve los paquetes al inventario.
- **Validación:** todos los datos de entrada pasan por Zod (montos, fechas, categorías, teléfonos, imágenes, configuración).
- **Navegador:** cabeceras Helmet con Content-Security-Policy estricta, `frame-ancestors 'none'` y CORS cerrado por defecto.
- **Errores:** nunca se envían detalles internos al navegador.
- **Datos:** la base SQLite y la clave local viven en `backend/data/`, excluida de git. Haz copias de seguridad de esa carpeta.

---

## Estructura

```text
backend/
├── package.json
├── tsconfig.json
├── .env.example              # PORT, JWT_SECRET, DB_PATH, CORS_ORIGIN, TRUST_PROXY
├── data/                     # Base SQLite (primecore.db, ignorada en Git)
└── src/
    ├── index.ts              # Rutas API públicas y protegidas
    ├── db.ts                 # Esquema y consultas
    ├── auth.ts               # JWT, roles y rate limiter
    ├── superadmin.ts         # Gestión de usuarios
    ├── users.ts              # Reglas de credenciales
    ├── scripts/              # create-superadmin
    └── shared/               # types y calculations (copia propia: el backend no depende del frontend)

frontend/
├── package.json
├── vite.config.ts            # Proxy /api -> localhost:4000 en desarrollo
├── .env.example              # VITE_API_URL
├── index.html
├── public/images/            # Fotos de productos
└── src/
    ├── App.tsx  main.tsx  index.css   # Sistema (entra por index.html)
    ├── store/                # Tienda pública (entra por tienda/index.html)
    ├── services/api.ts       # Cliente HTTP con JWT (usa VITE_API_URL)
    ├── context/StoreContext.tsx
    ├── components/           # layout/ y ui/
    ├── pages/                # Login + módulos del sistema
    ├── types/  utils/
```

> `backend/src/shared/*` y `frontend/src/{types,utils}` contienen el mismo modelo de dominio. Si cambias un tipo o una fórmula, actualiza ambas copias.

---

## Desarrollo local

Requisitos: **Node.js 22.5+** (incluye `node:sqlite`).

```bash
git clone https://github.com/Novato777/yuri_system.git
cd yuri_system
npm run install:all     # instala backend, frontend y raíz
npm run dev             # levanta API (4000) y web (5173) juntos
```

- Sistema: http://localhost:5173/  ·  Tienda: http://localhost:5173/tienda/  ·  API: http://localhost:4000/api/health

También se puede trabajar cada app por separado: `npm run dev --prefix backend` y `npm run dev --prefix frontend`.

---

## Primer ingreso: super administrador y usuarios

El sistema no trae usuarios, contraseñas ni datos de ejemplo.

1. **Crea el super administrador** en una terminal interactiva (PowerShell o la de VS Code):

   ```bash
   npm run superadmin
   ```

   Tú eliges el usuario y la contraseña (o dejas que genere una aleatoria). No quedan escritos en ningún archivo; solo se guarda su versión cifrada. Guárdalos en un gestor de contraseñas. Si los olvidas, ejecuta el comando otra vez para reemplazarlos.

2. Abre `/` y, en la pantalla de inicio de sesión, **haz doble clic (o doble toque) en el logo**.
3. Entra como super administrador y **crea a la persona** que usará el sistema. Se genera una contraseña temporal que se muestra una sola vez.
4. Esa persona entra por el inicio de sesión normal, crea su propia contraseña y completa **Datos de mi negocio** (WhatsApp, dirección y domicilio).

> El doble clic solo oculta la entrada de la vista; la protección real es la contraseña del super administrador.

### Datos de demostración (opcional)

Para mostrar cómo funciona cada módulo con información ficticia:

```bash
npm run demo              # carga los datos de ejemplo
npm run demo -- --borrar  # quita solo los de ejemplo, antes de empezar a usarlo de verdad
```

---

## Despliegue

### Opción A — Separado (recomendado)

**Backend** (Render, Railway, Fly.io, VPS...), carpeta raíz `backend/`:

```bash
npm install
npm start
```

Variables (ver `backend/.env.example`):

| Variable | ¿Obligatoria? | Para qué |
|---|---|---|
| `JWT_SECRET` | **Sí** (el servidor no arranca sin ella) | Clave aleatoria de 32+ caracteres para firmar sesiones |
| `DB_PATH` | Recomendada | Ruta en un **volumen persistente** con copias de seguridad |
| `CORS_ORIGIN` | Solo si el frontend está en otro dominio | Ej. `https://tutienda.com` (nunca `*`) |
| `TRUST_PROXY` | Si hay proxy/hosting delante | `1` para que el límite de intentos funcione por cliente |

`npm start` arranca en **modo producción** (exige `JWT_SECRET`). Usa siempre **HTTPS** en el dominio público.

**Frontend** (Vercel, Netlify, Cloudflare Pages...), carpeta raíz `frontend/`:

```bash
npm install
npm run build        # genera frontend/dist
```

Variable de build: `VITE_API_URL=https://api.tudominio.com` (URL del backend, sin `/` final). Configura las redirecciones: `/tienda/*` → `/tienda/index.html` y el resto → `/index.html`. No guardes en caché los archivos `.html`.

### Opción B — Un solo servidor

```bash
npm run build        # compila el frontend
npm start            # el backend sirve la API y frontend/dist
```

En el servidor, crea el super administrador una vez con `npm run superadmin` (con el mismo `DB_PATH` que usa la aplicación).

Usa `FRONTEND_DIST` si la carpeta compilada está en otra ruta.

> **Si despliegas el frontend por separado** (Opción A), configura en ese hosting las mismas cabeceras de seguridad (CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), porque en ese caso no las envía el backend.
