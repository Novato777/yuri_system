# PrimeCore — Sistema Integral de Gestión Cárnica, Finanzas y Tienda Online

**PrimeCore** es una aplicación web diseñada bajo un concepto **SaaS Premium – Modern Enterprise Dashboard** para pequeñas y medianas fábricas de carnes de hamburguesa (configurada inicialmente para **Fábrica de Carnes Yuri**).

Su objetivo principal es **eliminar el control manual en papel** y darle al negocio visibilidad total en tiempo real sobre:
- Cuánto cuesta realmente producir cada paquete de carne según sus insumos.
- Cuánto dinero entra, en qué se gasta y cuál es la **ganancia neta real** (diaria, semanal y mensual).
- Quiénes son los **clientes estrella** y cuántos paquetes compran cada semana.
- Cómo organizar y **salir más rápido de los créditos y deudas**.
- Vender directamente al público y a restaurantes mediante una **Tienda Online conectada al inventario** con confirmación automática por **WhatsApp**.

---

## Principios de Diseño y Experiencia de Usuario

- **Interfaz limpia y fácil de entender:** Lenguaje claro sin tecnicismos contables complejos, pensada para operarse en segundos.
- **Identidad visual moderna:** Paleta empresarial en azul noche, grafito, blanco y acentos azul eléctrico, acompañada de iconografía **Lucide** y gráficos interactivos **Recharts**.
- **100% compatible con celular (Mobile-First):** Navegación lateral en escritorio, menú deslizable y **barra de navegación inferior tipo app móvil** en smartphones, con tablas adaptables y botones táctiles.
- **Datos reactivos en tiempo real:** Todos los módulos están conectados entre sí y persisten automáticamente en `localStorage` (con opción de restaurar datos de demostración en un clic).

---

## Módulos del Sistema

### 1. Resumen General (`DashboardPage`)
- Selector de periodo **Hoy / 7 Días / Mes**.
- Indicadores principales: **Ganancia Neta Real**, **Ingresos por Ventas**, **Gastos e Insumos** y **Saldo Total de Créditos**.
- Accesos directos en un toque para registrar ventas, revisar costos, planificar créditos o abrir la tienda.
- Gráfico de flujo de caja (*Dinero que Entra vs. Dinero que Sale*), alertas de stock bajo, top clientes estrella y pedidos recientes.

### 2. Inventario y Costos de Producción (`InventoryPage`)
- **Productos de Venta:** Gestión de stock rápido (`+` / `-`), precios, **ofertas promocionales** con etiqueta, interruptor de visibilidad en la Tienda Online y **receta vinculada a insumos** que calcula automáticamente el costo de producción, ganancia por paquete y margen porcentual.
- **Insumos y Materia Prima:** Control de existencias, costo unitario, proveedor, **historial de compras y variación de precios**, y registro de compras con descuento opcional automático en Caja.

### 3. Caja Diaria (`CashPage`)
- Control de entradas y salidas con filtro de periodo y tipo (*Todos / Ingresos / Egresos*).
- **Venta Rápida** que descuenta inventario, crea el pedido y suma el ingreso a Caja en un solo paso.
- Registro manual de ingresos y gastos operativos (insumos, arriendo, servicios, nómina, transporte, créditos) por medio de pago (*Efectivo, Transferencia, Nequi / Daviplata*).

### 4. Pedidos (`OrdersPage`)
- Historial centralizado de pedidos provenientes de la **Tienda Online**, WhatsApp y ventas directas.
- Flujo visual por estado: `Pendiente` → `En Preparación` → `En Camino` → `Entregado`.
- Distinción clara entre **Domicilio** (con dirección) y **Recoger en Punto**.
- Cobro en un clic (registra el ingreso automáticamente en Caja) y contacto directo por WhatsApp.

### 5. Clientes Estrella (`CustomersPage`)
- Seguimiento de restaurantes, hamburgueserías, distribuidores y clientes particulares (ej. *Restaurante El Mesón — 80 paquetes/semana*).
- Muestra volumen semanal, compras del mes, total facturado, producto favorito y botón para enviar recordatorio de pedido por WhatsApp.

### 6. Finanzas y Control de Créditos (`FinancePage`)
- **Salud Financiera:** Estado de Resultados simplificado (*Ventas − Costo de Producción − Gastos Operativos − Cuotas de Crédito = Ganancia Neta Real*), medidor visual de **Punto de Equilibrio** (paquetes necesarios para cubrir costos fijos) y gráfico donut de distribución de egresos.
- **Créditos y Deudas:** Registro de créditos con monto, interés mensual, cuota y día de pago. Incluye recomendación de prioridad (mayor tasa primero), registro de cuotas/abonos a capital y un **Simulador Interactivo** para calcular cuántos meses e intereses se ahorran haciendo abonos extra mensuales.

### 7. Estadísticas y Predicción (`StatsPage`)
- Motor analítico activo desde el primer registro de datos.
- Proyecta las **ventas del próximo mes** (dinero y paquetes) frente al comportamiento actual.
- Identifica los **productos con más movimiento** y los **clientes que más compran**.
- Calcula automáticamente **cuántos insumos se necesitarán comprar** el próximo mes cruzando la demanda estimada con las recetas y el stock actual.

### 8. Tienda Online con WhatsApp (`StorefrontPage`)
- Accesible desde el panel o directamente mediante el enlace público `#tienda`.
- Alimentada automáticamente desde el inventario (solo productos activos con stock disponible, respetando precios y ofertas).
- Catálogo visual con fotos de producto, filtros por categoría/ofertas y **carrito de compras interactivo**.
- Al confirmar, realiza la sumatoria total, pregunta obligatoriamente si el pedido es **A Domicilio** o **Recoger en Punto**, registra el pedido automáticamente en el módulo de **Pedidos** y abre **WhatsApp** con el mensaje preescrito detallando cada producto y su valor.

