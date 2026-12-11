import { queryOptions, useQueries, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import {
  AnioReporte,
  HijoCalificaciones,
  NotasApoderado,
  NotasSeccion,
  ReporteGrado,
  ReporteInstitucional,
} from '@/types/api';

import { descargarBlob } from './calificaciones';

// Reportes de notas (HU-63 Coordinador, HU-64 Coordinador y Administrador). Sin periodoId, la nota final del año.
const reportes = '/calificaciones/reportes';

export type FiltrosReporteGrado = {
  anioEscolarId: string;
  grado: string;
  planCursoId?: string;
  periodoId?: string;
};

export type FiltrosReporteInstitucional = {
  anioEscolarId: string;
  periodoId?: string;
};

/** Quita los filtros vacíos para que el backend no reciba `planCursoId=`. */
const sinVacios = <T extends Record<string, string | undefined>>(filtros: T) =>
  Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor));

export const useAniosReporte = () =>
  useQuery(
    queryOptions({
      queryKey: ['reportes-notas', 'anios'],
      queryFn: (): Promise<AnioReporte[]> => api.get(`${reportes}/anios`),
    }),
  );

export const useReporteGrado = (filtros: FiltrosReporteGrado | null) =>
  useQuery(
    queryOptions({
      queryKey: ['reportes-notas', 'grado', filtros],
      queryFn: (): Promise<ReporteGrado> =>
        api.get(`${reportes}/grado`, { params: sinVacios(filtros!) }),
      enabled: !!filtros,
    }),
  );

export const useReporteInstitucional = (
  filtros: FiltrosReporteInstitucional | null,
) =>
  useQuery(
    queryOptions({
      queryKey: ['reportes-notas', 'institucional', filtros],
      queryFn: (): Promise<ReporteInstitucional> =>
        api.get(`${reportes}/institucional`, { params: sinVacios(filtros!) }),
      enabled: !!filtros,
    }),
  );

export const descargarReporteGrado = async (filtros: FiltrosReporteGrado) => {
  const contenido = (await api.get(`${reportes}/grado/pdf`, {
    params: sinVacios(filtros),
    responseType: 'blob',
  })) as Blob;
  descargarBlob(contenido, 'reporte-notas-grado.pdf');
};

export const descargarReporteInstitucional = async (
  filtros: FiltrosReporteInstitucional,
) => {
  const contenido = (await api.get(`${reportes}/institucional/pdf`, {
    params: sinVacios(filtros),
    responseType: 'blob',
  })) as Blob;
  descargarBlob(contenido, 'reporte-institucional-notas.pdf');
};

// Detalle de una sección (solo el Coordinador): nota oficial de cada competencia por estudiante y su libreta.
/** Algún área del reporte ya tiene porcentaje de logro (hay calificaciones). */
const tieneNotas = (reporte?: ReporteInstitucional) =>
  !!reporte?.areas.some((a) => a.distribucion.porcentajeLogro !== null);

/**
 * Inicio del coordinador: el reporte institucional más reciente con calificaciones. Pide la nota final y la de cada
 * periodo del año (son pocos: 3 o 4) y devuelve la nota final si ya tiene notas; si no, el último periodo que las
 * tenga. Sin notas en ninguno, la nota final (vacía).
 */
export const useUltimoReporteInstitucional = (anio?: AnioReporte) => {
  const consultas = useQueries({
    queries: anio
      ? [undefined, ...anio.periodos.map((p) => p.id)].map((periodoId) =>
          queryOptions({
            queryKey: [
              'reportes-notas',
              'institucional',
              { anioEscolarId: anio.id, ...(periodoId ? { periodoId } : {}) },
            ],
            queryFn: (): Promise<ReporteInstitucional> =>
              api.get(`${reportes}/institucional`, {
                params: sinVacios({ anioEscolarId: anio.id, periodoId }),
              }),
          }),
        )
      : [],
  });
  const [final, ...porPeriodo] = consultas.map((c) => c.data);
  const reporte = tieneNotas(final)
    ? final
    : ([...porPeriodo].reverse().find(tieneNotas) ?? final);
  return {
    reporte,
    cargando: consultas.some((c) => c.isLoading),
  };
};

