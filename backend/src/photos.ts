/**
 * Fotos de productos y de perfil. Se guardan en la base de datos porque el disco del hosting
 * gratuito se borra en cada reinicio.
 */
import { randomUUID } from 'node:crypto';
import express, { Request, Response } from 'express';
import { db } from './db';

export const PHOTO_PREFIX = '/api/public/photos/';
export const PHOTO_URL = /^\/api\/public\/photos\/[a-f0-9-]{36}$/;
const MAX_BYTES = 700 * 1024;

const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

/** Las fotos no cambian: se guardan en memoria para no leerlas de la base en cada visita */
const cache = new Map<string, { mime: string; data: Buffer }>();
const CACHE_LIMIT = 60;

export async function servePhoto(req: Request, res: Response) {
  const id = String(req.params.id);
  let photo = cache.get(id);
  if (!photo && /^[a-f0-9-]{36}$/.test(id)) {
    const row = (await db.prepare('SELECT mime, data FROM photos WHERE id = ?').get(id)) as { mime: string; data: Buffer } | undefined;
    if (row) {
      photo = row;
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
      cache.set(id, photo);
    }
  }
  if (!photo) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', photo.mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  // La tienda puede estar en otro dominio
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.end(photo.data);
}

/** Borra las fotos que ya nadie usa. Se respeta un día para las recién subidas y aún sin guardar. */
async function removeUnused() {
  await db
    .prepare(
      `DELETE FROM photos p WHERE p.created_at < ?
       AND NOT EXISTS (SELECT 1 FROM products WHERE image = ? || p.id)
       AND NOT EXISTS (SELECT 1 FROM users WHERE photo = ? || p.id)`
    )
    .run(new Date(Date.now() - 86_400_000).toISOString(), PHOTO_PREFIX, PHOTO_PREFIX);
}

/** Se monta después de exigir sesión: express.json va aquí para aceptar un cuerpo más grande */
export const uploadPhoto = [
  express.json({ limit: '1mb' }),
  async (req: Request, res: Response) => {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(req.body?.dataUrl ?? ''));
    const data = match ? Buffer.from(match[2], 'base64') : null;
    // Se revisan los primeros bytes: no basta con que diga que es una imagen
    if (!match || !data || !SIGNATURES[match[1]](data)) {
      res.status(400).json({ error: 'Elige una foto válida (PNG, JPG o WEBP).' });
      return;
    }
    if (data.length > MAX_BYTES) {
      res.status(413).json({ error: 'La foto es demasiado pesada. Elige una más pequeña.' });
      return;
    }
    const id = randomUUID();
    await db.prepare('INSERT INTO photos (id, mime, data, created_at) VALUES (?, ?, ?, ?)').run(id, match[1], data, new Date().toISOString());
    await removeUnused().catch((err) => console.warn('[Fotos] No se pudo limpiar:', (err as Error).message));
    res.status(201).json({ url: PHOTO_PREFIX + id });
  },
];
