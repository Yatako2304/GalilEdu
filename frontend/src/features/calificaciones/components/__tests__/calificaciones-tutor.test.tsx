import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';
import { NivelLogro, PeriodoConducta, SeccionConducta } from '@/types/api';

import { CalificacionesTutor } from '../calificaciones-tutor';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const prepararDescarga = () => {
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => 'blob:consolidado');
      static revokeObjectURL = vi.fn();
    },
  );
  return vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {});
};

// HU-70: el tutor ve, sin poder cambiarlas, las notas de los estudiantes de su sección.

const API = env.API_URL;

const periodo = (
  id: string,
  numero: number,
  nombre: string,
  modificable = true,
): PeriodoConducta => ({
  id,
  numero,
  nombre,
  fechaInicio: '2026-03-01',
  fechaFin: '2026-05-10',
  fechaLimiteNotas: '2026-05-17',
  estado: modificable ? 'EN_CURSO' : 'PLANIFICADO',
  abierto: modificable,
  modificable,
});

const seccion = (
  id: string,
  nombre: string,
  cargo: SeccionConducta['cargo'] = 'TUTOR',
): SeccionConducta => ({
  id,
  anio: 2026,
  grado: '1.° de secundaria',
  nombre,
  cargo,
  periodos: [
    periodo('p1', 1, 'I Bimestre'),
    periodo('p2', 2, 'II Bimestre'),
    periodo('p3', 3, 'III Bimestre', false),
  ],
});

const nota = (nivel: NivelLogro | null, valor = '14') => ({
  nota: nivel ? valor : '—',
  nivel,
  logro: nivel === 'B' ? 'En proceso' : nivel ? 'Logro esperado' : 'Pendiente',
  pendiente: nivel === null,
  calificadas: nivel === null ? 1 : 2,
  total: 2,
});

const SIN_NOTAS = {
  nota: '—',
  nivel: null,
  logro: 'Pendiente',
  pendiente: false,
  calificadas: 0,
  total: 0,
};

/** Ana: A (I) · B (II) → A final. Camila: A (I) y pendiente en el II y en la final. */
const notasSeccion = (seccionId: string, nombre: string) => {
  const fila = (
    matriculaId: string,
    estudiante: string,
    porPeriodo: (NivelLogro | null)[],
    final: NivelLogro | null,
  ) => ({
    matriculaId,
    estudiante,
    competencias: [
      {
        competenciaId: 'cantidad',
        periodos: porPeriodo.map((n, i) => ({
          // El III Bimestre aún no empieza: sin ítems, no está pendiente.
          ...(i === 2 ? SIN_NOTAS : nota(n, i === 1 ? '12.5' : '14')),
          periodoId: `p${i + 1}`,
          aportes: [],
        })),
        notaFinal: nota(final),
      },
    ],
  });
  return {
    seccionId,
    anio: 2026,
    grado: '1.° de secundaria',
    seccion: nombre,
    notas: {
      escala: 'VIGESIMAL',
      reglaNota: 'PROMEDIO_PONDERADO',
      consolidacion: 'PROMEDIO_PERIODOS',
      periodos: [
        { id: 'p1', numero: 1, nombre: 'I Bimestre' },
        { id: 'p2', numero: 2, nombre: 'II Bimestre' },
        { id: 'p3', numero: 3, nombre: 'III Bimestre' },
      ],
      competencias: [
        {
          competenciaId: 'cantidad',
          competencia: 'Resuelve problemas de cantidad',
          usaPesos: true,
          pesosCompletos: true,
          cursos: [],
        },
      ],
      filas: [
        fila('m-ana', 'Ana Lucía García López', ['A', 'B', null], 'A'),
        fila('m-camila', 'Camila Sofía Torres Vargas', ['A', null, null], null),
      ],
    },
  };
};

