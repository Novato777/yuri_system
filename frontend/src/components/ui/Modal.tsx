import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

const widthClasses = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'md',
}) => {
  // Keep latest onClose without re-running the effect on every render
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', handleEsc);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  // Se dibuja directo en <body>: así ninguna animación o transformación de la página lo deja atrapado o descolocado
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-coal-900/70 backdrop-blur-xs" onClick={onClose} />
      <div
        className={`relative z-10 sheet-height flex w-full flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-2xl animate-sheet sm:animate-fade-in sm:rounded-3xl ${widthClasses[maxWidth]}`}
      >
        {/* Grab handle (mobile bottom sheet) */}
        <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-stone-300 sm:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h3 className="text-xl font-extrabold text-stone-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-700"
            aria-label="Cerrar"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <div className="scroll-area min-h-0 flex-1 px-5 py-4 pb-safe sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>,
    document.body
  );
};

/** Botonera estándar de los formularios: apilada en móvil, alineada a la derecha en escritorio. */
export const ModalActions: React.FC<{
  onCancel: () => void;
  cancelLabel?: string;
  children: React.ReactNode;
}> = ({ onCancel, cancelLabel = 'Cancelar', children }) => (
  <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
    <button type="button" onClick={onCancel} className="btn btn-outline">
      {cancelLabel}
    </button>
    {children}
  </div>
);
