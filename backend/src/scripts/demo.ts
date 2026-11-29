import '../env';
import { db, ensureConfig, getNextOrderCode, initSchema } from '../db';
import { getTodayISO } from '../shared/calculations';

/**
 * Datos de DEMOSTRACIÓN (ficticios). No se cargan solos.
 *   npm run demo              -> carga los datos
 *   npm run demo -- --borrar  -> quita solo lo de demostración (los usuarios no se tocan)
 * Todo lleva el prefijo "demo-" en su identificador para poder borrarlo sin afectar datos reales.
 */
const DEMO_CONFIG = {
  name: 'Carnes La Demo',
  whatsapp: '570000000000',
  address: 'Calle Ejemplo 12 # 34-56 (dirección de muestra)',
  slogan: 'Carnes artesanales de hamburguesa directas a tu parrilla',
  fee: 8000,
  freeFrom: 300000,
};
const FEATURES = ['feat-lotes', 'feat-whatsapp-bot'];

const day = (ago: number) => getTodayISO(new Date(Date.now() - ago * 86_400_000));
const phone = (n: number) => `5700000000${String(n).padStart(2, '0')}`;

async function remove() {
  await db.exec(`
    DELETE FROM cash_transactions WHERE id LIKE 'demo-%' OR related_order_id LIKE 'demo-%'
      OR related_credit_id LIKE 'demo-%' OR related_customer_id LIKE 'demo-%';
    DELETE FROM orders WHERE id LIKE 'demo-%';
    DELETE FROM customers WHERE id LIKE 'demo-%';
    DELETE FROM credits WHERE id LIKE 'demo-%';
    DELETE FROM products WHERE id LIKE 'demo-%';
    DELETE FROM ingredients WHERE id LIKE 'demo-%';
  `);
  const vote = db.prepare('DELETE FROM roadmap_votes WHERE feature_id = ?');
  for (const f of FEATURES) await vote.run(f);
  await db.prepare(
    `UPDATE business_config SET business_name = 'Mi negocio', whatsapp_number = '', pickup_address = '',
     store_slogan = '', delivery_fee = 0, free_delivery_from = 0 WHERE id = 1 AND whatsapp_number = ?`
  ).run(DEMO_CONFIG.whatsapp);
}

