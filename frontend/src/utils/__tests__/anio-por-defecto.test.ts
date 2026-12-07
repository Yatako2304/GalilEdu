import { AnioConFechas, anioPorDefecto } from '../anio-por-defecto';

type Anio = AnioConFechas & { anio: number };

const anio = (
  numero: number,
  estado: Anio['estado'],
  fechaInicio: string,
  fechaFin: string,
): Anio => ({ anio: numero, estado, fechaInicio, fechaFin });

const HOY = '2026-12-06';

// Del más reciente al más antiguo, como llegan de la API.
const a2028 = anio(2028, 'PLANIFICADO', '2028-03-01', '2028-12-15');
const a2027 = anio(2027, 'PLANIFICADO', '2027-03-01', '2027-12-17');
const a2026Activo = anio(2026, 'ACTIVO', '2026-03-02', '2026-12-18');
const a2026Cerrado = anio(2026, 'CERRADO', '2026-03-02', '2026-12-18');

test('elige el año ACTIVO aunque haya otros más recientes', () => {
  expect(anioPorDefecto([a2028, a2027, a2026Activo], HOY)).toBe(a2026Activo);
});

test('sin año activo elige el que incluye hoy y no el más reciente', () => {
  const enCurso = anio(2022, 'PLANIFICADO', '2026-12-06', '2026-12-19');

  expect(anioPorDefecto([a2028, a2027, enCurso], HOY)).toBe(enCurso);
});

test('un año CERRADO no cuenta como en curso aunque hoy esté entre sus fechas', () => {
  const enCurso = anio(2022, 'PLANIFICADO', '2026-12-01', '2026-12-19');

  expect(anioPorDefecto([a2028, a2027, a2026Cerrado, enCurso], HOY)).toBe(
    enCurso,
  );
});

test('si ninguno incluye hoy, elige el próximo en empezar', () => {
  expect(anioPorDefecto([a2028, a2027, a2026Cerrado], HOY)).toBe(a2027);
});

test('si todos ya pasaron, elige el primero de la lista (el más reciente)', () => {
  const a2025 = anio(2025, 'CERRADO', '2025-03-03', '2025-12-19');

  expect(anioPorDefecto([a2026Cerrado, a2025], HOY)).toBe(a2026Cerrado);
});

test('sin años no elige ninguno', () => {
  expect(anioPorDefecto([], HOY)).toBeUndefined();
});
