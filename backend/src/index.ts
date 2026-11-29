import './env'; // primero: carga variables de entorno
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  db,
  ensureConfig,
  getConfig,
  getFullState,
  getIngredients,
  getNextOrderCode,
  getOrders,
  getProducts,
  getPublicConfig,
  getPublicProducts,
  initSchema,
} from './db';
import {
  IS_PRODUCTION,
  clearFailedLogins,
  createRateLimiter,
  isLoginLocked,
  registerFailedLogin,
  requireAuth,
  requireSuperAdmin,
  signToken,
} from './auth';
import type { Role } from './auth';
import { createSuperAdminRouter } from './superadmin';
import { ensureSuperAdminFromEnv } from './users';
import { createPushRouter, initPush, notifyStoreOrder, startReminders } from './notifications';
import { startKeepAlive } from './keepAlive';
import { PHOTO_URL, servePhoto, uploadPhoto } from './photos';
import { calculateProductCost, getCurrentTime, getEffectivePrice, getTodayISO } from './shared/calculations';
import { Order, OrderItem } from './shared/types';

// Base vacía: sin usuarios ni datos de ejemplo. El super admin se crea con `npm run superadmin`
await initSchema();
await ensureConfig();
await ensureSuperAdminFromEnv();
const pushPublicKey = await initPush();

const app = express();
const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '0.0.0.0';

/* ==================== HELPERS ==================== */

/** Error con mensaje seguro para mostrar al usuario. Cualquier otro error se responde genérico. */
class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function sendError(res: Response, err: unknown, fallback: string) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('[API]', err);
  res.status(500).json({ error: fallback });
}

/** Devuelve solo mensajes escritos por nosotros (en español); los genéricos de Zod se reemplazan */
function firstIssue(error: z.ZodError, fallback: string) {
  const msg = error.issues[0]?.message;
  return msg && !/^(Invalid|Too |Unrecognized|Expected)/.test(msg) ? msg : fallback;
}

const newId = (prefix: string) => `${prefix}-${randomUUID()}`;

/* ==================== VALIDATORS ==================== */

const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito'] as const;
const CASH_CATEGORIES = [
  'Venta Directa',
  'Pedido Tienda',
  'Pago Cliente',
  'Compra Insumos',
  'Arriendo y Servicios',
  'Nómina y Mano de Obra',
  'Transporte y Domicilios',
  'Pago Crédito',
  'Otros Gastos',
  'Otros Ingresos',
] as const;

const money = z.number().min(0).max(10_000_000_000);
const positiveMoney = z.number().positive().max(10_000_000_000);
const idString = z.string().trim().min(1).max(80);
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida.')
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'Fecha inválida.');
const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Hora inválida.');
const phone = z
  .string()
  .trim()
  .max(40)
  .regex(/^[0-9+()\-\s]*$/, 'El teléfono solo puede tener números.');
/** Fotos: vacío (sin foto), una subida al sistema o un enlace https */
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || PHOTO_URL.test(v) || /^https:\/\/[^\s"'<>]+$/i.test(v), 'Imagen inválida.');

/**
 * Las operaciones que cambian datos se atienden de una en una: así dos pedidos o pagos simultáneos
 * no leen el mismo saldo, stock o número de pedido. Supone un solo servidor.
 */
let writeQueue: Promise<void> = Promise.resolve();
function serializeWrites(req: Request, res: Response, next: NextFunction) {
  const skip = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) || /^\/(auth\/login|superadmin\/login|push\/test)$/.test(req.path);
  if (skip) {
    next();
    return;
  }
  const previous = writeQueue;
  let release!: () => void;
  const done = new Promise<void>((resolve) => (release = resolve));
  // El siguiente espera a los anteriores Y a este, aunque este se abandone antes de su turno
  writeQueue = previous.then(() => done);
  void previous.then(() => {
    // Quien se desconectó mientras esperaba no se ejecuta
    if (res.destroyed) {
      release();
      return;
    }
    // Se libera cuando el servidor termina de responder, no cuando el celular pierde la señal
    const safety = setTimeout(release, 30_000);
    const end = res.end;
    res.end = function (this: Response, ...args: unknown[]) {
      clearTimeout(safety);
      release();
      return (end as (...a: unknown[]) => Response).apply(this, args);
    } as typeof res.end;
    next();
  });
}

/* ==================== SECURITY MIDDLEWARE ==================== */

// Detrás de un proxy/hosting (Render, Railway, Nginx...) define TRUST_PROXY=1 para ver la IP real
if (process.env.TRUST_PROXY) {
  const tp = process.env.TRUST_PROXY;
  app.set('trust proxy', /^\d+$/.test(tp) ? Number(tp) : tp === 'true' ? 1 : tp);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        // Permite usar el sistema en la red local por http (ej. desde el celular)
        upgradeInsecureRequests: null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

// CORS: solo si se definen dominios explícitos. Sin CORS_ORIGIN solo funciona desde el mismo dominio.
const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => o && o !== '*');
if (corsOrigins.length > 0) {
  app.use('/api', cors({ origin: corsOrigins, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
}

// El logo es lo único que pesa más: tiene su propio límite, aplicado después de verificar la sesión
const LOGO_PATH = '/api/config/logo';
const smallJson = express.json({ limit: '100kb' });
app.use((req, res, next) => (req.path === LOGO_PATH || req.path === '/api/photos' ? next() : smallJson(req, res, next)));

// Las fotos tienen su propio límite: la tienda pide muchas a la vez
app.get('/api/public/photos/:id', createRateLimiter(3000, 5 * 60 * 1000), servePhoto);

// Límite general para toda la API + límites específicos más estrictos
app.use('/api', createRateLimiter(600, 5 * 60 * 1000));
const loginLimiter = createRateLimiter(10, 15 * 60 * 1000);
const publicOrderLimiter = createRateLimiter(8, 15 * 60 * 1000);
const publicOrderGlobalLimiter = createRateLimiter(60, 60 * 60 * 1000, () => 'global');

// Las respuestas de la API nunca se guardan en caché (datos privados del negocio)
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

/* ==================== HEALTH ==================== */

app.use('/api', serializeWrites);

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true });
});

