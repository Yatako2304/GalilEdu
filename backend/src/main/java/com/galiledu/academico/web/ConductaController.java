package com.galiledu.academico.web;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.galiledu.academico.aplicacion.DtosConducta.ConductaDelPeriodo;
import com.galiledu.academico.aplicacion.DtosConducta.FilaConducta;
import com.galiledu.academico.aplicacion.DtosConducta.ModificacionConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SeccionConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SolicitudConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SolicitudModificacionConducta;
import com.galiledu.academico.aplicacion.ServicioConducta;
import com.galiledu.compartido.seguridad.ServicioJwt;

/** HU-70 · Nota de conducta por periodo que pone el tutor o cotutor de la sección. */
@RestController
@RequestMapping("/conducta")
@PreAuthorize("hasRole('TUTOR')")
public class ConductaController {
	private final ServicioConducta servicio;

	public ConductaController(ServicioConducta servicio) {
		this.servicio = servicio;
	}

	/** GET /api/conducta/secciones · secciones del año activo que tutora el usuario, con sus periodos. */
	@GetMapping("/secciones")
	public List<SeccionConducta> secciones(Authentication autenticacion) {
		return servicio.secciones(ServicioJwt.usuarioActual(autenticacion));
	}

	/** GET /api/conducta/secciones/{id}/periodos/{id} · la nota de conducta de cada estudiante en el periodo. */
	@GetMapping("/secciones/{seccionId}/periodos/{periodoId}")
	public ConductaDelPeriodo consultar(@PathVariable UUID seccionId, @PathVariable UUID periodoId,
			Authentication autenticacion) {
		return servicio.consultar(ServicioJwt.usuarioActual(autenticacion), seccionId, periodoId);
	}

	/** PUT /api/conducta/secciones/{id}/periodos/{id} · registra en lote las notas que faltan (dentro del plazo). */
	@PutMapping("/secciones/{seccionId}/periodos/{periodoId}")
	public ConductaDelPeriodo registrar(@PathVariable UUID seccionId, @PathVariable UUID periodoId,
			@RequestBody SolicitudConducta solicitud, Authentication autenticacion) {
		return servicio.registrar(ServicioJwt.usuarioActual(autenticacion), seccionId, periodoId, solicitud);
	}

	/** PUT /api/conducta/secciones/{id}/periodos/{id}/estudiantes/{matriculaId} · modifica una nota con motivo. */
	@PutMapping("/secciones/{seccionId}/periodos/{periodoId}/estudiantes/{matriculaId}")
	public FilaConducta modificar(@PathVariable UUID seccionId, @PathVariable UUID periodoId,
			@PathVariable UUID matriculaId, @RequestBody SolicitudModificacionConducta solicitud,
			Authentication autenticacion) {
		return servicio.modificar(ServicioJwt.usuarioActual(autenticacion), seccionId, periodoId, matriculaId,
				solicitud);
	}

	/** GET .../estudiantes/{matriculaId}/historial · cambios de la nota, del más reciente al más antiguo. */
	@GetMapping("/secciones/{seccionId}/periodos/{periodoId}/estudiantes/{matriculaId}/historial")
	public List<ModificacionConducta> historial(@PathVariable UUID seccionId, @PathVariable UUID periodoId,
			@PathVariable UUID matriculaId, Authentication autenticacion) {
		return servicio.historial(ServicioJwt.usuarioActual(autenticacion), seccionId, periodoId, matriculaId);
	}
}
