import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { ROLES } from '@/config/roles';
import { server } from '@/testing/mocks/server';
import { createUser, renderApp, screen, within } from '@/testing/test-utils';

import DocenteInicioRoute from '../inicio';

// Figma > Docente > "00 · Home — Docente" (1044:16467)

const API = env.API_URL;

const periodo = (
  id: string,
  nombre: string,
  estado: string,
  items: number,
  competencias: number,
) => ({
  id,
  numero: Number(id.slice(1)),
  nombre,
  fechaInicio: '2026-05-01',
  fechaFin: '2026-07-15',
  fechaLimiteNotas: '2026-07-20',
  estado,
  registroNotasAbierto: estado === 'EN_CURSO',
  modificacionHabilitada: true,
  competencias,
  items,
});

const curso = (curso: string, seccion: string, items: number) => ({
  planCursoId: `pc-${curso}`,
  seccionId: `s-${seccion}`,
  anioEscolarId: 'a26',
  anio: 2026,
  curso,
  area: 'Matemática',
  gradoCodigo: 'SEC-5',
  grado: '5.° de secundaria',
  seccion,
  escala: 'VIGESIMAL',
  reglaNota: 'PROMEDIO',
  consolidacion: 'PROMEDIO',
  periodos: [
    periodo('p1', 'Periodo I', 'CERRADO', 9, 3),
    periodo('p2', 'Periodo II', 'EN_CURSO', items, 3),
  ],
});

const usarApi = () =>
  server.use(
    http.get(`${API}/horarios/docente/horario`, () =>
      HttpResponse.json({
        anio: { id: 'a26', anio: 2026, estado: 'ACTIVO' },
        horarios: [
          {
            nivel: 'SECUNDARIA',
            titulo: 'Secundaria',
            jornada: {
              dias: ['LUN', 'MAR'],
              bloques: [
                { numero: 1, inicio: '08:00', fin: '08:45' },
                { numero: 2, inicio: '08:45', fin: '09:30' },
              ],
              recesos: [],
            },
            clases: [
              {
                dia: 'LUN',
                numeroBloque: 2,
                curso: 'Geometría',
                seccion: '5.° B',
                ambiente: 'Aula E-402',
              },
              {
                dia: 'LUN',
                numeroBloque: 1,
                curso: 'Matemáticas',
                seccion: '3.° A',
                ambiente: 'Aula E-401',
              },
              {
                dia: 'MAR',
                numeroBloque: 1,
                curso: 'Álgebra',
                seccion: '4.° A',
                ambiente: 'Aula E-403',
              },
            ],
          },
        ],
      }),
    ),
    http.get(`${API}/calificaciones/docente/cursos`, () =>
      HttpResponse.json([
        curso('Matemáticas', 'A', 14),
        curso('Geometría', 'B', 4),
      ]),
    ),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // Lunes 21 de septiembre de 2026, 8:00 a. m. en Lima.
  vi.setSystemTime(new Date('2026-09-21T13:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const renderizar = async () =>
  renderApp(<DocenteInicioRoute />, {
    user: await createUser({ firstName: 'Selene', roles: [ROLES.DOCENTE] }),
  });

test('muestra las clases de hoy en orden de hora', async () => {
  usarApi();
  await renderizar();

  const panel = await screen.findByRole('region', { name: 'Tu horario' });
  const filas = within(panel).getAllByRole('listitem');
  expect(filas).toHaveLength(2);
  expect(filas[0]).toHaveTextContent('Bloque 1 · 08:00 am – 08:45 am');
  expect(filas[0]).toHaveTextContent('Matemáticas · 3.° A · Aula E-401');
  expect(filas[1]).toHaveTextContent('Geometría · 5.° B');
  expect(within(panel).queryByText(/Álgebra/)).not.toBeInTheDocument();
});

test('resume el periodo en curso y los ítems de calificación', async () => {
  usarApi();
  await renderizar();

  expect(await screen.findByText('Periodo II')).toBeInTheDocument();
  // La tarjeta del periodo y la fila del curso en «Tus cursos».
  expect(screen.getAllByText('Matemáticas · 5.° de secundaria A')).toHaveLength(
    2,
  );
  expect(screen.getByText('18')).toBeInTheDocument();
  expect(screen.getByText('Ítems de calificación')).toBeInTheDocument();

  const cursos = screen.getByRole('region', { name: 'Tus cursos' });
  expect(within(cursos).getAllByText('Registro abierto')).toHaveLength(2);
  expect(
    within(cursos).getByText('14 ítems · 3 competencias'),
  ).toBeInTheDocument();
});

test('no muestra la asistencia propia del docente, que aún no tiene backend', async () => {
  usarApi();
  await renderizar();

  await screen.findByRole('region', { name: 'Tu horario' });
  expect(screen.queryByText(/Tu asistencia de hoy/)).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
