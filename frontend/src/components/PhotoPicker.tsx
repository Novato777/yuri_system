import React from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { shrinkImage } from '../utils/image';
import { FormError, useSaver } from './ui/Inputs';

interface PhotoPickerProps {
  label: string;
  hasPhoto: boolean;
  preview: React.ReactNode;
  /** Recibe la dirección de la foto subida, o vacío al quitarla */
  onChange: (url: string) => void | Promise<void>;
  onBusy?: (busy: boolean) => void;
  hint?: string;
}

/** Tomar o elegir una foto desde el celular y subirla */
export const PhotoPicker: React.FC<PhotoPickerProps> = ({ label, hasPhoto, preview, onChange, onBusy, hint }) => {
  const { saving, error, run } = useSaver();

  const change = (action: () => Promise<void>) => {
    onBusy?.(true);
    void run(action).finally(() => onBusy?.(false));
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    change(async () => {
      const dataUrl = await shrinkImage(file, 1000, 'image/jpeg');
      const { url } = await apiRequest<{ url: string }>('/api/photos', { method: 'POST', body: JSON.stringify({ dataUrl }) });
      await onChange(url);
    });
  };

  return (
    <div className="space-y-2 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <span className="field-label">{label}</span>
      <div className="flex items-center gap-3">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">{preview}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label className={`btn btn-sm btn-primary cursor-pointer px-2 whitespace-normal ${saving ? 'pointer-events-none opacity-60' : ''}`}>
            <Camera className="h-5 w-5 shrink-0" />
            {saving ? 'Subiendo...' : hasPhoto ? 'Cambiar foto' : 'Agregar foto'}
            <input type="file" accept="image/*" className="sr-only" onChange={handleFile} disabled={saving} />
          </label>
          {hasPhoto && (
            <button type="button" onClick={() => change(async () => onChange(''))} disabled={saving} className="btn btn-sm btn-outline px-2 text-red-600">
              <Trash2 className="h-4 w-4" /> Quitar
            </button>
          )}
        </div>
      </div>
      {hint && <p className="text-sm text-stone-500">{hint}</p>}
      <FormError message={error} />
    </div>
  );
};
