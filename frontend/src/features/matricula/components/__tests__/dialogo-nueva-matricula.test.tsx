import { HttpResponse, http } from 'msw';
import * as React from 'react';

import { env } from '@/config/env';
import { api } from '@/lib/api-client';
import { server } from '@/testing/mocks/server';
import {
  renderApp,
  screen,
  userEvent,
  waitFor,
  within,
} from '@/testing/test-utils';
import { EstudianteSinMatricula, PreparacionMatricula } from '@/types/api';

import { usePreparacionMatricula } from '../../api/matriculas-periodo';
import { DialogoNuevaMatricula } from '../dialogo-nueva-matricula';

// HU-24 · A6 "Nueva matrícula": buscar al alumno, ver sus datos y su sección, subir documentos y guardar.

const API = `${env.API_URL}/matricula/periodos/periodo-2027`;

// Las pruebas espían `api`: se devuelve a su estado original para que no afecte a la siguiente.
afterEach(() => {
  vi.restoreAllMocks();
});

const CAMILA: EstudianteSinMatricula = {
  id: 'e-camila',
  nombre: 'Camila Torres Huamán',
  documento: '77894512',
  gradoCodigo: 'SEC-3',
  grado: '3.° de secundaria',
};

const documentos = [
  ['d-1', 'Ficha de matrícula firmada'],
  ['d-2', 'DNI del estudiante'],
].map(([id, nombre]) => ({
  id,
  nombre,
  descripcion: null,
  tienePlantilla: false,
}));

const preparacion = (
  extras: Partial<PreparacionMatricula> = {},
): PreparacionMatricula => ({
  estudianteId: 'e-camila',
  nombre: CAMILA.nombre,
  documento: CAMILA.documento,
  gradoCodigo: 'SEC-3',
  grado: CAMILA.grado,
  tipo: 'NUEVO',
  seccion: {
    id: 's-a',
    etiqueta: '3.° A',
    tutor: 'Raúl Vargas',
    capacidad: 30,
    ocupadas: 12,
  },
  apoderado: 'Lucía Huamán Paz',
  contacto: '945210778 · lhuaman@correo.com',
  contactoEmergencia: 'Rosa Medina (Abuela) · 987654321',
  informacionMedica: 'Alergias',
  documentos,
  ...extras,
});

// MSW no puede leer un multipart bajo jsdom: lo que se envía se comprueba en la llamada a axios.
const servir = (
  prep: PreparacionMatricula = preparacion(),
  endpoint = '/matricula/periodos/periodo-2027/matriculas',
) => {
  const guardados: FormData[] = [];
  vi.spyOn(api, 'post').mockImplementation(async (url, datos) => {
    expect(url).toBe(endpoint);
    guardados.push(datos as FormData);
    return {
      id: 'm-1',
      estado: 'SECCION_RESERVADA',
      seccion: '3.° A',
      documentosSubidos: 1,
      seccionReasignada: false,
    };
  });
  server.use(
    http.get(`${API}/estudiantes`, () =>
      HttpResponse.json({ estudiantes: [CAMILA], total: 1 }),
    ),
    http.get(`${API}/estudiantes/e-camila/preparacion`, () =>
      HttpResponse.json(prep),
    ),
  );
  return guardados;
};

const abrir = async (onCerrar = vi.fn()) => {
  await renderApp(
    <DialogoNuevaMatricula periodoId="periodo-2027" onCerrar={onCerrar} />,
  );
  await userEvent.click(await screen.findByText('Camila Torres Huamán'));
  await screen.findByText('Datos del estudiante y apoderado');
  return onCerrar;
};