const notasEstudiante = {
  estudianteId: 'e-ana',
  estudiante: 'Ana Lucía García López',
  anio: 2026,
  estadoAnio: 'ACTIVO',
  finalizado: false,
  grado: '1.° de secundaria',
  seccion: 'A',
  escala: 'VIGESIMAL',
  reglaNota: 'PROMEDIO_PONDERADO',
  consolidacion: 'PROMEDIO_PERIODOS',
  periodos: [
    {
      id: 'p1',
      numero: 1,
      nombre: 'I Bimestre',
      fechaInicio: '2026-03-01',
      fechaFin: '2026-05-10',
      estado: 'EN_CURSO',
    },
  ],
  cursos: [
    {
      planCursoId: 'aritmetica',
      curso: 'Aritmética',
      area: 'Matemática',
      docente: 'María Fernández Ríos',
      periodos: [{ periodoId: 'p1', resultado: nota('A', '16') }],
      competencias: [
        {
          competenciaId: 'cantidad',
          competencia: 'Resuelve problemas de cantidad',
          periodos: [
            {
              periodoId: 'p1',
              aporte: nota('A', '16'),
              items: [
                {
                  itemId: 'i1',
                  item: 'Examen de cantidad',
                  tipo: 'EXAMEN',
                  nota: '16',
                  nivel: 'A',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  competencias: [
    {
      competenciaId: 'cantidad',
      competencia: 'Resuelve problemas de cantidad',
      area: 'Matemática',
      cursos: ['Aritmética'],
      calculable: true,
      periodos: [{ ...nota('A', '16'), periodoId: 'p1', aportes: [] }],
      notaFinal: nota('A', '16'),
    },
  ],
};

const preparar = (secciones: SeccionConducta[] = [seccion('s-a', 'A')]) => {
  const pedidas: string[] = [];
  server.use(
    http.get(`${API}/conducta/secciones`, () => HttpResponse.json(secciones)),
    http.get(
      `${API}/calificaciones/tutor/secciones/:id/notas`,
      ({ params }) => {
        const id = params.id as string;
        pedidas.push(id);
        const elegida = secciones.find((s) => s.id === id)!;
        return HttpResponse.json(notasSeccion(id, elegida.nombre));
      },
    ),
    http.get(`${API}/calificaciones/tutor/matriculas/:id/notas`, () =>
      HttpResponse.json(notasEstudiante),
    ),
  );
  return pedidas;
};

test('el tutor ve la nota de cada estudiante de su sección en el último periodo que empezó', async () => {
  const pedidas = preparar();
  await renderApp(<CalificacionesTutor />);

  const tabla = within(
    await screen.findByRole('table', { name: 'Notas por estudiante' }),
  );
  expect(pedidas).toEqual(['s-a']);
  expect(
    screen.getByText('1.° de secundaria · Sección A · Año escolar 2026'),
  ).toBeVisible();
  expect(screen.getByRole('tab', { name: 'II Bimestre' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('tab', { name: 'III Bimestre' })).toBeDisabled();
  // II Bimestre: Ana en B (12,5) y Camila pendiente.
  const ana = within(tabla.getByText('Ana Lucía García López').closest('tr')!);
  expect(ana.getByRole('img', { name: 'B · En proceso' })).toBeVisible();
  expect(ana.getByText('12,5')).toBeVisible();
  expect(tabla.getByText('Pendiente · 1 de 2 ítems')).toBeVisible();
  // Solo lectura y sin botón de cerrar: es la pantalla, no un detalle abierto.
  expect(
    screen.queryByRole('button', { name: 'Cerrar el detalle de la sección' }),
  ).not.toBeInTheDocument();
});

test('el tutor cambia de periodo y ve todo el año', async () => {
  preparar();
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });

  await userEvent.click(screen.getByRole('tab', { name: 'I Bimestre' }));
  const ana = within(screen.getByText('Ana Lucía García López').closest('tr')!);
  expect(ana.getByRole('img', { name: 'A · Logro esperado' })).toBeVisible();

  await userEvent.click(screen.getByRole('tab', { name: 'Todo el año' }));
  const tabla = within(
    screen.getByRole('table', { name: 'Notas de todo el año por estudiante' }),
  );
  expect(tabla.getByText('Final')).toBeVisible();
  const camila = within(
    tabla.getByText('Camila Sofía Torres Vargas').closest('tr')!,
  );
  expect(camila.getAllByText('Pend.')).toHaveLength(2);
});

test('el tutor ve los ítems que calificó cada docente a un estudiante', async () => {
  preparar();
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });

  await userEvent.click(
    screen.getByRole('button', {
      name: 'Ver los ítems de Ana Lucía García López',
    }),
  );

  expect(
    await screen.findByText(
      'Ana Lucía García López · 1.° de secundaria · Sección A',
    ),
  ).toBeVisible();
  expect(screen.getByText('Prof. María Fernández Ríos')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: /Aritmética/ }));
  expect(await screen.findByText('Examen de cantidad')).toBeVisible();
  // Solo lectura: no hay cómo registrar ni modificar notas.
  expect(
    screen.queryByRole('button', { name: /modificar|registrar|guardar/i }),
  ).not.toBeInTheDocument();
});

test('con dos secciones a cargo, el tutor elige cuál ver', async () => {
  const pedidas = preparar([
    seccion('s-a', 'A'),
    seccion('s-b', 'B', 'COTUTOR'),
  ]);
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });

  await userEvent.selectOptions(
    screen.getByLabelText('Sección'),
    '1.° de secundaria B (cotutor)',
  );

  await waitFor(() => expect(pedidas).toEqual(['s-a', 's-b']));
  expect(
    await screen.findByText(
      '1.° de secundaria · Sección B · notas por estudiante',
    ),
  ).toBeVisible();
});

test('sin una sección a cargo, avisa que no hay notas que mostrar', async () => {
  preparar([]);
  await renderApp(<CalificacionesTutor />);

  expect(
    await screen.findByText('No tienes una sección a cargo.'),
  ).toBeVisible();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Generar consolidado' }),
  ).not.toBeInTheDocument();
});

test('el consolidado descarga el periodo seleccionado o todo el año en un único PDF de la sección', async () => {
  preparar();
  const descargar = prepararDescarga();
  const peticiones: { seccion: string; periodo: string | null }[] = [];
  server.use(
    http.get(
      `${API}/calificaciones/tutor/secciones/:id/consolidado/pdf`,
      ({ params, request }) => {
        peticiones.push({
          seccion: params.id as string,
          periodo: new URL(request.url).searchParams.get('periodoId'),
        });
        return new HttpResponse('%PDF-1.7', {
          headers: { 'Content-Type': 'application/pdf' },
        });
      },
    ),
  );
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });
  await userEvent.click(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  );
  await waitFor(() => expect(descargar).toHaveBeenCalledTimes(1));
  await userEvent.click(screen.getByRole('tab', { name: 'I Bimestre' }));
  await userEvent.click(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  );
  await waitFor(() => expect(descargar).toHaveBeenCalledTimes(2));
  await userEvent.click(screen.getByRole('tab', { name: 'Todo el año' }));
  await userEvent.click(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  );
  await waitFor(() => expect(descargar).toHaveBeenCalledTimes(3));
  expect(peticiones).toEqual([
    { seccion: 's-a', periodo: 'p2' },
    { seccion: 's-a', periodo: 'p1' },
    { seccion: 's-a', periodo: null },
  ]);
  expect(
    descargar.mock.contexts.map(
      (enlace) => (enlace as HTMLAnchorElement).download,
    ),
  ).toEqual([
    'consolidado-seccion-periodo.pdf',
    'consolidado-seccion-periodo.pdf',
    'consolidado-seccion-anual.pdf',
  ]);
});

