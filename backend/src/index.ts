import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  db,
  ensureDefaultAdmin,
  getConfig,
  getFullState,
  getIngredients,
  getNextOrderCode,
  getOrders,
  getProducts,
  initSchema,
  seedBusinessData,
} from './db';
import { createRateLimiter, requireAuth, signToken } from './auth';
import { calculateProductCost, getCurrentTime, getEffectivePrice, getTodayISO } from './shared/calculations';
import { Order, OrderItem } from './shared/types';

// Initialize SQLite database, default admin user & initial seed data if empty
initSchema();
ensureDefaultAdmin();
seedBusinessData(false);

const app = express();
const PORT = Number(process.env.PORT || 4000);

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: false, // Allows Vite/Google Fonts seamlessly while preserving X-Frame-Options, X-Content-Type-Options, etc.
  })
);
app.use(cors(process.env.CORS_ORIGIN ? { origin: process.env.CORS_ORIGIN.split(',') } : undefined));
app.use(express.json({ limit: '1mb' }));

const loginLimiter = createRateLimiter(20, 15 * 60 * 1000);
const publicOrderLimiter = createRateLimiter(30, 15 * 60 * 1000);

/* ==================== HEALTH ==================== */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: 'sqlite', timestamp: new Date().toISOString() });
});

/* ==================== AUTH ==================== */

const loginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(120),
});

app.post('/api/auth/login', loginLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Ingresa usuario y contraseña válidos.' });
    return;
  }

  const { username, password } = parsed.data;
  const user = db
    .prepare('SELECT id, username, password_hash, full_name, role FROM users WHERE LOWER(username) = LOWER(?)')
    .get(username) as
    | { id: string; username: string; password_hash: string; full_name: string; role: string }
    | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    return;
  }

  const payload = {
    userId: user.id,
    username: user.username,
    fullName: user.full_name,
    role: user.role,
  };
  const token = signToken(payload);
  res.json({ token, user: payload });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'La nueva contraseña debe tener al menos 6 caracteres.').max(120),
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }
  const user = db
    .prepare('SELECT id, password_hash FROM users WHERE id = ?')
    .get(req.user!.userId) as { id: string; password_hash: string } | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    return;
  }

  const newHash = bcrypt.hashSync(parsed.data.newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
  res.json({ ok: true });
});

/* ==================== PUBLIC STOREFRONT API ==================== */

app.get('/api/public/store', (_req, res) => {
  res.json({
    config: getConfig(),
    products: getProducts(true),
  });
});

const createOrderSchema = z.object({
  customerId: z.string().optional(),
  customerName: z.string().trim().min(1, 'El nombre del cliente es obligatorio.').max(120),
  customerPhone: z.string().trim().max(40).optional().default(''),
  source: z.enum(['Tienda Online', 'App / Directo', 'WhatsApp']).optional().default('Tienda Online'),
  deliveryType: z.enum(['domicilio', 'recoger']),
  address: z.string().trim().max(250).optional(),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(10000),
      })
    )
    .min(1, 'Debes seleccionar al menos un producto.'),
  paymentMethod: z.enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito']).optional().default('Transferencia'),
  paid: z.boolean().optional().default(false),
});

