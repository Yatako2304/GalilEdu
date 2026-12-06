import { zodResolver } from '@hookform/resolvers/zod';
import * as React from 'react';
import { useForm, UseFormReturn } from 'react-hook-form';

import { LIMITES_PERSONA } from '@/components/personas/limites-persona';
import { Button } from '@/components/ui/button';
import { Input, Radio } from '@/components/ui/form';
import { Stepper } from '@/components/ui/stepper';
import { nombreGrado } from '@/config/catalogos';
import { EdicionEstudiante } from '@/types/api';

import {
  ResultadoInscripcion,
  useAnioMatriculaAbierta,
  useInscribir,
  correoDisponible,
  verificarDocumentoEstudiante,
} from '../../api/estudiantes';

import { Casilla, SeccionPaso } from './campos';
import {
  CAMPOS_POR_PASO,
  FamiliarForm,
  InscripcionForm,
  aSolicitud,
  desdeEdicion,
  inscripcionSchema,
  inscripcionVacia,
  presente,
  registra,
} from './esquema';
import { PasoEstudiante, PasoFichaMedica } from './pasos-estudiante';
import { PasoContactos, PasoFamilia } from './pasos-familia';

const PASOS = [
  { titulo: 'Estudiante', detalle: 'Datos e identificación' },
  { titulo: 'Ficha médica', detalle: 'Salud del estudiante' },
  { titulo: 'Padres y apoderado', detalle: 'Personas vinculadas' },
  { titulo: 'Contactos y salida', detalle: 'Emergencia y recojo' },
  { titulo: 'Responsable', detalle: 'Revisión y registro' },
];

const SIGUIENTE = [
  'Siguiente: Ficha médica',
  'Siguiente: Padres y apoderado',
  'Siguiente: Contactos y salida',
  'Siguiente: Responsable',
];

const nombre = (f: FamiliarForm) =>
  `${f.persona.nombres} ${f.persona.apellidoPaterno} ${f.persona.apellidoMaterno ?? ''}`.trim();