test('el cotutor genera el consolidado de la sección que acaba de seleccionar', async () => {
  preparar([seccion('s-a', 'A'), seccion('s-b', 'B', 'COTUTOR')]);
  const descargar = prepararDescarga();
  const peticiones: string[] = [];
  server.use(
    http.get(
      `${API}/calificaciones/tutor/secciones/:id/consolidado/pdf`,
      ({ params }) => {
        peticiones.push(params.id as string);
        return new HttpResponse('%PDF-1.7');
      },
    ),
  );
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });
  await userEvent.selectOptions(
    screen.getByLabelText('Sección'),
    '1.° de secundaria B (cotutor)',
  );
  await screen.findByText(
    '1.° de secundaria · Sección B · notas por estudiante',
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  );
  await waitFor(() => expect(descargar).toHaveBeenCalledOnce());
  expect(peticiones).toEqual(['s-b']);
});

test('si falla la descarga del consolidado, avisa y permite volver a intentarlo', async () => {
  preparar();
  server.use(
    http.get(
      `${API}/calificaciones/tutor/secciones/:id/consolidado/pdf`,
      () => new HttpResponse(null, { status: 500 }),
    ),
  );
  await renderApp(<CalificacionesTutor />);
  await screen.findByRole('table', { name: 'Notas por estudiante' });
  await userEvent.click(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  );
  expect(
    await screen.findByText('No se pudo generar el consolidado'),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  ).toBeEnabled();
});

test('una sección sin alumnos no permite generar el consolidado', async () => {
  preparar();
  server.use(
    http.get(`${API}/calificaciones/tutor/secciones/:id/notas`, () => {
      const datos = notasSeccion('s-a', 'A');
      datos.notas.filas = [];
      return HttpResponse.json(datos);
    }),
  );
  await renderApp(<CalificacionesTutor />);
  await screen.findByText('No hay estudiantes matriculados en esta sección.');
  expect(
    screen.getByRole('button', { name: 'Generar consolidado' }),
  ).toBeDisabled();
});
