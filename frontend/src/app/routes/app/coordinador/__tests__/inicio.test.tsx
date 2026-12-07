import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import { createUser, renderApp, screen, within } from '@/testing/test-utils';

import CoordinadorInicioRoute from '../inicio';

// Figma > Coordinador > "00 · Home — Coordinador" (1044:9290)

const API = env.API_URL;

const distribucion = (porcentajeLogro: number | null) => ({
  calificaciones: porcentajeLogro === null ? 0 : 10,
  ad: 0,
  a: 0,
  b: 0,
  c: 0,
  porCompletar: 0,
  porcentajeLogro,
});

const reporte = (periodo: string, areas: [string, number | null][]) => ({
  anio: 2026,
  periodo,
  escala: 'VIGESIMAL',
  estudiantes: 30,
  sinCalcular: [],
  filas: [],
  areas: areas.map(([area, logro]) => ({
    area,
    distribucion: distribucion(logro),
  })),
  total: distribucion(null),
});

const reserva = (id: string, estado: string, fecha: string) => ({
  id,
  ambiente: {
    id: `amb-${id}`,
    codigo: 'LQ-0002',
    nombre: 'Laboratorio de Química',
  },
  actividad: 'Laboratorio de disoluciones',
  anioId: 'a26',
  gradoCodigo: 'SEC-4',
  seccion: { id: 's4b', etiqueta: '4.° B' },
  responsable: { id: 'd1', nombre: 'Prof. Rojas' },
  fecha,
  horaInicio: '08:00',
  horaFin: '09:30',
  estado,
  editable: estado === 'PENDIENTE',
  version: 0,
});

const usarApi = () =>
  server.use(
    http.get(`${API}/horarios/anios-escolares`, () =>
      HttpResponse.json([{ id: 'a26', anio: 2026, estado: 'ACTIVO' }]),
    ),
    http.get(`${API}/horarios/anios-escolares/a26/secciones`, () =>
      HttpResponse.json([
        {
          codigo: 'PRI-1',
          nombre: '1.° de primaria',
          nivel: 'PRIMARIA',
          numero: 1,
          cantidadSeccionesActivas: 1,
          secciones: [{ id: 'p1a', nombre: 'A', estado: 'ACTIVA' }],
        },
        {
          codigo: 'SEC-1',
          nombre: '1.° de secundaria',
          nivel: 'SECUNDARIA',
          numero: 1,
          cantidadSeccionesActivas: 1,
          secciones: [{ id: 's1a', nombre: 'A', estado: 'ACTIVA' }],
        },
      ]),
    ),
    http.get(`${API}/horarios/secciones/s1a`, () =>
      HttpResponse.json({
        seccion: {
          id: 's1a',
          nombre: 'A',
          gradoNombre: '1.° de secundaria',
          nivel: 'SECUNDARIA',
          anioEscolarId: 'a26',
          ambienteId: null,
          tutor: null,
        },
        version: 1,
        editable: true,
        estructura: { id: 'eh', codigo: 'EH-SEC-26', principal: true },
        jornada: {
          dias: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
          bloques: [
            { numero: 1, inicio: '08:00', fin: '08:45' },
            { numero: 2, inicio: '08:45', fin: '09:30' },
            { numero: 3, inicio: '09:30', fin: '10:15' },
          ],
          recesos: [{ despuesDeBloque: 3, inicio: '10:15', fin: '10:30' }],
        },
        celdas: [],
      }),
    ),
    http.get(`${API}/horarios/reservas`, () =>
      HttpResponse.json({
        data: [
          reserva('r1', 'PENDIENTE', '2026-12-09'),
          reserva('r2', 'FINALIZADO', '2026-11-20'),
        ],
        meta: { page: 1, size: 10, total: 2, totalPages: 1 },
      }),
    ),
    http.get(`${API}/calificaciones/reportes/anios`, () =>
      HttpResponse.json([
        {
          id: 'a26',
          anio: 2026,
          estado: 'ACTIVO',
          escala: 'VIGESIMAL',
          reglaNota: 'PROMEDIO',
          consolidacion: 'PROMEDIO',
          periodos: [
            { id: 'p1', numero: 1, nombre: 'I Bimestre' },
            { id: 'p2', numero: 2, nombre: 'II Bimestre' },
          ],
          grados: [],
        },
      ]),
    ),
    http.get(`${API}/calificaciones/reportes/institucional`, ({ request }) => {
      const periodo = new URL(request.url).searchParams.get('periodoId');
      if (periodo === 'p1')
        return HttpResponse.json(
          reporte('I Bimestre', [
            ['Matemática', 30],
            ['Comunicación', 80],
          ]),
        );
      // La nota final y el II Bimestre aún no tienen calificaciones.
      return HttpResponse.json(
        reporte(periodo ? 'II Bimestre' : 'Nota final', [
          ['Matemática', null],
          ['Comunicación', null],
        ]),
      );
    }),
  );