/* ==================== AUTH ==================== */

const loginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(200),
});

// Hash ficticio para que el tiempo de respuesta sea igual exista o no el usuario
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), 12);

async function getUserPhoto(userId: string): Promise<string> {
  const row = (await db.prepare('SELECT photo FROM users WHERE id = ?').get(userId)) as { photo: string } | undefined;
  return row?.photo ?? '';
}

async function getMustChange(userId: string): Promise<boolean> {
  const row = (await db.prepare('SELECT must_change_password FROM users WHERE id = ?').get(userId)) as
    | { must_change_password: number }
    | undefined;
  return Boolean(row?.must_change_password);
}

/** Login por rol: cada puerta solo acepta cuentas de su tipo y responde igual ante cualquier fallo */
function loginHandler(role: Role) {
  return async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Ingresa usuario y contraseña válidos.' });
      return;
    }

    const { username, password } = parsed.data;
    const lockKey = `${role}:${username}`;
    const lockedMs = isLoginLocked(lockKey);
    if (lockedMs > 0) {
      res.status(429).json({
        error: `Demasiados intentos fallidos. Espera ${Math.ceil(lockedMs / 60000)} minutos e inténtalo de nuevo.`,
      });
      return;
    }

    const user = (await db
      .prepare(
        `SELECT id, username, password_hash, full_name, role, token_version FROM users
         WHERE LOWER(username) = LOWER(?) AND role = ? AND active = 1`
      )
      .get(username, role)) as
      | { id: string; username: string; password_hash: string; full_name: string; role: string; token_version: number }
      | undefined;

    const valid = bcrypt.compareSync(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !valid) {
      registerFailedLogin(lockKey);
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }
    clearFailedLogins(lockKey);

    const payload = { userId: user.id, username: user.username, fullName: user.full_name, role: user.role };
    const token = signToken(payload, Number(user.token_version));
    res.json({ token, user: { ...payload, photo: await getUserPhoto(user.id) }, mustChangePassword: await getMustChange(user.id) });
  };
}

app.post('/api/auth/login', loginLimiter, loginHandler('admin'));
app.post('/api/superadmin/login', createRateLimiter(5, 15 * 60 * 1000), loginHandler('superadmin'));
app.use('/api/superadmin', requireSuperAdmin, createSuperAdminRouter());

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const userId = req.user!.userId;
  res.json({ user: { ...req.user, photo: await getUserPhoto(userId) }, mustChangePassword: await getMustChange(userId) });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
    .max(200, 'La contraseña es demasiado larga.'),
});

const WEAK_PASSWORDS = new Set(['12345678', '123456789', 'password', 'contraseña', 'admin123', 'qwerty123']);

app.post('/api/auth/change-password', loginLimiter, requireAuth, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos inválidos.') });
    return;
  }
  const { currentPassword, newPassword } = parsed.data;
  if (WEAK_PASSWORDS.has(newPassword.toLowerCase()) || newPassword.toLowerCase() === req.user!.username.toLowerCase()) {
    res.status(400).json({ error: 'Esa contraseña es muy fácil de adivinar. Elige otra.' });
    return;
  }
  if (newPassword === currentPassword) {
    res.status(400).json({ error: 'La nueva contraseña debe ser diferente a la actual.' });
    return;
  }

  const user = (await db
    .prepare('SELECT id, password_hash, token_version FROM users WHERE id = ?')
    .get(req.user!.userId)) as { id: string; password_hash: string; token_version: number } | undefined;

  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    return;
  }

  const newHash = bcrypt.hashSync(newPassword, 12);
  const nextVersion = Number(user.token_version) + 1;
  // Subir la versión invalida TODAS las sesiones abiertas en otros dispositivos
  await db.prepare('UPDATE users SET password_hash = ?, token_version = ?, must_change_password = 0 WHERE id = ?').run(
    newHash,
    nextVersion,
    user.id
  );
  const token = signToken(req.user!, nextVersion);
  res.json({ ok: true, token, user: req.user, mustChangePassword: false });
});

/** Rutas administrativas: sesión válida y contraseña inicial ya cambiada */
async function requirePasswordChanged(req: Request, res: Response, next: NextFunction) {
  if (await getMustChange(req.user!.userId)) {
    res.status(403).json({ error: 'Debes cambiar la contraseña inicial antes de continuar.', code: 'PASSWORD_CHANGE_REQUIRED' });
    return;
  }
  next();
}
const admin = [requireAuth, requirePasswordChanged];

app.use('/api/push', ...admin, createPushRouter(pushPublicKey));
app.post('/api/photos', ...admin, ...uploadPhoto);

app.put('/api/auth/photo', ...admin, async (req, res) => {
  const photo = z.union([z.literal(''), z.string().regex(PHOTO_URL)]).safeParse(req.body?.photo);
  if (!photo.success) {
    res.status(400).json({ error: 'Foto inválida.' });
    return;
  }
  await db.prepare('UPDATE users SET photo = ? WHERE id = ?').run(photo.data, req.user!.userId);
  res.json({ photo: photo.data });
});