test('se llama "Nueva matrícula" y empieza buscando al alumno', async () => {
  servir();
  await renderApp(
    <DialogoNuevaMatricula periodoId="periodo-2027" onCerrar={vi.fn()} />,
  );

  expect(
    await screen.findByRole('heading', { name: 'Nueva matrícula' }),
  ).toBeVisible();
  expect(screen.queryByText(/Completar matrícula/)).not.toBeInTheDocument();
  expect(await screen.findByText('Camila Torres Huamán')).toBeVisible();
  expect(screen.getByText('DNI 77894512 · 3.° de secundaria')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
});

test('si hay más alumnos de los que lista, dice cuántos son y pide buscar', async () => {
  servir();
  server.use(
    http.get(`${API}/estudiantes`, ({ request }) => {
      const texto = new URL(request.url).searchParams.get('texto');
      return HttpResponse.json(
        texto
          ? { estudiantes: [CAMILA], total: 3 }
          : { estudiantes: [CAMILA], total: 312 },
      );
    }),
  );
  await renderApp(
    <DialogoNuevaMatricula periodoId="periodo-2027" onCerrar={vi.fn()} />,
  );

  expect(
    await screen.findByText(
      'Mostrando 1 de 312. Escribe un nombre o DNI para encontrar al alumno.',
    ),
  ).toBeVisible();

  await userEvent.type(
    screen.getByLabelText('Buscar estudiante por nombre o DNI'),
    'Camila',
  );
  expect(
    await screen.findByText(
      'Mostrando 1 de 3. Escribe más del nombre o el DNI completo para acotar.',
    ),
  ).toBeVisible();
});

test('si lista a todos, no avisa nada', async () => {
  servir();
  await renderApp(
    <DialogoNuevaMatricula periodoId="periodo-2027" onCerrar={vi.fn()} />,
  );

  expect(await screen.findByText('Camila Torres Huamán')).toBeVisible();
  expect(screen.queryByText(/Mostrando/)).not.toBeInTheDocument();
});

test('al elegirlo muestra sus datos, su sección y los documentos pendientes', async () => {
  servir();
  await abrir();

  expect(screen.getByText('3.° A · Tutor: Raúl Vargas')).toBeVisible();
  expect(screen.getByText('Lucía Huamán Paz')).toBeVisible();
  expect(screen.getByText('Rosa Medina (Abuela) · 987654321')).toBeVisible();
  expect(screen.getByText('Alergias')).toBeVisible();
  expect(screen.getAllByText('Pendiente')).toHaveLength(2);
  expect(screen.getByText('Ficha de matrícula firmada')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Cambiar sección' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
});

test('cambia la sección propuesta y la envía al guardar', async () => {
  const guardados = servir();
  server.use(
    http.get(`${API}/estudiantes/e-camila/secciones`, () =>
      HttpResponse.json({
        grado: '3.° de secundaria',
        seleccionadaId: 's-a',
        secciones: [
          {
            id: 's-a',
            etiqueta: '3.° A',
            tutor: 'Raúl Vargas',
            capacidad: 30,
            ocupadas: 12,
          },
          {
            id: 's-b',
            etiqueta: '3.° B',
            tutor: 'Ana Ríos',
            capacidad: 30,
            ocupadas: 30,
          },
          {
            id: 's-c',
            etiqueta: '3.° C',
            tutor: null,
            capacidad: 30,
            ocupadas: 5,
          },
        ],
      }),
    ),
  );
  const onCerrar = await abrir();

  await userEvent.click(
    screen.getByRole('button', { name: 'Cambiar sección' }),
  );
  expect(
    await screen.findByRole('radio', { name: 'Sección 3.° B' }),
  ).toBeDisabled();
  await userEvent.click(screen.getByRole('radio', { name: 'Sección 3.° C' }));
  expect(screen.getByText('Efecto en las vacantes')).toBeVisible();
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Cambiar sección' })).getByRole(
      'button',
      { name: 'Cambiar sección' },
    ),
  );
  await userEvent.click(
    within(
      await screen.findByRole('dialog', { name: '¿Cambiar sección?' }),
    ).getByRole('button', {
      name: 'Cambiar sección',
    }),
  );

  expect(await screen.findByText('3.° C')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(onCerrar).toHaveBeenCalled());
  expect(guardados[0].get('seccionId')).toBe('s-c');
});

test('sube un documento, lo muestra con Ver y Reemplazar y lo envía al guardar', async () => {
  const guardados = servir();
  const onCerrar = await abrir();

  await userEvent.click(
    screen.getByRole('button', { name: 'Subir Ficha de matrícula firmada' }),
  );
  await userEvent.upload(
    screen.getByLabelText('Archivo del documento'),
    new File(['contenido'], 'ficha_firmada.pdf', { type: 'application/pdf' }),
  );

  expect(await screen.findByText('ficha_firmada.pdf')).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Ver Ficha de matrícula firmada' }),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reemplazar' })).toBeVisible();
  expect(screen.getAllByText('Pendiente')).toHaveLength(1);

  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(onCerrar).toHaveBeenCalled());

  expect(guardados).toHaveLength(1);
  expect(guardados[0].get('estudianteId')).toBe('e-camila');
  expect((guardados[0].get('d-1') as File).name).toBe('ficha_firmada.pdf');
  expect(guardados[0].has('d-2')).toBe(false);
});

test('descarga la plantilla de un documento que la tiene', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:plantilla');
  URL.revokeObjectURL = vi.fn();
  const clic = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => undefined);
  servir(
    preparacion({
      documentos: [{ ...documentos[0], tienePlantilla: true }, documentos[1]],
    }),
  );
  await abrir();
  const get = vi
    .spyOn(api, 'get')
    .mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }));

  await userEvent.click(
    screen.getByRole('button', {
      name: 'Descargar plantilla de Ficha de matrícula firmada',
    }),
  );

  await waitFor(() => expect(clic).toHaveBeenCalled());
  expect(get).toHaveBeenCalledWith(
    '/matricula/periodos/periodo-2027/documentos/d-1/plantilla',
    { responseType: 'blob' },
  );
  expect(
    screen.queryByRole('button', {
      name: 'Descargar plantilla de DNI del estudiante',
    }),
  ).not.toBeInTheDocument();
});

