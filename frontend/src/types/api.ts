// Tipos de los contratos con el backend.
// Lo ideal es que estos tipos se generen (o se mantengan sincronizados) con el backend.
// Cuando el back defina un DTO, actualízalo aquí y TypeScript te marcará qué romper.

import { ROLES } from '@/config/roles';

export type BaseEntity = {
  id: string;
  createdAt: number;
};

export type Entity<T> = {
  [K in keyof T]: T[K];
} & BaseEntity;

export type Meta = {
  page: number;
  total: number;
  totalPages: number;
};

// ---------- Auth / Usuarios ----------

export type User = Entity<{
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: ROLES[];
}>;

export type AuthResponse = {
  jwt: string;
  user: User;
};

// Respuesta paginada del backend (compartido/web/Pagina.java). page empieza en 1.
export type Pagina<T> = {
  data: T[];
  meta: { page: number; size: number; total: number; totalPages: number };
};

// ---------- Personas (backend: personas/aplicacion/DatosPersona.java) ----------

export type TipoDocumento = 'DNI' | 'CARNET_EXTRANJERIA';
export type Sexo = 'MASCULINO' | 'FEMENINO';

export type DatosPersona = {
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
  nombres: string;
  fechaNacimiento?: string | null; // yyyy-mm-dd
  nacionalidad?: string | null;
  lugarNacimiento?: string | null;
  sexo?: Sexo | null;
  estadoCivil?: string | null;
  gradoInstruccion?: string | null;
  celular?: string | null;
  correo?: string | null;
  telefonoCasa?: string | null;
  profesion?: string | null;
  centroTrabajo?: string | null;
  cargo?: string | null;
  distrito?: string | null;
  direccion?: string | null;
  esExalumno?: boolean | null;
};

// ---------- Apoderado › «Datos de la Familia» · backend: usuarios/aplicacion/Dtos.java ----------

/** Padre, madre o apoderado. Sin `persona` si «no registra» (trae `motivoNoRegistra`). */
export type IntegranteFamiliar = {
  persona: DatosPersona | null;
  fallecido: boolean;
  motivoNoRegistra: string | null;
  relacion: string | null;
  /** Quien consulta (sus datos se editan en «Mis datos»). */
  esUsted: boolean;
};

export type EstudianteFamilia = {
  id: string;
  nombreCompleto: string;
  grado: string;
  anioAcademico: number;
  estado: EstadoEstudiante;
};

export type ContactoFamilia = {
  nombreCompleto: string;
  parentesco: string;
  celular: string | null;
  telefonoFijo: string | null;
};

/** Hermanos con el mismo padre, madre y apoderado. `nombre`: apellidos («Paredes Rojas»). */
export type FamiliaApoderado = {
  nombre: string;
  estudiantes: EstudianteFamilia[];
  padre: IntegranteFamiliar | null;
  madre: IntegranteFamiliar | null;
  apoderado: IntegranteFamiliar | null;
  contactosEmergencia: ContactoFamilia[];
};

// ---------- Usuarios (HU-6, HU-9, HU-12) · backend: usuarios/aplicacion/Dtos.java ----------

export type EstadoUsuario = 'ACTIVO' | 'INACTIVO';

export type UsuarioResumen = {
  id: string;
  username: string;
  nombre: string;
  nombreCompleto: string;
  correo: string | null;
  roles: ROLES[];
  estado: EstadoUsuario;
  ultimoAcceso: string | null;
};

export type UsuarioDetalle = {
  id: string;
  username: string;
  estado: EstadoUsuario;
  creadoEn: string;
  ultimoAcceso: string | null;
  roles: ROLES[];
  personaId: string;
  persona: DatosPersona;
  /** Solo si tiene el rol Apoderado; si no, viene vacío. */
  estudiantesACargo?: EstudianteACargo[];
  /** Solo si tiene el rol Tutor: secciones activas del año escolar en curso (estado ACTIVO). */
  tutorDe?: SeccionTutoria[];
};

/** Estudiante del que la persona es padre, madre o apoderado, con los datos del vínculo de su inscripción. */
export type EstudianteACargo = {
  estudianteId: string;
  nombreCompleto: string;
  documento: string;
  grado: string;
  anioAcademico: number;
  estado: EstadoEstudiante;
  parentesco: Parentesco;
  /** Solo si el parentesco es APODERADO ("Tío(a)", "Otro: …"). */
  relacion: string | null;
  viveConEstudiante: boolean;
  tienePatriaPotestad: boolean;
  esResponsable: boolean;
  /** Documento que acredita al apoderado (carta poder…), si se adjuntó. */
  acreditacion: DocumentoAdjunto | null;
};

export type SeccionTutoria = {
  seccionId: string;
  /** Ej.: "3.° de primaria A". */
  seccion: string;
  cargo: 'TUTOR' | 'COTUTOR';
};

export type SolicitudUsuario = {
  persona: DatosPersona;
  roles: ROLES[];
};

export type UsuarioCreado = {
  id: string;
  username: string;
  correo: string;
  estado: EstadoUsuario;
};

export type RolCatalogo = { codigo: ROLES; nombre: string };

// Carga masiva (HU-8). La fila es la de Excel (el encabezado es la fila 1).
export type ErrorFila = { fila: number; mensaje: string };

export type ResultadoCargaMasiva = {
  nombreArchivo: string;
  total: number;
  validos: number;
  /** 0 en la validación (paso 2); usuarios creados en la carga (paso 3). */
  creados: number;
  errores: ErrorFila[];
};

export type ResumenUsuarios = {
  total: number;
  activos: number;
  inactivos: number;
  ultimoAcceso: { nombre: string; fecha: string } | null;
  porRol: {
    rol: ROLES;
    nombre: string;
    cantidad: number;
    usuarios: string[];
  }[];
  cuentasInactivas: UsuarioResumen[];
};

// ---------- Estudiantes (HU-7) · backend: estudiantes/aplicacion/DtosEstudiantes.java ----------

/** Situación del estudiante: inscrito, matriculado en su año académico o retirado. */
export type EstadoEstudiante = 'INSCRITO' | 'MATRICULADO' | 'RETIRADO';
export type Nivel = 'PRIMARIA' | 'SECUNDARIA';
export type ModoSalida = 'PERSONA_AUTORIZADA' | 'SOLO' | 'MOVILIDAD';
export type Parentesco = 'PADRE' | 'MADRE' | 'APODERADO';

export type EstudianteResumen = {
  id: string;
  nombreCompleto: string;
  documento: string;
  grado: string;
  anioAcademico: number;
  estado: EstadoEstudiante;
  responsable: string;
};

export type DatosEstudiante = {
  persona: DatosPersona | null;
  paisNacimiento?: string | null;
  departamentoNacimiento?: string | null;
  provinciaNacimiento?: string | null;
  distritoNacimiento?: string | null;
  referenciaDomicilio?: string | null;
  tieneInternet?: boolean | null;
  lenguaMaterna?: string | null;
  segundaLengua?: string | null;
  autoidentificacionEtnica?: string | null;
  tieneDiscapacidad?: boolean | null;
  discapacidadDetalle?: string | null;
  colegioProcedencia?: string | null;
  gestionProcedencia?: string | null;
  anioAcademico: number;
  /** Código del catálogo de grados: PRI-1…PRI-6, SEC-1…SEC-5. */
  gradoCodigo: string;
  formaIngreso?: string | null;
};

export type DatosFichaMedica = {
  tipoSangre?: string | null;
  pesoKg?: number | null;
  estaturaM?: number | null;
  tipoSeguro?: string | null;
  tieneAlergias?: boolean | null;
  alergiasAlimentarias?: string | null;
  alergiasMedicamentosas?: string | null;
  fiebreMaxima?: string | null;
  haConvulsionado?: boolean | null;
  tieneEnfermedad?: boolean | null;
  enfermedadDetalle?: string | null;
  tomaMedicamento?: boolean | null;
  medicamentoDetalle?: string | null;
  observaciones?: string | null;
};

export type DatosFamiliar = {
  noRegistra?: boolean;
  motivo?: string | null;
  observacion?: string | null;
  personaId?: string | null;
  persona?: DatosPersona | null;
  viveConEstudiante?: boolean;
  tienePatriaPotestad?: boolean;
  relacion?: string | null;
  /** Padre o madre fallecido: se registra con sus datos, pero no tiene cuenta. */
  fallecido?: boolean;
};

export type DatosContacto = {
  nombreCompleto: string;
  parentesco: string;
  telefonoFijo?: string | null;
  celular?: string | null;
};

export type DatosAutorizado = { nombreCompleto: string; relacion: string };

export type SolicitudInscripcion = {
  estudiante: DatosEstudiante;
  fichaMedica: DatosFichaMedica;
  padre: DatosFamiliar;
  madre: DatosFamiliar;
  apoderado: DatosFamiliar | null;
  contactos: DatosContacto[];
  modoSalida: ModoSalida | null;
  autorizados: DatosAutorizado[];
  responsable: Parentesco;
  correoResponsable?: string | null;
  celularResponsable?: string | null;
};

