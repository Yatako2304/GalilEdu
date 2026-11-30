import { SummaryPanel } from '@/components/ui/summary-panel';
import { Tag } from '@/components/ui/tag';
import { formatDay } from '@/utils/format';

import { formatHora12 } from '../lib/reservas';
import { HorarioDeSeccion } from '../types';
import { ReservaDeAmbiente } from '../types-reservas';

const minutos = (inicio: string, fin: string) => {
  const [hi, mi] = inicio.split(':').map(Number);
  const [hf, mf] = fin.split(':').map(Number);
  return hf * 60 + mf - (hi * 60 + mi);
};

/** Duración en minutos del primer bloque de la jornada (todos duran lo mismo en una estructura). */
export const duracionBloque = (horario: HorarioDeSeccion) => {
  const primero = horario.jornada.bloques[0];
  return primero ? minutos(primero.inicio, primero.fin) : 0;
};

type ReservasResumenProps = {
  reservas: ReservaDeAmbiente[];
  hrefReservas: string;
};

// Figma > 00 · Home — Coordinador > "Reservas de espacios especiales": las dos reservas más recientes.
export const ReservasResumen = ({
  reservas,
  hrefReservas,
}: ReservasResumenProps) => (
  <SummaryPanel
    title="Reservas de espacios especiales"
    subtitle="Historial de reservas"
    empty="No hay reservas este año."
    items={reservas.slice(0, 2).map((r) => ({
      id: r.id,
      title: `${r.ambiente.codigo} · ${r.ambiente.nombre}`,
      detail: `${r.actividad} · ${r.seccion.etiqueta} · ${formatDay(r.fecha)} · ${formatHora12(r.horaInicio)}`,
      tag:
        r.estado === 'PENDIENTE' ? (
          <Tag color="warning" size="sm">
            Pendiente
          </Tag>
        ) : (
          <Tag color="success" size="sm">
            Finalizado
          </Tag>
        ),
    }))}
    action={{ label: 'Ver reservas', to: hrefReservas }}
  />
);

type JornadaResumenProps = {
  horario: HorarioDeSeccion;
  anio: number;
  hrefHorarios: string;
};

// Figma > 00 · Home — Coordinador > "Estructura horaria": jornada y recreos de la estructura en uso.
export const JornadaResumen = ({
  horario,
  anio,
  hrefHorarios,
}: JornadaResumenProps) => {
  const { bloques, recesos } = horario.jornada;
  const nivel =
    horario.seccion.nivel === 'SECUNDARIA' ? 'secundaria' : 'primaria';
  return (
    <SummaryPanel
      title="Estructura horaria"
      subtitle={`Horario ${nivel} ${anio} · ${horario.estructura.codigo}`}
      items={[
        {
          id: 'jornada',
          title: 'Jornada',
          detail: `${bloques.length} bloques de ${duracionBloque(horario)} min · inicio ${
            bloques[0] ? formatHora12(bloques[0].inicio) : '—'
          }`,
        },
        ...recesos.map((r, i) => ({
          id: `receso-${r.despuesDeBloque}`,
          title: `Recreo ${i + 1}`,
          detail: `Inicia a las ${formatHora12(r.inicio)} · ${minutos(r.inicio, r.fin)} min · tras bloque ${r.despuesDeBloque}`,
        })),
      ]}
      action={{ label: 'Ver horarios', to: hrefHorarios }}
    />
  );
};
