import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import { createUser, renderApp, screen, within } from '@/testing/test-utils';

import TutorInicioRoute from '../inicio';

// Figma > Tutor > "00 · Home — Tutor" (1044:17982)

const API = env.API_URL;
const HOY = '2026-10-02';

const seccion = {
  id: 's5a',
  anio: 2026,
  grado: '5.° de secundaria',
  nombre: 'A',
  cargo: 'TUTOR',
};

const estudiante = (n: number, estado: string | null) => ({
  matriculaId: `m${n}`,
  estudianteId: `e${n}`,
  nombres: `Nombre${n}`,
  apellidos: `Apellido${n}`,
  documento: `2026510${n}`,
  estado,
  horaLlegada: null,
  modificado: false,
  justificacion: null,
});

const usarApi = ({ registrada = false } = {}) => {
  const estudiantes = [1, 2, 3, 4, 5].map((n) =>
    estudiante(n, registrada ? 'PRESENTE' : null),
  );
  server.use(
    http.get(`${API}/asistencia/secciones`, () => HttpResponse.json([seccion])),
    http.get(`${API}/asistencia/secciones/s5a/dias/${HOY}`, () =>
      HttpResponse.json({
        seccion,
        fecha: HOY,
        hoy: HOY,
        editable: true,
        motivoNoEscolar: null,
        registro: registrada
          ? { version: 0, registradoPor: 'Selene', registradoEn: HOY }
          : null,
        resumen: {
          presentes: registrada ? 5 : 0,
          tardanzas: 0,
          faltas: 0,
          sinMarcar: registrada ? 0 : 5,
          total: 5,
        },
        estudiantes,
      }),
    ),
    http.get(`${API}/conducta/secciones`, () =>
      HttpResponse.json([
        {
          ...seccion,
          periodos: [
            {
              id: 'p4',
              numero: 4,
              nombre: 'IV Bimestre',
              fechaInicio: '2026-10-01',
              fechaFin: '2026-12-18',
              fechaLimiteNotas: '2026-12-20',
              estado: 'EN_CURSO',
              abierto: true,
              modificable: true,
            },
          ],
        },
      ]),
    ),
  );
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // Viernes 2 de octubre de 2026, 8:00 a. m. en Lima.
  vi.setSystemTime(new Date(`${HOY}T13:00:00Z`));
});
afterEach(() => vi.useRealTimers());

const renderizar = async () =>
  renderApp(<TutorInicioRoute />, {
    user: await createUser({ firstName: 'Selene', roles: [ROLES.TUTOR] }),
  });

test('avisa que falta registrar la asistencia de hoy', async () => {
  usarApi();
  await renderizar();

  const aviso = await screen.findByRole('alert');
  expect(aviso).toHaveTextContent('Aún no registras la asistencia de hoy');
  expect(aviso).toHaveTextContent('0 de 5 estudiantes marcados');
  expect(screen.getByText('0 / 5')).toBeInTheDocument();
  expect(screen.getByText('Pendiente')).toBeInTheDocument();
  expect(screen.getByText('IV Bimestre')).toBeInTheDocument();
  expect(
    screen.getByText(
      'Tutor · 5.° de secundaria, Sección A · Viernes 02 oct 2026',
    ),
  ).toBeInTheDocument();
});

test('muestra los primeros cuatro estudiantes de la sección con su marca', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', {
    name: 'Estudiantes de tu sección',
  });
  expect(within(panel).getAllByRole('listitem')).toHaveLength(4);
  expect(within(panel).getAllByText('Sin marcar')).toHaveLength(4);
  expect(
    within(panel).getByText('5.° de secundaria · Sección A · Mostrando 4 de 5'),
  ).toBeInTheDocument();
  expect(
    within(panel).getByRole('link', { name: 'Marcar asistencia' }),
  ).toHaveAttribute('href', '/app/tutor/asistencia');
});

test('con la asistencia registrada no avisa y la marca como registrada', async () => {
  usarApi({ registrada: true });
  await renderizar();

  expect(await screen.findByText('5 / 5')).toBeInTheDocument();
  expect(screen.getByText('Registrada')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getAllByText('Presente')).toHaveLength(4);
});
