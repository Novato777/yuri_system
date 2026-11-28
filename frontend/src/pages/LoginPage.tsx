import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck, Store, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from '../components/ui/BrandLogo';

interface LoginPageProps {
  onOpenStore: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onOpenStore }) => {
  const { login, config } = useStore();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-10 text-stone-900">
      <div className="w-full max-w-md space-y-5 animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <BrandLogo light={false} />
          <h1 className="mt-4 text-2xl font-black tracking-tight text-stone-900">
            Acceso al Panel Administrativo
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {config.businessName} · Base de datos segura en tiempo real
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4 shadow-sm">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="field-label">Usuario</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="input pl-11"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Contraseña</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña"
                className="input pl-11"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            <LogIn className="h-5 w-5" />
            {submitting ? 'Verificando...' : 'Entrar al Sistema'}
          </button>

          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600 flex items-start gap-2 border border-stone-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>
              Acceso inicial por defecto: usuario <strong>admin</strong> · contraseña <strong>yuri2026</strong>{' '}
              (puedes cambiarla desde el menú al entrar).
            </span>
          </div>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={onOpenStore}
            className="btn btn-outline w-full"
          >
            <Store className="h-5 w-5 text-brand-700" />
            Ir a la Tienda Online Pública (sin iniciar sesión)
          </button>
        </div>
      </div>
    </div>
  );
};
