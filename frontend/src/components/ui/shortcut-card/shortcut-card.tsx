import { ChevronRight } from 'lucide-react';
import * as React from 'react';
import { Link } from 'react-router';

import { cn } from '@/utils/cn';

export type ShortcutCardProps = {
  icon: React.ReactNode;
  /** Nombre del módulo. */
  title: string;
  /** Descripción breve. */
  description?: string;
  /** Ruta del módulo (usa `paths` de `@/config/paths`). */
  to: string;
  className?: string;
};

// Figma > Componentes > Shortcut Card: acceso rápido a un módulo en los inicios.
export const ShortcutCard = ({
  icon,
  title,
  description,
  to,
  className,
}: ShortcutCardProps) => (
  <Link
    to={to}
    className={cn(
      'flex items-center gap-3 rounded-xl border border-stroke-tertiary bg-white px-4 py-3.5 outline-none transition-colors',
      'hover:bg-surface-primary-hover focus-visible:ring-2 focus-visible:ring-stroke-focus',
      className,
    )}
  >
    <span
      className="flex shrink-0 rounded-xl border border-stroke-tertiary bg-surface-tertiary p-2 text-content-tertiary [&_svg]:size-4"
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-[14px] font-semibold text-content-primary">
        {title}
      </span>
      {description && (
        <span className="line-clamp-2 text-[12px] text-content-tertiary">
          {description}
        </span>
      )}
    </span>
    <ChevronRight
      className="size-[18px] shrink-0 text-content-primary"
      aria-hidden="true"
    />
  </Link>
);

export type ShortcutSectionProps = {
  items: ShortcutCardProps[];
  className?: string;
};

// Figma > inicios de cada rol > "Accesos rápidos": título y grilla de Shortcut Cards (4 por fila en escritorio).
export const ShortcutSection = ({ items, className }: ShortcutSectionProps) => (
  <section
    className={cn('flex flex-col gap-3', className)}
    aria-labelledby="accesos-rapidos"
  >
    <h2
      id="accesos-rapidos"
      className="text-h6 font-semibold text-content-primary"
    >
      Accesos rápidos
    </h2>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <ShortcutCard key={item.title} {...item} />
      ))}
    </div>
  </section>
);