/** GET /estudiantes/{id}/edicion: la inscripción con la forma de SolicitudInscripcion, para "Editar". */
export type EdicionEstudiante = {
  id: string;
  datos: SolicitudInscripcion;
  /** Matriculado (ya pagó): no se pueden cambiar grado ni año académico. */
  matriculado: boolean;
  /** Familiares que ya tienen usuario. */
  conCuenta: Parentesco[];
  /** Documento del apoderado ya adjuntado, si hay. */
  acreditacion: DocumentoAdjunto | null;
};

export type InscripcionRegistrada = {
  id: string;
  estudiante: string;
  responsable: string;
  usuarioResponsable: string;
  cuentaNueva: boolean;
  /** Cuenta de cada padre, madre o apoderado presente (todos tienen cuenta, no solo el responsable). */
  cuentas: CuentaFamiliar[];
};

export type CuentaFamiliar = {
  parentesco: Parentesco;
  nombre: string;
  usuario: string;
  correo: string | null;
  /** Se acaba de crear: sus credenciales se enviaron a su correo. */
  nueva: boolean;
};

export type DocumentoAdjunto = {
  tipo: string;
  nombreArchivo: string;
  subidoEn: string;
};

/** Qué pasa si se inscribe un estudiante con ese documento (GET /estudiantes/documentos). */
export type DisponibilidadDocumento =
  | 'LIBRE'
  | 'REUTILIZABLE'
  | 'ESTUDIANTE_ACTIVO'
  | 'ESTUDIANTE_RETIRADO'
  | 'OTRA_PERSONA';

export type VerificacionDocumento = {
  estado: DisponibilidadDocumento;
  permitido: boolean;
  mensaje: string | null;
};

export type PersonaEncontrada = {
  personaId: string;
  persona: DatosPersona;
  tieneCuenta: boolean;
  /** Su cuenta de usuario está eliminada: en "Nuevo usuario" se puede volver a registrar. */
  cuentaEliminada: boolean;
  estudiantesACargo: string[];
  fallecido: boolean;
};

export type FichaEstudiante = {
  id: string;
  estado: EstadoEstudiante;
  grado: string;
  anioAcademico: number;
  persona: DatosPersona;
  datos: DatosEstudiante;
  fichaMedica: DatosFichaMedica | null;
  familia: {
    personaId: string | null;
    parentesco: Parentesco;
    nombreCompleto: string | null;
    documento: string | null;
    celular: string | null;
    relacion: string | null;
    viveConEstudiante: boolean;
    esResponsable: boolean;
    motivoNoRegistra: string | null;
    /** Documento que acredita al apoderado (carta poder…), si se adjuntó. */
    acreditacion: DocumentoAdjunto | null;
    fallecido: boolean;
  }[];
  contactos: DatosContacto[];
  modoSalida: ModoSalida | null;
  autorizados: DatosAutorizado[];
  hermanos: EstudianteResumen[];
};

// ---------- Horarios (HU-44 a HU-51) ----------

export type DiaSemana = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES';

export type BloqueHorario = {
  id: string;
  nombre: string; // "Bloque 1", "Recreo 1"
  tipo: 'CLASE' | 'RECREO';
  horaInicio: string; // "08:00"
  horaFin: string; // "08:45"
  orden: number;
};

export type CursoSesion = {
  curso: string;
  docente: string;
  aula: string;
  seccion?: string;
};

export type SesionClase = {
  dia: DiaSemana;
  bloqueId: string;
  tipo: 'ASIGNADO' | 'SUBGRUPOS' | 'SIN_ASIGNAR';
  cursos: CursoSesion[];
};

export type HorarioSeccion = {
  anioAcademico: number;
  seccion: {
    id: string;
    grado: number;
    letra: string;
    tutor: string;
    // Figma HU-50/51 los muestra; el contrato del backend aún no existe (Horarios, iteración 2).
    nivel?: 'PRIMARIA' | 'SECUNDARIA';
    tutorCelular?: string;
    tutorCorreo?: string;
  };
  estudiante?: {
    id: string;
    nombreCompleto: string;
  };
  bloques: BloqueHorario[];
  sesiones: SesionClase[];
};

// ---------- Catálogo académico · Plan curricular (HU-52, HU-53, HU-54) ----------
// Iguales a backend/.../academico/aplicacion/DtosAcademico.java

export type EstadoArea = 'ACTIVA' | 'INACTIVA';
export type EstadoCurso = 'ACTIVO' | 'INACTIVO';

export type ResumenPlanCurricular = {
  areasActivas: number;
  areasRegistradas: number;
  competenciasActivas: number;
  competenciasRegistradas: number;
  cursosActivos: number;
  cursosRegistrados: number;
  anioActivo: number | null;
};

export type AreaResumen = {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: EstadoArea;
  competencias: number;
  cursos: number;
};

export type CompetenciaResumen = {
  id: string;
  areaId: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  estado: EstadoArea;
};

export type CursoResumen = {
  id: string;
  areaId: string;
  nombre: string;
  estado: EstadoCurso;
  /** Códigos del catálogo de grados en orden: PRI-1…PRI-6, SEC-1…SEC-5. */
  grados: string[];
};

export type AreaDetalle = {
  id: string;
  nombre: string;
  descripcion: string | null;
  estado: EstadoArea;
  competencias: CompetenciaResumen[];
  cursos: CursoResumen[];
};

export type SolicitudArea = { nombre: string; descripcion: string | null };
export type SolicitudCompetencia = {
  nombre: string;
  descripcion: string | null;
};
export type SolicitudCurso = { nombre: string; grados: string[] };

// ---------- Catálogo académico · Escala de calificación (HU-55) ----------

export type NivelLogro = 'AD' | 'A' | 'B' | 'C';
/** Se calcula con la fecha de vigencia: una versión con fecha futura queda programada. */
export type EstadoVersion = 'PROGRAMADA' | 'VIGENTE' | 'ANTERIOR';

export type RangoNivelDetalle = {
  nivel: NivelLogro;
  significado: string;
  notaDesde: number;
  notaHasta: number;
};

export type TablaConversionDetalle = {
  id: string;
  /** "2025-03-01" */
  vigenteDesde: string;
  estado: EstadoVersion;
  /** De mayor a menor: AD, A, B, C. */
  niveles: RangoNivelDetalle[];
};

export type SolicitudTablaConversion = {
  vigenteDesde: string;
  niveles: { nivel: NivelLogro; notaDesde: number; notaHasta: number }[];
};

// ---------- Catálogo académico · Plan de evaluación (HU-56) ----------

export type Escala = 'VIGESIMAL' | 'CUALITATIVA';
export type ReglaNota =
  | 'PROMEDIO_SIMPLE'
  | 'PROMEDIO_PONDERADO'
  | 'NIVEL_MAS_FRECUENTE'
  | 'ULTIMO_NIVEL';
export type Consolidacion = 'PROMEDIO_PERIODOS' | 'ULTIMO_PERIODO';
export type EstadoAnioEscolar = 'PLANIFICADO' | 'ACTIVO' | 'CERRADO';

export type AnioEscolarOpcion = {
  id: string;
  anio: number;
  estado: EstadoAnioEscolar;
  /** yyyy-mm-dd: para elegir el año por defecto cuando no hay uno ACTIVO. */
  fechaInicio: string;
  fechaFin: string;
};

/** `codigo` es el usuario (U20260004) y `documento`, su número de documento: el buscador también los lee. */
export type DocenteOpcion = {
  id: string;
  nombre: string;
  codigo: string;
  documento: string;
};

export type SeccionPlan = { id: string; nombre: string; tutor: string | null };

export type PlanCursoResumen = {
  id: string;
  cursoId: string;
  curso: string;
  area: string;
  horasSemanales: number;
  competencias: number;
  /** null = sin configurar; cuando tiene competencias usa la escala única del año. */
  escala: Escala | null;
  docentesAsignados: number;
};

export type PlanGrado = {
  anioEscolarId: string;
  anio: number;
  estadoAnio: EstadoAnioEscolar;
  gradoCodigo: string;
  grado: string;
  /** Bloques semanales de la estructura horaria; null si el año aún no la tiene. */
  bloquesDisponibles: number | null;
  horasAsignadas: number;
  competenciasEvaluadas: number;
  cursosConfigurados: number;
  docentesAsignados: number;
  docentesRequeridos: number;
  /** Regla del año escolar: solo con PROMEDIO_PONDERADO se usa el peso de cada curso en sus competencias. */
  reglaNota: ReglaNota;
  /** Competencias del grado cuyos pesos por curso no suman 100 %. */
  pesosIncompletos: number;
  secciones: SeccionPlan[];
  cursos: PlanCursoResumen[];
};

/** Un curso que evalúa la competencia en el grado, con cuánto aporta a su nota (null = sin definir). */
export type PesoCurso = {
  planCursoId: string;
  curso: string;
  pesoCurso: number | null;
};

/** Vista "Competencias del grado". completo = todos los cursos tienen peso y suman 100 %. */
export type PesosCompetencia = {
  competenciaId: string;
  competencia: string;
  area: string;
  total: number;
  completo: boolean;
  cursos: PesoCurso[];
};

export type SolicitudPesosCompetencia = {
  anioEscolarId: string;
  gradoCodigo: string;
  pesos: { planCursoId: string; pesoCurso: number }[];
};

export type CompetenciaPlan = {
  competenciaId: string;
  nombre: string;
  estado: EstadoArea;
  seleccionada: boolean;
};

