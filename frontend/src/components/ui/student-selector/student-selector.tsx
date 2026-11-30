import { Check, ChevronDown } from 'lucide-react';

import { Avatar } from '../avatar';
import { Card } from '../card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown';

export type StudentOption = {
  id: string;
  /** Nombre completo (Figma: "Valeria Sánchez Ferrara"). */
  nombre: string;
  /** Grado y sección (Figma: "5.° de secundaria · A"). */
  detalle?: string;
};

export type StudentSelectorProps = {
  estudiantes: StudentOption[];
  elegidoId?: string;
  onElegir: (id: string) => void;
};

// Figma > Apoderado > tarjeta del estudiante elegido con su menú (inicio, Pensiones, Matrícula): avatar, nombre,
// grado y la flecha que abre la lista de "Estudiantes a tu cargo".
export const StudentSelector = ({
  estudiantes,
  elegidoId,
  onElegir,
}: StudentSelectorProps) => {
  const elegido = estudiantes.find((e) => e.id === elegidoId);
  return (
    <Card className="flex min-h-[76px] items-center px-4 py-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex min-w-0 items-center gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            aria-label="Seleccionar estudiante"
          >
            <Avatar name={elegido?.nombre ?? ''} />
            <span className="min-w-0">
              <span className="block truncate text-label-2 font-medium text-content-primary">
                {elegido?.nombre ?? 'Selecciona un estudiante'}
              </span>
              <span className="block truncate text-body-4 text-content-tertiary">
                {elegido?.detalle ?? 'Sin datos académicos'}
              </span>
            </span>
            <ChevronDown
              className="ml-3 size-4 shrink-0 text-content-tertiary"
              aria-hidden="true"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-[min(360px,calc(100vw-32px))] rounded-xl border-stroke-tertiary bg-white p-2"
        >
          <DropdownMenuLabel className="px-3 py-2 text-caption-1 font-medium uppercase tracking-wide text-content-quartiary">
            Estudiantes a tu cargo ({estudiantes.length})
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-stroke-tertiary" />
          {estudiantes.map((e) => (
            <DropdownMenuItem
              key={e.id}
              onSelect={() => onElegir(e.id)}
              className="gap-3 rounded-xl p-3 focus:bg-surface-secondary"
            >
              <Avatar name={e.nombre} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-3 font-medium text-content-primary">
                  {e.nombre}
                </span>
                {e.detalle && (
                  <span className="block truncate text-body-4 text-content-quartiary">
                    {e.detalle}
                  </span>
                )}
              </span>
              {e.id === elegidoId && (
                <Check
                  className="size-4 text-content-accent-primary"
                  aria-label="Seleccionado"
                />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </Card>
  );
};
