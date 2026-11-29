/**
 * Mantiene despierto el servidor en hosting gratuito (se duerme tras 15 min sin visitas).
 * Solo funciona mientras está despierto: no puede despertarse solo. De eso se encarga la primera
 * visita del día o un "cron" externo que llame a /api/health.
 */
const EVERY_MS = 10 * 60 * 1000;

/** "6-22" = desde las 6:00 hasta antes de las 22:00, hora de Colombia */
export function isAwakeHour(range: string, date = new Date()) {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(range.trim());
  const [start, end] = match ? [Number(match[1]), Number(match[2])] : [6, 22];
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hourCycle: 'h23' }).format(date));
  return hour >= start && hour < end;
}

export function startKeepAlive() {
  // Render define RENDER_EXTERNAL_URL por sí solo; en otro hosting se puede usar KEEP_ALIVE_URL
  const base = (process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
  const hours = process.env.KEEP_ALIVE_HOURS || '6-22';
  if (!base || hours === 'off') return;

  console.log(`[Despierto] Llamada cada 10 min entre las ${hours} (hora de Colombia) a ${base}`);
  setInterval(() => {
    if (!isAwakeHour(hours)) return;
    // /api/health no consulta la base de datos
    fetch(`${base}/api/health`, { signal: AbortSignal.timeout(20_000) }).catch((err) =>
      console.warn('[Despierto] No se pudo llamar:', (err as Error).message)
    );
  }, EVERY_MS).unref();
}