export type PlanCursoDetalle = {
  id: string;
  cursoId: string;
  curso: string;
  area: string;
  anio: number;
  grado: string;
  horasSemanales: number;
  actualizadoEn: string;
  competencias: CompetenciaPlan[];
};

export type CursoDisponible = {
  id: string;
  nombre: string;
  area: string;
  competencias: CompetenciaResumen[];
};

export type OrigenPlan = {
  anioEscolarId: string;
  anio: number;
  gradoCodigo: string;
  grado: string;
  cursos: number;
  horas: number;
  competencias: number;
};

export type SolicitudCompetenciaPlan = {
  competenciaId: string;
};

export type SolicitudPlanCurso = {
  anioEscolarId: string;
  gradoCodigo: string;
  cursoId: string;
  horasSemanales: number;
  competencias: SolicitudCompetenciaPlan[];
};

export type SolicitudConfigurarCurso = {
  horasSemanales: number;
  competencias: SolicitudCompetenciaPlan[];
};

export type DocenteSeccion = {
  seccionId: string;
  seccion: string;
  tutor: string | null;
  docenteId: string | null;
};

export type SolicitudCopiaPlan = {
  anioEscolarId: string;
  gradoCodigo: string;
  origenAnioEscolarId: string;
  origenGradoCodigo: string;
};

// ---------- Catálogo académico · Ambientes físicos (HU-43) ----------
// Iguales a backend/.../academico/aplicacion/DtosAmbientes.java

export type TipoAmbiente = 'AULA_REGULAR' | 'ESPACIO_ESPECIAL';
export type EstadoAmbiente = 'ACTIVO' | 'INACTIVO';

/** Tarjetas de CI-26: solo cuentan los ambientes activos y no dependen de los filtros de la lista. */
export type ResumenAmbientes = {
  activos: number;
  total: number;
  aulasRegulares: number;
  espaciosEspeciales: number;
  aforoTotal: number;
};

/** El código lo genera el backend (A-001, E-001): es de solo lectura y la pantalla no lo muestra. */
export type AmbienteResumen = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoAmbiente;
  aforoMaximo: number;
  recursos: string[];
  estado: EstadoAmbiente;
};

/** Modal "Nuevo ambiente físico". Sin código: lo genera el backend. */
export type SolicitudAmbiente = {
  tipo: TipoAmbiente;
  nombre: string;
  aforoMaximo: number;
  recursos: string[];
};

/** Edición: el código y el tipo no cambian. */
export type SolicitudEdicionAmbiente = {
  nombre: string;
  aforoMaximo: number;
  recursos: string[];
};

// ---------- Matrícula · consulta del apoderado (HU-27 / HU-30) ----------
// Iguales a backend/.../matricula/aplicacion/DtosMatricula.java

export type EstadoMatricula =
  | 'SECCION_RESERVADA'
  | 'EN_VALIDACION'
  | 'PENDIENTE_PAGO'
  | 'MATRICULADO'
  | 'RETIRADO'
  | 'ANULADA';

export type HijoApoderado = {
  id: string;
  nombre: string;
  grado: string;
  estadoMatricula: EstadoMatricula | null;
};

export type PeriodoMatricula = {
  anio: number;
  inicio: string;
  cierre: string;
  estado: string;
  abierto: boolean;
};

export type MatriculaActual = {
  id: string;
  estado: EstadoMatricula;
  grado: string;
  seccion: string | null;
  codigo: string | null;
  documentosRequeridos: number;
  documentosEntregados: number;
  confirmadoEn: string | null;
  extemporanea: boolean;
  /** Sección oficial; solo existe cuando la matrícula está formalizada. */
  seccionAsignada: SeccionMatricula | null;
  /** Reserva de cupo durante el proceso; todavía no es la sección oficial. */
  seccionSeleccionada: SeccionMatricula | null;
};

export type ImpedimentoMatricula = {
  tipo: 'PERIODO' | 'INSCRIPCION' | 'DOCUMENTOS' | 'DEUDA';
  mensaje: string;
};

export type CuotaDeudaFamiliar = {
  estudianteId: string;
  estudiante: string;
  concepto: string;
  fechaVencimiento: string;
  monto: number;
};

/** HU-32 · Tarjeta "Datos del estudiante y apoderado". */
export type DatosEstudianteApoderado = {
  documento: string | null;
  /** Sección oficial; null hasta que la matrícula quede formalizada. */
  seccion: string | null;
  tutor: string | null;
  apoderado: string | null;
  contacto: string | null;
  contactoEmergencia: string | null;
  informacionMedica: string;
};

export type EstadoMatriculaApoderado = {
  estudiante: { id: string; nombre: string; grado: string };
  periodo: PeriodoMatricula;
  matricula: MatriculaActual | null;
  pasoActual: number;
  puedeContinuar: boolean;
  impedimentos: ImpedimentoMatricula[];
  deuda: { total: number; cuotas: CuotaDeudaFamiliar[] };
  /** HU-31: cuota de matrícula y si se puede pagar ya. Null mientras no exista. */
  pagoMatricula?: PagoMatricula | null;
  /** HU-32: información de la tarjeta del estudiante y su apoderado. */
  datos: DatosEstudianteApoderado;
  /** Cambios de sección de la matrícula confirmada (vacío antes), sin el nombre de quien los hizo. */
  cambiosSeccion?: CambioSeccionRegistrado[];
};

/** HU-31 · Igual a DtosMatricula.PagoMatricula. `motivo` explica por qué no se puede pagar. */
export type PagoMatricula = {
  cuotaId: string;
  concepto: string;
  monto: number;
  montoDescuento: number;
  fechaVencimiento: string;
  estado: EstadoCuota;
  fechaPago: string | null;
  responsable: string;
  puedePagar: boolean;
  motivo: string | null;
};

// ---------- Pagos y pensiones (HU-37) ----------
// Iguales a backend/.../pagos/aplicacion/DtosPagos.java

export type EstadoCompromiso = 'VIGENTE' | 'ANULADO';

export type EstadoCuota =
  'PENDIENTE' | 'EN_PROCESO' | 'PAGADA_PARCIAL' | 'PAGADA' | 'ANULADA';

export type CompromisoAnio = {
  id: string;
  anio: number;
  estado: EstadoCompromiso;
};

export type CuotaDetalle = {
  id: string;
  concepto: string;
  numero: number | null;
  nombre: string;
  fechaVencimiento: string;
  montoBase: number;
  montoDescuento: number;
  porcentajeDescuento: number | null;
  montoFinal: number;
  montoPagado: number;
  estado: EstadoCuota;
  vencida: boolean;
  fechaPago: string | null;
  diasAtraso: number;
  recargo: number;
};

export type ResumenCompromiso = {
  totalAnual: number;
  cuotasActivas: number;
  capitalPagado: number;
  pensionesPagadas: number;
  pensionesTotal: number;
  descuentoPorcentaje: number | null;
  descuentoNombre: string | null;
  pensionMensual: number;
  saldoPendiente: number;
  cuotasVencidas: number;
};

export type CompromisoDetalle = {
  id: string;
  anio: number;
  estado: EstadoCompromiso;
  estudiante: {
    id: string;
    nombre: string;
    numeroDocumento: string;
    apoderado: string | null;
    seccion: string | null;
  };
  resumen: ResumenCompromiso;
  cuotas: CuotaDetalle[];
};

// ---------- Pagos · Estado de cuenta (HU-37, P2) ----------

/** Fila de P2: cada estudiante activo. Sin compromiso, `compromisoId` y `estadoCompromiso` llegan null. */
export type AlumnoEstadoCuenta = {
  estudianteId: string;
  compromisoId: string | null;
  nombre: string;
  numeroDocumento: string;
  apoderado: string | null;
  seccion: string | null;
  antiguedad: number;
  estadoCompromiso: EstadoCompromiso | null;
  totalAnual: number;
  capitalPagado: number;
  deudaVencida: number;
  cuotasVencidas: number;
  /** Año del compromiso que se muestra; null si el alumno no tiene. */
  anioCompromiso: number | null;
  /** Retirado (inactivo): sale igual por si dejó deuda antes de retirarse. */
  retirado: boolean;
};

/** `anio` es null cuando cada alumno trae su compromiso más reciente (la vista por defecto). */
export type EstadoCuentaGeneral = {
  anio: number | null;
  comprometido: number;
  cobrado: number;
  porcentajeCobrado: number;
  deudaVencida: number;
  cuotasVencidas: number;
  alumnosConDeuda: number;
  alumnos: AlumnoEstadoCuenta[];
};

export type RetiroRegistrado = { cuotasAnuladas: number };

export type CuotaMatriculaDetalle = {
  cuotaId: string;
  compromisoId: string;
  estudianteId: string;
  anio: number;
  concepto: string;
  montoBase: number;
  montoDescuento: number;
  monto: number;
  montoPagado: number;
  fechaVencimiento: string;
  estado: EstadoCuota;
  fechaPago: string | null;
  responsable: string;
};

// ---------- Pagos · Morosidad, descuentos y apoderado (HU-35, HU-38, HU-39, HU-40) ----------

