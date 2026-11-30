# Despliegue: Neon + Render + Vercel

Orden recomendado: **Neon → Render → Vercel → volver a Render → crear usuarios**.
Antes de empezar, el código debe estar en GitHub, en la rama que vayas a desplegar.

## 1. Neon (base de datos)

1. Crea un proyecto en <https://neon.com>. Región: la misma zona que usarás en Render (por ejemplo, *US East / Ohio*).
2. Pulsa **Connect** y copia la cadena `postgresql://...`. Es secreta: no la compartas ni la subas a git.
3. Las tablas se crean solas la primera vez que arranca el servidor.

## 2. Render (servidor)

**New → Web Service**, elige el repositorio y configura:

| Campo | Valor |
|---|---|
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Region | La más cercana a la de Neon |
| Instance Type | Free |

Variables de entorno (**Environment**):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La cadena de Neon |
| `JWT_SECRET` | Texto aleatorio de 32+ caracteres (botón **Generate**) |
| `TRUST_PROXY` | `1` |
| `NODE_VERSION` | `22` |
| `CORS_ORIGIN` | Se completa en el paso 4 |
| `KEEP_ALIVE_HOURS` | `6-22` (opcional) |
| `SUPERADMIN_USERNAME` | 5 o más caracteres: letras, números, punto o guion. No `admin` |
| `SUPERADMIN_PASSWORD` | 12 a 72 caracteres, variada y sin el usuario dentro |

Cuando termine, abre `https://TU-SERVICIO.onrender.com/api/health`. Debe responder `{"ok":true}`.

## 3. Vercel (pantallas)

**Add New → Project**, elige el repositorio y configura:

| Campo | Valor |
|---|---|
| Root Directory | `frontend` |
| Framework | Vite |
| Variable `VITE_API_URL` | `https://TU-SERVICIO.onrender.com` (sin `/` al final) |

> Si cambias `VITE_API_URL`, hay que volver a desplegar (**Redeploy**).
> Si el servidor usa un dominio propio, agrégalo en `connect-src` dentro de `frontend/vercel.json`.

## 4. Volver a Render

En `CORS_ORIGIN` escribe la dirección de Vercel, por ejemplo `https://tu-proyecto.vercel.app`
(sin `/` al final; si luego agregas un dominio propio, sepáralos con coma). Guarda y espera a que reinicie.

## 5. Crear los usuarios

El super administrador se crea solo al arrancar, con `SUPERADMIN_USERNAME` y `SUPERADMIN_PASSWORD`.
Si no cumplen las reglas, el registro (**Logs**) de Render muestra `[Super admin] NO se creó` y el motivo.

1. En la web, haz **doble toque en el logo** del login (o abre la dirección terminada en `/superadmin`) y entra como super administrador.
2. Crea el usuario del cliente y entrégale la contraseña temporal.
3. El cliente entra, cambia su contraseña y completa **Datos de mi negocio** (logo, WhatsApp, dirección, domicilio).

Para cambiar la contraseña del super administrador, edita la variable en Render y guarda.

## 6. Comprobar antes de entregar

- [ ] `https://tu-proyecto.vercel.app/` muestra el login.
- [ ] `https://tu-proyecto.vercel.app/tienda/` muestra la tienda con logo y productos.
- [ ] Un pedido de prueba desde la tienda aparece en **Pedidos** (luego cancélalo).
- [ ] En el Android: Menú → **Notificaciones** → **Activar** → **Enviar una de prueba**.
- [ ] En Chrome: ⋮ → **Agregar a pantalla principal**.

## Qué esperar en el plan gratuito

- Render se duerme tras 15 minutos sin uso. El sistema se llama a sí mismo de 6 a. m. a 10 p. m. (hora de Colombia).
  No puede despertarse solo: la primera visita del día puede tardar cerca de un minuto. Para evitarlo, programa en
  <https://cron-job.org> una llamada a `/api/health` cada mañana a las 5:55.
- Fuera de ese horario no salen recordatorios de cuotas. Un pedido nuevo despierta el servidor y sí se avisa.
- Render da 750 horas gratis al mes; Neon, un cupo mensual de horas de cómputo. Revisa ambos paneles la primera semana.
- No cargues datos de ejemplo (`npm run demo`) en la base real.
