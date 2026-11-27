# PrimeCore — Sistema Integral de Gestión Cárnica, Finanzas y Tienda Online

**PrimeCore** es una aplicación web **Full-Stack (Frontend + Backend API REST + Base de Datos SQLite + Autenticación JWT)** diseñada para pequeñas y medianas fábricas de carnes de hamburguesa (configurada inicialmente para **Fábrica de Carnes Yuri**).

Su objetivo principal es **eliminar el control manual en papel** y darle al negocio control real y sincronizado en todos los dispositivos sobre:
- Cuánto cuesta realmente producir cada paquete de carne según sus insumos y recetas.
- Cuánto dinero entra, en qué se gasta y cuál es la **ganancia neta real** (diaria, semanal y mensual).
- Quiénes son los **clientes estrella** y cuántos paquetes compran cada semana.
- Cómo organizar y **salir más rápido de los créditos y deudas**.
- Vender directamente al público y a restaurantes mediante una **Tienda Online pública conectada a la base de datos** que registra los pedidos automáticamente en el panel administrativo y abre **WhatsApp** con el pedido listo.

---

## Arquitectura y Seguridad Implementada

- **Backend REST API (`server/index.ts`):** Express 5 + TypeScript + validación estricta con **Zod** + cabeceras de seguridad **Helmet** + limitación de peticiones (rate limiting) en login y pedidos públicos.
- **Base de Datos Relacional Persistente (`server/db.ts`):** SQLite nativo de Node (`node:sqlite`, modo WAL con claves foráneas y transacciones ACID) almacenada en `server/data/primecore.db` con 13 tablas relacionales (`users`, `business_config`, `ingredients`, `ingredient_purchases`, `products`, `product_recipes`, `customers`, `orders`, `order_items`, `cash_transactions`, `credits`, `credit_payments`, `roadmap_votes`).
- **Autenticación y Separación Público / Privado (`server/auth.ts`):**
  - El **Panel Administrativo** está protegido por inicio de sesión con contraseña cifrada (`bcryptjs`) y tokens firmados (`JWT`).
  - La **Tienda Online pública (`#tienda`)** no requiere inicio de sesión, solo expone productos activos y stock disponible (nunca filtra recetas, costos, finanzas ni datos privados), y al confirmar un pedido el **servidor calcula precios reales, valida existencias, descuenta stock atómicamente y guarda el pedido en SQLite**.
- **100% compatible con celular (Mobile-First):** Navegación lateral en escritorio, menú deslizable y barra inferior en smartphones.

---

## Módulos del Sistema

1. **Inicio / Resumen General (`DashboardPage`):** Selector *Hoy / 7 Días / Mes*, KPIs de ganancia real, ventas, gastos y deudas, flujo de caja, alertas de stock bajo y accesos rápidos.
2. **Inventario y Costos de Producción (`InventoryPage`):** Productos de venta con ofertas, visibilidad en tienda y recetas conectadas a insumos para calcular costo y margen en vivo; gestión de insumos con historial de compras y variación de precios.
3. **Caja Diaria (`CashPage`):** Venta rápida (descuenta stock y registra pedido + ingreso en una sola transacción), ingresos y egresos por categoría y medio de pago.
4. **Pedidos (`OrdersPage`):** Recibe automáticamente los pedidos realizados desde la Tienda Online por cualquier cliente, gestión por estados (`Pendiente` → `En Preparación` → `En Camino` → `Entregado`), cobro automático a Caja y contacto WhatsApp.
5. **Clientes Estrella (`CustomersPage`):** Seguimiento de volumen semanal y mensual por cliente (ej. *Restaurante El Mesón — 80 paq/semana*), facturación y recordatorios por WhatsApp.
6. **Ganancias, Finanzas y Créditos (`FinancePage`):** Estado de Resultados simplificado, medidor visual de Punto de Equilibrio, distribución de egresos y **Simulador de Aceleración de Créditos** (abonos extra a capital).
7. **Pronóstico y Estadísticas (`StatsPage`):** Proyección de ventas del próximo mes, ranking de productos/clientes y cálculo automático de insumos a comprar cruzando demanda proyectada contra recetas y stock.
8. **Tienda Online Pública (`StorefrontPage`):** Catálogo en `#tienda` sincronizado en tiempo real con SQLite, carrito interactivo, elección obligatoria de **Domicilio** o **Recoger en Punto** y mensaje preescrito hacia WhatsApp.
9. **Futuras Actualizaciones (`UpdatesPage`):** Hoja de ruta de mejoras futuras con votación guardada en base de datos.

