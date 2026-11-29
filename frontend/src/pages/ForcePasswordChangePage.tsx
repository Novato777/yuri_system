import React from 'react';
import { LogOut, ShieldAlert } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { ChangePasswordForm } from '../components/ChangePasswordForm';

/** Se muestra al entrar con la contraseña inicial: hay que cambiarla antes de usar el sistema. */
export const ForcePasswordChangePage: React.FC = () => {
  const { logout } = useStore();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-10 text-stone-900">
      <div className="w-full max-w-md space-y-5 animate-fade-in">
        <div className="flex flex-col items-center text-center">
          <BrandLogo light={false} />
          <h1 className="mt-4 text-2xl font-black tracking-tight text-stone-900">Crea tu propia contraseña</h1>
          <p className="mt-1 text-sm text-stone-600">Es la primera vez que entras. Por seguridad, cambia la contraseña inicial.</p>
        </div>

        <div className="card space-y-4 p-6 shadow-sm">
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Escribe la contraseña con la que entraste y luego una nueva que solo tú conozcas.</span>
          </div>
          <ChangePasswordForm />
        </div>

        <button type="button" onClick={logout} className="btn btn-ghost w-full">
          <LogOut className="h-5 w-5" />
          Salir
        </button>
      </div>
    </div>
  );
};
