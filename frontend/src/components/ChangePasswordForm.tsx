import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface ChangePasswordFormProps {
  onDone?: () => void;
  onCancel?: () => void;
}

/** Formulario para cambiar la contraseña. Al cambiarla se cierran las sesiones abiertas en otros equipos. */
export const ChangePasswordForm: React.FC<ChangePasswordFormProps> = ({ onDone, onCancel }) => {
  const { changePassword } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const tooShort = next.length > 0 && next.length < 8;
  const mismatch = repeat.length > 0 && next !== repeat;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next.length < 8) return setError('La nueva contraseña debe tener al menos 8 caracteres.');
    if (next !== repeat) return setError('Las dos contraseñas nuevas no son iguales.');
    setSaving(true);
    try {
      await changePassword(current, next);
      setDone(true);
      setCurrent('');
      setNext('');
      setRepeat('');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  const type = show ? 'text' : 'password';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
          {error}
        </div>
      )}
      {done && !onDone && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-800">
          ¡Listo! Tu contraseña cambió. Los otros equipos donde tenías la sesión abierta tendrán que entrar de nuevo.
        </div>
      )}

      <div>
        <label className="field-label" htmlFor="pw-current">Contraseña actual</label>
        <input
          id="pw-current"
          type={type}
          required
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          className="input"
        />
      </div>

      <div>
        <label className="field-label" htmlFor="pw-new">Contraseña nueva</label>
        <input
          id="pw-new"
          type={type}
          required
          minLength={8}
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          className="input"
          aria-describedby="pw-help"
        />
        <p id="pw-help" className={`mt-1 text-xs ${tooShort ? 'font-bold text-red-700' : 'text-stone-500'}`}>
          Mínimo 8 caracteres. Mejor si mezclas palabras y números, por ejemplo: <em>carne-rica-2026</em>.
        </p>
      </div>

      <div>
        <label className="field-label" htmlFor="pw-repeat">Repite la contraseña nueva</label>
        <input
          id="pw-repeat"
          type={type}
          required
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          className="input"
        />
        {mismatch && <p className="mt-1 text-xs font-bold text-red-700">No es igual a la contraseña nueva.</p>}
      </div>

      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-stone-900"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        {show ? 'Ocultar contraseñas' : 'Ver lo que escribo'}
      </button>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-outline">
            Cancelar
          </button>
        )}
        <button type="submit" disabled={saving} className="btn btn-primary">
          <KeyRound className="h-5 w-5" />
          {saving ? 'Guardando...' : 'Guardar contraseña nueva'}
        </button>
      </div>
    </form>
  );
};