export type CuotaMorosa = {
  cuotaId: string;
  concepto: string;
  numero: number | null;
  fechaVencimiento: string;
  diasAtraso: number;
  capital: number;
  recargo: number;
  total: number;
};

export type MorosidadCompromiso = {
  compromisoId: string;
  fecha: string;
  anio: number;
  estudianteId: string;
  estudiante: string;
  diasGracia: number;
  recargoPorcentaje: number;
  topeRecargoPorcentaje: number;
  capital: number;
  recargo: number;
  total: number;
  cuotas: CuotaMorosa[];
};

export type PagoRealizado = {
  id: string;
  numeroConstancia: string;
  fechaPago: string;
  monto: number;
  capital: number;
  recargo: number;
  estado: string;
  cuotas: string[];
  /** "En línea" o, si se pagó en caja, el medio con su número de operación ("Transferencia · 00123456"). */
  medio: string;
};

/** Pago en caja (fila 29 del plan de pruebas): medio con el que el apoderado pagó en el colegio. */
export type MedioPagoCaja =
  'EFECTIVO' | 'TRANSFERENCIA' | 'DEPOSITO' | 'YAPE_PLIN' | 'TARJETA_POS';

export type SolicitudPagoCaja = {
  cuotaIds: string[];
  fechaPago: string;
  medioPago: MedioPagoCaja;
  numeroOperacion: string | null;
  observacion: string | null;
};

export type PagoCajaRegistrado = {
  pagoId: string;
  numeroConstancia: string;
  capital: number;
  recargo: number;
  total: number;
};

/** Cuotas extraordinarias (fila 31 del plan de pruebas): paseos, excursiones y otras actividades. */
export type SolicitudCuotaEspecial = {
  detalle: string;
  monto: number;
  fechaVencimiento: string;
  motivo: string;
};

export type SolicitudCuotaMasiva = SolicitudCuotaEspecial & {
  anio: number | null;
  estudianteIds: string[];
};

export type CuotaExtraordinariaCreada = {
  cuotaId: string;
  compromisoId: string;
  nombre: string;
  montoBase: number;
  montoDescuento: number;
  montoFinal: number;
  fechaVencimiento: string;
};

export type LoteCuotaCreado = {
  loteId: string;
  anio: number;
  cuotas: number;
  total: number;
};

export type DestinatarioCuota = {
  estudianteId: string;
  compromisoId: string;
  nombre: string;
  numeroDocumento: string;
  gradoCodigo: string | null;
  grado: string | null;
  seccionId: string | null;
  seccion: string | null;
};

export type DestinatariosCuota = {
  anio: number;
  alumnos: DestinatarioCuota[];
};

export type HijoConDeuda = {
  estudianteId: string;
  codigo: string;
  nombres: string;
  apellidos: string;
  grado: string | null;
  seccion: string | null;
  saldo: number;
  cuotasVencidas: number;
};

export type TipoDescuento = 'PORCENTAJE_UNICO' | 'POR_HERMANOS';
export type AplicacionDescuento = 'MANUAL' | 'AUTOMATICO';
export type EstadoDescuento = 'ACTIVO' | 'INACTIVO';

export type TramoDescuento = {
  hermanosDesde: number;
  hermanosHasta: number | null;
  porcentaje: number;
};

export type DescuentoVista = {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo: TipoDescuento;
  aplicacion: AplicacionDescuento;
  porcentaje: number | null;
  tramos: TramoDescuento[];
  conceptos: string[];
  condicion: string | null;
  estado: EstadoDescuento;
};

export type SolicitudDescuento = {
  nombre: string;
  descripcion?: string | null;
  tipo: TipoDescuento;
  aplicacion: AplicacionDescuento;
  porcentaje?: number | null;
  tramos?: TramoDescuento[];
  conceptos: string[];
  condicion?: string | null;
};

export type ConfiguracionDescuentos = { porcentajeMaximo: number };
export type SolicitudConfiguracionDescuentos = { porcentajeMaximo: number };

export type DescuentoAplicable = {
  id: string;
  nombre: string;
  tipo: TipoDescuento;
  aplicacion: AplicacionDescuento;
  porcentaje: number | null;
  conceptos: string[];
  condicion: string | null;
  aplicable: boolean;
  motivo: string | null;
  /** Solo para POR_HERMANOS; incluye al estudiante evaluado. */
  cantidadHermanosMatriculados: number | null;
  /** Hermano menor beneficiario; puede contener a ambos cuando son gemelos. */
  beneficiarios: BeneficiarioHermanos[];
};

export type BeneficiarioHermanos = {
  estudianteId: string;
  nombre: string;
};

export type DescuentoActual = {
  id: string;
  nombre: string;
  porcentaje: number;
};

export type DescuentosAplicables = {
  hermanosMatriculados: number;
  actual: DescuentoActual | null;
  descuentos: DescuentoAplicable[];
};

export type SolicitudAplicarDescuento = {
  descuentoId: string;
  motivo: string;
  vigenciaDesde?: string | null;
  vigenciaHasta?: string | null;
  hastaFinEscolaridad?: boolean | null;
  reemplazar: boolean;
};

export type SolicitudRevocarDescuento = { motivo: string };

export type EstadoDescuentoAplicado = 'ACTIVO' | 'REEMPLAZADO' | 'REVOCADO';

export type DescuentoAplicadoVista = {
  id: string;
  descuentoId: string;
  nombre: string;
  porcentaje: number;
  vigenciaDesde: string;
  vigenciaHasta: string | null;
  hastaFinEscolaridad: boolean;
  motivo: string;
  estado: EstadoDescuentoAplicado;
  aplicadoPor: string | null;
  aplicadoEn: string;
  motivoRevocacion: string | null;
  revocadoEn: string | null;
};

export type DescuentoDelCompromiso = {
  activo: DescuentoAplicadoVista | null;
  cuotasConDescuento: number;
  historial: DescuentoAplicadoVista[];
};

export type ResultadoDescuento = {
  descuento: DescuentoAplicadoVista;
  cuotasRecalculadas: number;
};

// ---------- Configuración · Año escolar (HU-74) ----------
// Backend: configuracion/aplicacion/DtosConfiguracion.java. Las fechas llegan como yyyy-mm-dd.

export type Regimen = 'BIMESTRAL' | 'TRIMESTRAL';
export type EstadoPeriodo = 'PLANIFICADO' | 'EN_CURSO' | 'CERRADO';

export type SolicitudAnioEscolar = {
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  regimen: Regimen;
  escalaEvaluacion: Escala;
  reglaNota: ReglaNota;
  consolidacionPeriodos: Consolidacion;
};

export type SolicitudParametrosEvaluacion = {
  escalaEvaluacion: Escala;
  reglaNota: ReglaNota;
  consolidacionPeriodos: Consolidacion;
};

export type ParametrosEvaluacion = SolicitudParametrosEvaluacion & {
  editable: boolean;
  motivoNoEditable: string | null;
};

export type SolicitudEdicionAnio = {
  fechaInicio: string;
  fechaFin: string;
};

export type SolicitudRegimen = { regimen: Regimen };

export type SolicitudPeriodo = {
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaLimiteNotas: string;
};

/** Fila del listado CI-01. */
export type AnioEscolarResumen = {
  id: string;
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  regimen: Regimen;
  cantidadPeriodos: number;
  seccionesActivas: number;
  estructurasHorarias: number;
  estado: EstadoAnioEscolar;
};

/** Fila de la tabla de periodos. `estado` se calcula en el backend con las fechas y el estado del año. */
export type PeriodoDetalle = {
  id: string;
  numero: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaLimiteNotas: string;
  duracionSemanas: number;
  estado: EstadoPeriodo;
  registroNotasAbierto: boolean;
};

export type AnioEscolarDetalle = {
  id: string;
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  regimen: Regimen;
  estado: EstadoAnioEscolar;
  parametrosEvaluacion: ParametrosEvaluacion;
  cantidadSecciones: number;
  cantidadEstructuras: number;
  periodos: PeriodoDetalle[];
};

export type PeriodoEnCurso = {
  id: string;
  numero: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaLimiteNotas: string;
  diasParaLimiteNotas: number;
};

export type PeriodoNotasAbiertas = {
  id: string;
  numero: number;
  nombre: string;
  fechaFin: string;
  fechaLimiteNotas: string;
  diasParaLimiteNotas: number;
};

export type ProximoPeriodo = {
  id: string;
  numero: number;
  nombre: string;
  fechaInicio: string;
};

/** Tarjeta "Año escolar en curso" de CI-01. Los tres periodos pueden ser null. */
export type AnioEscolarActual = {
  id: string;
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  regimen: Regimen;
  periodoEnCurso: PeriodoEnCurso | null;
  periodoNotasAbiertas: PeriodoNotasAbiertas | null;
  proximoPeriodo: ProximoPeriodo | null;
  seccionesActivas: number;
  alumnosMatriculados: number;
  estructurasHorarias: number;
  codigosEstructuras: string[];
  avance: number;
};

export type CodigoRequisito =
  | 'PERIODOS'
  | 'SECCIONES'
  | 'ESTRUCTURA_HORARIA'
  | 'TUTORES'
  | 'PLAN_EVALUACION';

export type Requisito = {
  codigo: CodigoRequisito;
  texto: string;
  cumplido: boolean;
  detalle: string;
};

