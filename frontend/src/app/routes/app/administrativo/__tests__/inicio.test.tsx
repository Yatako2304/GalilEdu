import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import { createUser, renderApp, screen, within } from '@/testing/test-utils';

import AdministrativoInicioRoute from '../inicio';

// Figma > Personal Administrativo > "00 · Home — Personal administrativo" (1042:6949)

const API = env.API_URL;

const alumno = (
  nombre: string,
  deudaVencida: number,
  cuotasVencidas: number,
) => ({
  estudianteId: nombre,
  compromisoId: `c-${nombre}`,
  nombre,
  numeroDocumento: '70000000',
  apoderado: null,
  seccion: '3.° A',
  antiguedad: 1,
  estadoCompromiso: 'VIGENTE',
  totalAnual: 3000,
  capitalPagado: 0,
  deudaVencida,
  cuotasVencidas,
  anioCompromiso: 2026,
  retirado: false,
});

const matricula = (id: string, nombre: string, estado: string) => ({
  id,
  estudianteId: `e-${id}`,
  nombre,
  documento: '78451236',
  gradoCodigo: 'SEC-2',
  grado: '2.° de secundaria',
  seccion: 'A',
  seccionAsignada: null,
  seccionSeleccionada: null,
  estado,
  codigo: null,
  tipo: 'CONTINUADOR',
  actualizadoEn: '2026-11-20T10:00:00Z',
});

let pidioAnioActual = false;

const usarApi = ({ conAnioActivo = true } = {}) => {
  pidioAnioActual = false;
  server.use(
    http.get(`${API}/configuracion/anios-escolares`, () =>
      HttpResponse.json([
        {
          id: 'a26',
          anio: 2026,
          fechaInicio: '2026-03-02',
          fechaFin: '2026-12-18',
          regimen: 'BIMESTRAL',
          cantidadPeriodos: 4,
          seccionesActivas: 23,
          estructurasHorarias: 2,
          estado: conAnioActivo ? 'ACTIVO' : 'PLANIFICADO',
        },
      ]),
    ),
    http.get(`${API}/configuracion/anios-escolares/actual`, () => {
      pidioAnioActual = true;
      return HttpResponse.json({
        id: 'a26',
        anio: 2026,
        fechaInicio: '2026-03-02',
        fechaFin: '2026-12-18',
        regimen: 'BIMESTRAL',
        periodoEnCurso: {
          id: 'p3',
          numero: 3,
          nombre: 'III Bimestre',
          fechaInicio: '2026-08-01',
          fechaFin: '2026-10-10',
          fechaLimiteNotas: '2026-10-15',
          diasParaLimiteNotas: 5,
        },
        periodoNotasAbiertas: null,
        proximoPeriodo: null,
        seccionesActivas: 23,
        alumnosMatriculados: 672,
        estructurasHorarias: 2,
        codigosEstructuras: ['EH-PRI-26', 'EH-SEC-26'],
        avance: 74,
      });
    }),
    http.get(`${API}/configuracion/periodos-matricula`, () =>
      HttpResponse.json({
        data: [
          {
            id: 'pm27',
            nombre: 'Matrícula 2027',
            anioEscolarId: 'a27',
            anio: 2027,
            inicio: '2026-11-01',
            cierre: '2027-01-31',
            matriculas: 6,
            estado: 'ABIERTO',
            vigente: true,
          },
        ],
        meta: { page: 1, size: 100, total: 1, totalPages: 1 },
      }),
    ),
    http.get(`${API}/matricula/periodos/pm27`, () =>
      HttpResponse.json({
        id: 'pm27',
        anio: 2027,
        inicio: '2026-11-01',
        cierre: '2027-01-31',
        estado: 'ABIERTO',
        permiteExtemporanea: false,
        indicadores: {
          estudiantes: 6,
          matriculados: 3,
          enProceso: 3,
          requierenAccion: 2,
        },
      }),
    ),
    http.get(`${API}/matricula/periodos/pm27/matriculas`, () =>
      HttpResponse.json({
        data: [
          matricula('m1', 'Valentina Quispe Ramos', 'SECCION_RESERVADA'),
          matricula('m2', 'Lucía Matriculada', 'MATRICULADO'),
        ],
        meta: { page: 1, size: 50, total: 2, totalPages: 1 },
      }),
    ),
    http.get(`${API}/pagos/estado-cuenta`, () =>
      HttpResponse.json({
        anio: 2026,
        comprometido: 43000,
        cobrado: 29700,
        porcentajeCobrado: 64,
        deudaVencida: 3648,
        cuotasVencidas: 6,
        alumnosConDeuda: 3,
        alumnos: [
          alumno('Tomás Paredes Silva', 300, 1),
          alumno('Ignacio Vega Salas', 1236, 2),
          alumno('Alumno sin deuda', 0, 0),
        ],
      }),
    ),
    http.get(`${API}/ambientes/resumen`, () =>
      HttpResponse.json({
        activos: 17,
        total: 18,
        aulasRegulares: 15,
        espaciosEspeciales: 2,
        aforoTotal: 500,
      }),
    ),
  );
};

