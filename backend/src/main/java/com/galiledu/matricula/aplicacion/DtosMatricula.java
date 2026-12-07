package com.galiledu.matricula.aplicacion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Contratos JSON de la matrícula del apoderado (HU-27, HU-30). Deben coincidir con frontend/src/types/api.ts. */
public final class DtosMatricula {
	private DtosMatricula() {
	}

	/** Opción del selector de hijos (Figma: "Valeria Sánchez Ferrara · 5.° de secundaria · Periodo abierto"). */
	public record HijoApoderado(UUID id, String nombre, String grado, String estadoMatricula) {
	}

	/** Figma Apoderado › Matrícula 2027: encabezado, stepper, deuda y si puede continuar. */
	public record EstadoMatriculaApoderado(
			EstudianteMatricula estudiante,
			PeriodoMatricula periodo,
			MatriculaActual matricula,
			int pasoActual,
			boolean puedeContinuar,
			List<Impedimento> impedimentos,
			DeudaFamiliar deuda,
			PagoMatricula pagoMatricula,
			DatosEstudianteApoderado datos,
			List<CambioSeccionRegistrado> cambiosSeccion) {
	}

	/**
	 * HU-32 · Figma "HU-32 Confirmación de matrícula" › "Datos del estudiante y apoderado": DNI, sección con su tutor
	 * (solo con la matrícula MATRICULADO; antes, null), apoderado responsable, su contacto, el contacto de emergencia y
	 * el resumen médico. Son los mismos datos del detalle que ve el personal.
	 */
	public record DatosEstudianteApoderado(String documento, String seccion, String tutor, String apoderado,
			String contacto, String contactoEmergencia, String informacionMedica) {
	}

	/**
	 * HU-31 · Figma "HU-31 Derivación a pagos" > "Pago de matrícula": la cuota de matrícula y si el apoderado puede
	 * pagarla ahora, con el mismo detalle que ve el colegio (descuento y fecha de pago incluidos). {@code motivo}
	 * explica por qué no, cuando {@code puedePagar} es false. Null si aún no hay cuota.
	 */
	public record PagoMatricula(UUID cuotaId, String concepto, BigDecimal monto, BigDecimal montoDescuento,
			LocalDate fechaVencimiento, String estado, LocalDate fechaPago, String responsable, boolean puedePagar,
			String motivo) {
	}

	public record EstudianteMatricula(UUID id, String nombre, String grado) {
	}

	/**
	 * RF-58, RF-59: {@code abierto} indica si hoy se puede matricular; si es false, el frontend oculta la opción.
	 * {@code estado}: PROGRAMADO, ABIERTO o CERRADO (el estado visible que calcula Configuración).
	 */
	public record PeriodoMatricula(int anio, OffsetDateTime inicio, OffsetDateTime cierre, String estado,
			boolean abierto) {
	}

	/**
	 * {@code seccion} es null hasta que la matrícula esté MATRICULADO: el apoderado ve "Por asignar".
	 * {@code confirmadoEn} es la fecha y hora exacta de la confirmación (solo MATRICULADO). {@code extemporanea}: la
	 * registró el colegio con el periodo cerrado (HU-25); se completa y paga igual. {@code seccionAsignada} y
	 * {@code seccionSeleccionada}: ver {@link SeccionMatricula}.
	 */
	public record MatriculaActual(UUID id, String estado, String grado, String seccion, String codigo,
			int documentosRequeridos, int documentosEntregados, OffsetDateTime confirmadoEn, boolean extemporanea,
			SeccionMatricula seccionAsignada, SeccionMatricula seccionSeleccionada) {
	}

	/** POST /matricula/matriculas/de-estudiante/{estudianteId}/retiro: el retiro registrado. */
	public record RetiroRegistrado(UUID matriculaId, String codigo, LocalDate fechaRetiro, int cuotasAnuladas) {
	}

