import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, KeyRound, LogIn, LogOut, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { apiRequest } from '../services/api';

interface ManagedUser {
  id: string;
  username: string;
  fullName: string;
  active: boolean;
  pendingPassword: boolean;
}

interface Credentials {
  username: string;
  temporaryPassword: string;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'No se pudo completar la acción.');

const ErrorBox: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
      {message}
    </div>
  ) : null;

/**
 * Super administrador: crea y gestiona a las personas que usan el sistema.
 * La sesión vive solo en memoria: al recargar o salir hay que volver a entrar.
 */
export const SuperAdminPage: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const [token, setToken] = useState<string | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const call = <T,>(path: string, auth: string, method = 'GET', body?: unknown) =>
    apiRequest<T>(`/api/superadmin${path}`, {
      method,
      headers: { Authorization: `Bearer ${auth}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const run = async (task: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await task();
    } catch (err) {
      setError(errorText(err));
      // Sesión vencida: volver a pedir credenciales
      if ((err as { status?: number }).status === 401 && token) {
        setToken(null);
        setCredentials(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await apiRequest<{ token: string }>('/api/superadmin/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const list = await call<{ users: ManagedUser[] }>('/users', res.token);
      setUsers(list.users);
      setToken(res.token);
      setPassword('');
    });
  };

  const showCredentials = (res: Credentials & { users: ManagedUser[] }) => {
    setUsers(res.users);
    setCredentials({ username: res.username, temporaryPassword: res.temporaryPassword });
    setCopied(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await call<Credentials & { users: ManagedUser[] }>('/users', token!, 'POST', {
        fullName: fullName.trim(),
        username: newUsername.trim(),
      });
      showCredentials(res);
      setFullName('');
      setNewUsername('');
    });
  };

  const resetPassword = (user: ManagedUser) => {
    if (!window.confirm(`¿Generar una contraseña nueva para ${user.fullName}? La anterior dejará de funcionar.`)) return;
    void run(async () => {
      showCredentials(await call(`/users/${encodeURIComponent(user.id)}/reset-password`, token!, 'POST'));
    });
  };

  const toggleActive = (user: ManagedUser) => {
    if (user.active && !window.confirm(`¿Desactivar a ${user.fullName}? No podrá entrar al sistema.`)) return;
    void run(async () => {
      const res = await call<{ users: ManagedUser[] }>(`/users/${encodeURIComponent(user.id)}/active`, token!, 'PATCH', {
        active: !user.active,
      });
      setUsers(res.users);
    });
  };

  const deleteUser = (user: ManagedUser) => {
    if (
      !window.confirm(
        `¿Eliminar definitivamente a ${user.fullName} (${user.username})? No podrá volver a entrar y esta acción no se puede deshacer.`
      )
    )
      return;
    void run(async () => {
      const res = await call<{ users: ManagedUser[] }>(`/users/${encodeURIComponent(user.id)}`, token!, 'DELETE');
      setUsers(res.users);
      setCredentials(null);
    });
  };

  const copyCredentials = () => {
    if (!credentials) return;
    navigator.clipboard
      ?.writeText(`Usuario: ${credentials.username}\nContraseña temporal: ${credentials.temporaryPassword}`)
      .then(() => setCopied(true))
      .catch(() => setError('No se pudo copiar. Anótalos a mano.'));
  };

  if (!token) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-900 px-4 py-10">
        <div className="w-full max-w-md space-y-4 animate-fade-in">
          <div className="text-center text-white">
            <ShieldCheck className="mx-auto h-12 w-12 text-brand-400" />
            <h1 className="mt-3 text-2xl font-black">Super administrador</h1>
            <p className="mt-1 text-sm text-stone-300">Solo para crear y gestionar usuarios.</p>
          </div>
          <form onSubmit={handleLogin} className="card space-y-4 p-6">
            <ErrorBox message={error} />
            <div>
              <label className="field-label" htmlFor="sa-user">Usuario</label>
              <input id="sa-user" required autoComplete="off" value={username} onChange={(e) => setUsername(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label" htmlFor="sa-pass">Contraseña</label>
              <input id="sa-pass" type="password" required autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
            </div>
            <button type="submit" disabled={busy} className="btn btn-dark w-full">
              <LogIn className="h-5 w-5" />
              {busy ? 'Verificando...' : 'Entrar'}
            </button>
          </form>
          <button type="button" onClick={onExit} className="btn btn-outline w-full">
            <ArrowLeft className="h-5 w-5" />
            Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream text-stone-900">
      <header className="flex items-center justify-between gap-3 bg-stone-900 px-4 py-3 text-white">
        <div className="flex items-center gap-2 font-black">
          <ShieldCheck className="h-6 w-6 text-brand-400" />
          Super administrador
        </div>
        <button type="button" onClick={onExit} className="btn btn-outline btn-sm">
          <LogOut className="h-4 w-4" />
          Salir
        </button>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <ErrorBox message={error} />

        {credentials && (
          <div role="status" className="card space-y-3 border-2 border-emerald-300 bg-emerald-50 p-5">
            <p className="font-black text-emerald-900">Entrega estos datos a la persona. No se volverán a mostrar.</p>
            <div className="rounded-xl bg-white p-3 font-mono text-base break-all">
              <div>Usuario: <strong>{credentials.username}</strong></div>
              <div>Contraseña temporal: <strong>{credentials.temporaryPassword}</strong></div>
            </div>
            <p className="text-sm text-emerald-900">Al entrar, el sistema le pedirá crear su propia contraseña.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copyCredentials} className="btn btn-success btn-sm">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? '¡Copiado!' : 'Copiar'}
              </button>
              <button type="button" onClick={() => setCredentials(null)} className="btn btn-outline btn-sm">
                Ya los guardé
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCreate} className="card space-y-3 p-5">
          <h2 className="text-lg font-black">Crear persona que usará el sistema</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="nu-name">Nombre completo</label>
              <input id="nu-name" required minLength={2} maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label" htmlFor="nu-user">Usuario (sin espacios)</label>
              <input id="nu-user" required pattern="[A-Za-z0-9._\-]{3,40}" autoComplete="off" autoCapitalize="none" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} className="input" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
            <UserPlus className="h-5 w-5" />
            Crear usuario
          </button>
        </form>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-black">Usuarios ({users.length})</h2>
          {users.length === 0 ? (
            <p className="text-sm text-stone-500">Todavía no hay usuarios. Crea el primero arriba.</p>
          ) : (
            <ul className="scroll-area max-h-[min(480px,60vh)] space-y-2">
              {users.map((u) => (
                <li key={u.id} className="flex flex-col gap-2 rounded-xl border border-stone-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="truncate font-black">{u.fullName}</div>
                    <div className="text-sm text-stone-500">
                      {u.username} · {!u.active ? 'Desactivado' : u.pendingPassword ? 'Aún no ha entrado' : 'Activo'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => resetPassword(u)} className="btn btn-outline btn-sm">
                      <KeyRound className="h-4 w-4" />
                      Nueva contraseña
                    </button>
                    <button type="button" disabled={busy} onClick={() => toggleActive(u)} className="btn btn-ghost btn-sm">
                      {u.active ? 'Desactivar' : 'Activar'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => deleteUser(u)} className="btn btn-sm border-2 border-red-200 bg-white text-red-700 hover:bg-red-50">
                      <Trash2 className="h-4 w-4" />
                      Eliminar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
};
