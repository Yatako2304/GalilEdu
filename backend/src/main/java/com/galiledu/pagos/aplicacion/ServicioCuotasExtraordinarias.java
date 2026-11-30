package com.galiledu.pagos.aplicacion;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.galiledu.compartido.web.ExcepcionNegocio;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.CuotaExtraordinariaCreada;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.DestinatarioCuota;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.DestinatariosCuota;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.LoteCuotaCreado;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.SolicitudCuotaEspecial;
import com.galiledu.pagos.aplicacion.DtosCuotasExtraordinarias.SolicitudCuotaMasiva;
import com.galiledu.pagos.dominio.CompromisoPago;
import com.galiledu.pagos.dominio.Cuota;
import com.galiledu.pagos.dominio.EstadoCompromiso;
import com.galiledu.pagos.dominio.LoteCuota;
import com.galiledu.pagos.infraestructura.CompromisoPagoRepositorio;
import com.galiledu.pagos.infraestructura.ConsultasPagos;
import com.galiledu.pagos.infraestructura.ConsultasPagos.AnioEscolarPagos;
import com.galiledu.pagos.infraestructura.ConsultasPagos.DescuentoActivo;
import com.galiledu.pagos.infraestructura.ConsultasPagos.DestinatarioFila;
import com.galiledu.pagos.infraestructura.CuotaRepositorio;
import com.galiledu.pagos.infraestructura.LoteCuotaRepositorio;

/**
 * Cuotas extraordinarias (fila 31 del plan de pruebas; RF-91: sin mora): paseos, excursiones y otras actividades que
 * el Personal administrativo cobra a un alumno («Cuota especial», P8) o a un grupo («Cuota adicional masiva», P2b).
 * Solo se agregan a compromisos VIGENTES; la cuota masiva crea un lote_cuota que agrupa las cuotas generadas.
 */
@Service
public class ServicioCuotasExtraordinarias {
	private static final BigDecimal CIEN = BigDecimal.valueOf(100);

	private final CompromisoPagoRepositorio compromisos;
	private final CuotaRepositorio cuotas;
	private final LoteCuotaRepositorio lotes;
	private final ConsultasPagos consultas;
	private final Clock reloj;

	public ServicioCuotasExtraordinarias(CompromisoPagoRepositorio compromisos, CuotaRepositorio cuotas,
			LoteCuotaRepositorio lotes, ConsultasPagos consultas, Clock reloj) {
		this.compromisos = compromisos;
		this.cuotas = cuotas;
		this.lotes = lotes;
		this.consultas = consultas;
		this.reloj = reloj;
	}