	/**
	 * Corrección del PO: la sección es resultado de la matrícula formalizada. {@code seccionAsignada} solo existe con
	 * la matrícula MATRICULADO; mientras está en proceso la sección elegida va en {@code seccionSeleccionada} (reserva
	 * el cupo, no es oficial). Retirada o anulada: ambas null. {@code nombre} es la letra ("A") y {@code etiqueta}
	 * incluye el grado ("1.° A").
	 */
	public record SeccionMatricula(UUID id, String nombre, String etiqueta) {
		public static SeccionMatricula asignada(String estado, UUID id, String nombre, String etiqueta) {
			return id != null && "MATRICULADO".equals(estado) ? new SeccionMatricula(id, nombre, etiqueta) : null;
		}

		public static SeccionMatricula seleccionada(String estado, UUID id, String nombre, String etiqueta) {
			boolean enProceso = switch (estado) {
				case "SECCION_RESERVADA", "EN_VALIDACION", "PENDIENTE_PAGO" -> true;
				default -> false;
			};
			return id != null && enProceso ? new SeccionMatricula(id, nombre, etiqueta) : null;
		}
	}

	/** RF-60: motivo por el que no puede continuar. tipo: PERIODO, INSCRIPCION, DOCUMENTOS o DEUDA. */
	public record Impedimento(String tipo, String mensaje) {
	}

	/**
	 * RF-64: deuda vencida del estudiante consultado. Solo bloquea su matrícula: la deuda de un hermano no bloquea la
	 * de
	 * los demás (corrección de la iteración 2).
	 */
	public record DeudaFamiliar(BigDecimal total, List<CuotaDeuda> cuotas) {
	}

	public record CuotaDeuda(UUID estudianteId, String estudiante, String concepto, LocalDate fechaVencimiento,
			BigDecimal monto) {
	}

	/**
	 * Figma Personal administrativo › A3 "Matrículas del periodo" (HU-24): encabezado con el aviso del periodo y los
	 * cuatro indicadores. {@code estado} es PROGRAMADO, ABIERTO o CERRADO (lo calcula Configuración).
	 */
	public record PeriodoMatriculas(UUID id, int anio, OffsetDateTime inicio, OffsetDateTime cierre, String estado,
			boolean permiteExtemporanea, IndicadoresPeriodo indicadores) {
	}

	/**
	 * {@code estudiantes}: con matrícula en el periodo (sin anuladas ni retiradas); {@code enProceso}: los que aún
	 * no están matriculados; {@code requierenAccion}: los que espera el colegio (sección reservada o en validación).
	 */
	public record IndicadoresPeriodo(int estudiantes, int matriculados, int enProceso, int requierenAccion) {
	}

	/**
	 * Fila de la tabla de A3. {@code seccion} es la etiqueta de la sección guardada (asignada o seleccionada);
	 * {@code seccionAsignada} y {@code seccionSeleccionada} las separan (ver {@link SeccionMatricula});
	 * {@code actualizadoEn}: su última actividad.
	 */
	public record FilaMatriculaPeriodo(UUID id, UUID estudianteId, String nombre, String documento,
			String gradoCodigo, String grado, String seccion, String estado, String codigo, String tipo,
			SeccionMatricula seccionAsignada, SeccionMatricula seccionSeleccionada, OffsetDateTime actualizadoEn) {
	}

	/** Resultado del buscador de "Nueva matrícula": estudiantes inscritos para el año del periodo y sin matrícula. */
	public record EstudianteSinMatricula(UUID id, String nombre, String documento, String gradoCodigo, String grado) {
	}

	/** Los primeros {@code estudiantes} del buscador y cuántos coinciden en total (para avisar que hay más). */
	public record BusquedaEstudiantes(List<EstudianteSinMatricula> estudiantes, long total) {
	}

	/** Sección que el sistema asignaría hoy (primera del grado con cupo, en orden alfabético). */
	public record SeccionAsignada(UUID id, String etiqueta, String tutor, int capacidad, int ocupadas) {
	}

	/** Documento que pide el periodo (HU-21/22). */
	public record DocumentoPedido(UUID id, String nombre, String descripcion, boolean tienePlantilla) {
	}