test('rechaza un archivo que no es PDF ni imagen', async () => {
  servir();
  await abrir();

  await userEvent.click(
    screen.getByRole('button', { name: 'Subir DNI del estudiante' }),
  );
  await userEvent.upload(
    screen.getByLabelText('Archivo del documento'),
    new File(['x'], 'nota.txt', { type: 'text/plain' }),
    { applyAccept: false },
  );

  expect(
    await screen.findByText('El archivo debe ser PDF, JPG o PNG.'),
  ).toBeVisible();
  expect(screen.getAllByText('Pendiente')).toHaveLength(2);
});

test('sin vacantes en el grado avisa y no deja guardar', async () => {
  servir(preparacion({ seccion: null }));
  await abrir();

  expect(
    screen.getByText(
      'No hay vacantes en ninguna sección de 3.° de secundaria.',
    ),
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
});

// Regresión: se creó la sección faltante en otra pantalla y, al volver a abrir "Nueva matrícula" dentro de
// los 60 s del caché global, seguía diciendo que no había vacantes.
test('al reabrir el modal vuelve a consultar y ya propone la sección recién creada', async () => {
  let prep = preparacion({ seccion: null });
  server.use(
    http.get(`${API}/estudiantes`, () =>
      HttpResponse.json({ estudiantes: [CAMILA], total: 1 }),
    ),
    http.get(`${API}/estudiantes/e-camila/preparacion`, () =>
      HttpResponse.json(prep),
    ),
  );
  const Propuesta = () => {
    const { data } = usePreparacionMatricula('periodo-2027', 'e-camila');
    return data ? <p>{data.seccion?.etiqueta ?? 'sin sección'}</p> : null;
  };
  const Prueba = () => {
    const [abierto, setAbierto] = React.useState(true);
    return (
      <>
        <button onClick={() => setAbierto((a) => !a)}>alternar</button>
        {abierto && <Propuesta />}
      </>
    );
  };
  await renderApp(<Prueba />);
  expect(await screen.findByText('sin sección')).toBeVisible();

  await userEvent.click(screen.getByRole('button', { name: 'alternar' }));
  prep = preparacion();
  await userEvent.click(screen.getByRole('button', { name: 'alternar' }));

  expect(await screen.findByText('3.° A')).toBeVisible();
});

test('HU-25: registra una matrícula extemporánea con sección elegida y motivo', async () => {
  const guardados = servir(
    preparacion(),
    '/matricula/periodos/periodo-2027/matriculas-extemporaneas',
  );
  server.use(
    http.get(`${API}/estudiantes/e-camila/secciones`, () =>
      HttpResponse.json({
        grado: '3.° de secundaria',
        seleccionadaId: null,
        secciones: [
          {
            id: 's-a',
            etiqueta: '3.° A',
            tutor: 'Raúl Vargas',
            capacidad: 30,
            ocupadas: 12,
          },
        ],
      }),
    ),
  );
  const onCerrar = vi.fn();
  await renderApp(
    <DialogoNuevaMatricula
      periodoId="periodo-2027"
      modo="extemporanea"
      onCerrar={onCerrar}
    />,
  );

  expect(
    await screen.findByRole('heading', { name: 'Matrícula extemporánea' }),
  ).toBeVisible();
  await userEvent.click(await screen.findByText('Camila Torres Huamán'));
  expect(await screen.findByText('Por elegir')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: 'Elegir sección' }));
  const secciones = await screen.findByRole('dialog', {
    name: 'Elegir sección',
  });
  await userEvent.click(
    within(secciones).getByRole('radio', { name: 'Sección 3.° A' }),
  );
  await userEvent.click(
    within(secciones).getByRole('button', { name: 'Elegir sección' }),
  );
  const confirmacion = await screen.findByRole('dialog', {
    name: '¿Elegir sección?',
  });
  await userEvent.click(
    within(confirmacion).getByRole('button', { name: 'Elegir sección' }),
  );

  await userEvent.type(
    screen.getByRole('textbox', { name: 'Motivo *' }),
    'Traslado familiar después del cierre',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

  await waitFor(() => expect(onCerrar).toHaveBeenCalled());
  expect(guardados).toHaveLength(1);
  expect(guardados[0].get('estudianteId')).toBe('e-camila');
  expect(guardados[0].get('seccionId')).toBe('s-a');
  expect(guardados[0].get('motivo')).toBe(
    'Traslado familiar después del cierre',
  );
});