const renderizar = async () =>
  renderApp(<AdministrativoInicioRoute />, {
    user: await createUser({
      firstName: 'Selene',
      roles: [ROLES.PERSONAL_ADMINISTRATIVO],
    }),
  });

test('muestra los indicadores de matrícula y pensiones del inicio', async () => {
  usarApi();
  await renderizar();

  expect(
    await screen.findByText('Estudiantes en Matrícula 2027'),
  ).toBeInTheDocument();
  expect(screen.getByText('Hola, Selene')).toBeInTheDocument();
  expect(
    screen.getByText(
      'Personal administrativo · Año escolar 2026 (activo) · Matrícula 2027 en curso',
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Matrículas requieren tu acción'),
  ).toBeInTheDocument();
  expect(screen.getByText('S/ 3,648.00')).toBeInTheDocument();
  expect(screen.getByText('64 %')).toBeInTheDocument();
});

test('lista las matrículas en proceso sin las que ya terminaron', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', {
    name: 'Matrículas en proceso',
  });
  expect(
    await within(panel).findByText('Valentina Quispe Ramos'),
  ).toBeInTheDocument();
  expect(within(panel).getByText('Sección reservada')).toBeInTheDocument();
  expect(
    within(panel).queryByText('Lucía Matriculada'),
  ).not.toBeInTheDocument();
  expect(
    within(panel).getByRole('link', { name: 'Ver Matrícula 2027' }),
  ).toHaveAttribute(
    'href',
    '/app/administrativo/matricula/periodos/pm27/matriculas',
  );
});

test('ordena las cuotas vencidas por deuda y omite a los alumnos al día', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', { name: 'Cuotas vencidas' });
  const filas = within(panel).getAllByRole('listitem');
  expect(filas).toHaveLength(2);
  expect(filas[0]).toHaveTextContent('Ignacio Vega Salas · 3.° A');
  expect(filas[0]).toHaveTextContent('2 cuotas vencidas · S/ 1,236.00');
  expect(within(panel).queryByText(/Alumno sin deuda/)).not.toBeInTheDocument();
});

test('resume el año escolar activo con sus ambientes y su avance', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', {
    name: 'Año escolar 2026',
  });
  expect(
    within(panel).getByText('672 alumnos matriculados'),
  ).toBeInTheDocument();
  expect(within(panel).getByText('EH-PRI-26 · EH-SEC-26')).toBeInTheDocument();
  expect(within(panel).getByText('De 18 registrados')).toBeInTheDocument();
  expect(within(panel).getByText('74 %')).toBeInTheDocument();
});

test('sin año activo no pide el año en curso ni muestra su tarjeta', async () => {
  usarApi({ conAnioActivo: false });
  await renderizar();

  expect(
    await screen.findByRole('region', { name: 'Cuotas vencidas' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('region', { name: /Año escolar/ }),
  ).not.toBeInTheDocument();
  expect(pidioAnioActual).toBe(false);
  expect(
    screen.getByRole('region', { name: 'Accesos rápidos' }),
  ).toBeInTheDocument();
});
