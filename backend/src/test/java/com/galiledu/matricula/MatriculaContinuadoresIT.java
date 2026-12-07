package com.galiledu.matricula;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.galiledu.PruebaIntegracion;
import com.galiledu.estudiantes.aplicacion.ServicioEstudiantes;
import com.galiledu.matricula.infraestructura.ConsultasMatricula;

/**
 * Quién se matricula en el periodo y en qué grado. Datos de prueba: 2026 activo y periodo 2027; Sofía Paredes está
 * MATRICULADA en 4.° de secundaria de 2026 (continuadora: pasa a 5.°) y Valeria Sánchez en 5.° de secundaria de 2026
 * (egresa). Mateo ya tiene matrícula 2027.
 */
class MatriculaContinuadoresIT extends PruebaIntegracion {
	private static final UUID SOFIA = UUID.fromString("20000000-0000-0000-0000-000000000002");
	private static final UUID VALERIA = UUID.fromString("20000000-0000-0000-0000-000000000003");
	private static final String APODERADO = "U20260003";
	private static final String ANIO_2025 = "30000000-0000-0000-0000-000000002025";
	private static final String ANIO_2026 = "30000000-0000-0000-0000-000000002026";
	private static final String ANIO_2027 = "30000000-0000-0000-0000-000000002027";

	@Autowired
	private JdbcClient jdbc;
	@Autowired
	private EntityManager em;
	@Autowired
	private ConsultasMatricula consultas;
	@Autowired
	private ServicioEstudiantes estudiantes;

	private int contador = 0;

	private UUID periodoDe(int anio) {
		return jdbc.sql("""
				SELECT pm.id FROM matricula.periodo_matricula pm
				JOIN configuracion.anio_escolar a ON a.id = pm.anio_escolar_id WHERE a.anio = ?""")
				.param(anio).query(UUID.class).single();
	}

	/** Un estudiante activo con la ficha en el año y grado indicados, sin matrícula. */
	private UUID estudiante(int anio, String gradoCodigo, String nombres) {
		UUID persona = jdbc.sql("""
				INSERT INTO personas.persona (tipo_documento, numero_documento, apellido_paterno, nombres)
				VALUES ('DNI', ?, 'Continuador', ?) RETURNING id""")
				.params("9800%04d".formatted(++contador), nombres).query(UUID.class).single();
		return jdbc.sql("""
				INSERT INTO estudiantes.estudiante (persona_id, anio_academico, grado_codigo)
				VALUES (?, ?, ?) RETURNING id""").params(persona, anio, gradoCodigo).query(UUID.class).single();
	}

	/** Una matrícula ya hecha (con su código, como exige la base) en el año escolar indicado. */
	private UUID matricula(UUID estudiante, String anioEscolarId, String gradoCodigo, String estado, String tipo) {
		return jdbc.sql("""
				INSERT INTO matricula.matricula (estudiante_id, anio_escolar_id, grado_codigo, seccion_id,
				                                 tipo_estudiante, estado, codigo)
				VALUES (?, CAST(? AS uuid), ?, (SELECT id FROM configuracion.seccion LIMIT 1), ?, ?, ?)
				RETURNING id""")
				.params(estudiante, anioEscolarId, gradoCodigo, tipo, estado, "MAT-2099-%04d".formatted(++contador))
				.query(UUID.class).single();
	}

	private org.springframework.test.web.servlet.ResultActions buscar(String texto) throws Exception {
		return mvc.perform(conToken(get("/matricula/periodos/{id}/estudiantes", periodoDe(2027)).param("texto", texto),
				token(PERSONAL_ADMINISTRATIVO)));
	}

	@DisplayName("Un alumno matriculado el año anterior aparece para el periodo con el grado siguiente")
	@Test
	void unContinuadorApareceConElGradoSiguiente() throws Exception {
		buscar("Sofía Paredes")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estudiantes", hasSize(1)))
				.andExpect(jsonPath("$.estudiantes[0].grado").value("5.° de secundaria"));
	}

	@DisplayName("Al pasar de 6.° de primaria sigue en 1.° de secundaria")
	@Test
	void deSextoDePrimariaPasaAPrimeroDeSecundaria() throws Exception {
		UUID lucia = estudiante(2026, "PRI-6", "Lucía");
		matricula(lucia, ANIO_2026, "PRI-6", "MATRICULADO", "NUEVO");
		assertThat(consultas.estudianteParaMatricula(lucia, 2027)).get()
				.satisfies(e -> {
					assertThat(e.habilitado()).isTrue();
					assertThat(e.gradoCodigo()).isEqualTo("SEC-1");
				});
	}

