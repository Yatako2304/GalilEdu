package com.galiledu.pagos.web;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.galiledu.compartido.seguridad.ServicioJwt;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.CuotaExtraordinariaCreada;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.DestinatariosCuota;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.LoteCuotaCreado;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.SolicitudCuotaEspecial;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.SolicitudCuotaMasiva;
import com.galiledu.pagos.aplicacion.ServicioCuotasExtraordinarias;

/** Cuotas extraordinarias: «Cuota especial» del compromiso (P8) y «Cuota adicional masiva» (P2b). */
@RestController
@RequestMapping("/pagos")
@PreAuthorize("hasRole('PERSONAL_ADMINISTRATIVO')")
public class CuotaExtraordinariaController {
	private final ServicioCuotasExtraordinarias servicio;

	public CuotaExtraordinariaController(ServicioCuotasExtraordinarias servicio) {
		this.servicio = servicio;
	}

	/** POST /api/pagos/compromisos/{id}/cuotas-extraordinarias · agrega una cuota a un alumno. */
	@PostMapping("/compromisos/{id}/cuotas-extraordinarias")
	@ResponseStatus(HttpStatus.CREATED)
	public CuotaExtraordinariaCreada agregar(@PathVariable UUID id,
			@Valid @RequestBody SolicitudCuotaEspecial solicitud, Authentication autenticacion) {
		return servicio.agregar(ServicioJwt.usuarioActual(autenticacion), id, solicitud);
	}

	/** GET /api/pagos/cuotas-extraordinarias/destinatarios?anio= · alumnos con compromiso vigente del año. */
	@GetMapping("/cuotas-extraordinarias/destinatarios")
	public DestinatariosCuota destinatarios(@RequestParam(required = false) Integer anio) {
		return servicio.destinatarios(anio);
	}

	/** POST /api/pagos/cuotas-extraordinarias/lotes · la misma cuota para varios alumnos. */
	@PostMapping("/cuotas-extraordinarias/lotes")
	@ResponseStatus(HttpStatus.CREATED)
	public LoteCuotaCreado agregarMasiva(@Valid @RequestBody SolicitudCuotaMasiva solicitud,
			Authentication autenticacion) {
		return servicio.agregarMasiva(ServicioJwt.usuarioActual(autenticacion), solicitud);
	}
}
