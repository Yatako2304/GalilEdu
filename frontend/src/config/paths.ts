// Todas las rutas de la app en un solo lugar (patrón bulletproof-react).
// `path` es el segmento relativo usado en el router; `getHref` la URL absoluta para navegar.

const route = <TBase extends string, TSegment extends string>(
  base: TBase,
  segment: TSegment,
) => ({
  path: segment,
  getHref: () => `${base}/${segment}` as const,
});

const roleRoot = <TBase extends string>(base: TBase) => ({
  path: base.replace('/app/', ''),
  getHref: () => base,
});

const ADMIN = '/app/admin';
const ADMINISTRATIVO = '/app/administrativo';
const COORDINADOR = '/app/coordinador';
const DOCENTE = '/app/docente';
const TUTOR = '/app/tutor';
const APODERADO = '/app/apoderado';
const ESTUDIANTE = '/app/estudiante';

export const paths = {
  home: {
    path: '/',
    getHref: () => '/',
  },

  auth: {
    login: {
      path: '/auth/login',
      getHref: (redirectTo?: string | null | undefined) =>
        `/auth/login${redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ''}`,
    },
    recuperarContrasena: {
      path: '/auth/recuperar-contrasena',
      getHref: () => '/auth/recuperar-contrasena',
    },
  },

  app: {
    root: {
      path: '/app',
      getHref: () => '/app',
    },

    // HU-5 · Figma > 🌟 Autenticación > Cambiar contraseña (pantalla completa, sin el menú lateral).
    cambiarContrasena: {
      path: '/app/cambiar-contrasena',
      getHref: () => '/app/cambiar-contrasena',
    },

    // «Mis datos»: cualquier usuario edita sus propios datos personales (no está en Figma). Se abre desde
    // la tarjeta de usuario (antes abría «Cambiar contraseña» directamente). Cuelga del rol activo
    // (/app/docente/mis-datos…) para que el menú lateral siga mostrando ese rol: roleRoutes la agrega a
    // cada rol.
    misDatos: {
      path: 'mis-datos',
      getHref: (inicioDelRol: string) => `${inicioDelRol}/mis-datos`,
    },

    // Figma: 🌟 Administrador (sidebar: Inicio · Usuarios). Calificaciones: reporte institucional (HU-64), sin frame.
    // «Configuración de acceso» (HU-2) no está en Figma.
    admin: {
      root: roleRoot(ADMIN),
      usuarios: route(ADMIN, 'usuarios'),
      configuracionAcceso: route(ADMIN, 'configuracion-acceso'),
      // HU-43: la misma pantalla de ambientes físicos del Personal administrativo.
      ambientes: route(ADMIN, 'ambientes'),
    },

    // Figma: 🌟 Personal Administrativo
    administrativo: {
      root: roleRoot(ADMINISTRATIVO),
      estudiantes: route(ADMINISTRATIVO, 'estudiantes'),
      nuevaInscripcion: {
        path: 'estudiantes/nueva',
        getHref: () => `${ADMINISTRATIVO}/estudiantes/nueva`,
      },
      editarEstudiante: {
        path: 'estudiantes/:estudianteId/editar',
        getHref: (id: string) => `${ADMINISTRATIVO}/estudiantes/${id}/editar`,
      },
      fichaEstudiante: {
        path: 'estudiantes/:estudianteId',
        getHref: (id: string) => `${ADMINISTRATIVO}/estudiantes/${id}`,
      },
      matricula: route(ADMINISTRATIVO, 'matricula'),
      // Periodos de matrícula (HU-23). El listado es la propia ruta `matricula`, sin `?matriculaId=`.
      periodoMatriculaNuevo: {
        path: 'matricula/periodos/nuevo',
        getHref: () => `${ADMINISTRATIVO}/matricula/periodos/nuevo`,
      },
      periodoMatricula: {
        path: 'matricula/periodos/:periodoId',
        getHref: (periodoId: string) =>
          `${ADMINISTRATIVO}/matricula/periodos/${periodoId}`,
      },
      periodoMatriculaEditar: {
        path: 'matricula/periodos/:periodoId/editar',
        getHref: (periodoId: string) =>
          `${ADMINISTRATIVO}/matricula/periodos/${periodoId}/editar`,
      },
      // A3 de Matrícula: maqueta navegable para acceder a las HU ya implementadas.
      matriculasDelPeriodo: {
        path: 'matricula/periodos/:periodoId/matriculas',
        getHref: (periodoId: string) =>
          `${ADMINISTRATIVO}/matricula/periodos/${periodoId}/matriculas`,
      },
      matriculaDetalle: {
        path: 'matricula/detalle/:matriculaId',
        getHref: (matriculaId: string) =>
          `${ADMINISTRATIVO}/matricula/detalle/${matriculaId}`,
      },
      pensiones: route(ADMINISTRATIVO, 'pensiones'),
      // P19 · Tarifario y calendario (HU-34). Con `anioEscolarId` abre ese año; sin él, el que se está preparando.
      tarifario: {
        path: 'pensiones/configuracion',
        /** `volver`: ruta interna a la que regresa el botón «Volver» (p. ej. el formulario de un periodo de matrícula). */
        getHref: (anioEscolarId?: string, volver?: string) => {
          const parametros = new URLSearchParams();
          if (anioEscolarId) parametros.set('anioEscolarId', anioEscolarId);
          if (volver) parametros.set('volver', volver);
          const consulta = parametros.toString();
          return `${ADMINISTRATIVO}/pensiones/configuracion${consulta ? `?${consulta}` : ''}`;
        },
      },
      compromisoPago: {
        path: 'pensiones/:estudianteId',
        getHref: (estudianteId: string) =>
          `${ADMINISTRATIVO}/pensiones/${estudianteId}`,
      },
      anioEscolar: route(ADMINISTRATIVO, 'anio-escolar'),
      anioEscolarDetalle: {
        path: 'anio-escolar/:anioId',
        getHref: (anioId: string) => `${ADMINISTRATIVO}/anio-escolar/${anioId}`,
      },
      competencias: route(ADMINISTRATIVO, 'competencias'),
      ambientes: route(ADMINISTRATIVO, 'ambientes'),
      // HU-64: reporte institucional de notas.
      calificaciones: route(ADMINISTRATIVO, 'calificaciones'),
    },

    // Figma: 🌟 Coordinador
    coordinador: {
      root: roleRoot(COORDINADOR),
      horarios: route(COORDINADOR, 'horarios'),
      calificaciones: route(COORDINADOR, 'calificaciones'),
      planEvaluacion: route(COORDINADOR, 'plan-evaluacion'),
      // HU-52 a HU-55: las mismas pantallas que el Personal administrativo ve como pestañas de "Competencias".
      planCurricular: route(COORDINADOR, 'plan-curricular'),
      escalaCalificacion: route(COORDINADOR, 'escala-calificacion'),
      ambientes: route(COORDINADOR, 'ambientes'),
    },

    // Figma: 🌟 Docente
    docente: {
      root: roleRoot(DOCENTE),
      horario: route(DOCENTE, 'horario'),
      calificaciones: route(DOCENTE, 'calificaciones'),
      asistencia: route(DOCENTE, 'asistencia'),
    },

    // Figma: 🌟 Tutor
    tutor: {
      root: roleRoot(TUTOR),
      horario: route(TUTOR, 'horario'),
      calificaciones: route(TUTOR, 'calificaciones'),
      asistencia: route(TUTOR, 'asistencia'),
      // HU-70: nota de conducta de cada estudiante por periodo.
      conducta: route(TUTOR, 'conducta'),
      // HU-68: reporte de inasistencias y tardanzas (botón "Reporte mensual" de AS-01).
      asistenciaReporte: route(TUTOR, 'asistencia/reporte'),
    },

    // Figma: 🌟 Apoderado
    apoderado: {
      root: roleRoot(APODERADO),
      datosAlumno: route(APODERADO, 'datos-alumno'),
      // «Datos de la Familia» (solo vista). Es el ítem «Familia» del menú lateral.
      familia: route(APODERADO, 'familia'),
      horarios: route(APODERADO, 'horarios'),
      calificaciones: route(APODERADO, 'calificaciones'),
      matricula: route(APODERADO, 'matricula'),
      pensiones: route(APODERADO, 'pensiones'),
      // HU-41: regreso desde la pasarela y página de pago simulada.
      resultadoPago: route(APODERADO, 'pensiones/pago'),
      pasarelaSimulada: route(APODERADO, 'pensiones/pasarela-simulada'),
    },

    // Figma: 🌟 Estudiante
    estudiante: {
      root: roleRoot(ESTUDIANTE),
      datosAlumno: route(ESTUDIANTE, 'datos-alumno'),
      horarios: route(ESTUDIANTE, 'horarios'),
      calificaciones: route(ESTUDIANTE, 'calificaciones'),
    },
  },
} as const;