### 9. Futuras Actualizaciones (`UpdatesPage`)
- Vitrina informativa de anuncios (*Próximamente — no disponible en demo*) con mejoras propuestas para futuras fases (Facturación Electrónica DIAN, Trazabilidad de Lotes/INVIMA, Bot de WhatsApp, Control de Mermas, App de Repartidores, Multiusuario en la Nube, Conciliación Bancaria y Asesor IA) con votación interactiva de prioridad.

---

## Stack Tecnológico

| Tecnología | Uso |
| :--- | :--- |
| **React 19 + TypeScript** | Arquitectura modular de interfaz y tipado estricto |
| **Vite 6** | Entorno de desarrollo rápido y empaquetado de producción |
| **Tailwind CSS 4** | Sistema de diseño responsivo y utilidades de estilo |
| **Lucide React** | Iconografía moderna y uniforme en todos los módulos |
| **Recharts** | Gráficos interactivos financieros, de flujo de caja y predicción |
| **LocalStorage API** | Persistencia local inmediata del estado de la aplicación |

---

## Estructura del Proyecto

```text
Sistema_Yuri/
├── InformacionSYS.txt               # Documento original de requerimientos del negocio
├── index.html                       # Entrada HTML, fuentes tipográficas y metadatos móviles
├── package.json                     # Dependencias y scripts de desarrollo/compilación
├── tsconfig.json                    # Configuración base de TypeScript
├── tsconfig.app.json                # Configuración TS para el código de la aplicación
├── tsconfig.node.json               # Configuración TS para tooling (Vite)
├── vite.config.ts                   # Configuración de Vite y plugin de Tailwind CSS
├── public/
│   └── images/                      # Fotografías comerciales de productos para inventario y tienda
│       ├── carne-clasica.jpg
│       ├── carne-angus.jpg
│       ├── carne-pollo.jpg
│       └── carne-bbq.jpg
└── src/
    ├── main.tsx                     # Punto de montaje de React
    ├── App.tsx                      # Enrutamiento de módulos y vista pública (#tienda)
    ├── index.css                    # Estilos globales, tema de colores y microanimaciones
    ├── types/
    │   └── index.ts                 # Interfaces y tipos de dominio (productos, insumos, caja, pedidos, créditos)
    ├── data/
    │   └── seedData.ts              # Datos iniciales realistas para demostración inmediata
    ├── context/
    │   └── StoreContext.tsx         # Estado global reactivo, persistencia y operaciones entre módulos
    ├── utils/
    │   └── calculations.ts          # Costeo por receta, simulador de créditos, pronósticos y generador WhatsApp
    ├── components/
    │   ├── layout/
    │   │   └── AppLayout.tsx        # Sidebar escritorio, cabecera, menú móvil y barra inferior
    │   └── ui/
    │       ├── BrandLogo.tsx        # Identidad visual y logotipo PrimeCore
    │       ├── Controls.tsx         # Controles segmentados, buscadores, campos y estados vacíos
    │       ├── KpiCard.tsx          # Tarjetas de indicadores clave y métricas destacadas
    │       ├── Modal.tsx            # Ventana modal responsiva (sheet en móvil / diálogo en escritorio)
    │       ├── Panel.tsx            # Contenedor estructurado con cabecera, scroll interno y pie
    │       └── PeriodSelector.tsx   # Selector de periodo Hoy / 7 Días / Mes
    └── pages/
        ├── DashboardPage.tsx        # Resumen ejecutivo y alertas rápidas
        ├── InventoryPage.tsx        # Productos de venta, ofertas, recetas e insumos
        ├── CashPage.tsx             # Caja diaria, ventas rápidas, ingresos y egresos
        ├── OrdersPage.tsx           # Gestión de pedidos y estados de entrega
        ├── CustomersPage.tsx        # Clientes estrella y control de volumen semanal
        ├── FinancePage.tsx          # Estado de resultados, punto de equilibrio y créditos
        ├── StatsPage.tsx            # Estadísticas en vivo y predicción del próximo mes
        ├── StorefrontPage.tsx       # Tienda virtual pública con carrito y envío a WhatsApp
        └── UpdatesPage.tsx          # Hoja de ruta y anuncios de futuras actualizaciones
```

---

## Instalación y Ejecución Local

Requisitos previos: **Node.js 18+** y **npm**.

```bash
# 1. Clonar el repositorio
git clone https://github.com/Novato777/yuri_system.git
cd yuri_system

# 2. Instalar dependencias
npm install

# 3. Iniciar servidor de desarrollo
npm run dev
```

La aplicación quedará disponible en `http://localhost:5173/` y la vista directa de la tienda en `http://localhost:5173/#tienda`.

### Otros comandos disponibles

```bash
# Verificar tipos TypeScript y generar build de producción en dist/
npm run build

# Previsualizar el build de producción localmente
npm run preview
```

---

## Personalización Rápida

- **Datos del negocio y WhatsApp:** Edita `INITIAL_CONFIG` en `src/data/seedData.ts` para ajustar el nombre de la fábrica, número de WhatsApp receptor de pedidos, dirección de recogida y tarifa de domicilio.
- **Restaurar datos demo:** Desde el menú lateral puedes restablecer los datos iniciales en cualquier momento si realizaste pruebas.