function createOrderInDb(input: z.infer<typeof createOrderSchema>, isPublic: boolean): Order {
  const config = getConfig();
  const allProducts = getProducts(false);
  const allIngredients = getIngredients();

  const orderItems: OrderItem[] = [];
  for (const reqItem of input.items) {
    const prod = allProducts.find((p) => p.id === reqItem.productId);
    if (!prod) {
      throw new Error(`Producto no encontrado (${reqItem.productId}).`);
    }
    if (isPublic && !prod.showInStore) {
      throw new Error(`El producto "${prod.name}" no está disponible en la tienda.`);
    }
    if (isPublic && prod.stock < reqItem.quantity) {
      throw new Error(`Stock insuficiente para "${prod.name}" (disponible: ${prod.stock}).`);
    }

    const unitPrice = getEffectivePrice(prod);
    const { totalCost } = calculateProductCost(prod, allIngredients);
    orderItems.push({
      productId: prod.id,
      productName: prod.name,
      quantity: reqItem.quantity,
      unitPrice,
      unitCost: totalCost,
    });
  }

  const itemsTotal = orderItems.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const deliveryFee =
    input.deliveryType === 'domicilio' && isPublic
      ? itemsTotal >= config.freeDeliveryFrom
        ? 0
        : config.deliveryFee
      : 0;
  const total = itemsTotal + deliveryFee;

  const today = getTodayISO();
  const time = getCurrentTime();
  const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const code = getNextOrderCode();
  const paid = isPublic ? false : Boolean(input.paid);
  const source = isPublic ? 'Tienda Online' : input.source;

  db.exec('BEGIN');
  try {
    db.prepare(`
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
    const decStock = db.prepare(`
      UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?
    `);

    for (const item of orderItems) {
      insItem.run(orderId, item.productId, item.productName, item.quantity, item.unitPrice, item.unitCost);
      decStock.run(item.quantity, item.productId);
    }

    if (paid) {
      db.prepare(`
        INSERT INTO cash_transactions
        (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
        VALUES (?, ?, ?, 'income', ?, ?, ?, ?, ?, ?, NULL)
      `).run(
        `tx-${Date.now()}`,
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

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getOrders().find((o) => o.id === orderId)!;
}

app.post('/api/public/orders', publicOrderLimiter, (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de pedido inválidos.' });
    return;
  }
  try {
    const order = createOrderInDb(parsed.data, true);
    res.status(201).json({ order, products: getProducts(true) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'No se pudo crear el pedido.' });
  }
});

/* ==================== PROTECTED ADMIN API ==================== */

app.get('/api/state', requireAuth, (_req, res) => {
  res.json(getFullState());
});

/* --- Products --- */

const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  shortDesc: z.string().trim().max(300).optional().default(''),
  category: z.enum(['Res', 'Premium Angus', 'Pollo', 'Especiales']),
  presentation: z.string().trim().max(120).optional().default(''),
  unitsPerPack: z.number().int().positive().default(10),
  stock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(10),
  price: z.number().min(0),
  offerPrice: z.number().min(0).optional(),
  isOffer: z.boolean().default(false),
  offerLabel: z.string().trim().max(40).optional(),
  showInStore: z.boolean().default(true),
  image: z.string().trim().min(1).default('/images/carne-clasica.jpg'),
  extraProductionCost: z.number().min(0).default(0),
  recipe: z
    .array(
      z.object({
        ingredientId: z.string().min(1),
        quantity: z.number().positive(),
      })
    )
    .default([]),
});

app.post('/api/products', requireAuth, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de producto inválidos.' });
    return;
  }
  const p = parsed.data;
  const id = `prod-${Date.now()}`;

  db.exec('BEGIN');
  try {
    db.prepare(`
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

    const insRec = db.prepare('INSERT OR REPLACE INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?)');
    for (const r of p.recipe) {
      insRec.run(id, r.ingredientId, r.quantity);
    }
    db.exec('COMMIT');
    res.status(201).json(getFullState());
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error guardando producto.' });
  }
});

app.put('/api/products/:id', requireAuth, (req, res) => {
  const id = String(req.params.id);
  const existing = getProducts(false).find((p) => p.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Producto no encontrado.' });
    return;
  }

  const merged = { ...existing, ...req.body };
  const parsed = productSchema.safeParse(merged);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }
  const p = parsed.data;

  db.exec('BEGIN');
  try {
    db.prepare(`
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

    if (req.body.recipe !== undefined) {
      db.prepare('DELETE FROM product_recipes WHERE product_id = ?').run(id);
      const insRec = db.prepare('INSERT OR REPLACE INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?)');
      for (const r of p.recipe) {
        insRec.run(id, r.ingredientId, r.quantity);
      }
    }
    db.exec('COMMIT');
    res.json(getFullState());
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error actualizando producto.' });
  }
});

app.patch('/api/products/:id/stock', requireAuth, (req, res) => {
  const delta = Number(req.body?.delta);
  if (!Number.isFinite(delta)) {
    res.status(400).json({ error: 'Cantidad inválida.' });
    return;
  }
  db.prepare('UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?').run(delta, String(req.params.id));
  res.json(getFullState());
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(String(req.params.id));
  res.json(getFullState());
});

/* --- Ingredients --- */

const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(['Carne', 'Condimentos', 'Empaque', 'Complementos']),
  unit: z.enum(['kg', 'g', 'und', 'lt']),
  stock: z.number().min(0).default(0),
  minStock: z.number().min(0).default(5),
  unitCost: z.number().min(0),
  supplier: z.string().trim().max(120).optional().default('Proveedor General'),
});

app.post('/api/ingredients', requireAuth, (req, res) => {
  const parsed = ingredientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de insumo inválidos.' });
    return;
  }
  const ing = parsed.data;
  const today = getTodayISO();
  const id = `ing-${Date.now()}`;

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO ingredients (id, name, category, unit, stock, min_stock, unit_cost, supplier, last_updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, ing.name, ing.category, ing.unit, ing.stock, ing.minStock, ing.unitCost, ing.supplier, today);

    if (ing.stock > 0) {
      db.prepare(`
        INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `pur-${Date.now()}`,
        id,
        today,
        ing.stock,
        ing.unitCost,
        Math.round(ing.stock * ing.unitCost),
        ing.supplier,
        'Inventario inicial registrado'
      );
    }
    db.exec('COMMIT');
    res.status(201).json(getFullState());
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Error creando insumo.' });
  }
});

