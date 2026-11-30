import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import {
  createUser,
  renderApp,
  screen,
  userEvent,
  within,
} from '@/testing/test-utils';

import ApoderadoInicioRoute from '../inicio';

// Figma > Apoderado > "00 · Home — Apoderado" (1045:2068)

const API = env.API_URL;

const cuota = (
  id: string,
  nombre: string,
  fechaVencimiento: string,
  vencida: boolean,
  estado = 'PENDIENTE',
) => ({
  id,
  concepto: 'PENSION',
  numero: 1,
  nombre,
  fechaVencimiento,
  montoBase: 320,
  montoDescuento: 0,
  porcentajeDescuento: null,
  montoFinal: 320,
  montoPagado: 0,
  estado,
  vencida,
  fechaPago: null,
  diasAtraso: vencida ? 30 : 0,
  recargo: 0,
});

const estadoMatricula = (id: string, nombre: string) => ({
  estudiante: { id, nombre, grado: '5.° de secundaria' },
  periodo: {
    anio: 2027,
    inicio: '2026-11-01',
    cierre: '2027-01-31',
    estado: 'ABIERTO',
    abierto: true,
  },
  matricula: null,
  pasoActual: 1,
  puedeContinuar: true,
  impedimentos: [],
  deuda: { total: 0, cuotas: [] },
  datos: {
    documento: null,
    seccion: null,
    tutor: null,
    apoderado: null,
    contacto: null,
    contactoEmergencia: null,
    informacionMedica: '',
  },
});

const resultado = (nivel: string | null) => ({
  nota: nivel ? '15' : '',
  nivel,
  logro: nivel ? 'Logro esperado' : 'Pendiente',
  pendiente: !nivel,
  calificadas: nivel ? 3 : 0,
  total: 3,
});