	/**
	 * Figma A6 "Nueva matrícula": lo que se muestra al elegir al alumno. {@code seccion} es null si el grado no tiene
	 * ninguna sección con cupo (entonces no se puede guardar). {@code tipo}: NUEVO o CONTINUADOR.
	 */
	public record PreparacionMatricula(UUID estudianteId, String nombre, String documento, String gradoCodigo,
			String grado, String tipo, SeccionAsignada seccion, String apoderado, String contacto,
			String contactoEmergencia, String informacionMedica, List<DocumentoPedido> documentos) {
	}

	/** Respuesta de crear la matrícula: queda en SECCION_RESERVADA con la sección asignada. */
	public record MatriculaCreada(UUID id, String estado, String seccion, int documentosSubidos,
			boolean seccionReasignada) {
	}

	/** Un archivo ya leído del formulario, listo para guardar. */
	public record ArchivoMatricula(String nombre, String tipoMime, byte[] contenido) {
	}

	/** Una sección del grado en el modal "Cambiar sección": con tutor, capacidad y alumnos que ocupan vacante. */
	public record SeccionOpcion(UUID id, String etiqueta, String tutor, int capacidad, int ocupadas) {
	}

	/** Secciones del grado de la matrícula; {@code seleccionadaId} es la actual (o la propuesta al crear). */
	public record SeccionesDelGrado(String grado, UUID seleccionadaId, List<SeccionOpcion> secciones) {
	}

	/**
	 * HU-26: un cambio de sección ya hecho. {@code motivo} y {@code observacion} pueden ser null en los cambios
	 * anteriores a que se pidiera el motivo; {@code realizadoPor} es null si se desconoce quién lo hizo.
	 */
	public record CambioSeccionRegistrado(UUID id, String origen, String destino, String motivo, String observacion,
			String realizadoPor, OffsetDateTime realizadoEn) {
	}

	/** Archivo ya guardado de un documento (sin su contenido). {@code estado}: EN_REVISION, APROBADO u OBSERVADO. */
	public record ArchivoGuardado(String nombre, String tipoMime, int tamanoBytes, String estado, String observacion,
			OffsetDateTime subidoEn) {
	}

	/**
	 * Documento que pide el periodo y, si ya se subió, su archivo ({@code archivo} es null mientras esté pendiente).
	 */
	public record DocumentoDeMatricula(UUID id, String nombre, String descripcion, boolean tienePlantilla,
			ArchivoGuardado archivo) {
	}

	/**
	 * Figma Personal administrativo › A5, B6 y B7 "Detalle de matrícula". {@code pasoActual} es el del indicador de
	 * pasos (2 con la sección reservada o en validación, 3 pendiente de pago, 4 matriculado). {@code extemporanea} y
	 * {@code motivoExtemporanea}: constancia del registro fuera de fecha (HU-25). {@code seccion} es la sección
	 * guardada (con tutor y ocupación); {@code seccionAsignada} y {@code seccionSeleccionada} separan si ya es oficial
	 * (ver {@link SeccionMatricula}).
	 */
	public record DetalleMatricula(UUID id, UUID periodoId, int anio, UUID estudianteId, String nombre,
			String documento, String tipo, String gradoCodigo, String grado, SeccionAsignada seccion, String estado,
			String codigo, int pasoActual, String apoderado, String contacto, String contactoEmergencia,
			String informacionMedica, boolean puedeCambiarSeccion, boolean puedeEditarDocumentos, boolean puedeValidar,
			List<DocumentoDeMatricula> documentos, boolean extemporanea, String motivoExtemporanea,
			SeccionMatricula seccionAsignada, SeccionMatricula seccionSeleccionada, boolean puedeRetirar,
			LocalDate fechaRetiro, String motivoRetiro) {
	}

	/** Un documento de la matrícula visto por el apoderado: con su plantilla para descargar y lo que ya subió. */
	public record DocumentoApoderado(UUID id, String nombre, String descripcion, boolean tienePlantilla,
			ArchivoGuardado archivo) {
	}

	/** Documentos de la matrícula de un hijo y si ya se pueden subir o enviar a validación. */
	public record DocumentosApoderado(String estado, boolean puedeSubir, List<DocumentoApoderado> documentos) {
	}

	/** Archivo para ver en el navegador. */
	public record ArchivoParaVer(String nombre, String tipoMime, byte[] contenido) {
	}
}
