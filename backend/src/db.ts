import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  BusinessConfig,
  CashTransaction,
  Credit,
  Customer,
  Ingredient,
  Order,
  Product,
} from './shared/types';

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(process.cwd(), 'data', 'primecore.db'));
/** Carpeta privada de datos (base de datos y clave local de sesiones en desarrollo). */
export const DATA_DIR = path.dirname(DB_PATH);

fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export const db = new DatabaseSync(DB_PATH);

// Enable foreign keys and WAL mode for reliability & concurrency
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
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

    CREATE TABLE IF NOT EXISTS ingredient_usage (
      id TEXT PRIMARY KEY,
      ingredient_id TEXT NOT NULL,
      date TEXT NOT NULL,
      quantity REAL NOT NULL,
      notes TEXT,
      FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_logo (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      mime TEXT NOT NULL,
      data BLOB NOT NULL,
      version TEXT NOT NULL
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

  // Migraciones seguras (bases creadas con versiones anteriores)
  addColumnIfMissing('users', 'token_version', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('users', 'active', 'INTEGER NOT NULL DEFAULT 1');
}

function addColumnIfMissing(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/** Crea la configuración vacía del negocio (se completa en "Datos de mi negocio"). No carga datos de ejemplo. */
export function ensureConfig() {
  db.prepare(
    `INSERT OR IGNORE INTO business_config
     (id, business_name, system_brand, whatsapp_number, pickup_address, store_slogan, delivery_fee, free_delivery_from)
     VALUES (1, 'Mi negocio', 'Mi Fábrica', '', '', '', 0, 0)`
  ).run();
}

export function getConfig(): BusinessConfig {
  const row = db.prepare('SELECT * FROM business_config WHERE id = 1').get() as Record<string, unknown>;
  const logo = db.prepare('SELECT version FROM business_logo WHERE id = 1').get() as { version: string } | undefined;
  return {
    logoVersion: logo?.version ?? '',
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

  const useRows = db
    .prepare('SELECT * FROM ingredient_usage ORDER BY date DESC, rowid DESC')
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
    usageHistory: useRows
      .filter((u) => String(u.ingredient_id) === String(r.id))
      .map((u) => ({
        id: String(u.id),
        date: String(u.date),
        quantity: Number(u.quantity),
        notes: u.notes ? String(u.notes) : undefined,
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

/** Lo único que un visitante de la tienda puede ver: nada de costos, recetas ni datos internos */
export function getPublicConfig() {
  const c = getConfig();
  return {
    businessName: c.businessName,
    whatsappNumber: c.whatsappNumber,
    pickupAddress: c.pickupAddress,
    storeSlogan: c.storeSlogan,
    deliveryFee: c.deliveryFee,
    freeDeliveryFrom: c.freeDeliveryFrom,
    logoVersion: c.logoVersion,
  };
}

export function getPublicProducts() {
  return getProducts(true).map((p) => ({
    id: p.id,
    name: p.name,
    shortDesc: p.shortDesc,
    category: p.category,
    presentation: p.presentation,
    stock: p.stock,
    price: p.price,
    offerPrice: p.offerPrice,
    isOffer: p.isOffer,
    offerLabel: p.offerLabel,
    image: p.image,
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
  // Usa el número más alto existente (no el conteo), así borrar pedidos nunca repite códigos
  const row = db
    .prepare("SELECT MAX(CAST(SUBSTR(code, 5) AS INTEGER)) AS maxNum FROM orders WHERE code LIKE 'PED-%'")
    .get() as { maxNum: number | null };
  const num = Math.max(1001, Number(row.maxNum || 0) + 1);
  return `PED-${num}`;
}
