package com.galiledu.pagos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.galiledu.configuracion.PruebaIntegracionConfiguracion;

/**
 * Cuotas extraordinarias (fila 31 del plan de pruebas): paseos, excursiones y otras actividades. Datos de prueba: Sofía
 * Paredes (4.° A, compromiso 2026 VIGENTE), Valeria Sánchez (5.° A, matriculada en 2026 sin compromiso) y Mateo
 * Paredes (sin compromiso). El reloj de prueba está en el 15/09/2026.
 */
class CuotaExtraordinariaIT extends PruebaIntegracionConfiguracion {
	private static final String COMPROMISO_SOFIA = "51000000-0000-0000-0000-000000000001";
	private static final String SOFIA = "20000000-0000-0000-0000-000000000002";
	private static final String VALERIA = "20000000-0000-0000-0000-000000000003";
	private static final String MATEO = "20000000-0000-0000-0000-000000000001";
	private static final String COMPROMISO_VALERIA = "51000000-0000-0000-0000-000000000099";

	@Autowired
	private JdbcClient jdbc;
	@Autowired
	private EntityManager em;

	private String token;

	@BeforeEach
	void ingresar() throws Exception {
		token = token(PERSONAL_ADMINISTRATIVO);
	}

	private static String especial(String detalle, String monto, String vence, String motivo) {
		return "{\"detalle\":\"%s\",\"monto\":%s,\"fechaVencimiento\":\"%s\",\"motivo\":\"%s\"}".formatted(detalle,
				monto, vence, motivo);
	}

	private static String masiva(String monto, String vence, String... estudiantes) {
		return """
				{"detalle":"Excursión a Paracas","monto":%s,"fechaVencimiento":"%s",
				 "motivo":"Viaje de promoción","estudianteIds":["%s"]}"""
				.formatted(monto, vence, String.join("\",\"", estudiantes));
	}

	/** Valeria (5.° A) también paga el año: se le crea un compromiso VIGENTE 2026. */
	private void compromisoParaValeria() {
		jdbc.sql("""
				INSERT INTO pagos.compromiso_pago (id, estudiante_id, anio_escolar_id, matricula_id, tarifario_id)
				VALUES (?::uuid, ?::uuid, '30000000-0000-0000-0000-000000002026',
				        '50000000-0000-0000-0000-000000000003', '32000000-0000-0000-0000-000000002026')""")
				.params(COMPROMISO_VALERIA, VALERIA).update();
	}

	private int contar(String sql, Object... params) {
		em.flush();
		return jdbc.sql(sql).params(params).query(Integer.class).single();
	}