/**
 * Quién lee el detalle de una sección (solo lectura): el Coordinador, de cualquier sección, o el tutor o cotutor
 * (HU-70), solo de las suyas. Las rutas tienen la misma forma bajo prefijos distintos.
 */
export type LectorNotas = 'coordinador' | 'tutor';

const RUTA_LECTOR: Record<LectorNotas, string> = {
  coordinador: reportes,
  tutor: '/calificaciones/tutor',
};

export const useNotasSeccion = (
  seccionId: string | null,
  lector: LectorNotas = 'coordinador',
) =>
  useQuery(
    queryOptions({
      queryKey: ['reportes-notas', lector, 'seccion', seccionId],
      queryFn: (): Promise<NotasSeccion> =>
        api.get(`${RUTA_LECTOR[lector]}/secciones/${seccionId}/notas`),
      enabled: !!seccionId,
    }),
  );

// Notas de un estudiante (solo lectura): sus cursos con los ítems calificados por el docente.
export const useNotasMatricula = (
  matriculaId: string | null,
  lector: LectorNotas = 'coordinador',
) =>
  useQuery(
    queryOptions({
      queryKey: ['reportes-notas', lector, 'matricula', matriculaId],
      queryFn: (): Promise<NotasApoderado> =>
        api.get(`${RUTA_LECTOR[lector]}/matriculas/${matriculaId}/notas`),
      enabled: !!matriculaId,
    }),
  );

export const descargarLibretaMatricula = async (
  matriculaId: string,
  lector: LectorNotas = 'coordinador',
) => {
  const contenido = (await api.get(
    `${RUTA_LECTOR[lector]}/matriculas/${matriculaId}/libreta`,
    { responseType: 'blob' },
  )) as Blob;
  descargarBlob(contenido, 'libreta-notas.pdf');
};

/** Consolida la sección del tutor. Sin periodoId, incluye todos los periodos y la nota final. */
export const descargarConsolidadoSeccion = async (
  seccionId: string,
  periodoId?: string,
) => {
  const contenido = (await api.get(
    `/calificaciones/tutor/secciones/${seccionId}/consolidado/pdf`,
    {
      params: sinVacios({ periodoId }),
      responseType: 'blob',
    },
  )) as Blob;
  descargarBlob(
    contenido,
    `consolidado-seccion-${periodoId ? 'periodo' : 'anual'}.pdf`,
  );
};

// HU-69 · Consulta de notas por el apoderado: solo sus hijos matriculados.
const apoderado = '/calificaciones/apoderado';

export const useHijosCalificaciones = () =>
  useQuery(
    queryOptions({
      queryKey: ['calificaciones-apoderado', 'estudiantes'],
      queryFn: (): Promise<HijoCalificaciones[]> =>
        api.get(`${apoderado}/estudiantes`),
    }),
  );

export const useNotasApoderado = (
  estudianteId: string | undefined,
  anio: number | undefined,
) =>
  useQuery(
    queryOptions({
      queryKey: ['calificaciones-apoderado', 'notas', estudianteId, anio],
      queryFn: (): Promise<NotasApoderado> =>
        api.get(`${apoderado}/estudiantes/${estudianteId}/notas`, {
          params: { anio },
        }),
      enabled: !!estudianteId && !!anio,
    }),
  );

export const descargarLibreta = async (estudianteId: string, anio: number) => {
  const contenido = (await api.get(
    `${apoderado}/estudiantes/${estudianteId}/libreta`,
    { params: { anio }, responseType: 'blob' },
  )) as Blob;
  descargarBlob(contenido, `libreta-notas-${anio}.pdf`);
};
