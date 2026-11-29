package com.galiledu.academico.infraestructura;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * HU-70 · Nota de conducta. Lee configuracion.seccion, configuracion.periodo_academico y matricula.matricula por SQL de
 * solo lectura. La condición de "tutor de" es la misma de {@code VinculosUsuarioSql.tutorDe} (Usuarios) y de
 * Asistencia: sección ACTIVA del año ACTIVO, como tutor o cotutor.
 */
@Repository
public class RepositorioConducta {
	private final JdbcClient jdbc;

	public RepositorioConducta(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public record SeccionFila(UUID id, UUID anioEscolarId, int anio, String grado, String nombre, String cargo) {
	}

	public record PeriodoFila(UUID id, int numero, String nombre, LocalDate fechaInicio, LocalDate fechaFin,
			LocalDate fechaLimiteNotas) {
	}

	public record EstudianteFila(UUID matriculaId, UUID estudianteId, String nombres, String apellidos,
			String documento, String nivel, int modificaciones) {
	}

	public record ModificacionFila(String nivelAnterior, String nivelNuevo, String motivo, String modificadoPor,
			Instant modificadoEn) {
	}

	private static final String SECCIONES = """
			SELECT s.id, a.id AS anio_escolar_id, a.anio, g.nombre AS grado, s.nombre,
			       CASE WHEN s.tutor_id = :usuarioId THEN 'TUTOR' ELSE 'COTUTOR' END AS cargo
			FROM configuracion.seccion s
			JOIN configuracion.anio_escolar a ON a.id = s.anio_escolar_id
			JOIN configuracion.grado g ON g.codigo = s.grado_codigo
			WHERE a.estado = 'ACTIVO' AND s.estado = 'ACTIVA'
			  AND (s.tutor_id = :usuarioId OR s.cotutor_id = :usuarioId)
			""";

	/** Secciones del año activo de las que el usuario es tutor o cotutor, por grado y nombre. */
	public List<SeccionFila> seccionesDelTutor(UUID usuarioId) {
		return jdbc.sql(SECCIONES + " ORDER BY g.orden, s.nombre").param("usuarioId", usuarioId)
				.query(SeccionFila.class).list();
	}

	public Optional<SeccionFila> seccionDelTutor(UUID usuarioId, UUID seccionId) {
		return jdbc.sql(SECCIONES + " AND s.id = :seccionId").param("usuarioId", usuarioId)
				.param("seccionId", seccionId).query(SeccionFila.class).optional();
	}

	public List<PeriodoFila> periodos(UUID anioEscolarId) {
		return jdbc.sql("""
				SELECT id, numero, nombre, fecha_inicio, fecha_fin, fecha_limite_notas
				FROM configuracion.periodo_academico
				WHERE anio_escolar_id = ?
				ORDER BY numero""").param(anioEscolarId).query(PeriodoFila.class).list();
	}

	/** Estudiantes MATRICULADO de la sección, por apellidos, con su nota del periodo y cuántos cambios tiene. */
	public List<EstudianteFila> estudiantes(UUID seccionId, UUID periodoId) {
		return jdbc.sql("""
				SELECT m.id AS matricula_id, e.id AS estudiante_id, p.nombres,
				       concat_ws(' ', p.apellido_paterno, p.apellido_materno) AS apellidos,
				       p.numero_documento AS documento, nc.nivel,
				       (SELECT count(*) FROM academico.modificacion_conducta mc
				        WHERE mc.matricula_id = m.id AND mc.periodo_id = :periodoId) AS modificaciones
				FROM matricula.matricula m
				JOIN estudiantes.estudiante e ON e.id = m.estudiante_id
				JOIN personas.persona p ON p.id = e.persona_id
				LEFT JOIN academico.nota_conducta nc ON nc.matricula_id = m.id AND nc.periodo_id = :periodoId
				WHERE m.seccion_id = :seccionId AND m.estado = 'MATRICULADO'
				ORDER BY p.apellido_paterno, p.apellido_materno, p.nombres""")
				.param("seccionId", seccionId).param("periodoId", periodoId)
				.query(EstudianteFila.class).list();
	}

	public boolean matriculadoEnSeccion(UUID matriculaId, UUID seccionId) {
		return jdbc.sql("""
				SELECT EXISTS (SELECT 1 FROM matricula.matricula
				               WHERE id = ? AND seccion_id = ? AND estado = 'MATRICULADO')""")
				.params(matriculaId, seccionId).query(Boolean.class).single();
	}

	/** Nivel actual, bloqueando la fila para que dos cambios simultáneos no lean el mismo "antes". */
	public Optional<String> nivelParaCambiar(UUID matriculaId, UUID periodoId) {
		return jdbc.sql("""
				SELECT nivel FROM academico.nota_conducta
				WHERE matricula_id = ? AND periodo_id = ?
				FOR UPDATE""").params(matriculaId, periodoId).query(String.class).optional();
	}

	/**
	 * Registra la nota si el estudiante aún no la tiene. Devuelve el nivel que queda guardado: el nuevo, o el que otro
	 * tutor registró antes (ON CONFLICT DO NOTHING no pisa una nota existente).
	 */
	public String registrarSiFalta(UUID matriculaId, UUID periodoId, UUID anioEscolarId, String nivel,
			UUID usuarioId) {
		jdbc.sql("""
				INSERT INTO academico.nota_conducta (matricula_id, periodo_id, anio_escolar_id, nivel, registrado_por)
				VALUES (?, ?, ?, ?, ?)
				ON CONFLICT (matricula_id, periodo_id) DO NOTHING""")
				.params(matriculaId, periodoId, anioEscolarId, nivel, usuarioId).update();
		return jdbc.sql("SELECT nivel FROM academico.nota_conducta WHERE matricula_id = ? AND periodo_id = ?")
				.params(matriculaId, periodoId).query(String.class).single();
	}

	public void cambiar(UUID matriculaId, UUID periodoId, String nivel, UUID usuarioId) {
		jdbc.sql("""
				UPDATE academico.nota_conducta
				SET nivel = ?, modificado_por = ?, modificado_en = now()
				WHERE matricula_id = ? AND periodo_id = ?""").params(nivel, usuarioId, matriculaId, periodoId)
				.update();
	}

	public void registrarModificacion(UUID matriculaId, UUID periodoId, String anterior, String nuevo, String motivo,
			UUID usuarioId) {
		jdbc.sql("""
				INSERT INTO academico.modificacion_conducta
				    (matricula_id, periodo_id, nivel_anterior, nivel_nuevo, motivo, modificado_por, modificado_en)
				VALUES (?, ?, ?, ?, ?, ?, clock_timestamp())""")
				.params(matriculaId, periodoId, anterior, nuevo, motivo, usuarioId)
				.update();
	}

	/** Nota de conducta de una matrícula en cada periodo que ya la tiene: periodo → nivel. */
	public Map<UUID, String> notasDeMatricula(UUID matriculaId) {
		return jdbc.sql("SELECT periodo_id, nivel FROM academico.nota_conducta WHERE matricula_id = ?")
				.param(matriculaId)
				.query((rs, i) -> Map.entry(rs.getObject(1, UUID.class), rs.getString(2))).list().stream()
				.collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
	}

	/** Historial de la nota de un estudiante en un periodo, del cambio más reciente al más antiguo. */
	public List<ModificacionFila> historial(UUID matriculaId, UUID periodoId) {
		return jdbc.sql("""
				SELECT mc.nivel_anterior, mc.nivel_nuevo, mc.motivo,
				       concat_ws(' ', p.nombres, p.apellido_paterno, p.apellido_materno) AS modificado_por,
				       mc.modificado_en
				FROM academico.modificacion_conducta mc
				JOIN seguridad.usuario u ON u.id = mc.modificado_por
				JOIN personas.persona p ON p.id = u.persona_id
				WHERE mc.matricula_id = ? AND mc.periodo_id = ?
				ORDER BY mc.modificado_en DESC, mc.id""").params(matriculaId, periodoId)
				.query(ModificacionFila.class).list();
	}
}