const renderizar = async () =>
  renderApp(<CoordinadorInicioRoute />, {
    user: await createUser({ firstName: 'Carlos', roles: [ROLES.COORDINADOR] }),
  });

test('avisa del área con poco logro esperado usando el último periodo con notas', async () => {
  usarApi();
  await renderizar();

  const aviso = await screen.findByRole('alert');
  expect(aviso).toHaveTextContent('Matemática: solo 30 % con logro esperado');
  expect(aviso).toHaveTextContent('I Bimestre');

  const panel = screen.getByRole('region', {
    name: 'Consolidado · Logro por área',
  });
  const filas = within(panel).getAllByRole('listitem');
  expect(filas[0]).toHaveTextContent('Matemática');
  expect(filas[1]).toHaveTextContent('Comunicación');
  expect(
    screen.getByText('Logro esperado en Comunicación'),
  ).toBeInTheDocument();
});

test('muestra la jornada de la estructura de secundaria y las reservas', async () => {
  usarApi();
  await renderizar();

  expect(
    await screen.findByText('Bloques por día · Horario secundaria 2026'),
  ).toBeInTheDocument();
  expect(screen.getByText('45 min')).toBeInTheDocument();

  const jornada = screen.getByRole('region', { name: 'Estructura horaria' });
  expect(
    within(jornada).getByText('3 bloques de 45 min · inicio 08:00 am'),
  ).toBeInTheDocument();
  expect(
    within(jornada).getByText('Inicia a las 10:15 am · 15 min · tras bloque 3'),
  ).toBeInTheDocument();

  const reservas = screen.getByRole('region', {
    name: 'Reservas de espacios especiales',
  });
  expect(within(reservas).getByText('Pendiente')).toBeInTheDocument();
  expect(within(reservas).getByText('Finalizado')).toBeInTheDocument();
  expect(screen.getByText('Reserva de espacio pendiente')).toBeInTheDocument();
  expect(screen.getByText('09/12/2026')).toBeInTheDocument();
});

test('sin año activo muestra el que está en curso por fechas, no el más reciente', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 6, 12, 0, 0));
  usarApi();
  server.use(
    http.get(`${API}/horarios/anios-escolares`, () =>
      HttpResponse.json([
        {
          id: 'a28',
          anio: 2028,
          estado: 'PLANIFICADO',
          fechaInicio: '2028-03-01',
          fechaFin: '2028-12-15',
        },
        {
          id: 'a26',
          anio: 2026,
          estado: 'CERRADO',
          fechaInicio: '2026-03-02',
          fechaFin: '2026-12-18',
        },
        {
          id: 'a22',
          anio: 2022,
          estado: 'PLANIFICADO',
          fechaInicio: '2026-12-06',
          fechaFin: '2026-12-19',
        },
      ]),
    ),
    http.get(`${API}/horarios/anios-escolares/a22/secciones`, () =>
      HttpResponse.json([]),
    ),
  );
  try {
    await renderizar();

    expect(
      await screen.findByText('Coordinador · Año académico 2022'),
    ).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('los accesos rápidos llevan solo a pantallas del coordinador', async () => {
  usarApi();
  await renderizar();

  const accesos = await screen.findByRole('region', {
    name: 'Accesos rápidos',
  });
  for (const enlace of within(accesos).getAllByRole('link'))
    expect(enlace).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/app\/coordinador\//),
    );
});