async function insert() {
  // Datos del negocio: solo si todavía no los has configurado
  await db.prepare(
    `UPDATE business_config SET business_name = ?, whatsapp_number = ?, pickup_address = ?, store_slogan = ?,
     delivery_fee = ?, free_delivery_from = ? WHERE id = 1 AND whatsapp_number = ''`
  ).run(DEMO_CONFIG.name, DEMO_CONFIG.whatsapp, DEMO_CONFIG.address, DEMO_CONFIG.slogan, DEMO_CONFIG.fee, DEMO_CONFIG.freeFrom);

  let txSeq = 0;
  const insTx = db.prepare(
    `INSERT INTO cash_transactions (id, date, time, type, category, description, amount, payment_method,
     related_order_id, related_customer_id, related_credit_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const tx = (
    ago: number,
    type: 'income' | 'expense',
    category: string,
    description: string,
    amount: number,
    method = 'Transferencia',
    rel: { order?: string; customer?: string; credit?: string } = {},
    time = '10:30'
  ) =>
    insTx.run(`demo-tx-${++txSeq}`, day(ago), time, type, category, description, amount, method,
      rel.order ?? null, rel.customer ?? null, rel.credit ?? null);

  /* ---------- Insumos y compras ---------- */
  // [id, nombre, categoría, unidad, stock, mínimo, costo, proveedor, cantidad por compra]
  const ingredients: [string, string, string, string, number, number, number, string, number][] = [
    ['res', 'Carne de res molida 80/20', 'Carne', 'kg', 145, 60, 19500, 'Frigorífico de Muestra', 140],
    ['angus', 'Carne Angus certificada', 'Carne', 'kg', 38, 25, 32000, 'Ganadería Ejemplo', 45],
    ['pollo', 'Pechuga de pollo molida', 'Carne', 'kg', 52, 30, 16000, 'Avícola de Muestra', 60],
    ['tocino', 'Tocineta ahumada', 'Complementos', 'kg', 6, 10, 28000, 'Distribuidora Ejemplo', 12],
    ['especias', 'Mezcla de condimentos', 'Condimentos', 'kg', 9, 4, 30000, 'Especias Demo', 6],
    ['empaque', 'Bolsa al vacío con etiqueta', 'Empaque', 'und', 420, 200, 900, 'Empaques Demo', 400],
  ];
  const insIng = db.prepare(
    `INSERT INTO ingredients (id, name, category, unit, stock, min_stock, unit_cost, supplier, last_updated)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insPur = db.prepare(
    `INSERT INTO ingredient_purchases (id, ingredient_id, date, quantity, unit_cost, total_cost, supplier, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const [i, [key, name, cat, unit, stock, min, cost, supplier, qty]] of ingredients.entries()) {
    const id = `demo-ing-${key}`;
    await insIng.run(id, name, cat, unit, stock, min, cost, supplier, day(i + 1));
    for (const [n, ago] of [44 + i, 22 + i, i + 1].entries()) {
      const unitCost = Math.round(cost * (0.95 + n * 0.025));
      const total = Math.round(qty * unitCost);
      await insPur.run(`demo-pur-${key}-${n}`, id, day(ago), qty, unitCost, total, supplier, n === 2 ? 'Compra más reciente' : null);
      await tx(ago, 'expense', 'Compra Insumos', `Compra ${qty} ${unit} ${name} (${supplier})`, total);
    }
  }

  /* ---------- Productos y recetas ---------- */
  const products = [
    { id: 'demo-prod-clasica', name: 'Carne Clásica Res 150g', desc: 'Corte 80/20 jugoso, ideal para hamburgueserías.', cat: 'Res', pres: 'Paquete x10 und (1.5 kg)', units: 10, stock: 94, min: 30, price: 55000, offer: 52000, label: 'Más vendido', show: 1, img: 'clasica', extra: 1500, recipe: { res: 1.5, especias: 0.04, empaque: 1 } },
    { id: 'demo-prod-angus', name: 'Angus Gourmet 180g', desc: 'Marmoleo superior y textura gruesa artesanal.', cat: 'Premium Angus', pres: 'Paquete x8 und (1.44 kg)', units: 8, stock: 42, min: 15, price: 86000, offer: null, label: null, show: 1, img: 'angus', extra: 1800, recipe: { angus: 1.44, especias: 0.03, empaque: 1 } },
    { id: 'demo-prod-pollo', name: 'Pollo Finas Hierbas 140g', desc: 'Pechuga fresca sazonada, suave y jugosa.', cat: 'Pollo', pres: 'Paquete x10 und (1.4 kg)', units: 10, stock: 16, min: 20, price: 49000, offer: 46000, label: '6% OFF', show: 1, img: 'pollo', extra: 1400, recipe: { pollo: 1.4, especias: 0.05, empaque: 1 } },
    { id: 'demo-prod-bbq', name: 'Res y Tocineta BBQ 160g', desc: 'Res con tocineta ahumada y toque BBQ.', cat: 'Especiales', pres: 'Paquete x8 und (1.28 kg)', units: 8, stock: 28, min: 12, price: 62000, offer: null, label: null, show: 1, img: 'bbq', extra: 1800, recipe: { res: 1.1, tocino: 0.2, especias: 0.03, empaque: 1 } },
    { id: 'demo-prod-smash', name: 'Smash Burger 100g', desc: 'Línea en prueba, todavía no se muestra en la tienda.', cat: 'Res', pres: 'Paquete x12 und (1.2 kg)', units: 12, stock: 22, min: 10, price: 44000, offer: null, label: null, show: 0, img: 'clasica', extra: 1300, recipe: { res: 1.2, especias: 0.03, empaque: 1 } },
  ];
  const insProd = db.prepare(
    `INSERT INTO products (id, name, short_desc, category, presentation, units_per_pack, stock, min_stock, price,
     offer_price, is_offer, offer_label, show_in_store, image, extra_production_cost)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insRec = db.prepare('INSERT INTO product_recipes (product_id, ingredient_id, quantity) VALUES (?, ?, ?)');
  const costs: number[] = [];
  for (const p of products) {
    await insProd.run(p.id, p.name, p.desc, p.cat, p.pres, p.units, p.stock, p.min, p.price, p.offer, p.offer ? 1 : 0,
      p.label, p.show, `/images/carne-${p.img}.jpg`, p.extra);
    let cost = p.extra;
    for (const [key, qty] of Object.entries(p.recipe)) {
      await insRec.run(p.id, `demo-ing-${key}`, qty);
      cost += qty * ingredients.find((i) => i[0] === key)![6];
    }
    costs.push(Math.round(cost));
  }

  /* ---------- Clientes ---------- */
  // [nombre, tipo, contacto, meta semanal, producto favorito, estrella, nota]
  const customers: [string, string, string, number, number, number, string | null][] = [
    ['Burger House (demo)', 'Hamburguesería', 'Andrea Ejemplo', 60, 0, 1, 'Pide los lunes y jueves'],
    ['Restaurante El Mesón (demo)', 'Restaurante', 'Carlos Muestra', 35, 1, 1, 'Paga a 8 días'],
    ['Distribuciones del Norte (demo)', 'Distribuidor', 'Laura Prueba', 80, 0, 1, null],
    ['Food Truck La Rueda (demo)', 'Hamburguesería', 'Julián Ejemplo', 25, 3, 0, 'Recoge en fábrica'],
    ['Parrilla Don Pepe (demo)', 'Restaurante', 'Pedro Muestra', 20, 2, 0, null],
    ['Familia Rodríguez (demo)', 'Particular', 'Marta Prueba', 3, 2, 0, 'Pedidos de fin de semana'],
  ];
  const insCli = db.prepare(
    `INSERT INTO customers (id, name, type, contact_name, phone, address, weekly_target_packs, favorite_product_id,
     is_star, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const [i, [name, type, contact, target, fav, star, note]] of customers.entries()) {
    await insCli.run(`demo-cli-${i}`, name, type, contact, phone(i + 1), `Carrera ${10 + i} # ${20 + i}-30 (muestra)`, target,
      products[fav].id, star, note, day(90 - i * 7));
  }

  /* ---------- Pedidos y ventas (60 días) ---------- */
  const insOrder = db.prepare(
    `INSERT INTO orders (id, code, date, time, customer_id, customer_name, customer_phone, source, delivery_type,
     address, notes, total, status, paid, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, unit_cost)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const methods = ['Transferencia', 'Efectivo', 'Nequi / Daviplata'];
  const sources = ['App / Directo', 'WhatsApp', 'Tienda Online'];
  let orderSeq = 0;
  const order = async (ago: number, cli: number, lines: [number, number][], status: string, paid: boolean, time: string) => {
    const n = ++orderSeq;
    const id = `demo-ord-${n}`;
    const code = await getNextOrderCode();
    const c = customers[cli];
    const source = sources[n % 3];
    const delivery = c[0].startsWith('Food Truck') || n % 5 === 0 ? 'recoger' : 'domicilio';
    const method = paid ? methods[n % 3] : 'Crédito';
    const total = lines.reduce((sum, [p, q]) => sum + (products[p].offer ?? products[p].price) * q, 0);
    await insOrder.run(id, code, day(ago), time, `demo-cli-${cli}`, c[0], phone(cli + 1), source, delivery,
      delivery === 'domicilio' ? `Carrera ${10 + cli} # ${20 + cli}-30 (muestra)` : null,
      n % 6 === 0 ? 'Entregar antes del mediodía' : null, total, status, paid ? 1 : 0, method);
    for (const [p, q] of lines) {
      await insItem.run(id, products[p].id, products[p].name, q, products[p].offer ?? products[p].price, costs[p]);
    }
    if (paid) {
      await tx(ago, 'income', source === 'Tienda Online' ? 'Pedido Tienda' : 'Venta Directa', `Pedido #${code} — ${c[0]}`,
        total, method, { order: id, customer: `demo-cli-${cli}` }, time);
    }
  };

  // Historial entregado: del más antiguo al más reciente, con algo más de volumen en el último mes
  for (let ago = 58, i = 0; ago >= 3; ago -= 1, i++) {
    const cli = [0, 2, 1, 0, 3, 2, 4, 5][i % 8];
    const fav = customers[cli][4];
    const qty = cli === 5 ? 2 + (i % 3) : 10 + ((i * 7) % 15) + (ago < 30 ? 4 : 0);
    const lines: [number, number][] = [[fav, qty]];
    if (i % 3 === 0 && cli !== 5) lines.push([(fav + 1) % 4, 4 + (i % 5)]);
    await order(ago, cli, lines, 'Entregado', true, `${String(8 + (i % 9)).padStart(2, '0')}:${i % 2 ? '15' : '40'}`);
  }
  // Por cobrar, cancelado y pedidos en curso
  await order(6, 1, [[1, 12]], 'Entregado', false, '11:00');
  await order(4, 4, [[2, 8], [3, 4]], 'Entregado', false, '16:20');
  await order(2, 3, [[3, 10]], 'Cancelado', false, '09:10');
  await order(1, 2, [[0, 40], [1, 10]], 'En Camino', false, '08:00');
  await order(0, 0, [[0, 30]], 'Entregado', true, '07:45');
  await order(0, 5, [[2, 3]], 'Entregado', true, '08:20');
  await order(0, 1, [[1, 10], [3, 5]], 'En Preparación', false, '09:00');
  await order(0, 4, [[2, 12]], 'Pendiente', false, '09:35');
  await order(0, 3, [[3, 15], [0, 8]], 'Pendiente', true, '10:05');

  /* ---------- Otros movimientos de caja ---------- */
  for (const m of [33, 3]) {
    await tx(m, 'expense', 'Arriendo y Servicios', 'Arriendo de la planta', 1800000);
    await tx(m - 1, 'expense', 'Arriendo y Servicios', 'Luz, agua y gas', 520000);
  }
  for (const ago of [50, 35, 20, 5]) await tx(ago, 'expense', 'Nómina y Mano de Obra', 'Pago quincena operarios', 1400000);
  for (const ago of [40, 26, 12, 2, 0]) await tx(ago, 'expense', 'Transporte y Domicilios', 'Gasolina y domicilios', 95000, 'Efectivo');
  await tx(15, 'expense', 'Otros Gastos', 'Mantenimiento de la moledora', 180000, 'Efectivo');
  await tx(0, 'expense', 'Otros Gastos', 'Elementos de aseo', 45000, 'Efectivo');
  await tx(8, 'income', 'Pago Cliente', 'Abono de cliente a su cuenta', 350000, 'Transferencia', { customer: 'demo-cli-1' });
  await tx(10, 'income', 'Otros Ingresos', 'Venta de recortes y grasa', 120000, 'Efectivo');

  /* ---------- Préstamos y pagos ---------- */
  // [id, nombre, prestamista, categoría, inicial, saldo, interés, cuota, día, meses de antigüedad]
  const credits: [string, string, string, string, number, number, number, number, number, number][] = [
    ['banco', 'Crédito de capital de trabajo', 'Banco de Muestra', 'Banco', 8000000, 5200000, 1.8, 520000, 5, 8],
    ['maquina', 'Empacadora al vacío', 'Maquinaria Ejemplo', 'Maquinaria', 6500000, 3900000, 1.5, 450000, 15, 7],
    ['proveedor', 'Saldo con frigorífico', 'Frigorífico de Muestra', 'Proveedor', 3000000, 1200000, 0, 600000, 20, 3],
    ['privado', 'Préstamo familiar', 'Persona de Ejemplo', 'Préstamo Privado', 2000000, 800000, 1, 200000, 28, 10],
  ];
  const insCred = db.prepare(
    `INSERT INTO credits (id, name, lender, category, initial_amount, remaining_balance, monthly_interest_rate,
     monthly_installment, due_day, start_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insPay = db.prepare('INSERT INTO credit_payments (id, credit_id, date, amount, type) VALUES (?, ?, ?, ?, ?)');
  for (const [i, [key, name, lender, cat, initial, balance, rate, quota, due, months]] of credits.entries()) {
    const id = `demo-cred-${key}`;
    await insCred.run(id, name, lender, cat, initial, balance, rate, quota, due, day(months * 30));
    for (const [n, ago] of [34 + i, 4 + i].entries()) {
      await insPay.run(`demo-cp-${key}-${n}`, id, day(ago), quota, 'Cuota Regular');
      await tx(ago, 'expense', 'Pago Crédito', `Cuota Regular — ${name} (${lender})`, quota, 'Transferencia', { credit: id });
    }
  }

  const vote = db.prepare('INSERT INTO roadmap_votes (feature_id) VALUES (?) ON CONFLICT DO NOTHING');
  for (const f of FEATURES) await vote.run(f);
}

await initSchema();
await ensureConfig();
const deleting = process.argv.includes('--borrar');

if (!deleting && (await db.prepare("SELECT 1 FROM products WHERE id LIKE 'demo-%'").get())) {
  console.log('Los datos de demostración ya están cargados. Para quitarlos: npm run demo -- --borrar');
  await db.close();
  process.exit(0);
}

await db.transaction(async () => {
  if (deleting) await remove();
  else await insert();
});

for (const table of ['products', 'ingredients', 'customers', 'orders', 'cash_transactions', 'credits']) {
  const { total } = (await db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get()) as { total: number };
  console.log(`  ${table}: ${total}`);
}
console.log(deleting ? '✓ Datos de demostración borrados.' : '✓ Datos de demostración cargados.');
await db.close();
