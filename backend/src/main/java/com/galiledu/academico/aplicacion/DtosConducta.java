package com.galiledu.academico.aplicacion;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** HU-70 · Nota de conducta por periodo que pone el tutor o cotutor de la sección (niveles AD, A, B o C). */
public final class DtosConducta {
	private DtosConducta() {
	}

	/**
	 * Periodo del año de la sección. {@code estado} es PLANIFICADO, EN_CURSO o CERRADO según la fecha de hoy.
	 * {@code abierto}: se registran notas en lote (desde el inicio hasta la fecha límite de notas).
	 * {@code modificable}: una nota se cambia o se registra fuera de plazo con motivo (periodo ya iniciado).
	 */
	public record PeriodoConducta(UUID id, int numero, String nombre, LocalDate fechaInicio, LocalDate fechaFin,
			LocalDate fechaLimiteNotas, String estado, boolean abierto, boolean modificable) {
	}

	/** Sección del año activo de la que el usuario es tutor o cotutor ({@code cargo} TUTOR o COTUTOR). */
	public record SeccionConducta(UUID id, int anio, String grado, String nombre, String cargo,
			List<PeriodoConducta> periodos) {
	}

	/**
	 * Estudiante MATRICULADO de la sección con su nota del periodo ({@code nivel} nulo si aún no la tiene).
	 * {@code modificaciones} cuenta las filas de su historial.
	 */
	public record FilaConducta(UUID matriculaId, UUID estudianteId, String nombres, String apellidos,
			String documento, String nivel, String significado, int modificaciones) {
	}

	/** La conducta de la sección en un periodo. */
	public record ConductaDelPeriodo(UUID seccionId, PeriodoConducta periodo, int registrados, int total,
			List<FilaConducta> estudiantes) {
	}

	public record RegistroConducta(UUID matriculaId, String nivel) {
	}

	/** Registro en lote: solo llena notas que faltan, dentro del plazo. */
	public record SolicitudConducta(List<RegistroConducta> notas) {
	}

	/** Cambia una nota (o la registra fuera de plazo) con un motivo de 10 a 500 caracteres. */
	public record SolicitudModificacionConducta(String nivel, String motivo) {
	}

	/** Fila del historial. {@code nivelAnterior} nulo: se registró fuera de plazo. */
	public record ModificacionConducta(String nivelAnterior, String nivelNuevo, String motivo, String modificadoPor,
			Instant modificadoEn) {
	}
}
