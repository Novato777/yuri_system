import React, { useRef, useState } from 'react';
import { Lock, LogIn, ShieldCheck, Info, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from '../components/ui/BrandLogo';

interface LoginPageProps {
  onOpenSuperAdmin: () => void;
  onOpenLanding: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onOpenSuperAdmin, onOpenLanding }) => {
  const { login, config } = useStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Se cuentan los toques a mano porque en algunos celulares el evento "doble clic" no llega
  const lastTap = useRef(0);
  const handleLogoTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 500) onOpenSuperAdmin();
    lastTap.current = now;
  };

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
    <div className="flex min-h-dvh flex-col bg-cream text-stone-900 lg:items-center lg:justify-center lg:py-10">
      <div className="flex w-full flex-1 flex-col lg:max-w-md lg:flex-none">
        <div className="ember flex flex-col items-center rounded-b-[2.5rem] px-6 pb-16 pt-[max(3rem,env(safe-area-inset-top))] text-center lg:rounded-[2.5rem]">
          <div onClick={handleLogoTap} className="touch-manipulation">
            <BrandLogo light />
          </div>
          <h1 className="mt-7 text-3xl font-extrabold leading-tight">Hola de nuevo</h1>
          <p className="mt-2 text-sm text-stone-200">Entra para ver cómo va {config.businessName}.</p>
        </div>

        <div className="-mt-9 w-full animate-fade-in space-y-4 px-4 pb-8">
        <form onSubmit={handleSubmit} className="card space-y-4 p-5 shadow-float">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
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
                placeholder="Tu usuario"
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
            {submitting ? 'Verificando...' : 'Entrar'}
          </button>

          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600 flex items-start gap-2 border border-stone-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>
              Nunca compartas tu contraseña. Si la olvidaste, pide ayuda a quien instaló el sistema.
            </span>
          </div>
        </form>

        <button type="button" onClick={onOpenLanding} className="btn btn-outline w-full">
          <Info className="h-5 w-5 text-brand-700" />
          Ver página
        </button>

      </div>
        </div>
    </div>
  );
};
