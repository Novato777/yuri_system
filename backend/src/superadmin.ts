import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from './db';
import { generatePassword } from './users';

/**
 * Rutas del super admin: SOLO gestionan las personas que usan el sistema.
 * La autenticación (requireSuperAdmin) se aplica al montar el router.
 */
export function createSuperAdminRouter() {
  const router = Router();

  const listUsers = async () =>
    (
      (await db
        .prepare(
          `SELECT id, username, full_name, active, must_change_password, created_at
           FROM users WHERE role = 'admin' ORDER BY created_at DESC`
        )
        .all()) as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.full_name),
      active: Boolean(r.active),
      pendingPassword: Boolean(r.must_change_password),
    }));

  const findUser = async (id: string) =>
    (await db.prepare("SELECT id, username FROM users WHERE id = ? AND role = 'admin'").get(id)) as
      | { id: string; username: string }
      | undefined;

  router.get('/users', async (_req, res) => {
    res.json({ users: await listUsers() });
  });

  const newUserSchema = z.object({
    fullName: z.string().trim().min(2).max(80),
    username: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9._-]{3,40}$/),
  });

  router.post('/users', async (req, res) => {
    const parsed = newUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Escribe el nombre y un usuario de 3 a 40 letras o números, sin espacios.' });
      return;
    }
    const { fullName, username } = parsed.data;
    if (await db.prepare('SELECT 1 FROM users WHERE LOWER(username) = LOWER(?)').get(username)) {
      res.status(409).json({ error: 'Ese usuario ya existe. Elige otro.' });
      return;
    }
    // Contraseña temporal aleatoria: se muestra una sola vez y se obliga a cambiarla
    const temporaryPassword = generatePassword();
    await db.prepare(
      `INSERT INTO users (id, username, password_hash, full_name, role, created_at, must_change_password)
       VALUES (?, ?, ?, ?, 'admin', ?, 1)`
    ).run(`user-${randomUUID()}`, username, bcrypt.hashSync(temporaryPassword, 12), fullName, new Date().toISOString());
    res.status(201).json({ users: await listUsers(), username, temporaryPassword });
  });

  router.post('/users/:id/reset-password', async (req, res) => {
    const user = await findUser(String(req.params.id));
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    const temporaryPassword = generatePassword();
    await db.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1, token_version = token_version + 1 WHERE id = ?'
    ).run(bcrypt.hashSync(temporaryPassword, 12), user.id);
    res.json({ users: await listUsers(), username: user.username, temporaryPassword });
  });

  router.patch('/users/:id/active', async (req, res) => {
    const active = z.boolean().safeParse(req.body?.active);
    if (!active.success) {
      res.status(400).json({ error: 'Dato inválido.' });
      return;
    }
    const user = await findUser(String(req.params.id));
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    // Subir la versión del token expulsa de inmediato las sesiones abiertas
    await db.prepare('UPDATE users SET active = ?, token_version = token_version + 1 WHERE id = ?').run(
      active.data ? 1 : 0,
      user.id
    );
    res.json({ users: await listUsers() });
  });

  // Eliminación definitiva. findUser solo encuentra usuarios normales: el super admin nunca se borra aquí.
  // Al borrar la fila, el token deja de validar y cualquier sesión abierta se cierra de inmediato.
  router.delete('/users/:id', async (req, res) => {
    const user = await findUser(String(req.params.id));
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    await db.prepare("DELETE FROM users WHERE id = ? AND role = 'admin'").run(user.id);
    res.json({ users: await listUsers() });
  });

  return router;
}