/** Tarjeta "Antes de activar el año" de CI-06. */
export type RequisitosAnio = {
  puedeActivar: boolean;
  obligatorios: Requisito[];
  recomendados: Requisito[];
};

// ---------- Configuración · Secciones por grado y tutores (HU-75) ----------
// Backend: configuracion/aplicacion/DtosSecciones.java.

export type EstadoSeccion = 'ACTIVA' | 'INACTIVA';

/** Modal "Nueva sección": el año va en la ruta. El nombre se guarda en mayúsculas. */
export type SolicitudSeccion = {
  gradoCodigo: string;
  nombre: string;
  capacidadMaxima: number;
};

/** Cambiar la capacidad de una sección (de 1 a 45). */
export type SolicitudCapacidad = { capacidadMaxima: number };

/** Modal "Asignar tutor": el tutor es obligatorio y el cotutor opcional (null lo quita). */
export type SolicitudTutores = { tutorId: string; cotutorId: string | null };

/** Fila de CI-09. `tutor` y `cotutor` son los nombres; son null si la sección no los tiene. */
export type SeccionResumen = {
  id: string;
  gradoCodigo: string;
  nombre: string;
  capacidadMaxima: number;
  alumnosOcupanVacante: number;
  tutorId: string | null;
  tutor: string | null;
  cotutorId: string | null;
  cotutor: string | null;
  estado: EstadoSeccion;
};

/** Un grupo de CI-09: el grado, cuántas secciones activas tiene y sus secciones (vacío si no tiene). */
export type GradoConSecciones = {
  codigo: string;
  nombre: string;
  nivel: Nivel;
  numero: number;
  cantidadSeccionesActivas: number;
  secciones: SeccionResumen[];
};

/** Docente que puede ser tutor o cotutor; `esTutorEsteAnio` marca a quien ya es tutor de una sección activa del año. */
export type DocenteElegible = {
  id: string;
  nombre: string;
  esTutorEsteAnio: boolean;
  codigo: string;
  documento: string;
  /** De qué sección ya es tutor este año ("3.° A de secundaria"); null si no lo es. */
  tutorDe: string | null;
};

// ---------- Configuración · Periodo de matrícula (HU-23) ----------
// Backend: configuracion/aplicacion/DtosPeriodoMatricula.java. Las fechas llegan como yyyy-mm-dd, las horas como
// HH:mm:ss y `inicio`/`cierre` del listado como instantes UTC (ISO). `PeriodoMatricula` es el de P4 (apoderado).

/** Lo calcula el backend con su reloj: PROGRAMADO, ABIERTO o CERRADO. */
export type EstadoVisiblePeriodoMatricula =
  'PROGRAMADO' | 'ABIERTO' | 'CERRADO';

/** Fila del listado de la pantalla 13. `vigente`: es el periodo que devuelve /vigente. */
export type FilaPeriodoMatricula = {
  id: string;
  nombre: string;
  anioEscolarId: string;
  anio: number;
  inicio: string;
  cierre: string;
  matriculas: number;
  estado: EstadoVisiblePeriodoMatricula;
  vigente: boolean;
};

/** Tarjeta "Vigente": el periodo ABIERTO ahora o, si no hay, el próximo PROGRAMADO. */
export type PeriodoMatriculaVigente = {
  id: string;
  anioEscolarId: string;
  anio: number;
  nombre: string;
  inicio: string;
  cierre: string;
  estado: EstadoVisiblePeriodoMatricula;
  bloquearPorMorosidad: boolean;
  permitirExtemporanea: boolean;
  vacantesTotales: number;
  matriculasRegistradas: number;
};

/** Años PLANIFICADO o ACTIVO que aún no tienen periodo de matrícula. */
export type AnioDisponibleMatricula = {
  id: string;
  anio: number;
  estado: EstadoAnioEscolar;
};

/** Fila de "Vacantes por grado y sección". `tutor` es null si la sección no lo tiene. */
export type SeccionVacante = {
  seccionId: string;
  etiqueta: string;
  gradoCodigo: string;
  gradoNombre: string;
  tutor: string | null;
  capacidad: number;
  alumnosOcupanVacante: number;
};

export type DocumentoRequeridoVista = {
  id: string;
  nombre: string;
  descripcion: string | null;
  orden: number;
  tienePlantilla: boolean;
  plantillaNombreArchivo: string | null;
  tieneEntregas: boolean;
};

/**
 * El formulario de la pantalla 13: vacío (GET /nuevo), para editar o en solo lectura (GET /{id}). `id`, `estado`,
 * las fechas, las horas y `diasDelPeriodo` son null mientras el periodo no existe. `montoMatricula` es null si
 * `tarifarioConfirmado` es false.
 */
export type FormularioPeriodoMatricula = {
  id: string | null;
  anioEscolarId: string;
  anio: number;
  titulo: string;
  estado: EstadoVisiblePeriodoMatricula | null;
  editable: boolean;
  eliminable: boolean;
  fechaInicio: string | null;
  horaInicio: string | null;
  fechaCierre: string | null;
  horaCierre: string | null;
  diasDelPeriodo: number | null;
  montoMatricula: number | null;
  tarifarioConfirmado: boolean;
  vacantesTotales: number;
  matriculasRegistradas: number;
  cantidadSecciones: number;
  resumenSecciones: string;
  bloquearPorMorosidad: boolean;
  permitirExtemporanea: boolean;
  secciones: SeccionVacante[];
  documentos: DocumentoRequeridoVista[];
};

export type VacanteSolicitud = { seccionId: string; capacidad: number };

/** `id` va solo en un documento que ya existe (al editar); uno nuevo no lo lleva. */
export type DocumentoSolicitud = {
  id?: string | null;
  nombre: string;
  descripcion?: string | null;
};

/** "Guardar configuración" (POST) y editar (PUT). Fechas y horas son de Lima: "2026-12-01" y "10:00". */
export type SolicitudPeriodoMatricula = {
  /** Solo al crear: un periodo no cambia de año. */
  anioEscolarId?: string | null;
  fechaInicio: string;
  horaInicio: string;
  fechaCierre: string;
  horaCierre: string;
  vacantes: VacanteSolicitud[];
  documentos: DocumentoSolicitud[];
};

// ---------- Configuración · Tarifario y calendario (HU-34) ----------
// Backend: configuracion/aplicacion/DtosConfiguracion.java (`TarifarioVista`, `SolicitudTarifario`). Los montos y los
// porcentajes llegan como número; las fechas, como yyyy-mm-dd.

/** EN_CONFIGURACION: el año aún no tiene tarifario confirmado (o es una propuesta); CONFIRMADO: Pagos ya lo puede usar. */
export type EstadoTarifario = 'EN_CONFIGURACION' | 'CONFIRMADO';

/** Tabla "Conceptos y montos". Los montos son null en una propuesta sin tarifario del año anterior. */
export type ConceptosTarifario = {
  montoCuotaIngreso: number | null;
  montoMatricula: number | null;
  vencimientoMatricula: string;
  montoPension: number | null;
  cantidadCuotas: number;
};

/** "Política de morosidad". */
export type MorosidadTarifario = {
  diasGracia: number | null;
  recargoPorcentaje: number | null;
  topeRecargoPorcentaje: number | null;
};

export type CuotaTarifarioVista = {
  numero: number;
  nombre: string;
  fechaVencimiento: string;
  monto: number | null;
};

/** "Calendario de cuotas"; `totalPensiones` es null mientras no hay monto de pensión. */
export type CalendarioTarifario = {
  cuotas: CuotaTarifarioVista[];
  totalPensiones: number | null;
};

/**
 * P19 de un año. Con `existe = false` es una propuesta que el backend no guardó (valores del año anterior o vacíos y
 * el calendario generado con las fechas del año). `soloLectura` (año CERRADO, o tarifario CONFIRMADO con compromisos
 * de pago) y su `motivoSoloLectura` los calcula el backend. `calendarioDesactualizado`: las fechas del año cambiaron
 * después de confirmar y el calendario guardado ya no coincide con ellas.
 */
export type TarifarioVista = {
  anioEscolarId: string;
  anio: number;
  existe: boolean;
  estado: EstadoTarifario;
  soloLectura: boolean;
  motivoSoloLectura: string | null;
  calendarioDesactualizado: boolean;
  conceptos: ConceptosTarifario;
  morosidad: MorosidadTarifario;
  calendario: CalendarioTarifario;
};

/** "Confirmar tarifario". La cuota de ingreso es opcional; el calendario y el vencimiento los genera el backend. */
export type SolicitudTarifario = {
  montoCuotaIngreso: number | null;
  montoMatricula: number;
  montoPension: number;
  diasGracia: number;
  recargoPorcentaje: number;
  topeRecargoPorcentaje: number;
};

// ---------- Configuración · Estructura horaria (HU-44) ----------
// Backend: configuracion/aplicacion/DtosEstructurasHorarias.java. Las horas viajan como "HH:mm". Los días se guardan por
// su código de 3 letras (el `DiaSemana` de Horarios, más arriba, es otro: de LUNES a VIERNES).

/** Día lectivo de una estructura horaria: LUN a SAB. */
export type DiaLectivo = 'LUN' | 'MAR' | 'MIE' | 'JUE' | 'VIE' | 'SAB';

