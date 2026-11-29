package com.galiledu.academico;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.galiledu.configuracion.PruebaIntegracionConfiguracion;
import com.galiledu.configuracion.RelojPrueba;

/**
 * HU-70 · Nota de conducta por periodo. Datos de prueba: María Fernández (U20260004) es tutora de 1.° de secundaria A
 * de 2026, con 3 estudiantes MATRICULADO. El reloj está fijo en el 15/09/2026: el III Bimestre (03/08 al 09/10, notas
 * hasta el 16/10) está en curso, el II ya pasó su fecha límite (31/07) y el IV empieza el 19/10.
 */
class ConductaIT extends PruebaIntegracionConfiguracion {
	private static final String TUTORA = DOCENTE;
	private static final String ANIO_2026 = "30000000-0000-0000-0000-000000002026";
	private static final String ANIO_2027 = "30000000-0000-0000-0000-000000002027";

	@Autowired
	private JdbcClient jdbc;
	@Autowired
	private RelojPrueba reloj;

	private String seccion;
	private List<String> matriculas;

	@BeforeEach
	void cargarSeccion() {
		seccion = jdbc.sql("""
				SELECT s.id::text FROM configuracion.seccion s
				JOIN configuracion.anio_escolar a ON a.id = s.anio_escolar_id
				JOIN seguridad.usuario u ON u.id = s.tutor_id
				WHERE a.anio = 2026 AND u.nombre_usuario = ?""").param(TUTORA).query(String.class).single();
		matriculas = jdbc.sql("""
				SELECT m.id::text FROM matricula.matricula m
				JOIN estudiantes.estudiante e ON e.id = m.estudiante_id
				JOIN personas.persona p ON p.id = e.persona_id
				WHERE m.seccion_id = ?::uuid AND m.estado = 'MATRICULADO'
				ORDER BY p.apellido_paterno, p.apellido_materno, p.nombres""").param(seccion).query(String.class)
				.list();
		assertThat(matriculas).hasSize(3);
	}