/* ==================== PUBLIC STOREFRONT API ==================== */

app.get('/api/public/store', async (_req, res) => {
  const [config, products] = await Promise.all([getPublicConfig(), getPublicProducts()]);
  res.json({ config, products });
});

app.get('/api/public/logo', async (_req, res) => {
  const logo = (await db.prepare('SELECT mime, data FROM business_logo WHERE id = 1').get()) as
    | { mime: string; data: Uint8Array }
    | undefined;
  if (!logo) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', logo.mime);
  // La dirección cambia con cada logo nuevo (?v=), así que se puede guardar en caché
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  // Permite mostrarlo si la tienda se publica en otro dominio
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.end(Buffer.from(logo.data));
});

const createOrderSchema = z.object({
  customerId: idString.optional(),
  customerName: z.string().trim().min(1, 'El nombre del cliente es obligatorio.').max(120),
  customerPhone: phone.optional().default(''),
  source: z.enum(['Tienda Online', 'App / Directo', 'WhatsApp']).optional().default('Tienda Online'),
  deliveryType: z.enum(['domicilio', 'recoger']),
  address: z.string().trim().max(250).optional(),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productId: idString,
        quantity: z.number().int().positive().max(1000),
      })
    )
    .min(1, 'Debes seleccionar al menos un producto.')
    .max(40, 'Demasiados productos en un solo pedido.'),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('Transferencia'),
  paid: z.boolean().optional().default(false),
});

/** Máximo de paquetes por producto en un pedido de la tienda pública (frena pedidos falsos que vacían el stock) */
const PUBLIC_MAX_QTY = 200;

async function createOrderInDb(input: z.infer<typeof createOrderSchema>, isPublic: boolean): Promise<Order> {
  const [config, allProducts, allIngredients] = await Promise.all([getConfig(), getProducts(false), getIngredients()]);

  if (isPublic && input.deliveryType === 'domicilio' && !input.address?.trim()) {
    throw new HttpError(400, 'Escribe la dirección para el domicilio.');
  }

  // Unir productos repetidos en una sola línea
  const merged = new Map<string, number>();
  for (const it of input.items) merged.set(it.productId, (merged.get(it.productId) ?? 0) + it.quantity);

  const orderItems: OrderItem[] = [];
  for (const [productId, quantity] of merged) {
    const prod = allProducts.find((p) => p.id === productId);
    if (!prod || (isPublic && !prod.showInStore)) {
      throw new HttpError(400, 'Uno de los productos ya no está disponible. Actualiza la página.');
    }
    if (isPublic && quantity > PUBLIC_MAX_QTY) {
      throw new HttpError(400, `Para pedidos de más de ${PUBLIC_MAX_QTY} paquetes de "${prod.name}" escríbenos por WhatsApp.`);
    }

    const unitPrice = getEffectivePrice(prod);
    const { totalCost } = calculateProductCost(prod, allIngredients);
    orderItems.push({ productId: prod.id, productName: prod.name, quantity, unitPrice, unitCost: totalCost });
  }

  const itemsTotal = orderItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const deliveryFee =
    input.deliveryType === 'domicilio' && isPublic && !(config.freeDeliveryFrom > 0 && itemsTotal >= config.freeDeliveryFrom)
      ? config.deliveryFee
      : 0;
  const total = itemsTotal + deliveryFee;

  const today = getTodayISO();
  const time = getCurrentTime();
  const orderId = newId('ord');
  const paid = isPublic ? false : Boolean(input.paid);
  const source = isPublic ? 'Tienda Online' : input.source;

  await db.transaction(async () => {
    const code = await getNextOrderCode();
    await db.prepare(`
      INSERT INTO orders
      (id, code, date, time, customer_id, customer_name, customer_phone, source, delivery_type, address, notes, total, status, paid, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?)
    `).run(
      orderId,
      code,
      today,
      time,
      isPublic ? null : input.customerId ?? null,
      input.customerName,
      input.customerPhone || '',
      source,
      input.deliveryType,
      input.deliveryType === 'domicilio' ? input.address || '' : null,
      input.notes || null,
      total,
      paid ? 1 : 0,
      input.paymentMethod
    );

    const insItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, unit_cost)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    // Tienda pública: descuento atómico, solo si hay stock suficiente (nunca vende de más)
    const decStockStrict = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?');
    // Panel admin: se permite registrar aunque el inventario no esté al día (no baja de 0)
    const decStockAdmin = db.prepare('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?');

    for (const item of orderItems) {
      await insItem.run(orderId, item.productId, item.productName, item.quantity, item.unitPrice, item.unitCost);
      if (isPublic) {
        const r = await decStockStrict.run(item.quantity, item.productId, item.quantity);
        if (Number(r.changes) === 0) {
          const current = allProducts.find((p) => p.id === item.productId);
          throw new HttpError(409, `No hay suficiente "${item.productName}" (disponible: ${current?.stock ?? 0}).`);
        }
      } else {
        await decStockAdmin.run(item.quantity, item.productId);
      }
    }

    if (paid) {
      await db.prepare(`
        INSERT INTO cash_transactions
        (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
        VALUES (?, ?, ?, 'income', ?, ?, ?, ?, ?, ?, NULL)
      `).run(
        newId('tx'),
        today,
        time,
        source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa',
        `Pedido #${code} — ${input.customerName}`,
        total,
        input.paymentMethod,
        orderId,
        input.customerId ?? null
      );
    }

  });

  return (await getOrders()).find((o) => o.id === orderId)!;
}

