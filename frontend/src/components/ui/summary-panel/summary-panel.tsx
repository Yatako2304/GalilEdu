import * as React from 'react';
import { Link } from 'react-router';

import { cn } from '@/utils/cn';

import { Button } from '../button';
import { Card } from '../card';

export type SummaryPanelItem = {
  id: string;
  /** Texto principal de la fila (Figma: "Valentina Quispe Ramos"). */
  title: React.ReactNode;
  /** Dato secundario debajo (Figma: "DNI 78451236 · 2.° de secundaria"). */
  detail?: React.ReactNode;
  /** Etiqueta a la derecha (normalmente un `Tag` de tamaño `sm`). */
  tag?: React.ReactNode;
};

export type SummaryPanelProps = {
  title: string;
  subtitle?: React.ReactNode;
  items: SummaryPanelItem[];
  /** Texto cuando no hay filas. */
  empty?: string;
  /** Botón al pie (Figma: "Ver Matrícula 2027"). */
  action?: { label: string; to: string };
  className?: string;
};

// Figma > inicios de cada rol ("00 · Home — …"): tarjeta con título, subtítulo, filas separadas por un divisor y
// un botón al pie ("Matrículas en proceso", "Cuotas vencidas", "Tu horario"…).
export const SummaryPanel = ({
  title,
  subtitle,
  items,
  empty = 'No hay datos para mostrar.',
  action,
  className,
}: SummaryPanelProps) => (
  <Card
    className={cn('flex flex-col self-start p-5', className)}
    aria-label={title}
    role="region"
  >
    <h2 className="text-h6 font-semibold text-content-primary">{title}</h2>
    {subtitle && (
      <p className="text-body-4 text-content-tertiary">{subtitle}</p>
    )}
    {items.length === 0 ? (
      <p className="mt-3 border-t border-stroke-tertiary pt-3 text-body-3 text-content-tertiary">
        {empty}
      </p>
    ) : (
      <ul className="mt-3 divide-y divide-stroke-tertiary border-t border-stroke-tertiary">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-body-3 text-content-primary">{item.title}</p>
              {item.detail && (
                <p className="text-body-4 text-content-tertiary">
                  {item.detail}
                </p>
              )}
            </div>
            {item.tag && <span className="shrink-0">{item.tag}</span>}
          </li>
        ))}
      </ul>
    )}
    {action && (
      <Button
        asChild
        variant="primary-light"
        size="sm"
        className="mt-3 self-start"
      >
        <Link to={action.to}>{action.label}</Link>
      </Button>
    )}
  </Card>
);
