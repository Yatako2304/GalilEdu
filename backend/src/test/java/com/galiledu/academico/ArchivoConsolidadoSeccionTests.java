package com.galiledu.academico;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.galiledu.academico.aplicacion.DtosCalificaciones.CompetenciaNotas;
import com.galiledu.academico.aplicacion.DtosCalificaciones.CursoCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.FilaNotasCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotaPeriodoCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotaResultado;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotasCompetencias;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotasEstudianteCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.PeriodoNotas;
import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasSeccion;
import com.galiledu.academico.infraestructura.ArchivoConsolidadoSeccion;

class ArchivoConsolidadoSeccionTests {

	@DisplayName("El PDF de un periodo incluye todos los alumnos, sus competencias, cursos y notas sin omitir el cero")
	@Test
	void incluyeSoloElPeriodoElegido() throws Exception {
		NotasSeccion seccion = seccion("VIGESIMAL", 3, 2);
		byte[] archivo = ArchivoConsolidadoSeccion.pdf(seccion, seccion.notas().periodos().getFirst().id());
		try (var pdf = Loader.loadPDF(archivo)) {
			String texto = new PDFTextStripper().getText(pdf).replaceAll("\\s+", " ");
			assertThat(texto).contains("Consolidado de notas de la sección", "I Bimestre", "2026", "Sección A",
					"Ana Lucía García López", "Estudiante 3", "Aritmética", "Geometría", "16/20", "0/20")
					.doesNotContain("II Bimestre", "Todo el año", "Nota final");
		}
	}

	@DisplayName("El PDF anual pagina alumnos y competencias y conserva las notas pendientes")
	@Test
	void paginaElAnioSinPerderAlumnosNiCompetencias() throws Exception {
		byte[] archivo = ArchivoConsolidadoSeccion.pdf(seccion("VIGESIMAL", 45, 8), null);
		try (var pdf = Loader.loadPDF(archivo)) {
			assertThat(pdf.getNumberOfPages()).isGreaterThan(8);
			String texto = new PDFTextStripper().getText(pdf).replaceAll("\\s+", " ");
			assertThat(texto).contains("Todo el año", "IV Bimestre", "Nota final", "Estudiante 45", "Competencia 8",
					"Pendiente", "1 de 2 ítems registrados", "Página 1 de");
			Files.write(Path.of("target/consolidado-seccion-anual.pdf"), archivo);
			ImageIO.write(new PDFRenderer(pdf).renderImageWithDPI(0, 110), "png",
					Path.of("target/consolidado-seccion-anual.png").toFile());
			ImageIO.write(new PDFRenderer(pdf).renderImageWithDPI(pdf.getNumberOfPages() - 1, 110), "png",
					Path.of("target/consolidado-seccion-ultima.png").toFile());
		}
	}

	@DisplayName("La escala cualitativa conserva sus letras y no agrega notas sobre veinte")
	@Test
	void conservaLaEscalaCualitativa() throws Exception {
		NotasSeccion seccion = seccion("CUALITATIVA", 3, 2);
		try (var pdf = Loader
				.loadPDF(ArchivoConsolidadoSeccion.pdf(seccion, seccion.notas().periodos().getFirst().id()))) {
			assertThat(new PDFTextStripper().getText(pdf)).contains("AD", "Logro destacado").doesNotContain("/20");
		}
	}

	@DisplayName("Una sección sin alumnos ni competencias genera un PDF válido con su aviso")
	@Test
	void informaUnaSeccionVacia() throws Exception {
		try (var pdf = Loader.loadPDF(ArchivoConsolidadoSeccion.pdf(seccion("VIGESIMAL", 0, 0), null))) {
			assertThat(pdf.getNumberOfPages()).isEqualTo(1);
			assertThat(new PDFTextStripper().getText(pdf)).contains("No hay estudiantes matriculados");
		}
	}

	private static NotasSeccion seccion(String escala, int alumnos, int cantidadCompetencias) {
		List<PeriodoNotas> periodos = new ArrayList<>();
		for (int i = 1; i <= 4; i++) {
			periodos.add(
					new PeriodoNotas(UUID.randomUUID(), i, List.of("I", "II", "III", "IV").get(i - 1) + " Bimestre"));
		}
		List<CompetenciaNotas> competencias = new ArrayList<>();
		for (int i = 1; i <= cantidadCompetencias; i++) {
			competencias.add(new CompetenciaNotas(UUID.randomUUID(),
					"Competencia " + i + " · Resuelve problemas de cantidad",
					true, true, List.of(new CursoCompetencia(UUID.randomUUID(), "Aritmética", BigDecimal.valueOf(60)),
							new CursoCompetencia(UUID.randomUUID(), "Geometría", BigDecimal.valueOf(40)))));
		}
		List<FilaNotasCompetencia> filas = new ArrayList<>();
		for (int i = 1; i <= alumnos; i++) {
			String nota = escala.equals("VIGESIMAL") ? i == 2 ? "0" : "16" : "AD";
			String nivel = escala.equals("VIGESIMAL") ? i == 2 ? "C" : "A" : "AD";
			String logro = nivel.equals("C") ? "En inicio" : nivel.equals("A") ? "Logro esperado" : "Logro destacado";
			List<NotasEstudianteCompetencia> resultados = new ArrayList<>();
			for (CompetenciaNotas c : competencias) {
				List<NotaPeriodoCompetencia> porPeriodo = periodos.stream().map(p -> new NotaPeriodoCompetencia(p.id(),
						p.numero() == 2 ? "—" : nota, p.numero() == 2 ? null : nivel,
						p.numero() == 2 ? "Pendiente" : logro, p.numero() == 2, p.numero() == 2 ? 1 : 2, 2,
						List.of())).toList();
				resultados.add(new NotasEstudianteCompetencia(c.competenciaId(), porPeriodo,
						new NotaResultado("—", null, "Pendiente", true, 7, 8)));
			}
			filas.add(new FilaNotasCompetencia(UUID.randomUUID(), i == 1 ? "Ana Lucía García López" : "Estudiante " + i,
					resultados));
		}
		return new NotasSeccion(UUID.randomUUID(), 2026, "1.° de secundaria", "A",
				new NotasCompetencias(escala, "PROMEDIO_PONDERADO", "PROMEDIO_PERIODOS", periodos, competencias,
						filas));
	}
}
