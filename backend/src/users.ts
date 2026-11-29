import { randomInt, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from './db';

export const SUPERADMIN_MIN_PASSWORD = 12;
const OBVIOUS_USERNAMES = new Set(['admin', 'administrador', 'superadmin', 'super', 'root', 'test', 'usuario']);

/** Contraseña aleatoria legible (sin 0/O, 1/l/I) en grupos: xxxx-xxxx-xxxx */
export function generatePassword(groups = 3): string {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const group = () => Array.from({ length: 4 }, () => chars[randomInt(chars.length)]).join('');
  return Array.from({ length: groups }, group).join('-');
}

export function validateSuperAdminUsername(username: string): string | null {
  if (!/^[A-Za-z0-9._-]{5,40}$/.test(username)) return 'Usa de 5 a 40 caracteres: letras, números, punto o guion.';
  if (OBVIOUS_USERNAMES.has(username.toLowerCase())) return 'Ese usuario es muy fácil de adivinar. Elige otro.';
  return null;
}

export function validateSuperAdminPassword(password: string, username: string): string | null {
  if (password.length < SUPERADMIN_MIN_PASSWORD) return `Mínimo ${SUPERADMIN_MIN_PASSWORD} caracteres.`;
  if (Buffer.byteLength(password) > 72) return 'Máximo 72 caracteres.';
  if (password.toLowerCase().includes(username.toLowerCase())) return 'No puede contener el nombre de usuario.';
  if (new Set(password).size < 6) return 'Es demasiado repetitiva.';
  return null;
}

export async function findSuperAdmin() {
  return (await db.prepare("SELECT id, username FROM users WHERE role = 'superadmin'").get()) as
    | { id: string; username: string }
    | undefined;
}

/** Hay un único super admin. Guardarlo de nuevo reemplaza sus credenciales y cierra sus sesiones. */
export async function saveSuperAdmin(username: string, password: string) {
  const error = validateSuperAdminUsername(username) ?? validateSuperAdminPassword(password, username);
  if (error) throw new Error(error);

  const clash = await db
    .prepare("SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) AND role <> 'superadmin'")
    .get(username);
  if (clash) throw new Error('Ese nombre de usuario ya lo usa otra persona.');

  const hash = bcrypt.hashSync(password, 12);
  const current = await findSuperAdmin();
  if (current) {
    await db.prepare(
      'UPDATE users SET username = ?, password_hash = ?, active = 1, token_version = token_version + 1 WHERE id = ?'
    ).run(username, hash, current.id);
  } else {
    await db.prepare(
      `INSERT INTO users (id, username, password_hash, full_name, role, created_at)
       VALUES (?, ?, ?, 'Super administrador', 'superadmin', ?)`
    ).run(`user-${randomUUID()}`, username, hash, new Date().toISOString());
  }
}

/**
 * Super admin definido en las variables del hosting (SUPERADMIN_USERNAME y SUPERADMIN_PASSWORD).
 * Solo se escribe si cambió: reiniciar el servidor no cierra sesiones.
 */
export async function ensureSuperAdminFromEnv() {
  const username = process.env.SUPERADMIN_USERNAME?.trim();
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!username && !password) return;
  if (!username || !password) {
    console.warn('[Super admin] Faltan datos: define SUPERADMIN_USERNAME y SUPERADMIN_PASSWORD (las dos).');
    return;
  }
  const current = (await db.prepare("SELECT username, password_hash, active FROM users WHERE role = 'superadmin'").get()) as
    | { username: string; password_hash: string; active: number }
    | undefined;
  if (current && current.active && current.username === username && bcrypt.compareSync(password, current.password_hash)) return;
  try {
    await saveSuperAdmin(username, password);
    console.log('[Super admin] Guardado desde las variables del servidor.');
  } catch (err) {
    // El mensaje explica la regla incumplida; la contraseña nunca se escribe en el registro
    console.warn('[Super admin] NO se creó:', (err as Error).message);
  }
}