	@DisplayName("Agrega una cuota especial al compromiso vigente del alumno")
	@Test
	void agregaUnaCuotaEspecialAlCompromisoVigenteDelAlumno() throws Exception {
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo a Lunahuaná", "85.50", "2026-10-15", "Paseo de integración de 4.° A")))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.nombre").value("Paseo a Lunahuaná"))
				.andExpect(jsonPath("$.montoFinal").value(85.5));

		mvc.perform(conToken(get("/pagos/compromisos/{id}", COMPROMISO_SOFIA), token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.cuotas[?(@.nombre == 'Paseo a Lunahuaná')].concepto").value("EXTRAORDINARIA"))
				.andExpect(jsonPath("$.cuotas[?(@.nombre == 'Paseo a Lunahuaná')].estado").value("PENDIENTE"));
		assertThat(contar("""
				SELECT count(*) FROM pagos.cuota WHERE compromiso_id = ?::uuid AND concepto_codigo = 'EXTRAORDINARIA'
				  AND motivo = 'Paseo de integración de 4.° A' AND lote_id IS NULL AND creado_por IS NOT NULL""",
				COMPROMISO_SOFIA)).isEqualTo(1);
	}

	@DisplayName("No acepta un vencimiento anterior a hoy")
	@Test
	void noAceptaUnVencimientoAnteriorAHoy() throws Exception {
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "50", "2026-09-14", "Paseo")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("La fecha de vencimiento no puede ser anterior a hoy."));
	}

	@DisplayName("Rechaza un monto en cero o sin motivo")
	@Test
	void rechazaUnMontoEnCeroOSinMotivo() throws Exception {
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "0", "2026-10-15", "Paseo")))
				.andExpect(status().isBadRequest());
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "50", "2026-10-15", " ")))
				.andExpect(status().isBadRequest());
		assertThat(contar("SELECT count(*) FROM pagos.cuota WHERE concepto_codigo = 'EXTRAORDINARIA'")).isZero();
	}

	@DisplayName("No agrega cuotas a un compromiso anulado ni a uno inexistente")
	@Test
	void noAgregaCuotasAUnCompromisoAnuladoNiAUnoInexistente() throws Exception {
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_VALERIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "50", "2026-10-15", "Paseo")))
				.andExpect(status().isNotFound());

		jdbc.sql("""
				UPDATE pagos.compromiso_pago SET estado = 'ANULADO', motivo_anulacion = 'Prueba'
				WHERE id = ?::uuid""").param(COMPROMISO_SOFIA).update();
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "50", "2026-10-15", "Paseo")))
				.andExpect(status().isConflict());
	}

	@DisplayName("Lista como destinatarios solo a los alumnos con compromiso vigente del año")
	@Test
	void listaComoDestinatariosSoloALosAlumnosConCompromisoVigenteDelAnio() throws Exception {
		compromisoParaValeria();
		mvc.perform(conToken(get("/pagos/cuotas-extraordinarias/destinatarios"), token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.anio").value(2026))
				.andExpect(jsonPath("$.alumnos", hasSize(2)))
				.andExpect(jsonPath("$.alumnos[0].nombre").value("Sofía Paredes Rojas"))
				.andExpect(jsonPath("$.alumnos[0].gradoCodigo").value("SEC-4"))
				.andExpect(jsonPath("$.alumnos[0].grado").value("4.° de secundaria"))
				.andExpect(jsonPath("$.alumnos[0].seccion").value("A"))
				.andExpect(jsonPath("$.alumnos[1].gradoCodigo").value("SEC-5"))
				.andExpect(jsonPath("$.alumnos[1].compromisoId").value(COMPROMISO_VALERIA));

		mvc.perform(conToken(get("/pagos/cuotas-extraordinarias/destinatarios").param("anio", "2027"), token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.alumnos", hasSize(0)));
	}

	@DisplayName("La cuota masiva crea un lote con una cuota por alumno elegido")
	@Test
	void laCuotaMasivaCreaUnLoteConUnaCuotaPorAlumnoElegido() throws Exception {
		compromisoParaValeria();
		mvc.perform(conToken(post("/pagos/cuotas-extraordinarias/lotes"), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(masiva("120.00", "2026-10-30", SOFIA, VALERIA)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.anio").value(2026))
				.andExpect(jsonPath("$.cuotas").value(2))
				.andExpect(jsonPath("$.total").value(240.0));

		assertThat(contar("""
				SELECT count(*) FROM pagos.lote_cuota l JOIN pagos.cuota q ON q.lote_id = l.id
				WHERE l.detalle = 'Excursión a Paracas' AND l.motivo = 'Viaje de promoción' AND l.monto = 120
				  AND q.concepto_codigo = 'EXTRAORDINARIA' AND q.nombre = 'Excursión a Paracas'
				  AND q.estado = 'PENDIENTE' AND q.fecha_vencimiento = '2026-10-30'""")).isEqualTo(2);
	}

	@DisplayName("La cuota masiva no se cobra a un alumno sin compromiso vigente")
	@Test
	void laCuotaMasivaNoSeCobraAUnAlumnoSinCompromisoVigente() throws Exception {
		mvc.perform(conToken(post("/pagos/cuotas-extraordinarias/lotes"), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(masiva("120.00", "2026-10-30", SOFIA, MATEO)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message")
						.value("Algún alumno elegido no tiene un compromiso de pago vigente en 2026."));
		assertThat(contar("SELECT count(*) FROM pagos.lote_cuota")).isZero();
		assertThat(contar("SELECT count(*) FROM pagos.cuota WHERE concepto_codigo = 'EXTRAORDINARIA'")).isZero();
	}

	@DisplayName("La cuota masiva pide al menos un alumno")
	@Test
	void laCuotaMasivaPideAlMenosUnAlumno() throws Exception {
		mvc.perform(conToken(post("/pagos/cuotas-extraordinarias/lotes"), token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"detalle":"Paseo","monto":10,"fechaVencimiento":"2026-10-30","motivo":"Paseo",
						 "estudianteIds":[]}"""))
				.andExpect(status().isBadRequest());
	}

	@DisplayName("Solo el personal administrativo registra cuotas extraordinarias")
	@Test
	void soloElPersonalAdministrativoRegistraCuotasExtraordinarias() throws Exception {
		String apoderado = token("U20260003");
		mvc.perform(conToken(post("/pagos/compromisos/{id}/cuotas-extraordinarias", COMPROMISO_SOFIA), apoderado)
				.contentType(MediaType.APPLICATION_JSON)
				.content(especial("Paseo", "50", "2026-10-15", "Paseo")))
				.andExpect(status().isForbidden());
		mvc.perform(conToken(get("/pagos/cuotas-extraordinarias/destinatarios"), apoderado))
				.andExpect(status().isForbidden());
	}
}