app.post('/api/public/orders', publicOrderLimiter, publicOrderGlobalLimiter, async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Revisa los datos del pedido.') });
    return;
  }
  try {
    const productsBefore = await getProducts(false);
    const order = await createOrderInDb(parsed.data, true);
    // Aviso al celular del negocio, sin hacer esperar al comprador
    notifyStoreOrder(order, productsBefore, await getProducts(false));
    // El cliente solo recibe su resumen: el pedido interno incluye el costo de producción
    res.status(201).json({
      order: {
        code: order.code,
        total: order.total,
        items: order.items.map((i) => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.unitPrice })),
      },
      products: await getPublicProducts(),
    });
  } catch (err) {
    sendError(res, err, 'No se pudo crear el pedido. Inténtalo de nuevo.');
  }
});

/* ==================== PROTECTED ADMIN API ==================== */

app.get('/api/state', ...admin, async (_req, res) => {
  res.json(await getFullState());
});

/* --- Products --- */

const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  shortDesc: z.string().trim().max(300).optional().default(''),
  category: z.enum(['Res', 'Premium Angus', 'Pollo', 'Especiales']),
  presentation: z.string().trim().max(120).optional().default(''),
  unitsPerPack: z.number().int().positive().max(10_000).default(10),
  stock: z.number().int().min(0).max(1_000_000).default(0),
  minStock: z.number().int().min(0).max(1_000_000).default(10),
  price: money,
  offerPrice: money.optional(),
  isOffer: z.boolean().default(false),
  offerLabel: z.string().trim().max(40).optional(),
  showInStore: z.boolean().default(true),
  image: imageUrl.default(''),
  extraProductionCost: money.default(0),
  recipe: z
    .array(
      z.object({
        ingredientId: idString,
        quantity: z.number().positive().max(100_000),
      })
    )
    .max(50)
    .default([]),
});

app.post('/api/products', ...admin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos de producto inválidos.') });
    return;
  }
  const p = parsed.data;
  const id = newId('prod');

  try {
    await db.transaction(async () => {
      await db.prepare(`
        INSERT INTO products
        (id, name, short_desc, category, presentation, units_per_pack, stock, min_stock, price, offer_price, is_offer, offer_label, show_in_store, image, extra_production_cost)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        p.name,
        p.shortDesc,
        p.category,
        p.presentation,
        p.unitsPerPack,
        p.stock,
        p.minStock,
        p.price,
        p.isOffer ? p.offerPrice ?? null : null,
        p.isOffer ? 1 : 0,
        p.isOffer ? p.offerLabel ?? null : null,
        p.showInStore ? 1 : 0,
        p.image,
        p.extraProductionCost
      );

      const insRec = db.prepare('INSERT INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?) ON CONFLICT (product_id, ingredient_id) DO UPDATE SET quantity = EXCLUDED.quantity');
      for (const r of p.recipe) {
        await insRec.run(id, r.ingredientId, r.quantity);
      }
    });
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo guardar el producto. Revisa la receta e inténtalo de nuevo.');
  }
});

app.put('/api/products/:id', ...admin, async (req, res) => {
  const id = String(req.params.id);
  const existing = (await getProducts(false)).find((p) => p.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Producto no encontrado.' });
    return;
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};

  const parsed = productSchema.safeParse({ ...existing, ...body });
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos inválidos.') });
    return;
  }
  const p = parsed.data;

  try {
    await db.transaction(async () => {
      await db.prepare(`
        UPDATE products SET
          name = ?, short_desc = ?, category = ?, presentation = ?, units_per_pack = ?,
          stock = ?, min_stock = ?, price = ?, offer_price = ?, is_offer = ?,
          offer_label = ?, show_in_store = ?, image = ?, extra_production_cost = ?
        WHERE id = ?
      `).run(
        p.name,
        p.shortDesc,
        p.category,
        p.presentation,
        p.unitsPerPack,
        p.stock,
        p.minStock,
        p.price,
        p.isOffer ? p.offerPrice ?? null : null,
        p.isOffer ? 1 : 0,
        p.isOffer ? p.offerLabel ?? null : null,
        p.showInStore ? 1 : 0,
        p.image,
        p.extraProductionCost,
        id
      );

      if (body.recipe !== undefined) {
        await db.prepare('DELETE FROM product_recipes WHERE product_id = ?').run(id);
        const insRec = db.prepare('INSERT INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?) ON CONFLICT (product_id, ingredient_id) DO UPDATE SET quantity = EXCLUDED.quantity');
        for (const r of p.recipe) {
          await insRec.run(id, r.ingredientId, r.quantity);
        }
      }
    });
    res.json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo actualizar el producto.');
  }
});

app.patch('/api/products/:id/stock', ...admin, async (req, res) => {
  const parsed = z.number().int().min(-1_000_000).max(1_000_000).safeParse(req.body?.delta);
  if (!parsed.success) {
    res.status(400).json({ error: 'Cantidad inválida.' });
    return;
  }
  await db.prepare('UPDATE products SET stock = GREATEST(0, stock + ?) WHERE id = ?').run(parsed.data, String(req.params.id));
  res.json(await getFullState());
});

app.delete('/api/products/:id', ...admin, async (req, res) => {
  try {
    await db.prepare('DELETE FROM products WHERE id = ?').run(String(req.params.id));
    res.json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo eliminar el producto.');
  }
});

/* --- Ingredients --- */

const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(['Carne', 'Condimentos', 'Empaque', 'Complementos']),
  unit: z.enum(['kg', 'g', 'und', 'lt']),
  stock: z.number().min(0).max(1_000_000).default(0),
  minStock: z.number().min(0).max(1_000_000).default(5),
  unitCost: money,
  supplier: z.string().trim().max(120).optional().default('Proveedor General'),
  recordInCash: z.boolean().optional().default(false),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('Efectivo'),
});

app.post('/api/ingredients', ...admin, async (req, res) => {
  const parsed = ingredientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos de insumo inválidos.') });
    return;
  }
  const ing = parsed.data;
  const today = getTodayISO();
  const id = newId('ing');

  try {
    await db.transaction(async () => {
      await db.prepare(`
        INSERT INTO ingredients (id, name, category, unit, stock, min_stock, unit_cost, supplier, last_updated)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, ing.name, ing.category, ing.unit, ing.stock, ing.minStock, ing.unitCost, ing.supplier, today);

      if (ing.stock > 0) {
        await db.prepare(`
          INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          newId('pur'),
          id,
          today,
          ing.stock,
          ing.unitCost,
          Math.round(ing.stock * ing.unitCost),
          ing.supplier,
          'Inventario inicial registrado'
        );

        const paidTotal = Math.round(ing.stock * ing.unitCost);
        if (ing.recordInCash && paidTotal > 0) {
          await db.prepare(`
            INSERT INTO cash_transactions
            (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
            VALUES (?, ?, ?, 'expense', 'Compra Insumos', ?, ?, ?, NULL, NULL, NULL)
          `).run(newId('tx'), today, getCurrentTime(), `Compra ${ing.stock} ${ing.unit} ${ing.name}`, paidTotal, ing.paymentMethod);
        }
      }
    });
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'Error creando insumo.');
  }
});

const purchaseSchema = z.object({
  quantity: z.number().positive().max(1_000_000),
  unitCost: positiveMoney,
  supplier: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(250).optional(),
  recordInCash: z.boolean().default(true),
  paymentMethod: z.enum(PAYMENT_METHODS).default('Transferencia'),
});

app.post('/api/ingredients/:id/purchases', ...admin, async (req, res) => {
  const parsed = purchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de compra inválidos.' });
    return;
  }
  const id = String(req.params.id);
  const target = (await getIngredients()).find((i) => i.id === id);
  if (!target) {
    res.status(404).json({ error: 'Insumo no encontrado.' });
    return;
  }

  const { quantity, unitCost, supplier, notes, recordInCash, paymentMethod } = parsed.data;
  const today = getTodayISO();
  const time = getCurrentTime();
  const finalSupplier = supplier || target.supplier;
  const totalCost = Math.round(quantity * unitCost);

  try {
    await db.transaction(async () => {
      await db.prepare(`
        UPDATE ingredients
        SET stock = ROUND((stock + ?)::numeric, 3), unit_cost = ?, supplier = ?, last_updated = ?
        WHERE id = ?
      `).run(quantity, unitCost, finalSupplier, today, id);

      await db.prepare(`
        INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(newId('pur'), id, today, quantity, unitCost, totalCost, finalSupplier, notes || null);

      if (recordInCash) {
        await db.prepare(`
          INSERT INTO cash_transactions
          (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
          VALUES (?, ?, ?, 'expense', 'Compra Insumos', ?, ?, ?, NULL, NULL, NULL)
        `).run(
          newId('tx'),
          today,
          time,
          `Compra ${quantity} ${target.unit} ${target.name} (${finalSupplier})`,
          totalCost,
          paymentMethod
        );
      }
    });
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'Error registrando compra.');
  }
});

