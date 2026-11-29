/**
 * Notificaciones al celular (Web Push). Solo las reciben los usuarios del sistema:
 * la tienda pública nunca se suscribe.
 */
import { Router } from 'express';
import webpush from 'web-push';
import { z } from 'zod';
import { db } from './db';
import { getTodayISO } from './shared/calculations';
import { Order, Product } from './shared/types';

export interface Notice {
  title: string;
  body: string;
  /** Avisos con la misma etiqueta se reemplazan en vez de acumularse */
  tag: string;
  /** Módulo del sistema que se abre al tocarlo */
  module: 'orders' | 'inventory' | 'finance' | 'dashboard';
}

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-CO')}`;

/** Servicios de notificaciones de los navegadores: el servidor no envía a ninguna otra dirección */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];

export async function initPush() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS push_keys (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      public_key TEXT NOT NULL,
      private_key TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_id TEXT NOT NULL,
      token_version INTEGER NOT NULL,
      seq BIGSERIAL
    );
    CREATE TABLE IF NOT EXISTS sent_reminders (key TEXT PRIMARY KEY);
  `);

  // Las claves se crean una sola vez y viven en la base de datos (si cambian, hay que volver a activar los avisos)
  let keys = (await db.prepare('SELECT public_key, private_key FROM push_keys WHERE id = 1').get()) as
    | { public_key: string; private_key: string }
    | undefined;
  if (!keys) {
    const generated = webpush.generateVAPIDKeys();
    await db.prepare('INSERT INTO push_keys (id, public_key, private_key) VALUES (1, ?, ?)').run(generated.publicKey, generated.privateKey);
    keys = { public_key: generated.publicKey, private_key: generated.privateKey };
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', keys.public_key, keys.private_key);
  return keys.public_key;
}

interface SubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Solo equipos de usuarios activos y con la sesión vigente: al cambiar la contraseña o desactivar
 * a alguien (token_version cambia), sus equipos dejan de recibir avisos.
 */
async function activeSubscriptions(userId?: string): Promise<SubscriptionRow[]> {
  const sql = `
    SELECT s.endpoint, s.p256dh, s.auth FROM push_subscriptions s
    JOIN users u ON u.id = s.user_id
    WHERE u.active = 1 AND u.role = 'admin' AND u.token_version = s.token_version`;
  return (userId ? await db.prepare(`${sql} AND u.id = ?`).all(userId) : await db.prepare(sql).all()) as SubscriptionRow[];
}

/** Envía el aviso y devuelve a cuántos equipos llegó. Nunca lanza errores. */
export async function notify(notice: Notice, userId?: string): Promise<number> {
  try {
    return await deliver(notice, userId);
  } catch (err) {
    // Un fallo de la base de datos no debe tumbar el servidor por un aviso
    console.warn('[Avisos] No se pudo enviar:', (err as Error).message);
    return 0;
  }
}

async function deliver(notice: Notice, userId?: string): Promise<number> {
  const results = await Promise.all(
    (await activeSubscriptions(userId)).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(notice),
          { TTL: 24 * 60 * 60, urgency: 'high', timeout: 10_000 }
        );
        return true;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404/410: el equipo ya no existe (app desinstalada o permiso quitado)
        if (status === 404 || status === 410) await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(s.endpoint).catch(() => {});
        else console.warn('[Avisos] No se pudo entregar una notificación:', status ?? (err as Error).message);
        return false;
      }
    })
  );
  return results.filter(Boolean).length;
}

/** Pedido nuevo de la tienda y, si por él algo quedó por acabarse, un segundo aviso */
export function notifyStoreOrder(order: Order, before: Product[], after: Product[]) {
  const detail = order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ');
  void notify({
    title: `🛒 Pedido nuevo ${order.code}`,
    body: `${order.customerName} · ${money(order.total)}\n${detail}\n${order.deliveryType === 'domicilio' ? 'Domicilio' : 'Recoge en el punto'}`,
    tag: `order-${order.code}`,
    module: 'orders',
  });

  for (const item of order.items) {
    const old = before.find((p) => p.id === item.productId);
    const now = after.find((p) => p.id === item.productId);
    if (!old || !now) continue;
    const soldOut = old.stock > 0 && now.stock <= 0;
    const turnedLow = old.stock > old.minStock && now.stock <= now.minStock;
    if (!soldOut && !turnedLow) continue;
    void notify({
      title: soldOut ? '⛔ Producto agotado' : '⚠️ Quedan pocos',
      body: soldOut ? `Se acabó "${now.name}". Ya no aparece en la tienda.` : `De "${now.name}" quedan ${now.stock} paquetes.`,
      tag: `stock-${now.id}`,
      module: 'inventory',
    });
  }
}

/** Recordatorio de cuotas: el día anterior y el mismo día, una vez cada uno, desde las 8 a. m. */
async function checkDebtReminders() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  if (hour < 8 || (await activeSubscriptions()).length === 0) return;

  const debts = (await db.prepare('SELECT id, name, monthly_installment, remaining_balance, due_day FROM credits WHERE remaining_balance > 0').all()) as {
    id: string;
    name: string;
    monthly_installment: number;
    remaining_balance: number;
    due_day: number;
  }[];

  for (const daysAhead of [0, 1]) {
    const date = getTodayISO(new Date(Date.now() + daysAhead * 86_400_000));
    const [year, month, day] = date.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (const debt of debts) {
      // Una cuota del día 31 se avisa el último día en los meses más cortos
      if (Math.min(debt.due_day, lastDay) !== day) continue;
      const key = `debt:${debt.id}:${date}:${daysAhead}`;
      if (await db.prepare('SELECT 1 FROM sent_reminders WHERE key = ?').get(key)) continue;
      const delivered = await notify({
        title: daysAhead === 0 ? '📅 Hoy vence una cuota' : '📅 Mañana vence una cuota',
        body: `${debt.name}: ${money(Math.min(debt.monthly_installment, debt.remaining_balance))}`,
        tag: `debt-${debt.id}`,
        module: 'finance',
      });
      if (delivered > 0) await db.prepare('INSERT INTO sent_reminders (key) VALUES (?) ON CONFLICT DO NOTHING').run(key);
    }
  }
}

export function startReminders() {
  const run = () => void checkDebtReminders().catch((err) => console.warn('[Avisos] Recordatorios:', err));
  setTimeout(run, 30_000).unref();
  setInterval(run, 60 * 60 * 1000).unref();
}

const endpointSchema = z
  .string()
  .max(1000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && PUSH_HOSTS.some((host) => host.test(url.hostname));
    } catch {
      return false;
    }
  }, 'Servicio de notificaciones no reconocido.');

const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});

/** Rutas protegidas: quien las monta debe exigir sesión antes */
export function createPushRouter(publicKey: string) {
  const router = Router();

  router.get('/key', (_req, res) => {
    res.json({ publicKey });
  });

  router.post('/subscribe', async (req, res) => {
    const parsed = subscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'No se pudieron activar las notificaciones en este equipo.' });
      return;
    }
    const userId = req.user!.userId;
    const { token_version } = (await db.prepare('SELECT token_version FROM users WHERE id = ?').get(userId)) as { token_version: number };
    await db.prepare(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_id, token_version) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
       user_id = EXCLUDED.user_id, token_version = EXCLUDED.token_version`
    ).run(
      parsed.data.endpoint,
      parsed.data.keys.p256dh,
      parsed.data.keys.auth,
      userId,
      token_version
    );
    // Máximo 10 equipos por usuario: se olvidan los más antiguos
    await db.prepare(
      `DELETE FROM push_subscriptions WHERE user_id = ? AND seq NOT IN
       (SELECT seq FROM push_subscriptions WHERE user_id = ? ORDER BY seq DESC LIMIT 10)`
    ).run(userId, userId);
    res.status(201).json({ ok: true });
  });

  router.post('/unsubscribe', async (req, res) => {
    await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').run(String(req.body?.endpoint ?? ''), req.user!.userId);
    res.json({ ok: true });
  });

  router.post('/test', async (req, res) => {
    const delivered = await notify(
      { title: '🔔 Notificaciones activadas', body: 'Así te avisaremos cuando llegue un pedido.', tag: 'test', module: 'dashboard' },
      req.user!.userId
    );
    if (delivered === 0) {
      res.status(502).json({ error: 'No se pudo entregar la notificación de prueba. Desactiva y vuelve a activar.' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
