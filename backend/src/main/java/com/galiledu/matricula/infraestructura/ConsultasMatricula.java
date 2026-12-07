package com.galiledu.matricula.infraestructura;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Lecturas de solo consulta para la matrícula del apoderado (HU-27, HU-30).
 * Los datos del estudiante y su familia se leen por SQL porque esos módulos aún no exponen un servicio para esto;
 * cuando lo hagan, reemplazar {@link #hijosDe(UUID)} y {@link #personaDeUsuario(UUID)} por esas llamadas.
 */
@Repository
public class ConsultasMatricula {
	private final JdbcClient jdbc;

	public ConsultasMatricula(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public record HijoFila(UUID estudianteId, String nombre, String grado) {
	}

	public record PeriodoFila(UUID id, UUID anioEscolarId, int anio, OffsetDateTime inicio, OffsetDateTime cierre,
			String estado, boolean bloquearPorMorosidad) {
	}

	/** {@code extemporanea}: registrada por el colegio con el periodo cerrado (HU-25). */
	public record MatriculaFila(UUID id, String estado, String grado, String seccion, String codigo,
			OffsetDateTime confirmadoEn, boolean extemporanea, UUID seccionId, String seccionNombre) {
	}

	public Optional<UUID> personaDeUsuario(UUID usuarioId) {
		return jdbc.sql("SELECT persona_id FROM seguridad.usuario WHERE id = ?")
				.param(usuarioId)
				.query(UUID.class)
				.optional();
	}

	/** Estudiantes vinculados a la persona (como padre, madre o apoderado): sus hijos, que entre sí son hermanos. */
	public List<HijoFila> hijosDe(UUID personaId) {
		return jdbc.sql("""
				SELECT DISTINCT e.id, concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno) AS nombre,
				       g.nombre AS grado
				FROM estudiantes.vinculo_familiar v
				JOIN estudiantes.estudiante e ON e.id = v.estudiante_id
				JOIN personas.persona p ON p.id = e.persona_id
				LEFT JOIN configuracion.grado g ON g.codigo = e.grado_codigo
				WHERE v.persona_id = ? AND NOT e.eliminado
				ORDER BY nombre""")
				.param(personaId)
				.query((rs, i) -> new HijoFila(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)))
				.list();
	}

	/** RF-58: el periodo vigente es el HABILITADO; si no hay ninguno, el del año más reciente. */
	public Optional<PeriodoFila> periodoVigente() {
		return jdbc.sql("""
				SELECT pm.id, a.id, a.anio, pm.inicio, pm.cierre, pm.estado, pm.bloquear_por_morosidad
				FROM matricula.periodo_matricula pm
				JOIN configuracion.anio_escolar a ON a.id = pm.anio_escolar_id
				ORDER BY (pm.estado = 'HABILITADO') DESC, a.anio DESC
				LIMIT 1""")
				.query((rs, i) -> new PeriodoFila(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getInt(3),
						rs.getObject(4, OffsetDateTime.class), rs.getObject(5, OffsetDateTime.class), rs.getString(6),
						rs.getBoolean(7)))
				.optional();
	}

	public Optional<MatriculaFila> matricula(UUID estudianteId, UUID anioEscolarId) {
		return jdbc.sql("""
				SELECT m.id, m.estado, g.nombre, g.numero || '.° ' || s.nombre, m.codigo, m.confirmado_en,
				       m.extemporanea, s.id, s.nombre
				FROM matricula.matricula m
				JOIN configuracion.grado g ON g.codigo = m.grado_codigo
				LEFT JOIN configuracion.seccion s ON s.id = m.seccion_id
				WHERE m.estudiante_id = ? AND m.anio_escolar_id = ?""")
				.params(estudianteId, anioEscolarId)
				.query((rs, i) -> new MatriculaFila(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
						rs.getString(4), rs.getString(5), rs.getObject(6, OffsetDateTime.class), rs.getBoolean(7),
						rs.getObject(8, UUID.class), rs.getString(9)))
				.optional();
	}

	/** La matrícula más reciente del estudiante que no esté anulada (la ficha muestra su sección). */
	public Optional<UUID> matriculaVigenteDe(UUID estudianteId) {
		return jdbc.sql("""
				SELECT m.id
				FROM matricula.matricula m
				JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.estudiante_id = ? AND m.estado <> 'ANULADA'
				ORDER BY a.anio DESC
				LIMIT 1""")
				.param(estudianteId)
				.query((rs, i) -> rs.getObject(1, UUID.class))
				.optional();
	}

	/**
	 * HU-31: matrícula PENDIENTE_PAGO → MATRICULADO con su código MAT-AAAA-NNNN (correlativo por año) y la fecha de
	 * confirmación (RF-68). Devuelve el código, o vacío si la matrícula no estaba pendiente de pago.
	 */
	public Optional<String> matricularPorPago(UUID matriculaId, OffsetDateTime ahora) {
		Optional<Integer> anio = jdbc.sql("""
				SELECT a.anio FROM matricula.matricula m JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.id = ? AND m.estado = 'PENDIENTE_PAGO'
				FOR UPDATE OF m""")
				.param(matriculaId)
				.query(Integer.class)
				.optional();
		return anio.map(a -> {
			int numero = jdbc.sql("""
					INSERT INTO matricula.correlativo_matricula (anio, ultimo) VALUES (:anio, 1)
					ON CONFLICT (anio) DO UPDATE SET ultimo = matricula.correlativo_matricula.ultimo + 1
					RETURNING ultimo""")
					.param("anio", a)
					.query(Integer.class)
					.single();
			String codigo = "MAT-%d-%04d".formatted(a, numero);
			jdbc.sql("""
					UPDATE matricula.matricula
					SET estado = 'MATRICULADO', codigo = :codigo, confirmado_en = :ahora, actualizado_en = :ahora
					WHERE id = :id""")
					.param("codigo", codigo)
					.param("ahora", ahora)
					.param("id", matriculaId)
					.update();
			return codigo;
		});
	}

	public int documentosRequeridos(UUID periodoId) {
		return jdbc.sql("SELECT count(*) FROM matricula.documento_requerido WHERE periodo_matricula_id = ?")
				.param(periodoId)
				.query(Integer.class)
				.single();
	}

	public record PeriodoPorId(UUID id, UUID anioEscolarId, int anio, OffsetDateTime inicio, OffsetDateTime cierre,
			boolean permiteExtemporanea) {
	}

	public Optional<PeriodoPorId> periodoPorId(UUID periodoId) {
		return jdbc.sql("""
				SELECT pm.id, a.id, a.anio, pm.inicio, pm.cierre, pm.permitir_extemporanea
				FROM matricula.periodo_matricula pm
				JOIN configuracion.anio_escolar a ON a.id = pm.anio_escolar_id
				WHERE pm.id = ?""")
				.param(periodoId)
				.query((rs, i) -> new PeriodoPorId(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getInt(3), rs.getObject(4, OffsetDateTime.class), rs.getObject(5, OffsetDateTime.class),
						rs.getBoolean(6)))
				.optional();
	}

	/** Estados que muestra el listado del periodo: las anuladas y las retiradas no cuentan como "en el periodo". */
	private static final String ESTADOS_DEL_LISTADO = "('SECCION_RESERVADA', 'EN_VALIDACION', 'PENDIENTE_PAGO', 'MATRICULADO')";

	/** Cuántas matrículas del año hay por estado (solo los estados del listado). */
	public java.util.Map<String, Integer> contarPorEstado(UUID anioEscolarId) {
		java.util.Map<String, Integer> conteo = new java.util.HashMap<>();
		jdbc.sql("""
				SELECT m.estado, count(*) FROM matricula.matricula m
				JOIN estudiantes.estudiante e ON e.id = m.estudiante_id
				WHERE m.anio_escolar_id = ? AND NOT e.eliminado AND m.estado IN """ + ESTADOS_DEL_LISTADO + """
				GROUP BY m.estado""")
				.param(anioEscolarId)
				.query((rs, i) -> {
					conteo.put(rs.getString(1), rs.getInt(2));
					return null;
				}).list();
		return conteo;
	}

	/** Un trozo del listado y el total que cumple los filtros. */
	public record PaginaFilas<T>(List<T> filas, long total) {
	}

	public record FilaListado(UUID id, UUID estudianteId, String nombre, String documento, String gradoCodigo,
			String grado, String seccion, String estado, String codigo, String tipo, UUID seccionId,
			String seccionNombre, OffsetDateTime actualizadoEn) {
	}

	/**
	 * Listado de A3. {@code texto} busca por nombre, documento o código; {@code orden} es una de las columnas de
	 * {@link #ORDENES} y {@code descendente} invierte el sentido.
	 */
	public PaginaFilas<FilaListado> listar(UUID anioEscolarId, String texto, String gradoCodigo, String estado,
			String orden, boolean descendente, int pagina, int tamano) {
		String patron = texto == null || texto.isBlank() ? null : "%" + texto.trim() + "%";
		String filtros = """
				FROM matricula.matricula m
				JOIN estudiantes.estudiante e ON e.id = m.estudiante_id
				JOIN personas.persona p ON p.id = e.persona_id
				JOIN configuracion.grado g ON g.codigo = m.grado_codigo
				LEFT JOIN configuracion.seccion s ON s.id = m.seccion_id
				WHERE m.anio_escolar_id = :anio AND NOT e.eliminado
				  AND m.estado IN """ + ESTADOS_DEL_LISTADO + """

				AND (CAST(:grado AS text) IS NULL OR m.grado_codigo = CAST(:grado AS text))
				AND (CAST(:estado AS text) IS NULL OR m.estado = CAST(:estado AS text))
				AND (CAST(:patron AS text) IS NULL
				     OR concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno) ILIKE CAST(:patron AS text)
				     OR p.numero_documento ILIKE CAST(:patron AS text)
				     OR m.codigo ILIKE CAST(:patron AS text))""";
		long total = jdbc.sql("SELECT count(*) " + filtros)
				.param("anio", anioEscolarId).param("grado", gradoCodigo).param("estado", estado)
				.param("patron", patron)
				.query(Long.class).single();
		String columna = ORDENES.getOrDefault(orden, ORDENES.get("estudiante"));
		String sentido = descendente ? " DESC" : " ASC";
		List<FilaListado> filas = jdbc.sql("""
				SELECT m.id, e.id, concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno),
				       p.numero_documento, g.codigo, g.nombre, CASE WHEN s.id IS NULL THEN NULL
				       ELSE g.numero || '.° ' || s.nombre END, m.estado, m.codigo, m.tipo_estudiante, s.id, s.nombre,
				       m.actualizado_en
				""" + filtros
				+ " ORDER BY " + columna + sentido + ", p.apellido_paterno, p.nombres, m.id LIMIT :tam OFFSET :desde")
				.param("anio", anioEscolarId).param("grado", gradoCodigo).param("estado", estado)
				.param("patron", patron).param("tam", tamano).param("desde", (long) (pagina - 1) * tamano)
				.query((rs, i) -> new FilaListado(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
						rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6), rs.getString(7),
						rs.getString(8), rs.getString(9), rs.getString(10), rs.getObject(11, UUID.class),
						rs.getString(12), rs.getObject(13, OffsetDateTime.class)))
				.list();
		return new PaginaFilas<>(filas, total);
	}

	/** Columnas por las que se puede ordenar (lista cerrada: nunca se arma SQL con lo que escribe el usuario). */
	private static final java.util.Map<String, String> ORDENES = java.util.Map.of(
			"estudiante", "p.apellido_paterno",
			"grado", "g.orden",
			"seccion", "s.nombre",
			"estado", "m.estado",
			// Actividad reciente: la última vez que se tocó la matrícula (documentos, validación, sección, pago).
			"reciente", "m.actualizado_en");

	public record EstudianteFila(UUID id, String nombre, String documento, String gradoCodigo, String grado) {
	}

	/**
	 * Grado de cada estudiante para el periodo del año {@code :anio} (la regla de quién se matricula y en qué grado):
	 * <ul>
	 * <li>Nuevo: su ficha dice ese año → el grado de su ficha.</li>
	 * <li>Continuador: su ficha dice el año anterior y quedó MATRICULADO en él → el grado siguiente (6.° de primaria
	 * pasa a 1.° de secundaria). Quien cursó 5.° de secundaria egresa: no hay grado siguiente ({@code g} queda
	 * vacío).</li>
	 * <li>Inscrito sin matricular: su ficha dice un año anterior en el que nunca quedó MATRICULADO → el grado de su
	 * ficha.</li>
	 * </ul>
	 * Se asume que el continuador aprueba: la matrícula del año siguiente se hace antes de cerrar el año en curso.
	 */
	private static final String GRADO_PARA_EL_PERIODO = """
			FROM estudiantes.estudiante e
			JOIN personas.persona p ON p.id = e.persona_id
			JOIN configuracion.grado gf ON gf.codigo = e.grado_codigo
			CROSS JOIN LATERAL (
			    SELECT EXISTS (SELECT 1 FROM matricula.matricula mc
			                   JOIN configuracion.anio_escolar ac ON ac.id = mc.anio_escolar_id
			                   WHERE mc.estudiante_id = e.id AND ac.anio = e.anio_academico
			                     AND mc.estado = 'MATRICULADO') AS cursado) x
			CROSS JOIN LATERAL (SELECT x.cursado AND e.anio_academico = :anio - 1 AS continuador) c
			LEFT JOIN configuracion.grado g ON g.orden = gf.orden + CASE WHEN c.continuador THEN 1 ELSE 0 END
			""";

	/** El estudiante puede matricularse en el periodo del año {@code :anio} (ver {@link #GRADO_PARA_EL_PERIODO}). */
	private static final String HABILITADO_PARA_EL_PERIODO = """
			(g.codigo IS NOT NULL AND (e.anio_academico = :anio
			     OR (e.anio_academico < :anio AND (c.continuador OR NOT x.cursado))))""";

	/**
	 * Estudiantes activos que pueden matricularse en el año del periodo (nuevos, continuadores e inscritos que no se
	 * matricularon) y aún no tienen matrícula en él, con el grado que les toca: los primeros {@code limite} y el total
	 * (de la misma consulta, con {@code count(*) OVER ()}). {@code texto} busca por nombre o documento.
	 */
	public PaginaFilas<EstudianteFila> estudiantesSinMatricula(int anio, UUID anioEscolarId, String texto,
			int limite) {
		String patron = texto == null || texto.isBlank() ? null : "%" + texto.trim() + "%";
		long[] total = {0};
		List<EstudianteFila> filas = jdbc.sql("""
				SELECT e.id, concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno), p.numero_documento,
				       g.codigo, g.nombre, count(*) OVER () AS total
				""" + GRADO_PARA_EL_PERIODO + """
				WHERE NOT e.eliminado AND e.estado = 'ACTIVO' AND """ + HABILITADO_PARA_EL_PERIODO + """
				  AND NOT EXISTS (SELECT 1 FROM matricula.matricula m
				                  WHERE m.estudiante_id = e.id AND m.anio_escolar_id = :anioEscolar)
				  AND (CAST(:patron AS text) IS NULL
				       OR concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno) ILIKE CAST(:patron AS text)
				       OR p.numero_documento ILIKE CAST(:patron AS text))
				ORDER BY p.apellido_paterno, p.apellido_materno, p.nombres
				LIMIT :limite""")
				.param("anio", anio).param("anioEscolar", anioEscolarId).param("patron", patron)
				.param("limite", limite)
				.query((rs, i) -> {
					total[0] = rs.getLong(6);
					return new EstudianteFila(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
							rs.getString(4), rs.getString(5));
				})
				.list();
		return new PaginaFilas<>(filas, total[0]);
	}

	/**
	 * El estudiante si está activo y no eliminado, con el grado que le toca en el periodo del año {@code anio} y si
	 * puede matricularse en él (ver {@link #GRADO_PARA_EL_PERIODO}).
	 */
	public Optional<EstudianteParaMatricula> estudianteParaMatricula(UUID estudianteId, int anio) {
		return jdbc.sql("""
				SELECT e.id, concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno), p.numero_documento,
				       g.codigo, g.nombre, e.anio_academico, """ + HABILITADO_PARA_EL_PERIODO + """
				, c.continuador AND g.codigo IS NULL
				""" + GRADO_PARA_EL_PERIODO + """
				WHERE e.id = :id AND NOT e.eliminado AND e.estado = 'ACTIVO'""")
				.param("id", estudianteId)
				.param("anio", anio)
				.query((rs, i) -> new EstudianteParaMatricula(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3), rs.getString(4), rs.getString(5), rs.getInt(6), rs.getBoolean(7),
						rs.getBoolean(8)))
				.optional();
	}

	/**
	 * {@code gradoCodigo} y {@code grado} son los del periodo (null si egresa). {@code habilitado}: puede matricularse
	 * en el periodo. {@code egresa}: cursó 5.° de secundaria el año anterior.
	 */
	public record EstudianteParaMatricula(UUID id, String nombre, String documento, String gradoCodigo, String grado,
			int anioAcademico, boolean habilitado, boolean egresa) {
	}

	/** La matrícula que se acaba de confirmar: de qué estudiante es, de qué año y en qué grado. */
	public record CursoMatriculado(UUID estudianteId, int anio, String gradoCodigo) {
	}

	public Optional<CursoMatriculado> cursoMatriculado(UUID matriculaId) {
		return jdbc.sql("""
				SELECT m.estudiante_id, a.anio, m.grado_codigo
				FROM matricula.matricula m JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.id = ? AND m.estado = 'MATRICULADO'""")
				.param(matriculaId)
				.query((rs, i) -> new CursoMatriculado(rs.getObject(1, UUID.class), rs.getInt(2), rs.getString(3)))
				.optional();
	}

	public boolean tieneMatricula(UUID estudianteId, UUID anioEscolarId) {
		return jdbc.sql("SELECT count(*) FROM matricula.matricula WHERE estudiante_id = ? AND anio_escolar_id = ?")
				.params(estudianteId, anioEscolarId).query(Integer.class).single() > 0;
	}

	/** CONTINUADOR si ya estuvo matriculado (o se retiró habiendo estado matriculado) en un año anterior. */
	public boolean fueMatriculadoAntes(UUID estudianteId, int anio) {
		return jdbc.sql("""
				SELECT count(*) FROM matricula.matricula m
				JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.estudiante_id = ? AND a.anio < ? AND m.estado IN ('MATRICULADO', 'RETIRADO')""")
				.params(estudianteId, anio).query(Integer.class).single() > 0;
	}

	public record ApoderadoFila(String nombre, String celular, String correo) {
	}

	/** HU-32: documento del estudiante y tutor de la sección ({@code tutor} null sin sección o sin tutor). */
	public record DocumentoYTutorFila(String documento, String tutor) {
	}

	public Optional<DocumentoYTutorFila> documentoYTutor(UUID estudianteId, UUID seccionId) {
		return jdbc.sql("""
				SELECT p.numero_documento,
				       (SELECT concat_ws(' ', tp.nombres, tp.apellido_paterno, tp.apellido_materno)
				        FROM configuracion.seccion s
				        JOIN seguridad.usuario u ON u.id = s.tutor_id
				        JOIN personas.persona tp ON tp.id = u.persona_id
				        WHERE s.id = :seccion)
				FROM estudiantes.estudiante e JOIN personas.persona p ON p.id = e.persona_id
				WHERE e.id = :estudiante""")
				.param("seccion", seccionId)
				.param("estudiante", estudianteId)
				.query((rs, i) -> new DocumentoYTutorFila(rs.getString(1), rs.getString(2)))
				.optional();
	}

	/** El responsable de la matrícula (el apoderado de Figma): quien paga y firma. */
	public Optional<ApoderadoFila> responsableDe(UUID estudianteId) {
		return jdbc.sql("""
				SELECT concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno), p.celular, p.correo
				FROM estudiantes.vinculo_familiar v
				JOIN personas.persona p ON p.id = v.persona_id
				WHERE v.estudiante_id = ? AND v.es_responsable_matricula""")
				.param(estudianteId)
				.query((rs, i) -> new ApoderadoFila(rs.getString(1), rs.getString(2), rs.getString(3)))
				.optional();
	}

	/** Un cambio de sección del historial (HU-26); {@code motivo} es el texto guardado, con su observación. */
	public record CambioSeccionFila(UUID id, String origen, String destino, String motivo, String realizadoPor,
			OffsetDateTime realizadoEn) {
	}

	/** Cambios de sección de la matrícula, del más reciente al más antiguo. */
	public List<CambioSeccionFila> cambiosDeSeccion(UUID matriculaId) {
		return jdbc.sql("""
				SELECT c.id,
				       split_part(so.grado_codigo, '-', 2) || '.° ' || so.nombre,
				       split_part(sd.grado_codigo, '-', 2) || '.° ' || sd.nombre,
				       c.motivo,
				       concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno),
				       c.realizado_en
				FROM matricula.cambio_seccion c
				JOIN configuracion.seccion so ON so.id = c.seccion_origen_id
				JOIN configuracion.seccion sd ON sd.id = c.seccion_destino_id
				LEFT JOIN seguridad.usuario u ON u.id = c.realizado_por
				LEFT JOIN personas.persona p ON p.id = u.persona_id
				WHERE c.matricula_id = ?
				ORDER BY c.realizado_en DESC, c.id""")
				.param(matriculaId)
				.query((rs, i) -> new CambioSeccionFila(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3), rs.getString(4), rs.getString(5), rs.getObject(6, OffsetDateTime.class)))
				.list();
	}

	public record ContactoFila(String nombre, String parentesco, String celular) {
	}

	public Optional<ContactoFila> contactoDeEmergencia(UUID estudianteId) {
		return jdbc.sql("""
				SELECT nombre_completo, parentesco, celular FROM estudiantes.contacto_emergencia
				WHERE estudiante_id = ? ORDER BY orden LIMIT 1""")
				.param(estudianteId)
				.query((rs, i) -> new ContactoFila(rs.getString(1), rs.getString(2), rs.getString(3)))
				.optional();
	}

	public record FichaMedicaFila(boolean tieneAlergias, String alergiasAlimentarias, String alergiasMedicamentosas,
			boolean tieneEnfermedad, String enfermedadDetalle, boolean tomaMedicamento, String medicamentoDetalle) {
	}

	public Optional<FichaMedicaFila> fichaMedica(UUID estudianteId) {
		return jdbc.sql("""
				SELECT tiene_alergias, alergias_alimentarias, alergias_medicamentosas, tiene_enfermedad,
				       enfermedad_detalle, toma_medicamento, medicamento_detalle
				FROM estudiantes.ficha_medica WHERE estudiante_id = ?""")
				.param(estudianteId)
				.query((rs, i) -> new FichaMedicaFila(rs.getBoolean(1), rs.getString(2), rs.getString(3),
						rs.getBoolean(4), rs.getString(5), rs.getBoolean(6), rs.getString(7)))
				.optional();
	}

	public record DocumentoRequeridoFila(UUID id, String nombre, String descripcion, boolean tienePlantilla) {
	}

	public List<DocumentoRequeridoFila> documentosRequeridosDe(UUID periodoId) {
		return jdbc.sql("""
				SELECT id, nombre, descripcion, plantilla_contenido IS NOT NULL
				FROM matricula.documento_requerido WHERE periodo_matricula_id = ? ORDER BY orden, nombre""")
				.param(periodoId)
				.query((rs, i) -> new DocumentoRequeridoFila(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3), rs.getBoolean(4)))
				.list();
	}

	public record MatriculaDetalleFila(UUID id, String estado, String codigo, String tipo, UUID estudianteId,
			String nombre, String documento, String gradoCodigo, String grado, UUID seccionId, UUID anioEscolarId,
			int anio, UUID periodoId, boolean extemporanea, String motivoExtemporanea, LocalDate fechaRetiro,
			String motivoRetiro, LocalDate fechaConfirmacion) {
	}

	/** La matrícula con su estudiante, grado, año y el periodo de matrícula de ese año. */
	public Optional<MatriculaDetalleFila> matriculaDetalle(UUID matriculaId) {
		return jdbc.sql("""
				SELECT m.id, m.estado, m.codigo, m.tipo_estudiante, e.id,
				       concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno), p.numero_documento,
				       g.codigo, g.nombre, m.seccion_id, a.id, a.anio, pm.id, m.extemporanea, m.motivo_extemporanea,
				       m.fecha_retiro, m.motivo_retiro, (m.confirmado_en AT TIME ZONE 'America/Lima')::date
				FROM matricula.matricula m
				JOIN estudiantes.estudiante e ON e.id = m.estudiante_id
				JOIN personas.persona p ON p.id = e.persona_id
				JOIN configuracion.grado g ON g.codigo = m.grado_codigo
				JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				JOIN matricula.periodo_matricula pm ON pm.anio_escolar_id = a.id
				WHERE m.id = ?""")
				.param(matriculaId)
				.query((rs, i) -> new MatriculaDetalleFila(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3), rs.getString(4), rs.getObject(5, UUID.class), rs.getString(6),
						rs.getString(7), rs.getString(8), rs.getString(9), rs.getObject(10, UUID.class),
						rs.getObject(11, UUID.class), rs.getInt(12), rs.getObject(13, UUID.class), rs.getBoolean(14),
						rs.getString(15), rs.getObject(16, LocalDate.class), rs.getString(17),
						rs.getObject(18, LocalDate.class)))
				.optional();
	}

	/** Retiro: la matrícula MATRICULADO más reciente del estudiante (la del año que cursa), si tiene. */
	public Optional<UUID> matriculaParaRetiro(UUID estudianteId) {
		return jdbc.sql("""
				SELECT m.id
				FROM matricula.matricula m
				JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.estudiante_id = ? AND m.estado = 'MATRICULADO'
				ORDER BY a.anio DESC
				LIMIT 1""")
				.param(estudianteId)
				.query((rs, i) -> rs.getObject(1, UUID.class))
				.optional();
	}

	public record DocumentoGuardadoFila(UUID documentoRequeridoId, String nombreArchivo, String tipoMime,
			int tamanoBytes, String estado, String observacion, OffsetDateTime subidoEn) {
	}

	public List<DocumentoGuardadoFila> documentosGuardados(UUID matriculaId) {
		return jdbc.sql("""
				SELECT documento_requerido_id, nombre_archivo, tipo_mime, tamano_bytes, estado, observacion, subido_en
				FROM matricula.documento_matricula WHERE matricula_id = ?""")
				.param(matriculaId)
				.query((rs, i) -> new DocumentoGuardadoFila(rs.getObject(1, UUID.class), rs.getString(2),
						rs.getString(3), rs.getInt(4), rs.getString(5), rs.getString(6),
						rs.getObject(7, OffsetDateTime.class)))
				.list();
	}

	public record ArchivoFila(String nombre, String tipoMime, byte[] contenido) {
	}

	public Optional<ArchivoFila> archivoDelDocumento(UUID matriculaId, UUID documentoRequeridoId) {
		return jdbc.sql("""
				SELECT nombre_archivo, tipo_mime, contenido FROM matricula.documento_matricula
				WHERE matricula_id = ? AND documento_requerido_id = ?""")
				.params(matriculaId, documentoRequeridoId)
				.query((rs, i) -> new ArchivoFila(rs.getString(1), rs.getString(2), rs.getBytes(3)))
				.optional();
	}

	/** Documentos subidos que no fueron observados (en revisión o aprobados). */
	public int documentosEntregados(UUID matriculaId) {
		return jdbc.sql("""
				SELECT count(*) FROM matricula.documento_matricula
				WHERE matricula_id = ? AND estado <> 'OBSERVADO'""")
				.param(matriculaId)
				.query(Integer.class)
				.single();
	}
}