	/** «Cuota especial» (P8): agrega una cuota extraordinaria al compromiso VIGENTE del alumno. */
	@Transactional
	public CuotaExtraordinariaCreada agregar(UUID usuarioId, UUID compromisoId, SolicitudCuotaEspecial solicitud) {
		CompromisoPago compromiso = compromisos.findById(compromisoId)
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("No existe el compromiso de pago."));
		if (compromiso.getEstado() != EstadoCompromiso.VIGENTE) {
			throw ExcepcionNegocio.conflicto("El compromiso no está vigente: no se le pueden agregar cuotas.");
		}
		exigirVencimiento(solicitud.fechaVencimiento());
		Cuota cuota = nueva(compromiso, solicitud.detalle().trim(), solicitud.monto(), solicitud.fechaVencimiento(),
				solicitud.motivo().trim(), null, usuarioId);
		cuotas.saveAndFlush(cuota);
		return new CuotaExtraordinariaCreada(cuota.getId(), compromisoId, cuota.getNombre(), cuota.getMontoBase(),
				cuota.getMontoDescuento(), cuota.getMontoFinal(), cuota.getFechaVencimiento());
	}

	/** Alumnos a los que se puede cobrar la cuota masiva: compromiso VIGENTE en el año (el ACTIVO si es null). */
	@Transactional(readOnly = true)
	public DestinatariosCuota destinatarios(Integer anio) {
		AnioEscolarPagos a = anioEscolar(anio);
		return new DestinatariosCuota(a.anio(), consultas.destinatariosCuota(a.id()).stream()
				.map(f -> new DestinatarioCuota(f.estudianteId(), f.compromisoId(), f.nombre(), f.numeroDocumento(),
						f.gradoCodigo(), f.grado(), f.seccionId(), f.seccion()))
				.toList());
	}

	/** «Cuota adicional masiva» (P2b): la misma cuota para los alumnos elegidos, agrupada en un lote. */
	@Transactional
	public LoteCuotaCreado agregarMasiva(UUID usuarioId, SolicitudCuotaMasiva solicitud) {
		AnioEscolarPagos a = anioEscolar(solicitud.anio());
		exigirVencimiento(solicitud.fechaVencimiento());
		Map<UUID, DestinatarioFila> posibles = consultas.destinatariosCuota(a.id()).stream()
				.collect(Collectors.toMap(DestinatarioFila::estudianteId, Function.identity()));
		Set<UUID> ids = new LinkedHashSet<>(solicitud.estudianteIds());
		if (!posibles.keySet().containsAll(ids)) {
			throw ExcepcionNegocio.invalido(
					"Algún alumno elegido no tiene un compromiso de pago vigente en " + a.anio() + ".");
		}
		String detalle = solicitud.detalle().trim();
		String motivo = solicitud.motivo().trim();
		LoteCuota lote = lotes.saveAndFlush(LoteCuota.nuevo(a.id(), detalle, solicitud.monto(),
				solicitud.fechaVencimiento(), motivo, usuarioId));
		List<CompromisoPago> elegidos = compromisos
				.findAllById(ids.stream().map(id -> posibles.get(id).compromisoId()).toList());
		BigDecimal total = BigDecimal.ZERO;
		for (CompromisoPago compromiso : elegidos) {
			Cuota cuota = nueva(compromiso, detalle, solicitud.monto(), solicitud.fechaVencimiento(), motivo,
					lote.getId(), usuarioId);
			cuotas.save(cuota);
			total = total.add(cuota.getMontoFinal());
		}
		cuotas.flush();
		return new LoteCuotaCreado(lote.getId(), a.anio(), elegidos.size(), total);
	}

	/** Si un descuento activo del alumno cubre EXTRAORDINARIA, la cuota se guarda rebajada (como las demás). */
	private Cuota nueva(CompromisoPago compromiso, String detalle, BigDecimal monto, LocalDate vencimiento,
			String motivo, UUID loteId, UUID usuarioId) {
		Optional<DescuentoActivo> descuento = consultas
				.descuentoPara(compromiso.getEstudianteId(), Cuota.CONCEPTO_EXTRAORDINARIA)
				.filter(d -> d.vigenteEn(vencimiento));
		BigDecimal rebaja = descuento.map(d -> monto.multiply(d.porcentaje()).divide(CIEN, 2, RoundingMode.HALF_UP))
				.orElse(BigDecimal.ZERO);
		Cuota cuota = Cuota.extraordinaria(compromiso, detalle, monto, vencimiento, motivo, rebaja,
				descuento.map(DescuentoActivo::id).orElse(null), loteId, usuarioId);
		compromiso.agregarCuota(cuota);
		return cuota;
	}

	private AnioEscolarPagos anioEscolar(Integer anio) {
		return consultas.anioEscolar(anio).orElseThrow(() -> ExcepcionNegocio.noEncontrado(anio == null
				? "No hay un año escolar activo."
				: "No existe el año escolar " + anio + "."));
	}

	private void exigirVencimiento(LocalDate vencimiento) {
		if (vencimiento.isBefore(LocalDate.now(reloj))) {
			throw ExcepcionNegocio.invalido("La fecha de vencimiento no puede ser anterior a hoy.");
		}
	}
}
