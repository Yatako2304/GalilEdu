import { SummaryPanel } from '@/components/ui/summary-panel';

import { HorarioDocente } from '../api/horario-docente';
import { formatHora12 } from '../lib/reservas';
import { DiaCoordinador } from '../types';

const DIAS: DiaCoordinador[] = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];

const DIAS_EN_INGLES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Día de la semana en Lima ("LUN"…"SAB"); null el domingo. */
export const diaDeHoy = (ahora = new Date()): DiaCoordinador | null => {
  const dia = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    weekday: 'short',
  }).format(ahora);
  const indice = DIAS_EN_INGLES.indexOf(dia);
  return indice >= 0 ? DIAS[indice] : null;
};

type ClasesDeHoyProps = {
  horario: HorarioDocente;
  hrefHorario: string;
  hoy?: DiaCoordinador | null;
};

// Figma > 00 · Home — Docente > "Tu horario": los bloques que el docente dicta hoy, en orden.
export const ClasesDeHoy = ({
  horario,
  hrefHorario,
  hoy = diaDeHoy(),
}: ClasesDeHoyProps) => {
  const clases = horario.horarios
    .flatMap((h) =>
      h.clases
        .filter((c) => c.dia === hoy)
        .map((c) => ({
          clase: c,
          bloque: h.jornada.bloques.find((b) => b.numero === c.numeroBloque),
        })),
    )
    .sort((a, b) =>
      (a.bloque?.inicio ?? '').localeCompare(b.bloque?.inicio ?? ''),
    );

  return (
    <SummaryPanel
      title="Tu horario"
      subtitle={
        horario.anio ? `Año académico ${horario.anio.anio} · Hoy` : 'Hoy'
      }
      empty="No tienes clases hoy."
      items={clases.map(({ clase, bloque }) => ({
        id: `${clase.dia}-${clase.numeroBloque}-${clase.seccion}`,
        title: bloque
          ? `Bloque ${clase.numeroBloque} · ${formatHora12(bloque.inicio)} – ${formatHora12(bloque.fin)}`
          : `Bloque ${clase.numeroBloque}`,
        detail: `${clase.curso} · ${clase.seccion} · ${clase.ambiente}`,
      }))}
      action={{ label: 'Ver horario', to: hrefHorario }}
    />
  );
};
