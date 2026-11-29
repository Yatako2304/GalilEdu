package com.galiledu.pagos.aplicacion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Contratos JSON de las cuotas extraordinarias (fila 31 del plan de pruebas): paseos, excursiones y otras actividades.
 * Deben coincidir con frontend/src/types/api.ts.
 */
public final class DtosCuotasExtraordinarias {
	private DtosCuotasExtraordinarias() {
	}

	/** POST /pagos/compromisos/{id}/cuotas-extraordinarias · «Cuota especial» (P8). */
	public record SolicitudCuotaEspecial(
			@NotBlank(message = "Ingresa el detalle de la cuota.") @Size(max = 80, message = "El detalle tiene como máximo 80 caracteres.") String detalle,
			@NotNull(message = "Ingresa el monto.") @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.") @DecimalMax(value = "99999999.99", message = "El monto es demasiado alto.") @Digits(integer = 8, fraction = 2, message = "El monto lleva como máximo dos decimales.") BigDecimal monto,
			@NotNull(message = "Ingresa la fecha de vencimiento.") LocalDate fechaVencimiento,
			@NotBlank(message = "Ingresa el motivo de la cuota.") @Size(max = 500, message = "El motivo tiene como máximo 500 caracteres.") String motivo) {
	}

	/** POST /pagos/cuotas-extraordinarias/lotes · «Cuota adicional masiva» (P2b). */
	public record SolicitudCuotaMasiva(
			Integer anio,
			@NotBlank(message = "Ingresa el detalle de la cuota.") @Size(max = 80, message = "El detalle tiene como máximo 80 caracteres.") String detalle,
			@NotNull(message = "Ingresa el monto.") @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.") @DecimalMax(value = "99999999.99", message = "El monto es demasiado alto.") @Digits(integer = 8, fraction = 2, message = "El monto lleva como máximo dos decimales.") BigDecimal monto,
			@NotNull(message = "Ingresa la fecha de vencimiento.") LocalDate fechaVencimiento,
			@NotBlank(message = "Ingresa el motivo de la cuota.") @Size(max = 500, message = "El motivo tiene como máximo 500 caracteres.") String motivo,
			@NotEmpty(message = "Selecciona al menos un alumno.") List<UUID> estudianteIds) {
	}

	/** Cuota extraordinaria creada en un compromiso. */
	public record CuotaExtraordinariaCreada(UUID cuotaId, UUID compromisoId, String nombre, BigDecimal montoBase,
			BigDecimal montoDescuento, BigDecimal montoFinal, LocalDate fechaVencimiento) {
	}

	/** Lote creado: cuántas cuotas se generaron y por cuánto en total. */
	public record LoteCuotaCreado(UUID loteId, int anio, int cuotas, BigDecimal total) {
	}

	/** GET /pagos/cuotas-extraordinarias/destinatarios: alumnos a los que se puede cobrar la cuota masiva. */
	public record DestinatariosCuota(int anio, List<DestinatarioCuota> alumnos) {
	}

	public record DestinatarioCuota(UUID estudianteId, UUID compromisoId, String nombre, String numeroDocumento,
			String gradoCodigo, String grado, UUID seccionId, String seccion) {
	}
}