/** Un receso del formulario: después de qué bloque va y cuánto dura. */
export type SolicitudReceso = { despuesDeBloque: number; duracionMin: number };

/**
 * Cuerpo de crear ("Modal - Nueva estructura horaria"). El código no se envía: lo genera el backend (`EH-PRI-27`,
 * `EH-SEC-27-2`…). El nivel y `esPrincipal` no están en Figma pero la BD los exige.
 * La primera estructura de un nivel nace principal aunque `esPrincipal` sea false.
 */
export type SolicitudEstructuraHoraria = {
  descripcion: string | null;
  nivel: Nivel;
  esPrincipal: boolean;
  diasLectivos: DiaLectivo[];
  horaEntrada: string;
  bloquesPorDia: number;
  duracionBloqueMin: number;
  recesos: SolicitudReceso[];
};

/**
 * El mismo cuerpo de crear, pero con el formulario a medio llenar: la vista previa lo acepta así (lo que falta se toma
 * como 0 o vacío) y responde con la lista de errores en vez de un 400.
 */
export type SolicitudVistaPrevia = {
  descripcion: string | null;
  nivel: Nivel | null;
  esPrincipal: boolean | null;
  diasLectivos: DiaLectivo[];
  horaEntrada: string | null;
  bloquesPorDia: number | null;
  duracionBloqueMin: number | null;
  recesos: { despuesDeBloque: number | null; duracionMin: number | null }[];
};

/**
 * Cuerpo de editar: lo mismo que crear, sin `nivel` (no se cambia). `esPrincipal` es opcional: ausente conserva la
 * marca, true marca esta como principal y false sobre la principal da 409. Los recesos reemplazan a los anteriores.
 */
export type SolicitudEdicionEstructuraHoraria = {
  descripcion: string | null;
  esPrincipal?: boolean;
  diasLectivos: DiaLectivo[];
  horaEntrada: string;
  bloquesPorDia: number;
  duracionBloqueMin: number;
  recesos: SolicitudReceso[];
};

/** Un receso guardado. */
export type RecesoResumen = { despuesDeBloque: number; duracionMin: number };

/** Tarjeta de la lista de CI-12. `esPrincipal` marca la que se usa para su nivel. */
export type EstructuraHorariaResumen = {
  id: string;
  codigo: string;
  descripcion: string | null;
  nivel: Nivel;
  esPrincipal: boolean;
  diasLectivos: DiaLectivo[];
  horaEntrada: string;
  horaSalida: string;
  bloquesPorDia: number;
  duracionBloqueMin: number;
  recesos: RecesoResumen[];
  bloquesPorSemana: number;
};

/** La lista de CI-12. `anioModificable` es true solo con el año PLANIFICADO: si no, "+ Nueva", Editar y Eliminar. */
export type EstructurasHorariasDelAnio = {
  anioModificable: boolean;
  estructuras: EstructuraHorariaResumen[];
};

/** Una fila de la jornada: BLOQUE (con su número) o RECESO (sin número), con inicio, fin y duración. */
export type FilaJornadaResumen = {
  tipo: 'BLOQUE' | 'RECESO';
  numero: number | null;
  inicio: string;
  fin: string;
  duracionMin: number;
};

/** CI-12 · Jornada semanal: la tarjeta más la jornada de un día (igual cada día lectivo), calculada y no guardada. */
export type DetalleEstructuraHoraria = EstructuraHorariaResumen & {
  anioModificable: boolean;
  jornada: FilaJornadaResumen[];
};

/** Respuesta de crear y editar: la estructura guardada y las advertencias para el usuario (lista vacía si no hay). */
export type EstructuraGuardada = {
  estructura: DetalleEstructuraHoraria;
  advertencias: string[];
};

/** La jornada calculada de la vista previa. */
export type JornadaCalculada = {
  filas: FilaJornadaResumen[];
  horaSalida: string;
  bloquesPorSemana: number;
};

/**
 * "Vista previa de la jornada" del modal. `errores` trae todos los problemas del formulario. `jornada` viene aunque
 * pase de las 18:00 (para mostrar la salida real) y es null si faltan datos para calcularla.
 */
export type VistaPreviaJornada = {
  valida: boolean;
  errores: string[];
  jornada: JornadaCalculada | null;
};

// HU-41 · Pago en línea (backend: pagos/aplicacion/DtosPagoEnLinea.java).

/** Cuota con saldo. `requiere`: pensiones anteriores del mismo hijo que se marcan junto con esta. */
export type CuotaPorPagar = {
  cuotaId: string;
  concepto: string;
  numero: number | null;
  nombre: string;
  anio: number;
  fechaVencimiento: string;
  capital: number;
  recargo: number;
  total: number;
  vencida: boolean;
  estado: EstadoCuota;
  seleccionable: boolean;
  requiere: string[];
};

export type EstudianteConCuotas = {
  estudianteId: string;
  nombre: string;
  cuotas: CuotaPorPagar[];
};

/** El pago que el apoderado dejó abierto al cerrar la pasarela (null si no hay). */
export type OrdenEnProceso = {
  codigo: string;
  total: number;
  expiraEn: string;
  urlPago: string;
};

export type CuotasPorPagar = {
  estudiantes: EstudianteConCuotas[];
  ordenEnProceso?: OrdenEnProceso | null;
};

export type OrdenCreada = {
  codigo: string;
  total: number;
  expiraEn: string;
  urlPago: string;
};

export type EstadoOrdenPago =
  'EN_PROCESO' | 'APROBADA' | 'RECHAZADA' | 'EXPIRADA';

export type OrdenPagoDetalle = {
  codigo: string;
  estado: EstadoOrdenPago;
  total: number;
  montoConfirmado: number | null;
  motivo: string | null;
  creadoEn: string;
  expiraEn: string;
  urlPago: string | null;
  cuotas: {
    cuotaId: string;
    estudianteId: string;
    estudiante: string;
    nombre: string;
    matricula: boolean;
    capital: number;
    recargo: number;
  }[];
  constancias: {
    numero: string;
    estudiante: string;
    monto: number;
    estado: 'CONFIRMADO' | 'OBSERVADO';
  }[];
};

// ---------- Calificaciones del docente (HU-57, HU-59, HU-60 y HU-62) ----------

export type EscalaEvaluacion = 'VIGESIMAL' | 'CUALITATIVA';
export type EstadoPeriodoCalificacion = 'PLANIFICADO' | 'EN_CURSO' | 'CERRADO';

export type PeriodoCursoDocente = {
  id: string;
  numero: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaLimiteNotas: string;
  estado: EstadoPeriodoCalificacion;
  registroNotasAbierto: boolean;
  /** HU-60: una nota ya registrada se puede modificar con motivo (año ACTIVO y periodo iniciado). */
  modificacionHabilitada: boolean;
  competencias: number;
  items: number;
};

export type CursoDocente = {
  planCursoId: string;
  seccionId: string;
  anioEscolarId: string;
  anio: number;
  curso: string;
  area: string;
  gradoCodigo: string;
  grado: string;
  seccion: string;
  escala: EscalaEvaluacion;
  reglaNota: string;
  consolidacion: string;
  periodos: PeriodoCursoDocente[];
};

export type CompetenciaOpcion = { id: string; nombre: string };

export type CompetenciaItem = {
  competenciaId: string;
  competencia: string;
  pesoPorcentaje: number | null;
};

export type TipoItemEvaluacion =
  | 'PRACTICA'
  | 'EXAMEN'
  | 'PROYECTO'
  | 'TRABAJO_INDIVIDUAL'
  | 'EXPOSICION'
  | 'PORTAFOLIO'
  | 'OTRO';

export type ItemEvaluacion = {
  id: string;
  nombre: string;
  descripcion: string;
  tipo: TipoItemEvaluacion;
  actualizadoEn: string;
  competencias: CompetenciaItem[];
  editable: boolean;
};

export type SolicitudItemEvaluacion = {
  nombre: string;
  descripcion: string;
  tipo: TipoItemEvaluacion;
  competencias: {
    competenciaId: string;
    pesoPorcentaje?: number | null;
  }[];
};

export type EvidenciaCalificacion = {
  nombreArchivo: string;
  tipoMime: string;
  tamanoBytes: number;
  subidoEn: string;
};

export type FilaCalificacion = {
  id: string | null;
  matriculaId: string;
  estudianteId: string;
  estudiante: string;
  notaNumerica: number | null;
  nivelLogro: NivelLogro | null;
  evidencia: EvidenciaCalificacion | null;
  /** NO_EVALUADO: la celda está resuelta sin nota (con motivo) y el ítem no cuenta para el estudiante. */
  estado: 'PENDIENTE' | 'CALIFICADO' | 'NO_EVALUADO';
  /** Veces que la nota cambió después de registrarse (HU-60). */
  modificaciones: number;
  noEvaluado: boolean;
  motivoNoEvaluado: string | null;
};

/**
 * HU-60: un cambio del historial de una nota. Anterior vacío (sin «No evaluado») = se registró fuera de plazo; nuevo
 * vacío = la nota se quitó.
 */
