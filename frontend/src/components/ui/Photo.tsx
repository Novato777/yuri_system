import React from 'react';
import { ImageIcon, UserRound } from 'lucide-react';
import { photoUrl } from '../../services/apiBase';

/** Foto del producto; sin foto muestra un recuadro neutro (nunca una imagen genérica) */
export const ProductPhoto: React.FC<{ image: string; alt?: string; className?: string }> = ({ image, alt = '', className = '' }) =>
  image ? (
    <img src={photoUrl(image)} alt={alt} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <span className={`flex h-full w-full items-center justify-center bg-stone-200 text-stone-400 ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
      <ImageIcon className="h-1/3 max-h-12 w-1/3 max-w-12" />
    </span>
  );

/** Foto de perfil redonda */
export const Avatar: React.FC<{ photo?: string; className?: string }> = ({ photo, className = 'h-12 w-12' }) =>
  photo ? (
    <img src={photoUrl(photo)} alt="" className={`${className} shrink-0 rounded-full bg-white object-cover`} />
  ) : (
    <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-500`}>
      <UserRound className="h-1/2 w-1/2" />
    </span>
  );
