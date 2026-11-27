import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import {
  BusinessConfig,
  CashTransaction,
  Credit,
  Customer,
  Ingredient,
  Order,
  Product,
} from '../src/types';
import {
  INITIAL_CONFIG,
  INITIAL_CREDITS,
  INITIAL_CUSTOMERS,
  INITIAL_INGREDIENTS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_TRANSACTIONS,
} from '../src/data/seedData';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'primecore.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

// Enable foreign keys and WAL mode for reliability & concurrency
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL,
      system_brand TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      store_slogan TEXT NOT NULL,
      delivery_fee INTEGER NOT NULL,
      free_delivery_from INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL,
      stock REAL NOT NULL DEFAULT 0,
      min_stock REAL NOT NULL DEFAULT 0,
      unit_cost REAL NOT NULL DEFAULT 0,
      supplier TEXT NOT NULL DEFAULT '',
      last_updated TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ingredient_purchases (
      id TEXT PRIMARY KEY,
      ingredient_id TEXT NOT NULL,
      date TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_cost REAL NOT NULL,
      total_cost REAL NOT NULL,
      supplier TEXT NOT NULL,
      notes TEXT,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_desc TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      presentation TEXT NOT NULL DEFAULT '',
      units_per_pack INTEGER NOT NULL DEFAULT 10,
      stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 0,
      price REAL NOT NULL DEFAULT 0,
      offer_price REAL,
      is_offer INTEGER NOT NULL DEFAULT 0,
      offer_label TEXT,
      show_in_store INTEGER NOT NULL DEFAULT 1,
      image TEXT NOT NULL DEFAULT '/images/carne-clasica.jpg',
      extra_production_cost REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_recipes (
      product_id TEXT NOT NULL,
      ingredient_id TEXT NOT NULL,
      quantity REAL NOT NULL,
      PRIMARY KEY (product_id, ingredient_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      contact_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      weekly_target_packs INTEGER NOT NULL DEFAULT 10,
      favorite_product_id TEXT,
      is_star INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL,
      delivery_type TEXT NOT NULL,
      address TEXT,
      notes TEXT,
      total REAL NOT NULL,
      status TEXT NOT NULL,
      paid INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      unit_cost REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cash_transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      related_order_id TEXT,
      related_customer_id TEXT,
      related_credit_id TEXT
    );

    CREATE TABLE IF NOT EXISTS credits (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      lender TEXT NOT NULL,
      category TEXT NOT NULL,
      initial_amount REAL NOT NULL,
      remaining_balance REAL NOT NULL,
      monthly_interest_rate REAL NOT NULL,
      monthly_installment REAL NOT NULL,
      due_day INTEGER NOT NULL,
      start_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credit_payments (
      id TEXT PRIMARY KEY,
      credit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      FOREIGN KEY (credit_id) REFERENCES credits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roadmap_votes (
      feature_id TEXT PRIMARY KEY
    );
  `);
}

export function ensureDefaultAdmin() {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!existing) {
    const defaultPass = process.env.ADMIN_INITIAL_PASSWORD || 'yuri2026';
    const hash = bcrypt.hashSync(defaultPass, 10);
    db.prepare(
      'INSERT INTO users (id, username, password_hash, full_name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('user-admin', 'admin', hash, 'Yuri (Administración)', 'admin', new Date().toISOString());
  }
}

export function seedBusinessData(forceReset = false) {
  const hasConfig = db.prepare('SELECT id FROM business_config WHERE id = 1').get();
  if (hasConfig && !forceReset) return;

  db.exec('BEGIN');
  try {
    if (forceReset) {
      db.exec(`
        DELETE FROM order_items;
        DELETE FROM orders;
        DELETE FROM product_recipes;
        DELETE FROM products;
        DELETE FROM ingredient_purchases;
        DELETE FROM ingredients;
        DELETE FROM customers;
        DELETE FROM cash_transactions;
        DELETE FROM credit_payments;
        DELETE FROM credits;
        DELETE FROM roadmap_votes;
        DELETE FROM business_config;
      `);
    }

    // 1. Config
    db.prepare(`
      INSERT INTO business_config
      (id, business_name, system_brand, whatsapp_number, pickup_address, store_slogan, delivery_fee, free_delivery_from)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      INITIAL_CONFIG.businessName,
      INITIAL_CONFIG.systemBrand,
      INITIAL_CONFIG.whatsappNumber,
      INITIAL_CONFIG.pickupAddress,
      INITIAL_CONFIG.storeSlogan,
      INITIAL_CONFIG.deliveryFee,
      INITIAL_CONFIG.freeDeliveryFrom
    );

    // 2. Ingredients & purchase history
    const insIng = db.prepare(`
      INSERT INTO ingredients (id, name, category, unit, stock, min_stock, unit_cost, supplier, last_updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insPur = db.prepare(`
      INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ing of INITIAL_INGREDIENTS) {
      insIng.run(
        ing.id,
        ing.name,
        ing.category,
        ing.unit,
        ing.stock,
        ing.minStock,
        ing.unitCost,
        ing.supplier,
        ing.lastUpdated
      );
      for (const p of ing.purchaseHistory) {
        insPur.run(p.id, ing.id, p.date, p.quantity, p.unitCost, p.totalCost, p.supplier, p.notes ?? null);
      }
    }

    // 3. Products & recipes
    const insProd = db.prepare(`
      INSERT INTO products
      (id, name, short_desc, category, presentation, units_per_pack, stock, min_stock, price, offer_price, is_offer, offer_label, show_in_store, image, extra_production_cost)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insRec = db.prepare(`
      INSERT INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?)
    `);
    for (const prod of INITIAL_PRODUCTS) {
      insProd.run(
        prod.id,
        prod.name,
        prod.shortDesc,
        prod.category,
        prod.presentation,
        prod.unitsPerPack,
        prod.stock,
        prod.minStock,
        prod.price,
        prod.offerPrice ?? null,
        prod.isOffer ? 1 : 0,
        prod.offerLabel ?? null,
        prod.showInStore ? 1 : 0,
        prod.image,
        prod.extraProductionCost
      );
      for (const r of prod.recipe) {
        insRec.run(prod.id, r.ingredientId, r.quantity);
      }
    }

    // 4. Customers
    const insCust = db.prepare(`
      INSERT INTO customers
      (id, name, type, contact_name, phone, address, weekly_target_packs, favorite_product_id, is_star, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of INITIAL_CUSTOMERS) {
      insCust.run(
        c.id,
        c.name,
        c.type,
        c.contactName,
        c.phone,
        c.address,
        c.weeklyTargetPacks,
        c.favoriteProductId ?? null,
        c.isStar ? 1 : 0,
        c.notes ?? null,
        c.createdAt
      );
    }

    // 5. Orders & items
    const insOrd = db.prepare(`
      INSERT INTO orders
      (id, code, date, time, customer_id, customer_name, customer_phone, source, delivery_type, address, notes, total, status, paid, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, unit_cost)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const o of INITIAL_ORDERS) {
      insOrd.run(
        o.id,
        o.code,
        o.date,
        o.time,
        o.customerId ?? null,
        o.customerName,
        o.customerPhone,
        o.source,
        o.deliveryType,
        o.address ?? null,
        o.notes ?? null,
        o.total,
        o.status,
        o.paid ? 1 : 0,
        o.paymentMethod
      );
      for (const it of o.items) {
        insItem.run(o.id, it.productId, it.productName, it.quantity, it.unitPrice, it.unitCost);
      }
    }

    // 6. Cash transactions
    const insTx = db.prepare(`
      INSERT INTO cash_transactions
      (id, date, time, type, category, description, amount, payment_method, related_order_id, related_customer_id, related_credit_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const tx of INITIAL_TRANSACTIONS) {
      insTx.run(
        tx.id,
        tx.date,
        tx.time,
        tx.type,
        tx.category,
        tx.description,
        tx.amount,
        tx.paymentMethod,
        tx.relatedOrderId ?? null,
        tx.relatedCustomerId ?? null,
        tx.relatedCreditId ?? null
      );
    }

    // 7. Credits & payments
    const insCred = db.prepare(`
      INSERT INTO credits
      (id, name, lender, category, initial_amount, remaining_balance, monthly_interest_rate, monthly_installment, due_day, start_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insCp = db.prepare(`
      INSERT INTO credit_payments (id, credit_id, date, amount, type) VALUES (?, ?, ?, ?, ?)
    `);
    for (const cred of INITIAL_CREDITS) {
      insCred.run(
        cred.id,
        cred.name,
        cred.lender,
        cred.category,
        cred.initialAmount,
        cred.remainingBalance,
        cred.monthlyInterestRate,
        cred.monthlyInstallment,
        cred.dueDay,
        cred.startDate
      );
      for (const p of cred.payments) {
        insCp.run(p.id, cred.id, p.date, p.amount, p.type);
      }
    }

    // 8. Default roadmap votes
    const insVote = db.prepare('INSERT OR IGNORE INTO roadmap_votes (feature_id) VALUES (?)');
    insVote.run('feat-whatsapp-bot');
    insVote.run('feat-lotes');

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/* --------------------- Read Mappers --------------------- */

export function getConfig(): BusinessConfig {
  const row = db.prepare('SELECT * FROM business_config WHERE id = 1').get() as Record<string, unknown>;
  return {
    businessName: String(row.business_name),
    systemBrand: String(row.system_brand),
    whatsappNumber: String(row.whatsapp_number),
    pickupAddress: String(row.pickup_address),
    storeSlogan: String(row.store_slogan),
    deliveryFee: Number(row.delivery_fee),
    freeDeliveryFrom: Number(row.free_delivery_from),
  };
}

export function getIngredients(): Ingredient[] {
  const rows = db.prepare('SELECT * FROM ingredients ORDER BY rowid DESC').all() as Record<string, unknown>[];
  const purRows = db
    .prepare('SELECT * FROM ingredient_purchases ORDER BY date DESC, rowid DESC')
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    category: r.category as Ingredient['category'],
    unit: r.unit as Ingredient['unit'],
    stock: Number(r.stock),
    minStock: Number(r.min_stock),
    unitCost: Number(r.unit_cost),
    supplier: String(r.supplier),
    lastUpdated: String(r.last_updated),
    purchaseHistory: purRows
      .filter((p) => String(p.ingredient_id) === String(r.id))
      .map((p) => ({
        id: String(p.id),
        date: String(p.date),
        quantity: Number(p.quantity),
        unitCost: Number(p.unit_cost),
        totalCost: Number(p.total_cost),
        supplier: String(p.supplier),
        notes: p.notes ? String(p.notes) : undefined,
      })),
  }));
}

export function getProducts(publicOnly = false): Product[] {
  const sql = publicOnly
    ? 'SELECT * FROM products WHERE show_in_store = 1 AND stock > 0 ORDER BY rowid ASC'
    : 'SELECT * FROM products ORDER BY rowid DESC';
  const rows = db.prepare(sql).all() as Record<string, unknown>[];
  const recRows = publicOnly
    ? []
    : (db.prepare('SELECT * FROM product_recipes').all() as Record<string, unknown>[]);

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    shortDesc: String(r.short_desc),
    category: r.category as Product['category'],
    presentation: String(r.presentation),
    unitsPerPack: Number(r.units_per_pack),
    stock: Number(r.stock),
    minStock: Number(r.min_stock),
    price: Number(r.price),
    offerPrice: r.offer_price !== null && r.offer_price !== undefined ? Number(r.offer_price) : undefined,
    isOffer: Boolean(r.is_offer),
    offerLabel: r.offer_label ? String(r.offer_label) : undefined,
    showInStore: Boolean(r.show_in_store),
    image: String(r.image),
    extraProductionCost: publicOnly ? 0 : Number(r.extra_production_cost),
    recipe: publicOnly
      ? []
      : recRows
          .filter((rec) => String(rec.product_id) === String(r.id))
          .map((rec) => ({
            ingredientId: String(rec.ingredient_id),
            quantity: Number(rec.quantity),
          })),
  }));
}

export function getCustomers(): Customer[] {
  const rows = db.prepare('SELECT * FROM customers ORDER BY rowid DESC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: r.type as Customer['type'],
    contactName: String(r.contact_name),
    phone: String(r.phone),
    address: String(r.address),
    weeklyTargetPacks: Number(r.weekly_target_packs),
    favoriteProductId: r.favorite_product_id ? String(r.favorite_product_id) : undefined,
    isStar: Boolean(r.is_star),
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: String(r.created_at),
  }));
}

export function getOrders(): Order[] {
  const rows = db.prepare('SELECT * FROM orders ORDER BY date DESC, time DESC, rowid DESC').all() as Record<
    string,
    unknown
  >[];
  const itemRows = db.prepare('SELECT * FROM order_items').all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    date: String(r.date),
    time: String(r.time),
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    source: r.source as Order['source'],
    deliveryType: r.delivery_type as Order['deliveryType'],
    address: r.address ? String(r.address) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    total: Number(r.total),
    status: r.status as Order['status'],
    paid: Boolean(r.paid),
    paymentMethod: r.payment_method as Order['paymentMethod'],
    items: itemRows
      .filter((it) => String(it.order_id) === String(r.id))
      .map((it) => ({
        productId: String(it.product_id),
        productName: String(it.product_name),
        quantity: Number(it.quantity),
        unitPrice: Number(it.unit_price),
        unitCost: Number(it.unit_cost),
      })),
  }));
}

export function getTransactions(): CashTransaction[] {
  const rows = db
    .prepare('SELECT * FROM cash_transactions ORDER BY date DESC, time DESC, rowid DESC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    date: String(r.date),
    time: String(r.time),
    type: r.type as CashTransaction['type'],
    category: r.category as CashTransaction['category'],
    description: String(r.description),
    amount: Number(r.amount),
    paymentMethod: r.payment_method as CashTransaction['paymentMethod'],
    relatedOrderId: r.related_order_id ? String(r.related_order_id) : undefined,
    relatedCustomerId: r.related_customer_id ? String(r.related_customer_id) : undefined,
    relatedCreditId: r.related_credit_id ? String(r.related_credit_id) : undefined,
  }));
}

export function getCredits(): Credit[] {
  const rows = db.prepare('SELECT * FROM credits ORDER BY rowid DESC').all() as Record<string, unknown>[];
  const payRows = db
    .prepare('SELECT * FROM credit_payments ORDER BY date DESC, rowid DESC')
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    lender: String(r.lender),
    category: r.category as Credit['category'],
    initialAmount: Number(r.initial_amount),
    remainingBalance: Number(r.remaining_balance),
    monthlyInterestRate: Number(r.monthly_interest_rate),
    monthlyInstallment: Number(r.monthly_installment),
    dueDay: Number(r.due_day),
    startDate: String(r.start_date),
    payments: payRows
      .filter((p) => String(p.credit_id) === String(r.id))
      .map((p) => ({
        id: String(p.id),
        date: String(p.date),
        amount: Number(p.amount),
        type: p.type as 'Cuota Regular' | 'Abono a Capital',
      })),
  }));
}

export function getRoadmapVotes(): string[] {
  const rows = db.prepare('SELECT feature_id FROM roadmap_votes').all() as { feature_id: string }[];
  return rows.map((r) => r.feature_id);
}

export function getFullState() {
  return {
    config: getConfig(),
    ingredients: getIngredients(),
    products: getProducts(false),
    transactions: getTransactions(),
    orders: getOrders(),
    customers: getCustomers(),
    credits: getCredits(),
    roadmapVotes: getRoadmapVotes(),
  };
}

export function getNextOrderCode(): string {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM orders').get() as { cnt: number };
  let num = 1049 + Number(row.cnt || 0);
  while (db.prepare('SELECT 1 FROM orders WHERE code = ?').get(`PED-${num}`)) {
    num++;
  }
  return `PED-${num}`;
}