const purchaseSchema = z.object({
  quantity: z.number().positive(),
  unitCost: z.number().positive(),
  supplier: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(250).optional(),
  recordInCash: z.boolean().default(true),
  paymentMethod: z.enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito']).default('Transferencia'),
});

app.post('/api/ingredients/:id/purchases', requireAuth, (req, res) => {
  const parsed = purchaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de compra inválidos.' });
    return;
  }
  const id = String(req.params.id);
  const target = getIngredients().find((i) => i.id === id);
  if (!target) {
    res.status(404).json({ error: 'Insumo no encontrado.' });
    return;
  }

  const { quantity, unitCost, supplier, notes, recordInCash, paymentMethod } = parsed.data;
  const today = getTodayISO();
  const time = getCurrentTime();
  const finalSupplier = supplier || target.supplier;
  const totalCost = Math.round(quantity * unitCost);

  db.exec('BEGIN');
  try {
    db.prepare(`
      UPDATE ingredients
      SET stock = ROUND(stock + ?, 2), unit_cost = ?, supplier = ?, last_updated = ?
      WHERE id = ?
    `).run(quantity, unitCost, finalSupplier, today, id);

    db.prepare(`
      INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(`pur-${Date.now()}`, id, today, quantity, unitCost, totalCost, finalSupplier, notes || null);

    if (recordInCash) {
      db.prepare(`
        INSERT INTO cash_transactions
        (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
        VALUES (?, ?, ?, 'expense', 'Compra Insumos', ?, ?, ?, NULL, NULL, NULL)
      `).run(
        `tx-${Date.now()}`,
        today,
        time,
        `Compra ${quantity} ${target.unit} ${target.name} (${finalSupplier})`,
        totalCost,
        paymentMethod
      );
    }
    db.exec('COMMIT');
    res.status(201).json(getFullState());
  } catch {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Error registrando compra.' });
  }
});

/* --- Cash & Quick Sales --- */

const txSchema = z.object({
  type: z.enum(['income', 'expense']),
  category: z.string().min(1),
  description: z.string().trim().min(1).max(250),
  amount: z.number().positive(),
  paymentMethod: z.enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito']),
  date: z.string().optional(),
  time: z.string().optional(),
  relatedOrderId: z.string().optional(),
  relatedCustomerId: z.string().optional(),
  relatedCreditId: z.string().optional(),
});

app.post('/api/transactions', requireAuth, (req, res) => {
  const parsed = txSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de movimiento inválidos.' });
    return;
  }
  const tx = parsed.data;
  db.prepare(`
    INSERT INTO cash_transactions
    (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `tx-${Date.now()}`,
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
  res.status(201).json(getFullState());
});

app.delete('/api/transactions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM cash_transactions WHERE id = ?').run(String(req.params.id));
  res.json(getFullState());
});

const quickSaleSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  customerId: z.string().optional(),
  customerName: z.string().trim().optional().default('Cliente Mostrador'),
  paymentMethod: z.enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito']).default('Efectivo'),
});

