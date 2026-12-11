package com.galiledu.academico.infraestructura;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import com.galiledu.academico.aplicacion.DtosCalificaciones.ColumnaReporte;
import com.galiledu.academico.aplicacion.DtosCalificaciones.CompetenciaNotas;
import com.galiledu.academico.aplicacion.DtosCalificaciones.CursoCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.FilaReporte;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotaPeriodoCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotaResultado;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotasCompetencias;
import com.galiledu.academico.aplicacion.DtosCalificaciones.NotasEstudianteCompetencia;
import com.galiledu.academico.aplicacion.DtosCalificaciones.PeriodoNotas;
import com.galiledu.academico.aplicacion.DtosCalificaciones.ReporteCalificaciones;
import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasSeccion;
import com.galiledu.academico.infraestructura.ArchivoReporteCalificaciones.TablaPdf;

/** Presenta las mismas notas oficiales de la pantalla del tutor, sin recalcularlas. */
public final class ArchivoConsolidadoSeccion {

	private ArchivoConsolidadoSeccion() {
	}

	/** Sin periodo, incluye cada periodo y la nota final de todas las competencias. */
	public static byte[] pdf(NotasSeccion seccion, UUID periodoId) {
		NotasCompetencias notas = seccion.notas();
		String periodo = periodoId == null
				? "Todo el año"
				: notas.periodos().stream().filter(p -> p.id().equals(periodoId)).findFirst().orElseThrow().nombre();
		List<ColumnaReporte> columnas = new ArrayList<>();
		for (CompetenciaNotas competencia : notas.competencias()) {
			String cursos = competencia.cursos().stream().map(CursoCompetencia::curso)
					.collect(Collectors.joining(", "));
			String grupo = competencia.competencia() + (cursos.isBlank() ? "" : " · Cursos: " + cursos);
			for (PeriodoNotas p : notas.periodos()) {
				if (periodoId == null || p.id().equals(periodoId)) {
					columnas.add(new ColumnaReporte(clave(competencia.competenciaId(), p.id()), p.nombre(),
							competencia.competenciaId(), grupo, true));
				}
			}
			if (periodoId == null) {
				columnas.add(new ColumnaReporte(clave(competencia.competenciaId(), null), "Nota final",
						competencia.competenciaId(), grupo, true));
			}
		}
		if (columnas.isEmpty()) {
			columnas.add(new ColumnaReporte("sin_competencias", "Sin competencias configuradas", null, null, false));
		}
		List<FilaReporte> filas = notas.filas().stream().map(fila -> {
			Map<String, String> valores = new LinkedHashMap<>();
			for (NotasEstudianteCompetencia competencia : fila.competencias()) {
				for (NotaPeriodoCompetencia p : competencia.periodos()) {
					valor(valores, clave(competencia.competenciaId(), p.periodoId()), p.nota(), p.nivel(), p.logro(),
							p.pendiente(), p.calificadas(), p.total());
				}
				NotaResultado nota = competencia.notaFinal();
				valor(valores, clave(competencia.competenciaId(), null), nota.nota(), nota.nivel(), nota.logro(),
						nota.pendiente(), nota.calificadas(), nota.total());
			}
			return new FilaReporte(fila.matriculaId(), fila.estudiante(), valores);
		}).toList();
		String contexto = seccion.grado() + " · Sección " + seccion.seccion() + " · Año escolar " + seccion.anio()
				+ " · " + periodo + " · " + filas.size() + " estudiantes";
		String parametros = "Notas oficiales por competencia: combinan los cursos indicados con los parámetros del año escolar."
				+ " AD: logro destacado · A: logro esperado · B: en proceso · C: en inicio."
				+ " Pendiente: faltan registros. —: sin nota. No se calcula un promedio entre competencias.";
		return ArchivoReporteCalificaciones.pdfResumen("Consolidado de notas de la sección", "Estudiante",
				"Notas oficiales calculadas al generar el consolidado. Solo lectura.",
				"No hay estudiantes matriculados en esta sección.", notas.escala(),
				List.of(new TablaPdf("Consolidado de notas de la sección", contexto, parametros,
						new ReporteCalificaciones("Notas oficiales por competencia", periodo, columnas, filas))));
	}

	private static String clave(UUID competencia, UUID periodo) {
		return competencia + ":" + (periodo == null ? "final" : periodo);
	}

	private static void valor(Map<String, String> valores, String clave, String nota, String nivel, String logro,
			boolean pendiente, int calificadas, int total) {
		valores.put(clave, pendiente ? "Pendiente" : nota);
		valores.put(clave + "_estado", pendiente
				? calificadas + " de " + total + " ítems registrados"
				: nivel == null ? "Sin nota" : nivel + " · " + logro);
	}
}
