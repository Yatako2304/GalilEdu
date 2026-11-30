package com.galiledu.pagos.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * «Cuota adicional masiva» (P2b): agrupa la misma cuota extraordinaria cobrada a varios estudiantes de un año escolar
 * (tabla pagos.lote_cuota). Cada cuota del lote guarda su id en {@code cuota.lote_id}.
 */
@Entity
@Table(schema = "pagos", name = "lote_cuota")
public class LoteCuota {
	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "anio_escolar_id", nullable = false)
	private UUID anioEscolarId;
	@Column(nullable = false)
	private String detalle;
	@Column(nullable = false)
	private BigDecimal monto;
	@Column(name = "fecha_vencimiento", nullable = false)
	private LocalDate fechaVencimiento;
	@Column(nullable = false)
	private String motivo;
	@Column(name = "creado_por")
	private UUID creadoPor;

	protected LoteCuota() {
	}

	public static LoteCuota nuevo(UUID anioEscolarId, String detalle, BigDecimal monto, LocalDate vencimiento,
			String motivo, UUID creadoPor) {
		LoteCuota l = new LoteCuota();
		l.anioEscolarId = anioEscolarId;
		l.detalle = detalle;
		l.monto = monto;
		l.fechaVencimiento = vencimiento;
		l.motivo = motivo;
		l.creadoPor = creadoPor;
		return l;
	}

	public UUID getId() {
		return id;
	}

	public UUID getAnioEscolarId() {
		return anioEscolarId;
	}

	public String getDetalle() {
		return detalle;
	}

	public BigDecimal getMonto() {
		return monto;
	}

	public LocalDate getFechaVencimiento() {
		return fechaVencimiento;
	}

	public String getMotivo() {
		return motivo;
	}
}