const usageSchema = z.object({
  quantity: z.number().positive().max(1_000_000),
  notes: z.string().trim().max(250).optional(),
});

/** Descontar lo que se usó para producir */
app.post('/api/ingredients/:id/usage', ...admin, async (req, res) => {
  const parsed = usageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Escribe cuánto usaste.' });
    return;
  }
  const id = String(req.params.id);
  const target = (await getIngredients()).find((i) => i.id === id);
  if (!target) {
    res.status(404).json({ error: 'Insumo no encontrado.' });
    return;
  }
  const { quantity, notes } = parsed.data;
  if (quantity > target.stock + 0.0005) {
    res.status(400).json({ error: `Solo tienes ${target.stock} ${target.unit} de ${target.name}.` });
    return;
  }

  try {
    await db.transaction(async () => {
      const today = getTodayISO();
      await db.prepare('UPDATE ingredients SET stock = GREATEST(0, ROUND((stock - ?)::numeric, 3)), last_updated = ? WHERE id = ?').run(quantity, today, id);
      await db.prepare('INSERT INTO ingredient_usage (id, ingredient_id, date, quantity, notes) VALUES (?, ?, ?, ?, ?)').run(
        newId('use'),
        id,
        today,
        quantity,
        notes || null
      );
    });
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo descontar el insumo.');
  }
});

/* --- Cash & Quick Sales --- */

const txSchema = z.object({
  type: z.enum(['income', 'expense']),
  category: z.enum(CASH_CATEGORIES),
  description: z.string().trim().min(1).max(250),
  amount: positiveMoney,
  paymentMethod: z.enum(PAYMENT_METHODS),
  date: isoDate.optional(),
  time: clockTime.optional(),
  relatedOrderId: idString.optional(),
  relatedCustomerId: idString.optional(),
  relatedCreditId: idString.optional(),
});