	@DisplayName("La tutora ve su sección con los periodos del año y su plazo")
	@Test
	void laTutoraVeSuSeccionConLosPeriodos() throws Exception {
		mvc.perform(conToken(get("/conducta/secciones"), token(TUTORA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].grado").value("1.° de secundaria"))
				.andExpect(jsonPath("$[0].nombre").value("A"))
				.andExpect(jsonPath("$[0].cargo").value("TUTOR"))
				.andExpect(jsonPath("$[0].periodos", hasSize(4)))
				.andExpect(jsonPath("$[0].periodos[1].estado").value("CERRADO"))
				.andExpect(jsonPath("$[0].periodos[1].abierto").value(false))
				.andExpect(jsonPath("$[0].periodos[1].modificable").value(true))
				.andExpect(jsonPath("$[0].periodos[2].estado").value("EN_CURSO"))
				.andExpect(jsonPath("$[0].periodos[2].abierto").value(true))
				.andExpect(jsonPath("$[0].periodos[3].estado").value("PLANIFICADO"))
				.andExpect(jsonPath("$[0].periodos[3].modificable").value(false));
	}

	@DisplayName("Sin registrar, todos los estudiantes salen sin nota")
	@Test
	void sinRegistrarTodosSalenSinNota() throws Exception {
		mvc.perform(conToken(get(ruta(3)), token(TUTORA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.periodo.nombre").value("III Bimestre"))
				.andExpect(jsonPath("$.registrados").value(0))
				.andExpect(jsonPath("$.total").value(3))
				.andExpect(jsonPath("$.estudiantes", hasSize(3)))
				.andExpect(jsonPath("$.estudiantes[0].nivel").value(nullValue()));
	}

	@DisplayName("Registra en lote la conducta con niveles AD, A, B o C")
	@Test
	void registraEnLote() throws Exception {
		mvc.perform(conToken(put(ruta(3)), token(TUTORA), lote("AD", "A", "B")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.registrados").value(3))
				.andExpect(jsonPath("$.estudiantes[0].nivel").value("AD"))
				.andExpect(jsonPath("$.estudiantes[0].significado").value("Logro destacado"))
				.andExpect(jsonPath("$.estudiantes[2].nivel").value("B"))
				.andExpect(jsonPath("$.estudiantes[2].modificaciones").value(0));
	}

	@DisplayName("El lote puede dejar estudiantes para después y repetir la misma nota no cambia nada")
	@Test
	void elLoteCompletaPocoAPoco() throws Exception {
		String tutora = token(TUTORA);
		mvc.perform(conToken(put(ruta(3)), tutora, lote("A", null, null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.registrados").value(1));
		mvc.perform(conToken(put(ruta(3)), tutora, lote("A", "B", "C")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.registrados").value(3))
				.andExpect(jsonPath("$.estudiantes[0].modificaciones").value(0));
	}

	@DisplayName("El lote no cambia una nota ya registrada")
	@Test
	void elLoteNoCambiaUnaNotaRegistrada() throws Exception {
		String tutora = token(TUTORA);
		mvc.perform(conToken(put(ruta(3)), tutora, lote("A", "A", "A"))).andExpect(status().isOk());
		mvc.perform(conToken(put(ruta(3)), tutora, lote("B", "A", "A")))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value(
						"Una de las notas ya está registrada: para cambiarla usa «Modificar» e indica el motivo."));
	}

	@DisplayName("Solo acepta los niveles AD, A, B o C")
	@Test
	void soloAceptaNivelesDeLogro() throws Exception {
		mvc.perform(conToken(put(ruta(3)), token(TUTORA), lote("A", "D", "A")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("La conducta se califica con un nivel AD, A, B o C."));
		assertThat(notasGuardadas()).isZero();
	}

	@DisplayName("Rechaza estudiantes de otra sección o repetidos")
	@Test
	void rechazaEstudiantesAjenosORepetidos() throws Exception {
		String tutora = token(TUTORA);
		mvc.perform(conToken(put(ruta(3)), tutora, """
				{"notas":[{"matriculaId":"30000000-0000-0000-0000-000000000099","nivel":"A"}]}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Uno de los estudiantes no pertenece a la sección."));
		mvc.perform(conToken(put(ruta(3)), tutora, """
				{"notas":[{"matriculaId":"%1$s","nivel":"A"},{"matriculaId":"%1$s","nivel":"B"}]}"""
				.formatted(matriculas.get(0))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("Cada estudiante debe aparecer una sola vez."));
	}

	@DisplayName("No se registra la conducta de un periodo que aún no empieza")
	@Test
	void noSeRegistraUnPeriodoFuturo() throws Exception {
		mvc.perform(conToken(put(ruta(4)), token(TUTORA), lote("A", "A", "A")))
				.andExpect(status().isConflict())
				.andExpect(
						jsonPath("$.message").value("El periodo aún no empieza: todavía no se registra su conducta."));
		mvc.perform(conToken(put(estudiante(4, 0)), token(TUTORA), modificacion("A", "Motivo suficiente")))
				.andExpect(status().isConflict());
	}

	@DisplayName("Después de la fecha límite el lote está cerrado y se registra con motivo")
	@Test
	void fueraDePlazoSeRegistraConMotivo() throws Exception {
		String tutora = token(TUTORA);
		mvc.perform(conToken(put(ruta(2)), tutora, lote("A", "A", "A")))
				.andExpect(status().isConflict());
		mvc.perform(conToken(put(estudiante(2, 0)), tutora, modificacion("A", null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message")
						.value("Explica el motivo (al menos 10 caracteres): queda en el historial."));
		mvc.perform(conToken(put(estudiante(2, 0)), tutora, modificacion("A", "Estuvo con licencia médica")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nivel").value("A"))
				.andExpect(jsonPath("$.modificaciones").value(1));
		mvc.perform(conToken(get(estudiante(2, 0) + "/historial"), tutora))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].nivelAnterior").value(nullValue()))
				.andExpect(jsonPath("$[0].nivelNuevo").value("A"))
				.andExpect(jsonPath("$[0].motivo").value("Estuvo con licencia médica"))
				.andExpect(jsonPath("$[0].modificadoPor").value("María Fernández Ríos"));
	}

	@DisplayName("Modificar una nota exige motivo y deja historial")
	@Test
	void modificarExigeMotivoYDejaHistorial() throws Exception {
		String tutora = token(TUTORA);
		mvc.perform(conToken(put(ruta(3)), tutora, lote("B", "A", "A"))).andExpect(status().isOk());
		mvc.perform(conToken(put(estudiante(3, 0)), tutora, modificacion("A", "corto")))
				.andExpect(status().isBadRequest());
		mvc.perform(conToken(put(estudiante(3, 0)), tutora, modificacion("B", "Repite la misma nota")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("La nueva nota es igual a la actual."));
		mvc.perform(conToken(put(estudiante(3, 0)), tutora, modificacion("A", "Mejoró tras la reunión con padres")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nivel").value("A"))
				.andExpect(jsonPath("$.modificaciones").value(1));
		mvc.perform(conToken(put(estudiante(3, 0)), tutora, modificacion("AD", "Destacó en la semana de valores")))
				.andExpect(status().isOk());
		mvc.perform(conToken(get(estudiante(3, 0) + "/historial"), tutora))
				.andExpect(jsonPath("$", hasSize(2)))
				.andExpect(jsonPath("$[0].nivelAnterior").value("A"))
				.andExpect(jsonPath("$[0].nivelNuevo").value("AD"))
				.andExpect(jsonPath("$[1].nivelAnterior").value("B"));
	}

	@DisplayName("Dentro del plazo, registrar una nota desde «Modificar» no pide motivo")
	@Test
	void registrarEnPlazoNoPideMotivo() throws Exception {
		mvc.perform(conToken(put(estudiante(3, 1)), token(TUTORA), modificacion("C", null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nivel").value("C"))
				.andExpect(jsonPath("$.modificaciones").value(0));
	}

	@DisplayName("Con el año cerrado ya no se modifica")
	@Test
	void conElAnioCerradoNoSeModifica() throws Exception {
		String tutora = token(TUTORA);
		jdbc.sql("UPDATE configuracion.anio_escolar SET estado = 'CERRADO' WHERE id = ?::uuid").param(ANIO_2026)
				.update();
		mvc.perform(conToken(get("/conducta/secciones"), tutora))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(0)));
		mvc.perform(conToken(put(ruta(3)), tutora, lote("A", "A", "A")))
				.andExpect(status().isNotFound());
	}

	@DisplayName("Al día siguiente de la fecha límite el lote se cierra")
	@Test
	void elLoteSeCierraDespuesDeLaFechaLimite() throws Exception {
		reloj.fijarEn(LocalDate.of(2026, 10, 17));
		mvc.perform(conToken(put(ruta(3)), token(TUTORA), lote("A", "A", "A")))
				.andExpect(status().isConflict());
	}

	@DisplayName("Nadie ve la conducta de una sección que no tutora y otros roles no entran")
	@Test
	void permisos() throws Exception {
		mvc.perform(conToken(get("/conducta/secciones/" + UUID.randomUUID() + "/periodos/" + periodo(3)),
				token(TUTORA)))
				.andExpect(status().isNotFound());
		mvc.perform(conToken(get(ruta(3)), token(COORDINADOR)))
				.andExpect(status().isForbidden());
	}

	@DisplayName("El Coordinador ve la conducta de cada periodo en las notas del estudiante y en su libreta")
	@Test
	void elCoordinadorVeLaConducta() throws Exception {
		mvc.perform(conToken(put(ruta(3)), token(TUTORA), lote("AD", "A", "B"))).andExpect(status().isOk());
		String coordinador = token(COORDINADOR);
		mvc.perform(conToken(get("/calificaciones/reportes/matriculas/" + matriculas.get(0) + "/notas"), coordinador))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.periodos[2].conducta").value("AD"))
				.andExpect(jsonPath("$.periodos[0].conducta").value(nullValue()));
		mvc.perform(conToken(get("/calificaciones/reportes/matriculas/" + matriculas.get(0) + "/libreta"),
				coordinador))
				.andExpect(status().isOk());
	}

	@DisplayName("La BD solo guarda niveles AD, A, B o C")
	@Test
	void laBdSoloGuardaNiveles() {
		rechazaPor("ck_nota_conducta_nivel", () -> insertarNota(periodo(3), ANIO_2026, "D"));
	}

	@DisplayName("La BD exige que la matrícula sea del año de la nota")
	@Test
	void laBdExigeLaMatriculaDelAnio() {
		rechazaPor("fk_nota_conducta_matricula", () -> insertarNota(periodo2027(), ANIO_2027, "A"));
	}

	@DisplayName("La BD exige que el periodo sea del año de la nota")
	@Test
	void laBdExigeElPeriodoDelAnio() {
		rechazaPor("fk_nota_conducta_periodo", () -> insertarNota(periodo2027(), ANIO_2026, "A"));
	}

	private String periodo2027() {
		return jdbc.sql("""
				SELECT id::text FROM configuracion.periodo_academico WHERE anio_escolar_id = ?::uuid AND numero = 1""")
				.param(ANIO_2027).query(String.class).single();
	}

	private void insertarNota(String periodoId, String anioId, String nivel) {
		jdbc.sql("""
				INSERT INTO academico.nota_conducta (matricula_id, periodo_id, anio_escolar_id, nivel, registrado_por)
				SELECT ?::uuid, ?::uuid, ?::uuid, ?, u.id FROM seguridad.usuario u WHERE u.nombre_usuario = ?""")
				.params(matriculas.get(0), periodoId, anioId, nivel, TUTORA).update();
	}

	private int notasGuardadas() {
		return jdbc
				.sql("SELECT count(*) FROM academico.nota_conducta WHERE matricula_id IN (?::uuid, ?::uuid, ?::uuid)")
				.params(matriculas.get(0), matriculas.get(1), matriculas.get(2)).query(Integer.class).single();
	}

	private String periodo(int numero) {
		return jdbc.sql("""
				SELECT id::text FROM configuracion.periodo_academico WHERE anio_escolar_id = ?::uuid AND numero = ?""")
				.params(ANIO_2026, numero).query(String.class).single();
	}

	private String ruta(int numeroPeriodo) {
		return "/conducta/secciones/" + seccion + "/periodos/" + periodo(numeroPeriodo);
	}

	private String estudiante(int numeroPeriodo, int indice) {
		return ruta(numeroPeriodo) + "/estudiantes/" + matriculas.get(indice);
	}

	/** Un nivel por estudiante, en el orden de {@link #matriculas}; null no se envía. */
	private String lote(String... niveles) {
		StringBuilder notas = new StringBuilder();
		for (int i = 0; i < niveles.length; i++) {
			if (niveles[i] == null) {
				continue;
			}
			if (!notas.isEmpty()) {
				notas.append(',');
			}
			notas.append("""
					{"matriculaId":"%s","nivel":"%s"}""".formatted(matriculas.get(i), niveles[i]));
		}
		return "{\"notas\":[" + notas + "]}";
	}

	private static String modificacion(String nivel, String motivo) {
		return motivo == null
				? "{\"nivel\":\"%s\"}".formatted(nivel)
				: "{\"nivel\":\"%s\",\"motivo\":\"%s\"}".formatted(nivel, motivo);
	}
}