const usarApi = () =>
  server.use(
    http.get(`${API}/matricula/apoderado/estudiantes`, () =>
      HttpResponse.json([
        {
          id: 'valeria',
          nombre: 'Valeria Sánchez Ferrara',
          grado: '5.° de secundaria',
          estadoMatricula: null,
        },
        {
          id: 'mateo',
          nombre: 'Mateo Sánchez Ferrara',
          grado: '2.° de primaria',
          estadoMatricula: null,
        },
      ]),
    ),
    http.get(
      `${API}/matricula/apoderado/estudiantes/:id/estado`,
      ({ params }) =>
        HttpResponse.json(
          estadoMatricula(String(params.id), `Estudiante ${params.id}`),
        ),
    ),
    http.get(`${API}/pagos/apoderado/estudiantes`, () =>
      HttpResponse.json([
        {
          estudianteId: 'valeria',
          codigo: 'E1',
          nombres: 'Valeria',
          apellidos: 'Sánchez Ferrara',
          grado: '5.° de secundaria',
          seccion: 'A',
          saldo: 960,
          cuotasVencidas: 2,
        },
        {
          estudianteId: 'mateo',
          codigo: 'E2',
          nombres: 'Mateo',
          apellidos: 'Sánchez Ferrara',
          grado: '2.° de primaria',
          seccion: 'B',
          saldo: 0,
          cuotasVencidas: 0,
        },
      ]),
    ),
    http.get(
      `${API}/pagos/apoderado/estudiantes/:id/compromisos`,
      ({ params }) =>
        HttpResponse.json([
          { id: `comp-${params.id}`, anio: 2026, estado: 'VIGENTE' },
        ]),
    ),
    http.get(`${API}/pagos/apoderado/compromisos/:id`, ({ params }) =>
      HttpResponse.json({
        id: params.id,
        anio: 2026,
        estado: 'VIGENTE',
        estudiante: {
          id: 'x',
          nombre: 'x',
          numeroDocumento: '1',
          apoderado: null,
          seccion: null,
        },
        resumen: {},
        cuotas:
          params.id === 'comp-valeria'
            ? [
                cuota('c10', 'Pensión de octubre 2026', '2026-10-05', false),
                cuota('c8', 'Pensión de agosto 2026', '2026-08-05', true),
                cuota('c9', 'Pensión de septiembre 2026', '2026-09-05', true),
                cuota(
                  'c7',
                  'Pensión de julio 2026',
                  '2026-07-05',
                  false,
                  'PAGADA',
                ),
              ]
            : [
                cuota(
                  'm7',
                  'Pensión de julio 2026',
                  '2026-07-05',
                  false,
                  'PAGADA',
                ),
              ],
      }),
    ),
    http.get(`${API}/calificaciones/apoderado/estudiantes`, () =>
      HttpResponse.json([
        {
          estudianteId: 'valeria',
          estudiante: 'Valeria Sánchez Ferrara',
          matriculas: [
            { anio: 2026, grado: '5.° de secundaria', seccion: 'A' },
            { anio: 2027, grado: '5.° de secundaria', seccion: 'A' },
          ],
        },
      ]),
    ),
    http.get(
      `${API}/calificaciones/apoderado/estudiantes/:id/notas`,
      ({ request }) => {
        const anio = Number(new URL(request.url).searchParams.get('anio'));
        return HttpResponse.json({
          estudianteId: 'valeria',
          estudiante: 'Valeria Sánchez Ferrara',
          anio,
          estadoAnio: 'ACTIVO',
          finalizado: false,
          grado: '5.° de secundaria',
          seccion: 'A',
          escala: 'VIGESIMAL',
          reglaNota: 'PROMEDIO',
          consolidacion: 'PROMEDIO',
          periodos: [
            {
              id: 'p3',
              numero: 3,
              nombre: 'III Bimestre',
              fechaInicio: '2026-08-01',
              fechaFin: '2026-10-10',
              estado: 'EN_CURSO',
              conducta: null,
            },
          ],
          cursos: [
            {
              planCursoId: 'com',
              curso: 'Comunicación',
              area: 'Comunicación',
              docente: 'Diana Rojas',
              periodos: [{ periodoId: 'p3', resultado: resultado('A') }],
              competencias: [],
            },
            {
              planCursoId: 'cyt',
              curso: 'Ciencia y Tecnología',
              area: 'Ciencia y Tecnología',
              docente: 'Jorge Aliaga',
              periodos: [{ periodoId: 'p3', resultado: resultado(null) }],
              competencias: [],
            },
          ],
          competencias: [],
        });
      },
    ),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-09-18T15:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const renderizar = async () =>
  renderApp(<ApoderadoInicioRoute />, {
    user: await createUser({ firstName: 'Selene', roles: [ROLES.APODERADO] }),
  });

test('avisa de las cuotas vencidas y lista las cuotas por pagar del primer hijo', async () => {
  usarApi();
  await renderizar();

  const aviso = await screen.findByRole('alert');
  expect(aviso).toHaveTextContent('Tienes 2 cuotas vencidas');
  expect(aviso).toHaveTextContent('S/ 960.00');
  expect(
    screen.getByText('Apoderado · 2 estudiantes a tu cargo'),
  ).toBeInTheDocument();

  const panel = screen.getByRole('region', { name: 'Cuotas pendientes' });
  const filas = within(panel).getAllByRole('listitem');
  expect(filas).toHaveLength(3);
  expect(filas[0]).toHaveTextContent('Pensión de agosto 2026');
  expect(filas[0]).toHaveTextContent('Vencida');
  expect(filas[2]).toHaveTextContent('Pensión de octubre 2026');
  expect(filas[2]).toHaveTextContent('En 17 días');
  expect(within(panel).queryByText(/julio/)).not.toBeInTheDocument();
  expect(
    within(panel).getByRole('link', { name: 'Pagar cuotas' }),
  ).toHaveAttribute('href', '/app/apoderado/pensiones?estudiante=valeria');

  expect(screen.getByText('5 oct')).toBeInTheDocument();
  expect(screen.getByText('Periodo de Matrícula 2027')).toBeInTheDocument();
});

test('muestra las notas del año en curso, no las de la matrícula del año siguiente', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', {
    name: 'Calificaciones · III Bimestre',
  });
  expect(within(panel).getByText('Comunicación')).toBeInTheDocument();
  expect(within(panel).getByText('Prof. Diana Rojas')).toBeInTheDocument();
  // Sin nota todavía, el curso no se lista.
  expect(
    within(panel).queryByText('Ciencia y Tecnología'),
  ).not.toBeInTheDocument();
});

test('al elegir otro hijo cambia sus datos y deja de avisar si no debe', async () => {
  usarApi();
  await renderizar();

  await screen.findByRole('alert');
  await userEvent.click(
    screen.getByRole('button', { name: 'Seleccionar estudiante' }),
  );
  await userEvent.click(
    screen.getByRole('menuitem', { name: /Mateo Sánchez Ferrara/ }),
  );

  expect(
    await screen.findByText('No tienes cuotas pendientes.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('S/ 0.00')).toBeInTheDocument();
});

test('los accesos rápidos incluyen Familia', async () => {
  usarApi();
  await renderizar();

  const accesos = await screen.findByRole('region', {
    name: 'Accesos rápidos',
  });
  expect(
    within(accesos).getByRole('link', { name: /Familia/ }),
  ).toHaveAttribute('href', '/app/apoderado/familia');
});