---

## Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS 4, Lucide React, Recharts |
| **Backend** | Node.js 24, Express 5, TypeScript (`tsx`), Zod, Helmet, CORS |
| **Autenticación** | `bcryptjs` (hash de contraseñas) + `jsonwebtoken` (JWT) |
| **Base de Datos** | SQLite relacional nativo (`node:sqlite` en modo WAL) |

---

## Estructura del Proyecto

```text
Sistema_Yuri/
├── InformacionSYS.txt               # Requerimientos originales del negocio
├── README.md                        # Documentación general del proyecto
├── index.html                       # Entrada HTML
├── package.json                     # Dependencias y scripts (full-stack dev / build / start)
├── vite.config.ts                   # Configuración Vite + proxy /api -> localhost:4000
├── tsconfig.json / tsconfig.*.json  # Configuración TypeScript
├── public/
│   └── images/                      # Fotografías comerciales de los productos
│       ├── carne-clasica.jpg
│       ├── carne-angus.jpg
│       ├── carne-pollo.jpg
│       └── carne-bbq.jpg
├── server/
│   ├── index.ts                     # API REST Express, rutas públicas/privadas y servidor estático
│   ├── db.ts                        # Esquema SQLite (13 tablas), seed inicial y consultas
│   ├── auth.ts                      # Middleware JWT y rate limiter
│   └── data/                        # Carpeta de la base de datos SQLite local (ignorada en Git)
└── src/
    ├── main.tsx                     # Punto de montaje React
    ├── App.tsx                      # Control de sesión, rutas admin y tienda pública (#tienda)
    ├── index.css                    # Sistema de diseño y estilos globales
    ├── types/index.ts               # Tipos TypeScript compartidos entre frontend y backend
    ├── services/api.ts              # Cliente HTTP con manejo automático de Bearer JWT
    ├── context/StoreContext.tsx     # Estado global sincronizado en vivo con la API REST
    ├── data/seedData.ts             # Datos iniciales de demostración
    ├── utils/calculations.ts        # Costeo por receta, simulador de créditos, pronóstico y WhatsApp
    ├── components/
    │   ├── layout/AppLayout.tsx     # Navegación escritorio, móvil, barra inferior y cierre de sesión
    │   └── ui/                      # BrandLogo, Controls, KpiCard, Modal, Panel, PeriodSelector
    └── pages/                       # LoginPage + los 9 módulos completos del sistema
```

---

## Instalación y Ejecución

Requisitos previos: **Node.js 22.5+ / 24+** (incluye `node:sqlite` nativo) y **npm**.

```bash
# 1. Clonar el repositorio
git clone https://github.com/Novato777/yuri_system.git
cd yuri_system

# 2. Instalar dependencias
npm install

# 3. Iniciar Frontend + Backend juntos (desarrollo)
npm run dev
```

- **Panel Administrativo:** `http://localhost:5173/`
- **Tienda Online Pública:** `http://localhost:5173/#tienda`
- **API Backend:** `http://localhost:4000/api/health`

### Credenciales de acceso inicial
- **Usuario:** `admin`
- **Contraseña inicial:** `yuri2026` *(se recomienda cambiarla usando `ADMIN_INITIAL_PASSWORD` en producción o mediante `POST /api/auth/change-password`)*.

### Despliegue en Producción (Un solo servidor)

```bash
# Compilar frontend en dist/
npm run build

# Ejecutar el servidor Express (sirve la API + frontend compilado + SQLite)
npm start
```

Variables de entorno opcionales para producción:
- `PORT` (por defecto `4000`)
- `JWT_SECRET` (clave secreta larga para firmar tokens JWT)
- `DB_PATH` (ruta personalizada del archivo `.db` en volumen persistente)
- `ADMIN_INITIAL_PASSWORD` (contraseña inicial del administrador al crear la base por primera vez)