export type ModificacionCalificacion = {
  notaAnterior: number | null;
  nivelAnterior: NivelLogro | null;
  noEvaluadoAnterior: boolean;
  notaNueva: number | null;
  nivelNuevo: NivelLogro | null;
  noEvaluadoNuevo: boolean;
  motivo: string;
  modificadoPor: string;
  modificadoEn: string;
};

export type TipoReporteCalificaciones = 'ITEM' | 'COMPETENCIA' | 'PERIODO';

export type ReporteCalificaciones = {
  titulo: string;
  detalle: string;
  columnas: {
    clave: string;
    titulo: string;
    competenciaId?: string | null;
    competencia?: string | null;
    promedio?: boolean;
  }[];
  filas: {
    matriculaId: string;
    estudiante: string;
    valores: Record<string, string>;
  }[];
};

// ---------- Calificaciones · Nota oficial de la competencia (una por periodo y una final) ----------
// Backend: academico/aplicacion/DtosCalificaciones.java (NotasCompetencias).

/**
 * nota es "—" si todavía no hay; nivel = AD, A, B o C (null sin nota): en vigesimal se redondea la nota al entero
 * (0,5 sube) y se ubica en la tabla de conversión. pendiente = falta registrar algún ítem: entonces no hay nota ni
 * letra (una nota oficial existe solo cuando está completa); calificadas de total dice cuánto falta.
 */
export type NotaResultado = {
  nota: string;
  nivel: 'AD' | 'A' | 'B' | 'C' | null;
  /** Significado del nivel de logro; no hay «aprobado» ni «desaprobado» por competencia. */
  logro:
    | 'Logro destacado'
    | 'Logro esperado'
    | 'En proceso'
    | 'En inicio'
    | 'Pendiente';
  pendiente: boolean;
  calificadas: number;
  total: number;
};

export type NotaPeriodoCompetencia = NotaResultado & {
  periodoId: string;
  /**
   * Lo que aporta cada curso en el periodo: el promedio de lo registrado ("—" sin notas). pendiente: falta registrar
   * algún ítem del curso, y entonces aún no es oficial.
   */
  aportes: {
    planCursoId: string;
    nota: string;
    pendiente: boolean;
    calificadas: number;
    total: number;
  }[];
};

export type CompetenciaNotas = {
  competenciaId: string;
  competencia: string;
  /** La regla del año es promedio ponderado: los cursos pesan según el plan de evaluación. */
  usaPesos: boolean;
  pesosCompletos: boolean;
  cursos: PesoCurso[];
};

export type NotasCompetencias = {
  escala: EscalaEvaluacion;
  reglaNota: ReglaNota;
  consolidacion: Consolidacion;
  periodos: { id: string; numero: number; nombre: string }[];
  competencias: CompetenciaNotas[];
  filas: {
    matriculaId: string;
    estudiante: string;
    competencias: {
      competenciaId: string;
      periodos: NotaPeriodoCompetencia[];
      notaFinal: NotaResultado;
    }[];
  }[];
};

// ---------- Calificaciones · Reportes (HU-63, HU-64) y consulta del apoderado (HU-69) ----------
// Backend: academico/aplicacion/DtosReportesNotas.java.

export type AnioReporte = {
  id: string;
  anio: number;
  estado: 'ACTIVO' | 'CERRADO';
  escala: EscalaEvaluacion;
  reglaNota: ReglaNota;
  consolidacion: Consolidacion;
  periodos: { id: string; numero: number; nombre: string }[];
  grados: {
    codigo: string;
    nombre: string;
    cursos: { planCursoId: string; curso: string }[];
  }[];
};

/**
 * Resumen de un grupo en una competencia: promedio en vigesimal ("14.2") o nivel más frecuente en la cualitativa;
 * "—" sin notas. porcentajeLogro: estudiantes con A o AD sobre los que tienen nota (null sin notas).
 */
export type CeldaResumen = {
  promedio: string;
  nivel: NivelLogro | null;
  logro: NotaResultado['logro'];
  conNota: number;
  logroEsperado: number;
  porcentajeLogro: number | null;
  /** Estudiantes con la nota pendiente porque falta registrar algún ítem (no entran al promedio). */
  pendientes: number;
};

export type ReporteGrado = {
  anio: number;
  grado: string;
  /** null: nota oficial de la competencia; con curso, lo que ese curso aporta. */
  curso: string | null;
  periodo: string;
  escala: EscalaEvaluacion;
  reglaNota: ReglaNota;
  secciones: { id: string; nombre: string; estudiantes: number }[];
  filas: {
    competenciaId: string;
    competencia: string;
    area: string;
    calculable: boolean;
    secciones: CeldaResumen[];
    general: CeldaResumen;
  }[];
};

/** Detalle de una sección para el Coordinador: la nota oficial de cada competencia por estudiante. */
export type NotasSeccion = {
  seccionId: string;
  anio: number;
  grado: string;
  seccion: string;
  notas: NotasCompetencias;
};

/**
 * Calificaciones de competencia por nivel de logro. calificaciones: las completas (AD + A + B + C), base de los
 * porcentajes. porCompletar: a las que les falta registrar algún ítem; no se cuentan hasta completarse.
 */
export type DistribucionNiveles = {
  calificaciones: number;
  ad: number;
  a: number;
  b: number;
  c: number;
  porCompletar: number;
  porcentajeLogro: number | null;
};

export type ReporteInstitucional = {
  anio: number;
  periodo: string;
  escala: EscalaEvaluacion;
  /** Estudiantes de las secciones de grados con plan de evaluación. */
  estudiantes: number;
  /** Competencias que no se pueden calcular porque los pesos de sus cursos no suman 100 %. */
  sinCalcular: { grado: string; competencia: string }[];
  /** Una fila por sección y, con seccion null, el total del grado. */
  filas: {
    gradoCodigo: string;
    grado: string;
    seccion: string | null;
    estudiantes: number;
    distribucion: DistribucionNiveles;
  }[];
  /** Todas las áreas del plan, también las que aún no tienen calificaciones. */
  areas: { area: string; distribucion: DistribucionNiveles }[];
  total: DistribucionNiveles;
};

export type HijoCalificaciones = {
  estudianteId: string;
  estudiante: string;
  matriculas: { anio: number; grado: string; seccion: string }[];
};

export type ItemApoderado = {
  itemId: string;
  item: string;
  tipo: TipoItemEvaluacion;
  nota: string;
  nivel: NivelLogro | null;
};

export type NotasApoderado = {
  estudianteId: string;
  estudiante: string;
  anio: number;
  estadoAnio: 'PLANIFICADO' | 'ACTIVO' | 'CERRADO';
  /** El año está cerrado o terminó su último periodo: vista «Resultado final». */
  finalizado: boolean;
  grado: string;
  seccion: string;
  escala: EscalaEvaluacion;
  reglaNota: ReglaNota;
  consolidacion: Consolidacion;
  periodos: {
    id: string;
    numero: number;
    nombre: string;
    fechaInicio: string;
    fechaFin: string;
    estado: EstadoPeriodoCalificacion;
    /** HU-70: nivel de conducta que puso el tutor en el periodo; null si aún no lo registra. */
    conducta: NivelLogro | null;
  }[];
  cursos: {
    planCursoId: string;
    curso: string;
    area: string;
    docente: string | null;
    /** Resumen referencial del curso en cada periodo; la nota oficial es la de cada competencia. */
    periodos: { periodoId: string; resultado: NotaResultado }[];
    competencias: {
      competenciaId: string;
      competencia: string;
      periodos: {
        periodoId: string;
        aporte: NotaResultado;
        items: ItemApoderado[];
      }[];
    }[];
  }[];
  competencias: {
    competenciaId: string;
    competencia: string;
    area: string;
    cursos: string[];
    calculable: boolean;
    periodos: NotaPeriodoCompetencia[];
    notaFinal: NotaResultado;
  }[];
};

// ---------- Matrícula · Personal administrativo (HU-24, A3 "Matrículas del periodo") ----------
// Backend: matricula/aplicacion/DtosMatricula.java (PeriodoMatriculas, FilaMatriculaPeriodo).

export type IndicadoresPeriodo = {
  estudiantes: number;
  matriculados: number;
  enProceso: number;
  requierenAccion: number;
};

/** Aviso del periodo (PROGRAMADO, ABIERTO o CERRADO, lo calcula el backend) e indicadores. */
export type PeriodoMatriculas = {
  id: string;
  anio: number;
  inicio: string;
  cierre: string;
  estado: EstadoVisiblePeriodoMatricula;
  permiteExtemporanea: boolean;
  indicadores: IndicadoresPeriodo;
};

/** Fila de la tabla: solo estudiantes que ya tienen matrícula. `seccion` es null si aún no se asigna. */
export type FilaMatriculaPeriodo = {
  id: string;
  estudianteId: string;
  nombre: string;
  documento: string;
  gradoCodigo: string;
  grado: string;
  seccion: string | null;
  seccionAsignada: SeccionMatricula | null;
  seccionSeleccionada: SeccionMatricula | null;
  estado: EstadoMatricula;
  codigo: string | null;
  tipo: 'NUEVO' | 'CONTINUADOR';
  /** Última vez que se tocó la matrícula (documentos, validación, sección, pago). */
  actualizadoEn: string;
};

// ---------- Matrícula · Nueva matrícula del Personal administrativo (HU-24, A6) ----------