app.post('/api/transactions', ...admin, async (req, res) => {
  const parsed = txSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de movimiento inválidos.' });
    return;
  }
  const tx = parsed.data;
  try {
    await db.prepare(`
      INSERT INTO cash_transactions
      (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId('tx'),
      tx.date || getTodayISO(),
      tx.time || getCurrentTime(),
      tx.type,
      tx.category,
      tx.description,
      tx.amount,
      tx.paymentMethod,
      tx.relatedOrderId ?? null,
      tx.relatedCustomerId ?? null,
      tx.relatedCreditId ?? null
    );
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo guardar el movimiento.');
  }
});

app.delete('/api/transactions/:id', ...admin, async (req, res) => {
  await db.prepare('DELETE FROM cash_transactions WHERE id = ?').run(String(req.params.id));
  res.json(await getFullState());
});

const quickSaleSchema = z.object({
  productId: idString,
  quantity: z.number().int().positive().max(100_000),
  customerId: idString.optional(),
  customerName: z.string().trim().max(120).optional().default('Cliente Mostrador'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('Efectivo'),
});

app.post('/api/sales/quick', ...admin, async (req, res) => {
  const parsed = quickSaleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de venta inválidos.' });
    return;
  }
  const { productId, quantity, customerId, customerName, paymentMethod } = parsed.data;
  const prod = (await getProducts(false)).find((p) => p.id === productId);
  if (!prod) {
    res.status(404).json({ error: 'Producto no encontrado.' });
    return;
  }

  const unitPrice = getEffectivePrice(prod);
  const { totalCost } = calculateProductCost(prod, await getIngredients());
  const total = unitPrice * quantity;
  const today = getTodayISO();
  const time = getCurrentTime();
  const orderId = newId('ord');

  try {
    await db.transaction(async () => {
      const code = await getNextOrderCode();
      await db.prepare(`
        INSERT INTO orders
        (id, code, date, time, customer_id, customer_name, customer_phone, source, delivery_type, address, notes, total, status, paid, payment_method)
        VALUES (?, ?, ?, ?, ?, ?, '', 'App / Directo', 'recoger', NULL, NULL, ?, 'Entregado', 1, ?)
      `).run(orderId, code, today, time, customerId ?? null, customerName || 'Cliente Mostrador', total, paymentMethod);

      await db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, unit_cost)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(orderId, prod.id, prod.name, quantity, unitPrice, totalCost);

      await db.prepare('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?').run(quantity, prod.id);

      await db.prepare(`
        INSERT INTO cash_transactions
        (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
        VALUES (?, ?, ?, 'income', 'Venta Directa', ?, ?, ?, ?, ?, NULL)
      `).run(
        newId('tx'),
        today,
        time,
        `Venta rápida ${code} — ${quantity}x ${prod.name} (${customerName || 'Mostrador'})`,
        total,
        paymentMethod,
        orderId,
        customerId ?? null
      );
    });
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'Error registrando venta rápida.');
  }
});

/* --- Orders (Admin) --- */

app.post('/api/orders', ...admin, async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos de pedido inválidos.') });
    return;
  }
  try {
    const order = await createOrderInDb(parsed.data, false);
    res.status(201).json({ order, state: await getFullState() });
  } catch (err) {
    sendError(res, err, 'Error creando pedido.');
  }
});

app.patch('/api/orders/:id/status', ...admin, async (req, res) => {
  const status = z
    .enum(['Pendiente', 'En Preparación', 'En Camino', 'Entregado', 'Cancelado'])
    .safeParse(req.body?.status);
  if (!status.success) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }
  const id = String(req.params.id);
  const target = (await db.prepare('SELECT status, paid FROM orders WHERE id = ?').get(id)) as
    | { status: string; paid: number }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'Pedido no encontrado.' });
    return;
  }
  if (target.status === status.data) {
    res.json(await getFullState());
    return;
  }
  if (target.status === 'Cancelado') {
    res.status(400).json({ error: 'Este pedido ya fue cancelado. Si lo necesitas, créalo de nuevo.' });
    return;
  }

  if (status.data === 'Cancelado' && (target.paid || target.status === 'Entregado')) {
    res.status(400).json({ error: 'No se puede cancelar un pedido ya cobrado o entregado.' });
    return;
  }

  try {
    await db.transaction(async () => {
      await db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status.data, id);
      if (status.data === 'Cancelado') {
        // Al cancelar, los paquetes vuelven al inventario (así un pedido falso no deja el stock vacío)
        await db.prepare(`
          UPDATE products SET stock = stock + COALESCE(
            (SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = ? AND oi.product_id = products.id), 0)
          WHERE id IN (SELECT product_id FROM order_items WHERE order_id = ?)
        `).run(id, id);
      }
    });
    res.json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo cambiar el estado del pedido.');
  }
});

app.post('/api/orders/:id/pay', ...admin, async (req, res) => {
  const pm = z.enum(PAYMENT_METHODS).safeParse(req.body?.paymentMethod);
  if (!pm.success) {
    res.status(400).json({ error: 'Medio de pago inválido.' });
    return;
  }
  const id = String(req.params.id);
  const target = (await getOrders()).find((o) => o.id === id);
  if (!target) {
    res.status(404).json({ error: 'Pedido no encontrado.' });
    return;
  }
  if (target.status === 'Cancelado') {
    res.status(400).json({ error: 'No se puede cobrar un pedido cancelado.' });
    return;
  }
  if (target.paid) {
    res.json(await getFullState());
    return;
  }

  try {
    await db.transaction(async () => {
      const upd = await db.prepare('UPDATE orders SET paid = 1, payment_method = ? WHERE id = ? AND paid = 0').run(pm.data, id);
      if (Number(upd.changes) === 1) {
        await db.prepare(`
          INSERT INTO cash_transactions
          (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
          VALUES (?, ?, ?, 'income', ?, ?, ?, ?, ?, ?, NULL)
        `).run(
          newId('tx'),
          getTodayISO(),
          getCurrentTime(),
          target.source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa',
          `Pago pedido #${target.code} — ${target.customerName}`,
          target.total,
          pm.data,
          target.id,
          target.customerId ?? null
        );
      }
    });
    res.json(await getFullState());
  } catch (err) {
    sendError(res, err, 'Error registrando cobro.');
  }
});