app.post('/api/sales/quick', requireAuth, (req, res) => {
  const parsed = quickSaleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de venta inválidos.' });
    return;
  }
  const { productId, quantity, customerId, customerName, paymentMethod } = parsed.data;
  const prod = getProducts(false).find((p) => p.id === productId);
  if (!prod) {
    res.status(404).json({ error: 'Producto no encontrado.' });
    return;
  }

  const unitPrice = getEffectivePrice(prod);
  const { totalCost } = calculateProductCost(prod, getIngredients());
  const total = unitPrice * quantity;
  const today = getTodayISO();
  const time = getCurrentTime();
  const orderId = `ord-${Date.now()}`;
  const code = getNextOrderCode();

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO orders
      (id, code, date, time, customer_id, customer_name, customer_phone, source, delivery_type, address, notes, total, status, paid, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, '', 'App / Directo', 'recoger', NULL, NULL, ?, 'Entregado', 1, ?)
    `).run(orderId, code, today, time, customerId ?? null, customerName || 'Cliente Mostrador', total, paymentMethod);

    db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, unit_cost)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(orderId, prod.id, prod.name, quantity, unitPrice, totalCost);

    db.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?').run(quantity, prod.id);

    db.prepare(`
      INSERT INTO cash_transactions
      (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
      VALUES (?, ?, ?, 'income', 'Venta Directa', ?, ?, ?, ?, ?, NULL)
    `).run(
      `tx-${Date.now()}`,
      today,
      time,
      `Venta rápida ${code} — ${quantity}x ${prod.name} (${customerName || 'Mostrador'})`,
      total,
      paymentMethod,
      orderId,
      customerId ?? null
    );
    db.exec('COMMIT');
    res.status(201).json(getFullState());
  } catch {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Error registrando venta rápida.' });
  }
});

/* --- Orders (Admin) --- */

app.post('/api/orders', requireAuth, (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de pedido inválidos.' });
    return;
  }
  try {
    const order = createOrderInDb(parsed.data, false);
    res.status(201).json({ order, state: getFullState() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error creando pedido.' });
  }
});

app.patch('/api/orders/:id/status', requireAuth, (req, res) => {
  const status = z
    .enum(['Pendiente', 'En Preparación', 'En Camino', 'Entregado', 'Cancelado'])
    .safeParse(req.body?.status);
  if (!status.success) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status.data, String(req.params.id));
  res.json(getFullState());
});

app.post('/api/orders/:id/pay', requireAuth, (req, res) => {
  const pm = z
    .enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito'])
    .safeParse(req.body?.paymentMethod);
  if (!pm.success) {
    res.status(400).json({ error: 'Medio de pago inválido.' });
    return;
  }
  const id = String(req.params.id);
  const target = getOrders().find((o) => o.id === id);
  if (!target) {
    res.status(404).json({ error: 'Pedido no encontrado.' });
    return;
  }
  if (target.paid) {
    res.json(getFullState());
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE orders SET paid = 1, payment_method = ? WHERE id = ?').run(pm.data, id);
    db.prepare(`
      INSERT INTO cash_transactions
      (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
      VALUES (?, ?, ?, 'income', ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      `tx-${Date.now()}`,
      getTodayISO(),
      getCurrentTime(),
      target.source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa',
      `Pago pedido #${target.code} — ${target.customerName}`,
      target.total,
      pm.data,
      target.id,
      target.customerId ?? null
    );
    db.exec('COMMIT');
    res.json(getFullState());
  } catch {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Error registrando cobro.' });
  }
});

/* --- Customers --- */

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(['Restaurante', 'Hamburguesería', 'Distribuidor', 'Particular']),
  contactName: z.string().trim().max(120).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  weeklyTargetPacks: z.number().int().min(0).default(10),
  favoriteProductId: z.string().optional(),
  isStar: z.boolean().default(false),
  notes: z.string().trim().max(300).optional(),
});