// Paso 5 · Figma > "Inscripción | Paso 5 - Responsable y registro"
const PasoResponsable = ({
  form,
}: {
  form: UseFormReturn<InscripcionForm>;
}) => {
  const { register, watch, setValue, formState } = form;
  const v = watch();
  const errores = formState.errors;
  const candidatos = (
    [
      ['PADRE', 'Padre', v.padre],
      ['MADRE', 'Madre', v.madre],
      ['APODERADO', 'Apoderado', v.incluirApoderado ? v.apoderado : null],
    ] as const
  )
    // Un fallecido no puede ser responsable de matrícula.
    .filter(([, , f]) => f && presente(f)) as [string, string, FamiliarForm][];

  const elegido = candidatos.find(([clave]) => clave === v.responsable)?.[2];

  // Empieza marcado el primero de la lista; si el elegido ya no está (se cambió el Paso 3, por ejemplo se marcó
  // fallecido), vuelve al primero.
  React.useEffect(() => {
    if (!elegido) {
      setValue(
        'responsable',
        (candidatos[0]?.[0] ?? '') as InscripcionForm['responsable'],
      );
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Al elegirlo (y al volver a este paso) se cargan el correo y el celular del Paso 3. Aquí son solo de vista:
  // se corrigen en el Paso 3.
  React.useEffect(() => {
    if (elegido) {
      setValue('correoResponsable', elegido.persona.correo ?? '');
      setValue('celularResponsable', elegido.persona.celular ?? '');
    }
  }, [v.responsable]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = v.estudiante.persona;
  const familiarResumen = (f: FamiliarForm, aplica = true) =>
    !aplica
      ? 'No aplica'
      : registra(f)
        ? `${nombre(f)} · DNI ${f.persona.numeroDocumento} ${f.personaId ? '(ya registrado, vinculado)' : '(nuevo)'}${f.fallecido ? ' · Fallecido(a)' : ''}`
        : `No registra${f.motivo ? ` · ${f.motivo}` : ''}`;

  // Validación de la iteración 1 con el PO: cada padre, madre o apoderado presente tiene su usuario, no solo el
  // responsable. El fallecido no tiene usuario.
  const usuarios = (
    [
      ['Padre', v.padre],
      ['Madre', v.madre],
      ['Apoderado', v.incluirApoderado ? v.apoderado : null],
    ] as const
  )
    .filter(([, f]) => f && registra(f))
    .map(([rol, f]) => {
      const familiar = f as FamiliarForm;
      const estado = familiar.fallecido
        ? 'fallecido(a): no tendrá usuario'
        : familiar.tieneCuenta
          ? 'ya tiene usuario'
          : `se creará su usuario y las credenciales llegarán a ${familiar.persona.correo || 'su correo'}`;
      return { rol, texto: `${nombre(familiar)} (${rol}): ${estado}.` };
    });

  const resumen: [string, string][] = [
    [
      'Estudiante',
      `${p.nombres} ${p.apellidoPaterno} ${p.apellidoMaterno ?? ''} · DNI ${p.numeroDocumento}`,
    ],
    [
      'Grado',
      `${nombreGrado(v.estudiante.grado)} · Año académico ${v.estudiante.anioAcademico}`,
    ],
    [
      'Ficha médica',
      v.fichaMedica.tieneAlergias === 'SI'
        ? `Alergias: ${[v.fichaMedica.alergiasAlimentarias, v.fichaMedica.alergiasMedicamentosas].filter(Boolean).join(', ')}`
        : 'Completa · Sin alergias registradas',
    ],
    ['Padre', familiarResumen(v.padre)],
    ['Madre', familiarResumen(v.madre)],
    ['Apoderado', familiarResumen(v.apoderado, v.incluirApoderado)],
    ...(v.incluirApoderado
      ? ([
          [
            'Documento del apoderado',
            v.documentoApoderado.archivo
              ? `${v.documentoApoderado.tipo || 'Documento'} · ${v.documentoApoderado.archivo.name}`
              : 'Sin documento adjunto',
          ],
        ] as [string, string][])
      : []),
    ['Contactos de emergencia', `${v.contactos.length} registrados`],
    [
      'Autorizados a recoger',
      `${v.autorizados.filter((a) => a.nombreCompleto).length + candidatos.length} personas`,
    ],
    ['Responsable de matrícula', elegido ? nombre(elegido) : '—'],
  ];

  return (
    <>
      <SeccionPaso
        titulo="Responsable de matrícula"
        descripcion="Firma la matrícula y recibe las boletas. Se elige entre el padre, la madre o el apoderado presentes (no fallecidos)."
      >
        <div className="flex flex-col gap-3">
          {candidatos.map(([clave, rol, f]) => (
            <Radio
              key={clave}
              value={clave}
              label={`${nombre(f)} — ${rol}`}
              helperText={
                f.tieneCuenta
                  ? `Ya tiene usuario${f.aCargo.length ? `: está vinculado a ${f.aCargo.join(', ')}` : ''}.`
                  : 'No tiene usuario: se creará uno nuevo con su correo.'
              }
              {...register('responsable')}
            />
          ))}
          {errores.responsable && (
            <p role="alert" className="text-body-4 text-content-error">
              {errores.responsable.message}
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Correo de acceso"
            type="email"
            maxLength={254}
            disabled
            registration={register('correoResponsable')}
            error={errores.correoResponsable}
          />
          <Input
            label="Celular para notificaciones"
            inputMode="numeric"
            maxLength={LIMITES_PERSONA.celular}
            disabled
            registration={register('celularResponsable')}
            error={errores.celularResponsable}
          />
        </div>
      </SeccionPaso>

      <SeccionPaso
        titulo="Usuarios en GalilEdu"
        descripcion="Cada padre, madre o apoderado tiene su propio usuario."
      >
        <ul className="flex flex-col gap-2">
          {usuarios.map(({ rol, texto }) => (
            <li key={rol} className="text-body-3 text-content-secondary">
              {texto}
            </li>
          ))}
        </ul>
      </SeccionPaso>

      <SeccionPaso
        titulo="Resumen de la inscripción"
        descripcion="Revisa los datos antes de registrar."
      >
        <dl className="divide-y divide-stroke-tertiary">
          {resumen.map(([k, valor]) => (
            <div
              key={k}
              className="grid grid-cols-1 gap-1 py-2.5 md:grid-cols-[220px_1fr]"
            >
              <dt className="text-body-3 text-content-tertiary">{k}</dt>
              <dd className="text-body-3 text-content-primary">{valor}</dd>
            </div>
          ))}
        </dl>
        <Casilla
          etiqueta="Verifiqué los datos con los documentos originales (DNI del estudiante y de los padres)."
          registration={register('verificado')}
        />
        {errores.verificado && (
          <p role="alert" className="text-body-4 text-content-error">
            {errores.verificado.message}
          </p>
        )}
      </SeccionPaso>
    </>
  );
};

// Figma > Personal Administrativo > "Admin / Estudiantes | Inscripción | Paso 1…5" (HU-7)
export const InscripcionWizard = ({
  onCancelar,
  onRegistrada,
  edicion,
}: {
  onCancelar: () => void;
  onRegistrada: (r: ResultadoInscripcion) => void;
  /** "Editar": la inscripción guardada; el asistente arranca con sus datos y guarda con PUT. */
  edicion?: EdicionEstudiante;
}) => {
  const [paso, setPaso] = React.useState(0);
  const form = useForm<InscripcionForm>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(inscripcionSchema as any),
    defaultValues: edicion ? desdeEdicion(edicion) : inscripcionVacia(),
    // Se valida mientras se escribe y al salir del campo, no solo al pulsar "Siguiente".
    mode: 'all',
  });
  /** Datos tal como estaban guardados (al editar), para saber qué cambió. */
  const original = edicion?.datos;
  const inscribir = useInscribir(onRegistrada);

  // Una inscripción nueva propone el año del periodo de matrícula abierto: es el único en el que el alumno puede
  // matricularse ahora. Solo si aún no se eligió otro.
  const anioMatricula = useAnioMatriculaAbierta().data ?? null;
  React.useEffect(() => {
    if (
      !edicion &&
      anioMatricula &&
      !form.getValues('estudiante.anioAcademico')
    ) {
      form.setValue('estudiante.anioAcademico', String(anioMatricula));
    }
  }, [edicion, anioMatricula, form]);

  const subir = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const [verificando, setVerificando] = React.useState(false);
  /** Última consulta del documento: salir del campo y pulsar "Siguiente" no repiten la misma consulta. */
  const consultaDocumento = React.useRef<{
    numero: string;
    resultado: ReturnType<typeof verificarDocumentoEstudiante>;
  } | null>(null);

  /**
   * Paso 1: el documento se revisa antes de seguir, no al registrar. Un estudiante activo o retirado (inactivo)
   * no se puede inscribir de nuevo; uno eliminado sí, y sus datos se actualizan al final.
   */
  const documentoDisponible = async (enfocar = true) => {
    const numero = form.getValues('estudiante.persona.numeroDocumento');
    // Al editar, el documento que ya tenía es suyo: no se consulta.
    if (
      original &&
      numero.trim() === original.estudiante.persona?.numeroDocumento
    ) {
      return true;
    }
    setVerificando(true);
    try {
      if (consultaDocumento.current?.numero !== numero) {
        consultaDocumento.current = {
          numero,
          resultado: verificarDocumentoEstudiante(numero),
        };
      }
      const v = await consultaDocumento.current.resultado;
      // Si siguió escribiendo mientras se consultaba, ese resultado ya no vale.
      if (form.getValues('estudiante.persona.numeroDocumento') !== numero) {
        return false;
      }
      // Al editar, un documento nuevo debe estar libre (el de un eliminado es de otra persona).
      if (!v.permitido || (original && v.estado !== 'LIBRE')) {
        form.setError(
          'estudiante.persona.numeroDocumento',
          {
            type: 'manual',
            message:
              v.mensaje ?? 'El documento ya está registrado dentro del sistema',
          },
          { shouldFocus: enfocar },
        );
        return false;
      }
      // Un estudiante eliminado se reutiliza en silencio: quien inscribe no ve esa lógica.
      return true;
    } catch {
      // El error de red o del servidor ya se muestra como notificación (api-client).
      consultaDocumento.current = null;
      return false;
    } finally {
      setVerificando(false);
    }
  };

  /**
   * Al salir del N.° de documento: se revisa en ese momento y sin mover el foco. Primero el formato (la consulta
   * solo se hace con un documento completo y válido); así el aviso del servidor no lo borra esa validación.
   */
  const alSalirDelDocumento = async () => {
    if (await form.trigger('estudiante.persona.numeroDocumento')) {
      await documentoDisponible(false);
    }
  };

  /**
   * Paso 3: el correo de cada familiar nuevo no puede estar asignado a otra persona del sistema ni repetirse entre
   * ellos (el correo es único). Los ya registrados (vinculados por documento) conservan el suyo: al inscribir, por
   * ejemplo a un segundo hijo, solo se vinculan y su correo no se revisa (es el suyo).
   */
  const familiaresPorVerificar = (v: InscripcionForm) => {
    // Al editar, el correo que ya tenía un familiar registrado es suyo: solo se consulta si cambió.
    const correoGuardado = new Map(
      [original?.padre, original?.madre, original?.apoderado]
        .filter((f) => f?.personaId)
        .map((f) => [f!.personaId!, (f!.persona?.correo ?? '').toLowerCase()]),
    );
    return (['padre', 'madre', 'apoderado'] as const).filter(
      (clave) =>
        (clave !== 'apoderado' || v.incluirApoderado) &&
        registra(v[clave]) &&
        // Un fallecido no tiene correo (no se pide).
        !v[clave].fallecido &&
        (v[clave].persona.correo ?? '').trim() !== '' &&
        (!v[clave].personaId ||
          (!!original &&
            correoGuardado.get(v[clave].personaId!) !==
              (v[clave].persona.correo ?? '').trim().toLowerCase())),
    );
  };

  const correosDisponibles = async () => {
    const v = form.getValues();
    const nuevos = familiaresPorVerificar(v);
    setVerificando(true);
    try {
      const vistos = new Set<string>();
      let primero = true;
      for (const clave of nuevos) {
        const correo = (v[clave].persona.correo ?? '').trim().toLowerCase();
        const ocupado = vistos.has(correo) || !(await correoDisponible(correo));
        vistos.add(correo);
        if (ocupado) {
          form.setError(
            `${clave}.persona.correo`,
            {
              type: 'manual',
              message: 'El correo ya está registrado en el sistema',
            },
            { shouldFocus: primero },
          );
          primero = false;
        }
      }
      return primero;
    } catch {
      // El error de red o del servidor ya se muestra como notificación (api-client).
      return false;
    } finally {
      setVerificando(false);
    }
  };

  /**
   * Al salir del correo de un familiar: se revisa en ese momento si lo tiene otra persona o ya lo escribió un
   * familiar anterior. Solo si el formato es válido; el foco no se mueve.
   */
  const alSalirDelCorreo = async (clave: 'padre' | 'madre' | 'apoderado') => {
    const campo = `${clave}.persona.correo` as const;
    if (!(await form.trigger(campo))) return;
    const v = form.getValues();
    const nuevos = familiaresPorVerificar(v);
    const correo = (v[clave].persona.correo ?? '').trim().toLowerCase();
    if (!correo || !nuevos.includes(clave)) return;
    try {
      const repetido = nuevos
        .slice(0, nuevos.indexOf(clave))
        .some(
          (c) => (v[c].persona.correo ?? '').trim().toLowerCase() === correo,
        );
      if (repetido || !(await correoDisponible(correo))) {
        form.setError(campo, {
          type: 'manual',
          message: 'El correo ya está registrado en el sistema',
        });
      }
    } catch {
      // El error de red o del servidor ya se muestra como notificación (api-client).
    }
  };

  const siguiente = async () => {
    const campos = CAMPOS_POR_PASO[
      paso
    ] as unknown as (keyof InscripcionForm)[];
    const ok = await form.trigger(campos, { shouldFocus: true });
    if (!ok || (paso === 0 && !(await documentoDisponible()))) return;
    if (paso === 2 && !(await correosDisponibles())) return;
    setPaso((p) => p + 1);
    subir();
  };

  const registrar = async () => {
    // Paso 5: responsable, correo, celular y verificación son obligatorios.
    const ok = await form.trigger(
      CAMPOS_POR_PASO[4] as unknown as (keyof InscripcionForm)[],
      { shouldFocus: true },
    );
    if (!ok) return;
    const valores = form.getValues();
    const { tipo, archivo } = valores.documentoApoderado;
    inscribir.mutate({
      estudianteId: edicion?.id,
      solicitud: aSolicitud(valores),
      documento:
        valores.incluirApoderado && archivo
          ? { tipo: tipo || 'Otro', archivo }
          : null,
    });
  };

  const verificado = form.watch('verificado');
  const e = form.watch('estudiante.persona');
  const subtitulo =
    paso === 0
      ? edicion
        ? 'Corrige los datos del estudiante. Los cambios se guardan al final, en "Guardar cambios".'
        : 'Registra los datos del estudiante. El estudiante no tiene usuario: su cuenta la gestiona el responsable de matrícula.'
      : `${e.nombres} ${e.apellidoPaterno} ${e.apellidoMaterno ?? ''} · DNI ${e.numeroDocumento}`;

  return (
    <div className="flex flex-col gap-8">
      <p className="-mt-6 text-body-3 text-content-quartiary">{subtitulo}</p>
      <Stepper
        steps={PASOS.map((p) => ({ label: p.titulo, description: p.detalle }))}
        current={paso + 1}
      />

      <form
        onSubmit={(ev) => ev.preventDefault()}
        className="flex flex-col gap-6"
        noValidate
      >
        {paso === 0 && (
          <PasoEstudiante
            form={form}
            bloquearGrado={!!edicion?.matriculado}
            anioMatricula={anioMatricula}
            alSalirDelDocumento={alSalirDelDocumento}
          />
        )}
        {paso === 1 && <PasoFichaMedica form={form} />}
        {paso === 2 && (
          <PasoFamilia
            form={form}
            acreditacionActual={edicion?.acreditacion ?? null}
            alSalirDelCorreo={alSalirDelCorreo}
          />
        )}
        {paso === 3 && <PasoContactos form={form} />}
        {paso === 4 && <PasoResponsable form={form} />}
      </form>

      <div className="flex items-center justify-between gap-3">
        <Button variant="primary-light" onClick={onCancelar}>
          Cancelar
        </Button>
        <div className="flex gap-3">
          {paso > 0 && (
            <Button
              variant="primary-light"
              onClick={() => {
                setPaso((p) => p - 1);
                subir();
              }}
            >
              Atrás
            </Button>
          )}
          {paso < PASOS.length - 1 ? (
            <Button
              variant="secondary"
              onClick={siguiente}
              isLoading={verificando}
            >
              {SIGUIENTE[paso]}
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={registrar}
              isLoading={inscribir.isPending}
              // Se habilita al marcar "Verifiqué los datos…"; entonces sí muestra los errores.
              disabled={!verificado || inscribir.isPending}
            >
              {edicion ? 'Guardar cambios' : 'Registrar inscripción'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