/* --- Customers --- */

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(['Restaurante', 'Hamburguesería', 'Distribuidor', 'Particular']),
  contactName: z.string().trim().max(120).optional().default(''),
  phone: phone.optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  weeklyTargetPacks: z.number().int().min(0).max(100_000).default(10),
  favoriteProductId: idString.optional(),
  isStar: z.boolean().default(false),
  notes: z.string().trim().max(300).optional(),
});

app.post('/api/customers', ...admin, async (req, res) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos de cliente inválidos.') });
    return;
  }
  const c = parsed.data;
  try {
    await db.prepare(`
      INSERT INTO customers
      (id, name, type, contact_name, phone, address, weekly_target_packs, favorite_product_id, is_star, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId('cli'),
      c.name,
      c.type,
      c.contactName || c.name,
      c.phone,
      c.address,
      c.weeklyTargetPacks,
      c.favoriteProductId ?? null,
      c.isStar ? 1 : 0,
      c.notes ?? null,
      getTodayISO()
    );
    res.status(201).json(await getFullState());
  } catch (err) {
    sendError(res, err, 'No se pudo guardar el cliente.');
  }
});

app.patch('/api/customers/:id/star', ...admin, async (req, res) => {
  await db.prepare('UPDATE customers SET is_star = CASE WHEN is_star = 1 THEN 0 ELSE 1 END WHERE id = ?').run(
    String(req.params.id)
  );
  res.json(await getFullState());
});

/* --- Credits --- */

const creditSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    lender: z.string().trim().min(1).max(120),
    category: z.enum(['Banco', 'Proveedor', 'Préstamo Privado', 'Maquinaria']),
    initialAmount: positiveMoney,
    remainingBalance: money,
    monthlyInterestRate: z.number().min(0).max(50),
    monthlyInstallment: positiveMoney,
    dueDay: z.number().int().min(1).max(31),
    startDate: isoDate.optional(),
  })
  .refine((c) => c.remainingBalance <= c.initialAmount, {
    message: 'Lo que falta por pagar no puede ser mayor que el valor del préstamo.',
  });

app.post('/api/credits', ...admin, async (req, res) => {
  const parsed = creditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Datos de crédito inválidos.') });
    return;
  }
  const c = parsed.data;
  await db.prepare(`
    INSERT INTO credits
    (id, name, lender, category, initial_amount, remaining_balance, monthly_interest_rate, monthly_installment, due_day, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    newId('cred'),
    c.name,
    c.lender,
    c.category,
    c.initialAmount,
    c.remainingBalance,
    c.monthlyInterestRate,
    c.monthlyInstallment,
    c.dueDay,
    c.startDate || getTodayISO()
  );
  res.status(201).json(await getFullState());
});

const payCreditSchema = z.object({
  amount: positiveMoney,
  type: z.enum(['Cuota Regular', 'Abono a Capital']),
  recordInCash: z.boolean().default(true),
  paymentMethod: z.enum(PAYMENT_METHODS).default('Transferencia'),
});

app.post('/api/credits/:id/pay', ...admin, async (req, res) => {
  const parsed = payCreditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de pago inválidos.' });
    return;
  }
  const id = String(req.params.id);
  const target = (await db
    .prepare('SELECT id, name, lender, remaining_balance, monthly_interest_rate FROM credits WHERE id = ?')
    .get(id)) as
    | { id: string; name: string; lender: string; remaining_balance: number; monthly_interest_rate: number }
    | undefined;

  if (!target) {
    res.status(404).json({ error: 'Crédito no encontrado.' });
    return;
  }

  const { type, recordInCash, paymentMethod } = parsed.data;
  const interestPart =
    type === 'Cuota Regular' ? Math.round(target.remaining_balance * (target.monthly_interest_rate / 100)) : 0;
  if (target.remaining_balance <= 0) {
    res.status(400).json({ error: 'Esta deuda ya está pagada.' });
    return;
  }
  // Si escriben de más, solo se registra lo que falta (saldo + interés del mes)
  const amount = Math.min(parsed.data.amount, target.remaining_balance + interestPart);
  const principalReduction = Math.max(0, amount - interestPart);
  const newBalance = Math.max(0, target.remaining_balance - principalReduction);
  const today = getTodayISO();

  try {
    await db.transaction(async () => {
      await db.prepare('UPDATE credits SET remaining_balance = ? WHERE id = ?').run(newBalance, id);
      await db.prepare('INSERT INTO credit_payments (id, credit_id, date, amount, type) VALUES (?, ?, ?, ?, ?)').run(
        newId('cp'),
        id,
        today,
        amount,
        type
      );
      if (recordInCash) {
        await db.prepare(`
          INSERT INTO cash_transactions
          (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
          VALUES (?, ?, ?, 'expense', 'Pago Crédito', ?, ?, ?, NULL, NULL, ?)
        `).run(newId('tx'), today, getCurrentTime(), `${type} — ${target.name} (${target.lender})`, amount, paymentMethod, id);
      }
    });
    res.json(await getFullState());
  } catch (err) {
    sendError(res, err, 'Error registrando pago de crédito.');
  }
});