	@DisplayName("Quien cursó 5.° de secundaria egresa y no se matricula")
	@Test
	void quienCursoQuintoDeSecundariaEgresa() throws Exception {
		buscar("Valeria").andExpect(jsonPath("$.estudiantes", empty()));
		mvc.perform(conToken(get("/matricula/periodos/{id}/estudiantes/{e}/preparacion", periodoDe(2027), VALERIA),
				token(PERSONAL_ADMINISTRATIVO)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message", containsString("terminó 5.° de secundaria")));
	}

	@DisplayName("Un inscrito para un año que no llegó a matricularse aparece con el grado de su ficha")
	@Test
	void unInscritoSinMatricularApareceConSuGrado() throws Exception {
		estudiante(2026, "SEC-2", "Rodrigo");
		buscar("Rodrigo")
				.andExpect(jsonPath("$.estudiantes", hasSize(1)))
				.andExpect(jsonPath("$.estudiantes[0].grado").value("2.° de secundaria"));
	}

	@DisplayName("Un matriculado hace dos años que no siguió no aparece")
	@Test
	void unMatriculadoHaceDosAniosNoAparece() throws Exception {
		UUID andres = estudiante(2025, "SEC-1", "Andrés");
		jdbc.sql("""
				INSERT INTO configuracion.anio_escolar (id, anio, fecha_inicio, fecha_fin, regimen, estado)
				VALUES (CAST(? AS uuid), 2025, DATE '2025-03-01', DATE '2025-12-20', 'BIMESTRAL', 'CERRADO')
				ON CONFLICT DO NOTHING""").param(ANIO_2025).update();
		matricula(andres, ANIO_2025, "SEC-1", "MATRICULADO", "NUEVO");
		buscar("Andrés").andExpect(jsonPath("$.estudiantes", empty()));
	}

	@DisplayName("Un inscrito para un año posterior al periodo no aparece")
	@Test
	void unInscritoParaUnAnioPosteriorNoAparece() throws Exception {
		estudiante(2028, "SEC-1", "Bruno");
		buscar("Bruno").andExpect(jsonPath("$.estudiantes", empty()));
	}

	@DisplayName("La matrícula del continuador se registra en el grado siguiente como continuador")
	@Test
	void laMatriculaDelContinuadorVaAlGradoSiguiente() throws Exception {
		jdbc.sql("UPDATE matricula.periodo_matricula SET cierre = now() + interval '30 days' WHERE id = ?")
				.param(periodoDe(2027)).update();
		em.clear();
		mvc.perform(conToken(multipart("/matricula/periodos/{id}/matriculas", periodoDe(2027))
				.param("estudianteId", SOFIA.toString()), token(PERSONAL_ADMINISTRATIVO)))
				.andExpect(status().isOk());
		assertThat(jdbc.sql("""
				SELECT m.grado_codigo || ' ' || m.tipo_estudiante FROM matricula.matricula m
				JOIN configuracion.anio_escolar a ON a.id = m.anio_escolar_id
				WHERE m.estudiante_id = ? AND a.anio = 2027""").param(SOFIA).query(String.class).single())
				.isEqualTo("SEC-5 CONTINUADOR");
		// Hasta que quede MATRICULADA, su ficha sigue en el año que cursa.
		assertThat(fichaDe(SOFIA)).isEqualTo("2026 SEC-4");
	}

	@DisplayName("Al confirmarse la matrícula la ficha pasa al año y al grado de la matrícula")
	@Test
	void alConfirmarseLaMatriculaLaFichaPasaAlNuevoAnio() throws Exception {
		UUID matricula = matricula(SOFIA, ANIO_2027, "SEC-5", "MATRICULADO", "CONTINUADOR");
		var curso = consultas.cursoMatriculado(matricula).orElseThrow();

		estudiantes.cursarAnio(curso.estudianteId(), curso.anio(), curso.gradoCodigo());
		em.flush();
		em.clear();

		assertThat(fichaDe(SOFIA)).isEqualTo("2027 SEC-5");
		// Con la ficha en 2027 y su matrícula de ese año, ya no se ofrece para 2027.
		buscar("Sofía Paredes").andExpect(jsonPath("$.estudiantes", empty()));
	}

	@DisplayName("El apoderado de un continuador puede iniciar su matrícula y ve el grado siguiente")
	@Test
	void elApoderadoDeUnContinuadorVeElGradoSiguiente() throws Exception {
		// Sin la deuda de septiembre, nada le impide matricularse.
		jdbc.sql("UPDATE matricula.periodo_matricula SET bloquear_por_morosidad = false WHERE id = ?")
				.param(periodoDe(2027)).update();
		jdbc.sql("UPDATE matricula.periodo_matricula SET cierre = now() + interval '30 days' WHERE id = ?")
				.param(periodoDe(2027)).update();
		mvc.perform(conToken(get("/matricula/apoderado/estudiantes/{id}/estado", SOFIA), token(APODERADO)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estudiante.grado").value("5.° de secundaria"))
				.andExpect(jsonPath("$.impedimentos[*].tipo", not(hasItem("INSCRIPCION"))))
				.andExpect(jsonPath("$.puedeContinuar").value(true));
	}

	private String fichaDe(UUID estudiante) {
		return jdbc.sql("SELECT anio_academico || ' ' || grado_codigo FROM estudiantes.estudiante WHERE id = ?")
				.param(estudiante).query(String.class).single();
	}
}
