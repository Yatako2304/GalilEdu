import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';

import { networkDelay } from '../utils';

import { authHandlers } from './auth';
import { horarioDocenteHandlers } from './horario-docente';
import { horariosBrowserHandlers, horariosHandlers } from './horarios';
import {
  cruceHandler,
  horariosCoordinadorHandlers,
} from './horarios-coordinador';
import { reservasAmbienteHandlers } from './reservas-ambiente';

// Handlers de módulos que AÚN NO tienen backend. Se usan en el navegador (npm run dev con
// VITE_APP_ENABLE_API_MOCKING=true). Cuando un módulo tenga endpoints reales, quítalo de aquí.
// HU-45: solo el POST de cruces (lo implementa HU-46); el resto de /horarios/secciones ya lo responde el backend.
export const browserHandlers = [
  ...horariosBrowserHandlers,
  cruceHandler,
  http.get(`${env.API_URL}/healthcheck`, async () => {
    await networkDelay();
    return HttpResponse.json({ ok: true });
  }),
];

// En los tests (vitest) se simula todo, incluida la autenticación.
export const handlers = [
  ...authHandlers,
  ...horariosHandlers,
  ...horarioDocenteHandlers,
  ...horariosCoordinadorHandlers,
  ...reservasAmbienteHandlers,
  // La inscripción propone el año del periodo de matrícula abierto: por defecto no hay ninguno.
  http.get(`${env.API_URL}/configuracion/periodos-matricula`, () =>
    HttpResponse.json({
      data: [],
      meta: { page: 1, size: 8, total: 0, totalPages: 0 },
    }),
  ),
  ...browserHandlers.filter(
    (h) => !horariosBrowserHandlers.includes(h) && h !== cruceHandler,
  ),
];