app.post('/api/customers', requireAuth, (req, res) => {
  const parsed = customerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de cliente inválidos.' });
    return;
  }
  const c = parsed.data;
  db.prepare(`
    INSERT INTO customers
    (id, name, type, contact_name, phone, address, weekly_target_packs, favorite_product_id, is_star, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `cli-${Date.now()}`,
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
  res.status(201).json(getFullState());
});

app.patch('/api/customers/:id/star', requireAuth, (req, res) => {
  db.prepare('UPDATE customers SET is_star = CASE WHEN is_star = 1 THEN 0 ELSE 1 END WHERE id = ?').run(
    String(req.params.id)
  );
  res.json(getFullState());
});

/* --- Credits --- */

const creditSchema = z.object({
  name: z.string().trim().min(1).max(120),
  lender: z.string().trim().min(1).max(120),
  category: z.enum(['Banco', 'Proveedor', 'Préstamo Privado', 'Maquinaria']),
  initialAmount: z.number().positive(),
  remainingBalance: z.number().min(0),
  monthlyInterestRate: z.number().min(0).max(50),
  monthlyInstallment: z.number().positive(),
  dueDay: z.number().int().min(1).max(31),
  startDate: z.string().optional(),
});

app.post('/api/credits', requireAuth, (req, res) => {
  const parsed = creditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de crédito inválidos.' });
    return;
  }
  const c = parsed.data;
  db.prepare(`
    INSERT INTO credits
    (id, name, lender, category, initial_amount, remaining_balance, monthly_interest_rate, monthly_installment, due_day, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `cred-${Date.now()}`,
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
  res.status(201).json(getFullState());
});

const payCreditSchema = z.object({
  amount: z.number().positive(),
  type: z.enum(['Cuota Regular', 'Abono a Capital']),
  recordInCash: z.boolean().default(true),
  paymentMethod: z.enum(['Efectivo', 'Transferencia', 'Nequi / Daviplata', 'Crédito']).default('Transferencia'),
});

app.post('/api/credits/:id/pay', requireAuth, (req, res) => {
  const parsed = payCreditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Datos de pago inválidos.' });
    return;
  }
  const id = String(req.params.id);
  const target = db
    .prepare('SELECT id, name, lender, remaining_balance, monthly_interest_rate FROM credits WHERE id = ?')
    .get(id) as
    | { id: string; name: string; lender: string; remaining_balance: number; monthly_interest_rate: number }
    | undefined;

  if (!target) {
    res.status(404).json({ error: 'Crédito no encontrado.' });
    return;
  }

  const { amount, type, recordInCash, paymentMethod } = parsed.data;
  const interestPart =
    type === 'Cuota Regular' ? Math.round(target.remaining_balance * (target.monthly_interest_rate / 100)) : 0;
  const principalReduction = Math.max(0, amount - interestPart);
  const newBalance = Math.max(0, target.remaining_balance - principalReduction);
  const today = getTodayISO();

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE credits SET remaining_balance = ? WHERE id = ?').run(newBalance, id);
    db.prepare('INSERT INTO credit_payments (id, credit_id, date, amount, type) VALUES (?, ?, ?, ?, ?)').run(
      `cp-${Date.now()}`,
      id,
      today,
      amount,
      type
    );
    if (recordInCash) {
      db.prepare(`
        INSERT INTO cash_transactions
        (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
        VALUES (?, ?, ?, 'expense', 'Pago Crédito', ?, ?, ?, NULL, NULL, ?)
      `).run(
        `tx-${Date.now()}`,
        today,
        getCurrentTime(),
        `${type} — ${target.name} (${target.lender})`,
        amount,
        paymentMethod,
        id
      );
    }
    db.exec('COMMIT');
    res.json(getFullState());
  } catch {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Error registrando pago de crédito.' });
  }
});

/* --- Config, Roadmap & Demo Reset --- */

app.patch('/api/config', requireAuth, (req, res) => {
  const current = getConfig();
  const next = { ...current, ...req.body };
  db.prepare(`
    UPDATE business_config
    SET business_name = ?, system_brand = ?, whatsapp_number = ?, pickup_address = ?,
        store_slogan = ?, delivery_fee = ?, free_delivery_from = ?
    WHERE id = 1
  `).run(
    String(next.businessName),
    String(next.systemBrand),
    String(next.whatsappNumber),
    String(next.pickupAddress),
    String(next.storeSlogan),
    Number(next.deliveryFee),
    Number(next.freeDeliveryFrom)
  );
  res.json(getFullState());
});

app.post('/api/roadmap/:featureId/toggle', requireAuth, (req, res) => {
  const featureId = String(req.params.featureId);
  const exists = db.prepare('SELECT 1 FROM roadmap_votes WHERE feature_id = ?').get(featureId);
  if (exists) {
    db.prepare('DELETE FROM roadmap_votes WHERE feature_id = ?').run(featureId);
  } else {
    db.prepare('INSERT INTO roadmap_votes (feature_id) VALUES (?)').run(featureId);
  }
  res.json(getFullState());
});

app.post('/api/reset-demo', requireAuth, (_req, res) => {
  seedBusinessData(true);
  res.json(getFullState());
});

/* ==================== PRODUCTION STATIC FRONTEND ==================== */

const distDir = path.resolve(process.env.FRONTEND_DIST || path.join(process.cwd(), '..', 'frontend', 'dist'));
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[PrimeCore API] Servidor listo en http://localhost:${PORT} (SQLite persistente)`);
});
