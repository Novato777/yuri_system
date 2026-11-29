import React from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Altura máxima para listas e historiales. Lo que no cabe se desplaza
 * dentro del panel en vez de alargar toda la página.
 */
const scrollHeights = {
  sm: 'max-h-[min(340px,55vh)]',
  md: 'max-h-[min(480px,62vh)]',
  lg: 'max-h-[min(640px,70vh)]',
} as const;

export type ScrollSize = keyof typeof scrollHeights;

interface PanelProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  iconClassName?: string;
  count?: number;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  scroll?: ScrollSize;
  padded?: boolean;
  footer?: React.ReactNode;
  /** En celular, el panel se vuelve fondo y cada elemento de la lista es su propia tarjeta */
  cardsOnMobile?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({
  title,
  subtitle,
  icon: Icon,
  iconClassName = 'bg-brand-50 text-brand-700',
  count,
  actions,
  toolbar,
  scroll,
  padded = true,
  footer,
  cardsOnMobile = false,
  className = '',
  bodyClassName = '',
  children,
}) => {
  const hasHeader = Boolean(title || actions);
  return (
    <section
      className={`card flex flex-col overflow-hidden ${
        cardsOnMobile ? 'max-md:rounded-none max-md:bg-transparent max-md:shadow-none max-md:ring-0' : ''
      } ${className}`}
    >
      {hasHeader && (
        <header
          className={`flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5 ${cardsOnMobile ? 'max-md:px-0 max-md:pt-0' : ''}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}>
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
                <span className="min-w-0 break-words">{title}</span>
                {count !== undefined && <span className="badge bg-stone-100 text-stone-600">{count}</span>}
              </h3>
              {subtitle && <p className="text-sm text-stone-500">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}

      {toolbar && (
        <div className={`px-4 sm:px-5 ${hasHeader ? 'pt-3' : 'pt-4'} ${cardsOnMobile ? 'max-md:px-0' : ''}`}>{toolbar}</div>
      )}

      <div
        className={`${hasHeader || toolbar ? 'mt-3' : ''} ${scroll ? `scroll-area ${scrollHeights[scroll]}` : ''} ${
          padded ? 'px-4 pb-4 sm:px-5 sm:pb-5' : ''
        } ${!padded && (hasHeader || toolbar) ? 'border-t border-stone-100' : ''} ${cardsOnMobile ? 'max-md:border-t-0' : ''} ${bodyClassName}`}
      >
        {children}
      </div>

      {footer && (
        <footer className="border-t border-stone-100 bg-stone-50 px-4 py-3 text-sm text-stone-600 sm:px-5">{footer}</footer>
      )}
    </section>
  );
};