/* --- Config & Roadmap --- */

const configSchema = z
  .object({
    businessName: z.string().trim().min(1).max(80),
    systemBrand: z.string().trim().min(1).max(80),
    whatsappNumber: z
      .string()
      .transform((v) => v.replace(/[\s()+-]/g, ''))
      .pipe(z.string().regex(/^\d{7,15}$/, 'El número de WhatsApp debe tener solo dígitos (con indicativo, ej. 573001234567).')),
    pickupAddress: z.string().trim().min(1).max(200),
    storeSlogan: z.string().trim().max(200),
    deliveryFee: z.number().int().min(0).max(10_000_000),
    freeDeliveryFrom: z.number().int().min(0).max(10_000_000_000),
  })
  .partial()
  .strict();

app.patch('/api/config', ...admin, async (req, res) => {
  const parsed = configSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error, 'Revisa los datos del negocio.') });
    return;
  }
  const next = { ...(await getConfig()), ...parsed.data };
  await db.prepare(`
    UPDATE business_config
    SET business_name = ?, system_brand = ?, whatsapp_number = ?, pickup_address = ?,
        store_slogan = ?, delivery_fee = ?, free_delivery_from = ?
    WHERE id = 1
  `).run(
    next.businessName,
    next.systemBrand,
    next.whatsappNumber,
    next.pickupAddress,
    next.storeSlogan,
    next.deliveryFee,
    next.freeDeliveryFrom
  );
  res.json(await getFullState());
});

const LOGO_MAX_BYTES = 700 * 1024;
const LOGO_SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

app.put(LOGO_PATH, ...admin, express.json({ limit: '1mb' }), async (req, res) => {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(req.body?.dataUrl ?? ''));
  const data = match ? Buffer.from(match[2], 'base64') : null;
  // Se revisan los primeros bytes: no basta con que el nombre diga que es una imagen
  if (!match || !data || !LOGO_SIGNATURES[match[1]](data)) {
    res.status(400).json({ error: 'Elige una foto válida (PNG, JPG o WEBP).' });
    return;
  }
  if (data.length > LOGO_MAX_BYTES) {
    res.status(413).json({ error: 'La foto es demasiado pesada. Elige una más pequeña.' });
    return;
  }
  await db.prepare(
    'INSERT INTO business_logo (id, mime, data, version) VALUES (1, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, version = EXCLUDED.version'
  ).run(
    match[1],
    data,
    String(Date.now())
  );
  res.json(await getFullState());
});

app.delete(LOGO_PATH, ...admin, async (_req, res) => {
  await db.prepare('DELETE FROM business_logo WHERE id = 1').run();
  res.json(await getFullState());
});

app.post('/api/roadmap/:featureId/toggle', ...admin, async (req, res) => {
  const parsed = z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,60}$/)
    .safeParse(String(req.params.featureId));
  if (!parsed.success) {
    res.status(400).json({ error: 'Novedad inválida.' });
    return;
  }
  const featureId = parsed.data;
  const exists = await db.prepare('SELECT 1 FROM roadmap_votes WHERE feature_id = ?').get(featureId);
  if (exists) {
    await db.prepare('DELETE FROM roadmap_votes WHERE feature_id = ?').run(featureId);
  } else {
    await db.prepare('INSERT INTO roadmap_votes (feature_id) VALUES (?)').run(featureId);
  }
  res.json(await getFullState());
});

/* ==================== FALLBACKS & ERRORS ==================== */

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

/* ==================== PRODUCTION STATIC FRONTEND ==================== */

const distDir = path.resolve(process.env.FRONTEND_DIST || path.join(process.cwd(), '..', 'frontend', 'dist'));
if (fs.existsSync(distDir)) {
  app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  // Las páginas HTML se revisan siempre: tras actualizar el sistema nadie queda con una versión vieja
  app.use(
    express.static(distDir, {
      maxAge: '1h',
      dotfiles: 'ignore',
      setHeaders: (res, file) => {
        if (file.endsWith('.html') || file.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );
  // El sistema vive en la raíz y la tienda en /tienda/: son dos aplicaciones distintas
  app.get(['/tienda', '/tienda/{*splat}'], async (_req, res) => {
    res.sendFile(path.join(distDir, 'tienda', 'index.html'));
  });
  app.get('/{*splat}', async (_req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Manejador final: JSON mal formado, cuerpo muy grande o errores inesperados, sin filtrar detalles internos
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Datos enviados con formato inválido.' });
    return;
  }
  if (e?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Los datos enviados son demasiado grandes.' });
    return;
  }
  if (e?.status === 404) {
    res.status(404).end();
    return;
  }
  console.error('[API] Error no controlado:', err);
  res.status(500).json({ error: 'Ocurrió un error inesperado. Inténtalo de nuevo.' });
});

app.listen(PORT, HOST, (error?: Error) => {
  if (error) {
    console.error('[PrimeCore API] No se pudo iniciar:', error.message);
    process.exit(1);
  }
  startReminders();
  startKeepAlive();
  console.log(`[PrimeCore API] Servidor listo en http://localhost:${PORT} (${IS_PRODUCTION ? 'producción' : 'desarrollo'})`);
  if (IS_PRODUCTION && !process.env.TRUST_PROXY) {
    console.warn('[PrimeCore API] Aviso: si usas un hosting con proxy, define TRUST_PROXY=1 para que los límites de intentos funcionen por cliente.');
  }
});
