import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/**
 * Clave para firmar las sesiones.
 * - En producción es OBLIGATORIA vía JWT_SECRET (mínimo 32 caracteres) o el servidor no arranca.
 * - En desarrollo, si no existe, se genera una clave aleatoria y se guarda en data/.jwt-secret
 *   (nunca una clave predecible).
 */
function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv) {
    if (fromEnv.length < 32 || /cambia-esto/i.test(fromEnv)) {
      throw new Error('[Seguridad] JWT_SECRET es demasiado corta o es el valor de ejemplo. Usa al menos 32 caracteres aleatorios.');
    }
    return fromEnv;
  }
  if (IS_PRODUCTION) {
    throw new Error('[Seguridad] Falta la variable JWT_SECRET. El servidor no arranca en producción sin ella.');
  }
  const dataDir = path.join(process.cwd(), 'data');
  const secretFile = path.join(dataDir, '.jwt-secret');
  try {
    const saved = fs.readFileSync(secretFile, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch {
    // no existe todavía
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = resolveJwtSecret();
const JWT_ALGORITHM = 'HS256' as const;
const JWT_ISSUER = 'primecore-api';

export interface AuthPayload {
  userId: string;
  username: string;
  fullName: string;
  role: string;
}

interface TokenClaims extends AuthPayload {
  tv: number; // versión del token: cambia al cambiar la contraseña => cierra sesiones viejas
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export type Role = 'admin' | 'superadmin';

export function signToken(payload: AuthPayload, tokenVersion: number): string {
  const claims: TokenClaims = { ...payload, tv: tokenVersion };
  return jwt.sign(claims, JWT_SECRET, { expiresIn: payload.role === 'superadmin' ? '30m' : '7d', algorithm: JWT_ALGORITHM, issuer: JWT_ISSUER });
}

function verifyToken(token: string): TokenClaims | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM], issuer: JWT_ISSUER });
    if (typeof decoded !== 'object' || decoded === null) return null;
    const c = decoded as Partial<TokenClaims>;
    if (typeof c.userId !== 'string' || typeof c.tv !== 'number') return null;
    return c as TokenClaims;
  } catch {
    return null;
  }
}

async function authenticate(role: Role, req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión requerida. Inicia sesión para continuar.' });
    return;
  }
  const claims = verifyToken(authHeader.slice(7).trim());
  if (!claims) {
    res.status(401).json({ error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });
    return;
  }

  // El usuario debe seguir existiendo y la versión del token debe coincidir
  const row = (await db
    .prepare('SELECT id, username, full_name, role, token_version, active FROM users WHERE id = ?')
    .get(claims.userId)) as
    | { id: string; username: string; full_name: string; role: string; token_version: number; active: number }
    | undefined;
  if (!row || !row.active || Number(row.token_version) !== claims.tv) {
    res.status(401).json({ error: 'Tu sesión se cerró. Vuelve a iniciar sesión.' });
    return;
  }

  // Cada rol entra solo a lo suyo: el super admin no ve datos del negocio y viceversa
  if (row.role !== role) {
    res.status(403).json({ error: 'No tienes permiso para esta acción.' });
    return;
  }

  req.user = { userId: row.id, username: row.username, fullName: row.full_name, role: row.role };
  next();
}

export const requireAuth = (req: Request, res: Response, next: NextFunction) => authenticate('admin', req, res, next);
export const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) =>
  authenticate('superadmin', req, res, next);

/** Limitador en memoria por llave (IP por defecto). Limpia registros vencidos para no crecer sin fin. */
export function createRateLimiter(
  maxRequests: number,
  windowMs: number,
  keyFn: (req: Request) => string = (req) => req.ip || 'unknown'
) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (now > v.resetAt) hits.delete(k);
  }, Math.min(windowMs, 5 * 60 * 1000));
  sweep.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyFn(req);
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      if (hits.size > 50_000) hits.clear(); // protección de memoria ante inundación
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (record.count >= maxRequests) {
      res.setHeader('Retry-After', Math.ceil((record.resetAt - now) / 1000));
      res.status(429).json({
        error: 'Demasiados intentos en poco tiempo. Espera unos minutos e inténtalo nuevamente.',
      });
      return;
    }

    record.count += 1;
    next();
  };
}

/** Bloqueo por usuario tras varios intentos fallidos (frena ataques de fuerza bruta desde muchas IPs). */
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const failedLogins = new Map<string, { count: number; lockedUntil: number }>();

export function isLoginLocked(username: string): number {
  const rec = failedLogins.get(username.toLowerCase());
  if (!rec) return 0;
  const remaining = rec.lockedUntil - Date.now();
  return remaining > 0 ? remaining : 0;
}

export function registerFailedLogin(username: string) {
  const key = username.toLowerCase();
  const rec = failedLogins.get(key) ?? { count: 0, lockedUntil: 0 };
  if (rec.lockedUntil && Date.now() > rec.lockedUntil) {
    rec.count = 0;
    rec.lockedUntil = 0;
  }
  rec.count += 1;
  if (rec.count >= MAX_FAILED) rec.lockedUntil = Date.now() + LOCK_MS;
  if (failedLogins.size > 10_000) failedLogins.clear();
  failedLogins.set(key, rec);
}

export function clearFailedLogins(username: string) {
  failedLogins.delete(username.toLowerCase());
}
