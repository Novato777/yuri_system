import React from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { logoUrl } from '../services/apiBase';
import { shrinkImage } from '../utils/image';
import { FormError, useSaver } from './ui/Inputs';

export const LogoField: React.FC = () => {
  const { config, uploadLogo, removeLogo } = useStore();
  const { saving, error, run } = useSaver();

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void run(async () => uploadLogo(await shrinkImage(file, 512, 'image/png')));
  };

  return (
    <div className="space-y-2 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
      <span className="field-label">Logo de mi tienda</span>
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
          {config.logoVersion ? (
            <img src={logoUrl(config.logoVersion)} alt="Logo actual" className="h-full w-full object-contain" />
          ) : (
            <Camera className="h-8 w-8 text-stone-300" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label className={`btn btn-sm btn-primary cursor-pointer whitespace-normal ${saving ? 'pointer-events-none opacity-60' : ''}`}>
            <ImagePlus className="h-5 w-5 shrink-0" />
            {saving ? 'Guardando...' : config.logoVersion ? 'Cambiar foto' : 'Agregar foto'}
            <input type="file" accept="image/*" className="sr-only" onChange={handleFile} disabled={saving} />
          </label>
          {config.logoVersion && (
            <button type="button" onClick={() => run(removeLogo)} disabled={saving} className="btn btn-sm btn-outline text-red-600">
              <Trash2 className="h-4 w-4" /> Quitar
            </button>
          )}
        </div>
      </div>
      <p className="text-sm text-stone-500">La foto se guarda al elegirla y aparece en la tienda.</p>
      <FormError message={error} />
    </div>
  );
};
