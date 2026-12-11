package com.galiledu.academico.web;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasApoderado;
import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasSeccion;
import com.galiledu.academico.aplicacion.ServicioNotasTutor;
import com.galiledu.compartido.seguridad.ServicioJwt;

/**
 * HU-70 · Notas de la sección a cargo del tutor o cotutor, en solo lectura. Las secciones con sus periodos salen de
 * {@code GET /conducta/secciones}.
 */
@RestController
@RequestMapping("/calificaciones/tutor")
@PreAuthorize("hasRole('TUTOR')")
public class CalificacionTutorController {
	private final ServicioNotasTutor servicio;

	public CalificacionTutorController(ServicioNotasTutor servicio) {
		this.servicio = servicio;
	}

	/** GET /api/calificaciones/tutor/secciones/{id}/notas · nota oficial de cada competencia por estudiante. */
	@GetMapping("/secciones/{seccionId}/notas")
	public NotasSeccion notasSeccion(@PathVariable UUID seccionId, Authentication autenticacion) {
		return servicio.notasSeccion(ServicioJwt.usuarioActual(autenticacion), seccionId);
	}

	/** PDF de todos los estudiantes, con el periodo seleccionado o todo el año si se omite periodoId. */
	@GetMapping(value = "/secciones/{seccionId}/consolidado/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
	public ResponseEntity<byte[]> consolidado(@PathVariable UUID seccionId,
			@RequestParam(required = false) UUID periodoId, Authentication autenticacion) {
		return ReporteNotasController.pdf(
				servicio.consolidado(ServicioJwt.usuarioActual(autenticacion), seccionId, periodoId),
				"consolidado-seccion-" + (periodoId == null ? "anual" : "periodo") + ".pdf");
	}

	/** GET /api/calificaciones/tutor/matriculas/{id}/notas · las notas de un estudiante con sus ítems. */
	@GetMapping("/matriculas/{matriculaId}/notas")
	public NotasApoderado notasEstudiante(@PathVariable UUID matriculaId, Authentication autenticacion) {
		return servicio.notasMatricula(ServicioJwt.usuarioActual(autenticacion), matriculaId);
	}

	/** GET /api/calificaciones/tutor/matriculas/{id}/libreta · su libreta en PDF. */
	@GetMapping(value = "/matriculas/{matriculaId}/libreta", produces = MediaType.APPLICATION_PDF_VALUE)
	public ResponseEntity<byte[]> libreta(@PathVariable UUID matriculaId, Authentication autenticacion) {
		return ReporteNotasController.pdf(servicio.libreta(ServicioJwt.usuarioActual(autenticacion), matriculaId),
				"libreta-notas.pdf");
	}
}