/** Resultado del buscador: inscritos para el año del periodo que aún no tienen matrícula. */
export type EstudianteSinMatricula = {
  id: string;
  nombre: string;
  documento: string;
  gradoCodigo: string;
  grado: string;
};

/** Los primeros alumnos del buscador (hasta 50) y cuántos coinciden en total. */
export type BusquedaEstudiantes = {
  estudiantes: EstudianteSinMatricula[];
  total: number;
};

/** Sección que el sistema asignaría: la primera del grado con cupo (orden alfabético). */
export type SeccionAsignada = {
  id: string;
  etiqueta: string;
  tutor: string | null;
  capacidad: number;
  ocupadas: number;
};

/** Referencia breve que distingue la sección oficial de la que reserva el cupo. */
export type SeccionMatricula = {
  id: string;
  nombre: string;
  etiqueta: string;
};

export type DocumentoPedido = {
  id: string;
  nombre: string;
  descripcion: string | null;
  tienePlantilla: boolean;
};

/** Lo que muestra el modal al elegir al alumno. `seccion` es null si el grado no tiene cupo en ninguna sección. */
export type PreparacionMatricula = {
  estudianteId: string;
  nombre: string;
  documento: string;
  gradoCodigo: string;
  grado: string;
  tipo: 'NUEVO' | 'CONTINUADOR';
  seccion: SeccionAsignada | null;
  apoderado: string | null;
  contacto: string | null;
  contactoEmergencia: string | null;
  informacionMedica: string;
  documentos: DocumentoPedido[];
};

export type MatriculaCreada = {
  id: string;
  estado: EstadoMatricula;
  seccion: string;
  documentosSubidos: number;
  seccionReasignada: boolean;
};

export type SeccionOpcion = {
  id: string;
  etiqueta: string;
  tutor: string | null;
  capacidad: number;
  ocupadas: number;
};

export type SeccionesDelGrado = {
  grado: string;
  /** La sección actual (o la propuesta, en Nueva matrícula). */
  seleccionadaId: string | null;
  secciones: SeccionOpcion[];
};

/** HU-26 (RF-56): por qué se cambia de sección a un estudiante matriculado. */
export type MotivoCambioSeccion = 'REORGANIZACION' | 'SOLICITUD_APODERADO';

/** Un cambio de sección ya hecho; `motivo`, `observacion` y `realizadoPor` pueden faltar en los registros antiguos. */
export type CambioSeccionRegistrado = {
  id: string;
  origen: string;
  destino: string;
  motivo: string | null;
  observacion: string | null;
  realizadoPor: string | null;
  realizadoEn: string;
};

export type ArchivoGuardado = {
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  estado: 'EN_REVISION' | 'APROBADO' | 'OBSERVADO';
  observacion: string | null;
  subidoEn: string;
};

export type DocumentoDeMatricula = {
  id: string;
  nombre: string;
  descripcion: string | null;
  tienePlantilla: boolean;
  archivo: ArchivoGuardado | null;
};

export type DetalleMatricula = {
  id: string;
  periodoId: string;
  anio: number;
  estudianteId: string;
  nombre: string;
  documento: string;
  tipo: 'NUEVO' | 'CONTINUADOR';
  gradoCodigo: string;
  grado: string;
  seccion: SeccionAsignada | null;
  seccionAsignada: SeccionMatricula | null;
  seccionSeleccionada: SeccionMatricula | null;
  estado: EstadoMatricula;
  codigo: string | null;
  pasoActual: number;
  apoderado: string | null;
  contacto: string | null;
  contactoEmergencia: string | null;
  informacionMedica: string;
  puedeCambiarSeccion: boolean;
  puedeEditarDocumentos: boolean;
  puedeValidar: boolean;
  documentos: DocumentoDeMatricula[];
  extemporanea: boolean;
  motivoExtemporanea: string | null;
  /** Solo una matrícula MATRICULADO se puede retirar (fila 36 del plan). */
  puedeRetirar: boolean;
  fechaRetiro: string | null;
  motivoRetiro: string | null;
};

/** Retiro del alumno del colegio (fila 36 del plan de pruebas). */
export type SolicitudRetiroAlumno = {
  fechaRetiro: string;
  motivo: string;
};

export type RetiroAlumnoRegistrado = {
  matriculaId: string;
  codigo: string;
  fechaRetiro: string;
  cuotasAnuladas: number;
};

// ---------- Documentos de matrícula del apoderado (HU-28, HU-29) ----------
// Iguales a DocumentoApoderado y DocumentosApoderado de backend/.../matricula/aplicacion/DtosMatricula.java

export type DocumentoApoderado = {
  id: string;
  nombre: string;
  descripcion: string | null;
  tienePlantilla: boolean;
  archivo: ArchivoGuardado | null;
};

export type DocumentosApoderado = {
  /** null: el hijo aún no tiene matrícula; el apoderado la inicia al enviar todos los documentos a validación. */
  estado: EstadoMatricula | null;
  puedeSubir: boolean;
  documentos: DocumentoApoderado[];
};

// Asistencia · HU-65 (registro y corrección de la asistencia diaria)
export type EstadoAsistencia = 'PRESENTE' | 'TARDANZA' | 'FALTA';

export type SeccionAsistencia = {
  id: string;
  anio: number;
  grado: string;
  nombre: string;
  cargo: 'TUTOR' | 'COTUTOR';
};

export type RegistroDelDia = {
  id: string;
  version: number;
  registradoEn: string;
  registradoPor: string | null;
  corregidoEn: string | null;
  corregidoPor: string | null;
};

export type FilaAsistencia = {
  matriculaId: string;
  estudianteId: string;
  nombres: string;
  apellidos: string;
  documento: string;
  estado: EstadoAsistencia | null;
  /** "08:10:00" o null. */
  horaLlegada: string | null;
  modificado: boolean;
  /** HU-67: null si la falta o tardanza no está justificada. */
  justificacion: JustificacionDia | null;
};

export type MotivoJustificacion =
  'CITA_MEDICA' | 'ENFERMEDAD' | 'TRAMITE_OFICIAL' | 'OTRO';

export type JustificacionDia = {
  motivo: MotivoJustificacion;
  detalle: string | null;
  /** null si no tiene sustento adjunto. */
  archivoNombre: string | null;
  registradaEn: string;
  registradaPor: string | null;
};

export type AsistenciaDelDia = {
  seccion: SeccionAsistencia;
  fecha: string;
  hoy: string;
  editable: boolean;
  motivoNoEscolar: string | null;
  registro: RegistroDelDia | null;
  resumen: {
    presentes: number;
    tardanzas: number;
    faltas: number;
    sinMarcar: number;
    total: number;
  };
  estudiantes: FilaAsistencia[];
};

export type MarcaAsistencia = {
  matriculaId: string;
  estado: EstadoAsistencia;
  horaLlegada?: string | null;
};

// Asistencia · HU-68 (reporte de inasistencias y tardanzas)
export type TipoReporteAsistencia = 'MES' | 'PERIODO';

export type OpcionReporte = { valor: string; etiqueta: string };

export type FilaReporteAsistencia = {
  matriculaId: string;
  nombres: string;
  apellidos: string;
  documento: string;
  /** Incluye las justificadas. */
  faltas: number;
  faltasJustificadas: number;
  /** Incluye las justificadas. */
  tardanzas: number;
  tardanzasJustificadas: number;
};

export type ReporteAsistencia = {
  seccion: SeccionAsistencia;
  tipo: TipoReporteAsistencia;
  valor: string;
  etiqueta: string;
  desde: string;
  hasta: string;
  diasRegistrados: number;
  opciones: { meses: OpcionReporte[]; periodos: OpcionReporte[] };
  filas: FilaReporteAsistencia[];
  totales: {
    faltas: number;
    faltasJustificadas: number;
    tardanzas: number;
    tardanzasJustificadas: number;
  };
};

// Conducta · HU-70 (nota de conducta por periodo que pone el tutor o cotutor)
export type PeriodoConducta = {
  id: string;
  numero: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  fechaLimiteNotas: string;
  estado: EstadoPeriodoCalificacion;
  /** Se registran notas en lote: desde el inicio del periodo hasta su fecha límite de notas. */
  abierto: boolean;
  /** Una nota se cambia, o se registra fuera de plazo, con motivo: el periodo ya empezó. */
  modificable: boolean;
};

export type SeccionConducta = {
  id: string;
  anio: number;
  grado: string;
  nombre: string;
  cargo: 'TUTOR' | 'COTUTOR';
  periodos: PeriodoConducta[];
};

export type FilaConducta = {
  matriculaId: string;
  estudianteId: string;
  nombres: string;
  apellidos: string;
  documento: string;
  nivel: NivelLogro | null;
  significado: string | null;
  /** Filas del historial: cambios con motivo y registros fuera de plazo. */
  modificaciones: number;
};

export type ConductaDelPeriodo = {
  seccionId: string;
  periodo: PeriodoConducta;
  registrados: number;
  total: number;
  estudiantes: FilaConducta[];
};

export type ModificacionConducta = {
  /** null: se registró fuera de plazo. */
  nivelAnterior: NivelLogro | null;
  nivelNuevo: NivelLogro;
  motivo: string;
  modificadoPor: string;
  modificadoEn: string;
};
