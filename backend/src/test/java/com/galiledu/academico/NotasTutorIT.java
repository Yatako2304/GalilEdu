package com.galiledu.academico;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.galiledu.PruebaIntegracion;

/**
 * HU-70 · Notas de la sección a cargo del tutor. María Fernández (U20260004) es tutora de 1.° A de 2026. En el III
 * bimestre, «Resuelve problemas de cantidad» (Aritmética 60 %, Geometría 40 %): Ana Lucía 16 y 11 → 14 (A); Camila
 * Sofía no tiene esas notas → pendiente.
 */
class NotasTutorIT extends PruebaIntegracion {
	private static final String TUTORA = DOCENTE;
	private static final String APODERADO = "U20260003";

	@DisplayName("El consolidado del tutor incluye toda su sección y solo el periodo elegido")
	@Test
	void consolidaElPeriodoDeTodaLaSeccion() throws Exception {
		// La tutoría da acceso aunque ya no dicte ninguno de los cursos de la sección.
		jdbc.sql("DELETE FROM academico.docente_seccion WHERE seccion_id = ?::uuid AND docente_id = ?::uuid")
				.params(datos.seccionA(), DatosNotasPrueba.MARIA_FERNANDEZ).update();
		byte[] archivo = mvc.perform(conToken(get("/calificaciones/tutor/secciones/" + datos.seccionA()
				+ "/consolidado/pdf").param("periodoId", datos.periodo(3)), token(TUTORA)))
				.andExpect(status().isOk())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
						.contentType("application/pdf"))
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
						.string("Content-Disposition",
								org.hamcrest.Matchers.containsString("consolidado-seccion-periodo.pdf")))
				.andReturn().getResponse().getContentAsByteArray();
		try (var pdf = Loader.loadPDF(archivo)) {
			String texto = new PDFTextStripper().getText(pdf).replaceAll("\\s+", " ");
			assertThat(texto).contains("III Bimestre", "Ana Lucía", "Diego José", "Camila Sofía", "14/20",
					"Pendiente", "Aritmética", "Geometría").doesNotContain("IV Bimestre", "Todo el año");
		}
	}

	@DisplayName("El consolidado anual del cotutor incluye todos los periodos y la nota final")
	@Test
	void consolidaTodoElAnioParaElCotutor() throws Exception {
		jdbc.sql("UPDATE configuracion.seccion SET cotutor_id = tutor_id, tutor_id = NULL WHERE id = ?::uuid")
				.param(datos.seccionA()).update();
		byte[] archivo = mvc.perform(conToken(get("/calificaciones/tutor/secciones/" + datos.seccionA()
				+ "/consolidado/pdf"), token(TUTORA))).andExpect(status().isOk())
				.andReturn().getResponse().getContentAsByteArray();
		try (var pdf = Loader.loadPDF(archivo)) {
			assertThat(new PDFTextStripper().getText(pdf).replaceAll("\\s+", " "))
					.contains("Todo el año", "I Bimestre", "IV Bimestre", "Nota final", "Ana Lucía", "Camila Sofía");
		}
	}

	@DisplayName("El consolidado rechaza periodos de otro año y secciones ajenas o inactivas")
	@Test
	void rechazaConsolidadosAjenos() throws Exception {
		String ruta = "/calificaciones/tutor/secciones/" + datos.seccionA() + "/consolidado/pdf";
		String tutora = token(TUTORA);
		String ajeno = jdbc
				.sql("SELECT id::text FROM configuracion.periodo_academico WHERE anio_escolar_id <> ?::uuid LIMIT 1")
				.param(DatosNotasPrueba.ANIO_2026).query(String.class).single();
		mvc.perform(conToken(get(ruta).param("periodoId", ajeno), tutora)).andExpect(status().isBadRequest());
		mvc.perform(conToken(get(ruta).param("periodoId", "invalido"), tutora)).andExpect(status().isBadRequest());
		mvc.perform(conToken(get("/calificaciones/tutor/secciones/" + UUID.randomUUID() + "/consolidado/pdf"), tutora))
				.andExpect(status().isNotFound());
		jdbc.sql("UPDATE configuracion.seccion SET estado = 'INACTIVA' WHERE id = ?::uuid")
				.param(datos.seccionA()).update();
		mvc.perform(conToken(get(ruta), tutora)).andExpect(status().isNotFound());
	}

	@DisplayName("Otros roles no pueden descargar el consolidado de la sección del tutor")
	@Test
	void otrosRolesNoDescarganConsolidado() throws Exception {
		String ruta = "/calificaciones/tutor/secciones/" + datos.seccionA() + "/consolidado/pdf";
		for (String usuario : new String[]{ADMIN, COORDINADOR, PERSONAL_ADMINISTRATIVO, APODERADO}) {
			mvc.perform(conToken(get(ruta), token(usuario))).andExpect(status().isForbidden());
		}
	}

	@Autowired
	private JdbcClient jdbc;

	private DatosNotasPrueba datos;
	private String ana;

	@BeforeEach
	void preparar() {
		datos = new DatosNotasPrueba(jdbc);
		String cantidad = datos.competencia(DatosNotasPrueba.CANTIDAD);
		String aritmetica = datos.item("Aritmética", 3, cantidad, "Examen de cantidad");
		String geometria = datos.item("Geometría", 3, cantidad, "Examen de cantidad");
		ana = datos.matriculaDe("Ana Lucía");
		String diego = datos.matriculaDe("Diego José");
		datos.nota(aritmetica, ana, 16);
		datos.nota(geometria, ana, 11);
		datos.nota(aritmetica, diego, 10);
		datos.nota(geometria, diego, 10);
	}

	@DisplayName("La tutora ve la nota oficial de cada competencia de los estudiantes de su sección")
	@Test
	void laTutoraVeLasNotasDeSuSeccion() throws Exception {
		String cantidad = datos.competencia(DatosNotasPrueba.CANTIDAD);
		String camila = datos.matriculaDe("Camila Sofía");
		String competencia = "$.notas.filas[?(@.matriculaId == '%s')].competencias[?(@.competenciaId == '%s')]";
		mvc.perform(conToken(get("/calificaciones/tutor/secciones/" + datos.seccionA() + "/notas"), token(TUTORA)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.grado").value("1.° de secundaria"))
				.andExpect(jsonPath("$.seccion").value("A"))
				.andExpect(jsonPath("$.notas.competencias[*].competencia", hasItem(DatosNotasPrueba.CANTIDAD)))
				.andExpect(jsonPath(competencia.formatted(ana, cantidad) + ".periodos[2].nota").value(contains("14")))
				.andExpect(jsonPath(competencia.formatted(ana, cantidad) + ".periodos[2].nivel").value(contains("A")))
				.andExpect(jsonPath(competencia.formatted(camila, cantidad) + ".periodos[2].pendiente")
						.value(contains(true)));
	}

	@DisplayName("La tutora ve los ítems y descarga la libreta de un estudiante de su sección")
	@Test
	void laTutoraVeLosItemsYLaLibretaDeUnEstudiante() throws Exception {
		String tutora = token(TUTORA);
		String aritmetica = "$.cursos[?(@.curso == 'Aritmética')].competencias[?(@.competencia == '%s')]"
				.formatted(DatosNotasPrueba.CANTIDAD);
		mvc.perform(conToken(get("/calificaciones/tutor/matriculas/" + ana + "/notas"), tutora))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estudiante").value("Ana Lucía García López"))
				.andExpect(jsonPath(aritmetica + ".periodos[2].items[0].nota").value(contains("16")));

		byte[] pdf = mvc.perform(conToken(get("/calificaciones/tutor/matriculas/" + ana + "/libreta"), tutora))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsByteArray();
		assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
	}

	@DisplayName("La tutora no ve las notas de una sección ni de un estudiante que no están a su cargo")
	@Test
	void laTutoraNoVeOtrasSecciones() throws Exception {
		String tutora = token(TUTORA);
		String otraSeccion = jdbc.sql("""
				SELECT s.id::text FROM configuracion.seccion s
				WHERE s.anio_escolar_id = ?::uuid AND s.grado_codigo = 'SEC-1' AND s.nombre = 'B'""")
				.param(DatosNotasPrueba.ANIO_2026).query(String.class).single();
		String deOtraSeccion = jdbc.sql("""
				SELECT m.id::text FROM matricula.matricula m
				WHERE m.seccion_id <> ?::uuid AND m.estado = 'MATRICULADO' LIMIT 1""")
				.param(datos.seccionA()).query(String.class).single();

		mvc.perform(conToken(get("/calificaciones/tutor/secciones/" + otraSeccion + "/notas"), tutora))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("No eres tutor ni cotutor de esta sección."));
		for (String matricula : new String[]{deOtraSeccion, UUID.randomUUID().toString()}) {
			mvc.perform(conToken(get("/calificaciones/tutor/matriculas/" + matricula + "/notas"), tutora))
					.andExpect(status().isNotFound())
					.andExpect(jsonPath("$.message").value("El estudiante no es de una sección a tu cargo."));
			mvc.perform(conToken(get("/calificaciones/tutor/matriculas/" + matricula + "/libreta"), tutora))
					.andExpect(status().isNotFound());
		}
	}

	@DisplayName("Solo el rol Tutor usa las notas de la sección a cargo")
	@Test
	void soloElTutorUsaEstasRutas() throws Exception {
		String seccion = "/calificaciones/tutor/secciones/" + datos.seccionA() + "/notas";
		String matricula = "/calificaciones/tutor/matriculas/" + ana;
		for (String usuario : new String[]{ADMIN, COORDINADOR, PERSONAL_ADMINISTRATIVO, APODERADO}) {
			String token = token(usuario);
			mvc.perform(conToken(get(seccion), token)).andExpect(status().isForbidden());
			mvc.perform(conToken(get(matricula + "/notas"), token)).andExpect(status().isForbidden());
			mvc.perform(conToken(get(matricula + "/libreta"), token)).andExpect(status().isForbidden());
		}
	}
}
