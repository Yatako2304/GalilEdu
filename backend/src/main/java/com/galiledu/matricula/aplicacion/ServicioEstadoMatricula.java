package com.galiledu.matricula.aplicacion;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.galiledu.compartido.web.ExcepcionNegocio;
import com.galiledu.configuracion.aplicacion.ServicioPeriodoMatricula;
import com.galiledu.configuracion.dominio.EstadoVisiblePeriodoMatricula;
import com.galiledu.matricula.aplicacion.DtosMatricula.CambioSeccionRegistrado;
import com.galiledu.matricula.aplicacion.DtosMatricula.CuotaDeuda;
import com.galiledu.matricula.aplicacion.DtosMatricula.DatosEstudianteApoderado;
import com.galiledu.matricula.aplicacion.DtosMatricula.DeudaFamiliar;
import com.galiledu.matricula.aplicacion.DtosMatricula.EstadoMatriculaApoderado;
import com.galiledu.matricula.aplicacion.DtosMatricula.EstudianteMatricula;
import com.galiledu.matricula.aplicacion.DtosMatricula.HijoApoderado;
import com.galiledu.matricula.aplicacion.DtosMatricula.Impedimento;
import com.galiledu.matricula.aplicacion.DtosMatricula.MatriculaActual;
import com.galiledu.matricula.aplicacion.DtosMatricula.PagoMatricula;
import com.galiledu.matricula.aplicacion.DtosMatricula.PeriodoMatricula;
import com.galiledu.matricula.aplicacion.DtosMatricula.SeccionMatricula;
import com.galiledu.matricula.infraestructura.ConsultasMatricula;
import com.galiledu.matricula.infraestructura.ConsultasMatricula.EstudianteParaMatricula;
import com.galiledu.matricula.infraestructura.ConsultasMatricula.HijoFila;
import com.galiledu.matricula.infraestructura.ConsultasMatricula.MatriculaFila;
import com.galiledu.matricula.infraestructura.ConsultasMatricula.PeriodoFila;
import com.galiledu.pagos.aplicacion.DtosPagos.CuotaMatriculaDetalle;
import com.galiledu.pagos.aplicacion.ServicioCuotaMatricula;
import com.galiledu.pagos.aplicacion.ServicioEstadoCuenta;
import com.galiledu.pagos.dominio.EstadoCuota;

/**
 * HU-27 (consulta del periodo y estado de matrícula) y HU-30 (validación de deuda). Componente "Proceso de
 * Matrícula": la deuda se pide a Pagos por su servicio (IEstadoCuenta) y el estado del periodo a Configuración
 * ({@link ServicioPeriodoMatricula#estadoEn}); aquí no se calculan.
 */
@Service
public class ServicioEstadoMatricula {
	private final ConsultasMatricula consultas;
	private final ServicioEstadoCuenta estadoCuenta;
	private final ServicioPeriodoMatricula periodos;
	private final ServicioCuotaMatricula cuotaMatricula;
	private final Clock reloj;

	public ServicioEstadoMatricula(ConsultasMatricula consultas, ServicioEstadoCuenta estadoCuenta,
			ServicioPeriodoMatricula periodos, ServicioCuotaMatricula cuotaMatricula, Clock reloj) {
		this.consultas = consultas;
		this.estadoCuenta = estadoCuenta;
		this.periodos = periodos;
		this.cuotaMatricula = cuotaMatricula;
		this.reloj = reloj;
	}

	/** RF-58: hijos del apoderado con su grado y el estado de su matrícula en el periodo vigente. */
	@Transactional(readOnly = true)
	public List<HijoApoderado> hijos(UUID usuarioId) {
		Optional<PeriodoFila> periodo = consultas.periodoVigente();
		return hijosDelUsuario(usuarioId).stream()
				.map(h -> new HijoApoderado(h.estudianteId(), h.nombre(), h.grado(),
						periodo.flatMap(p -> consultas.matricula(h.estudianteId(), p.anioEscolarId()))
								.map(MatriculaFila::estado)
								.orElse(null)))
				.toList();
	}

	@Transactional(readOnly = true)
	public EstadoMatriculaApoderado estado(UUID usuarioId, UUID estudianteId) {
		HijoFila hijo = hijosDelUsuario(usuarioId).stream().filter(h -> h.estudianteId().equals(estudianteId))
				.findFirst()
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("No tienes a este estudiante a tu cargo."));

		List<Impedimento> impedimentos = new ArrayList<>();
		Optional<PeriodoFila> periodoFila = consultas.periodoVigente();
		PeriodoMatricula periodo = periodoFila.map(this::aPeriodo).orElse(null);
		MatriculaActual matricula = periodoFila.flatMap(p -> consultas.matricula(estudianteId, p.anioEscolarId())
				.map(m -> new MatriculaActual(m.id(), m.estado(), m.grado(), seccionVisible(m), m.codigo(),
						consultas.documentosRequeridos(p.id()), consultas.documentosEntregados(m.id()),
						m.confirmadoEn(), m.extemporanea(),
						SeccionMatricula.asignada(m.estado(), m.seccionId(), m.seccionNombre(), m.seccion()),
						SeccionMatricula.seleccionada(m.estado(), m.seccionId(), m.seccionNombre(), m.seccion()))))
				.orElse(null);
		boolean extemporanea = matricula != null && matricula.extemporanea();
		if (periodo == null) {
			impedimentos.add(new Impedimento("PERIODO", "Aún no hay un periodo de matrícula configurado."));
		} else if (!periodo.abierto() && !extemporanea) {
			// HU-25: una matrícula extemporánea la registró el colegio con el periodo cerrado y se completa igual.
			impedimentos
					.add(new Impedimento("PERIODO", "El periodo de matrícula " + periodo.anio() + " no está abierto."));
		}
		// Sin matrícula, el apoderado la inicia él mismo si su hijo puede matricularse en el año del periodo (mismo
		// criterio que "Nueva matrícula" del colegio: nuevo, continuador o inscrito sin matricular). La matrícula se
		// crea al enviar los documentos a validación (ServicioMatriculaApoderado#iniciar).
		Optional<EstudianteParaMatricula> paraElPeriodo = periodo == null
				? Optional.empty()
				: consultas.estudianteParaMatricula(estudianteId, periodo.anio());
		boolean puedeIniciar = matricula == null
				&& paraElPeriodo.map(EstudianteParaMatricula::habilitado).orElse(false);
		if (periodo != null && matricula == null && !puedeIniciar) {
			impedimentos.add(new Impedimento("INSCRIPCION",
					paraElPeriodo.map(EstudianteParaMatricula::egresa).orElse(false)
							? hijo.nombre() + " terminó 5.° de secundaria: ya no se matricula."
							: hijo.nombre() + " no está inscrito(a) para el año escolar " + periodo.anio()
									+ ". Comunícate con el colegio."));
		}
		// El grado que se muestra es el del periodo: el de la matrícula o, sin ella, el que le toca (un continuador
		// pasa al grado siguiente).
		String grado = matricula != null
				? matricula.grado()
				: paraElPeriodo.filter(EstudianteParaMatricula::habilitado).map(EstudianteParaMatricula::grado)
						.orElse(hijo.grado());
		if (matricula != null && "SECCION_RESERVADA".equals(matricula.estado())
				&& matricula.documentosEntregados() < matricula.documentosRequeridos()) {
			int faltan = matricula.documentosRequeridos() - matricula.documentosEntregados();
			impedimentos.add(new Impedimento("DOCUMENTOS", "Faltan " + faltan + " documento(s) firmado(s) por subir."));
		}

		// RF-64 (corregido en la iteración 2): solo la deuda de este estudiante bloquea su matrícula; la de un hermano
		// no bloquea la de los demás.
		DeudaFamiliar deuda = deudaDe(hijo);
		boolean bloquea = periodoFila.map(PeriodoFila::bloquearPorMorosidad).orElse(true);
		if (!deuda.cuotas().isEmpty() && bloquea) {
			impedimentos.add(new Impedimento("DEUDA", hijo.nombre() + " tiene una deuda pendiente de "
					+ soles(deuda.total()) + ". Págala para habilitar el proceso de matrícula."));
		}

		boolean puedeContinuar = impedimentos.isEmpty()
				&& (matricula == null ? puedeIniciar : !"MATRICULADO".equals(matricula.estado()));
		// Sin matrícula pero con el camino libre, el apoderado está en el paso 1 (Datos y documentos), como en Figma.
		int paso = matricula == null ? (puedeContinuar ? 1 : 0) : pasoDe(matricula.estado());
		PagoMatricula pago = matricula == null
				? null
				: cuotaMatricula.buscar(matricula.id())
						.map(c -> pagoMatricula(c, matricula, periodo, deuda, hijo))
						.orElse(null);
		return new EstadoMatriculaApoderado(new EstudianteMatricula(hijo.estudianteId(), hijo.nombre(), grado),
				periodo, matricula, paso, puedeContinuar, impedimentos, deuda, pago, datos(hijo, matricula),
				cambiosDeSeccion(matricula));
	}

	/**
	 * Cambios de sección de la matrícula, como los ve el colegio. Solo con la matrícula confirmada: hasta entonces el
	 * apoderado ve "Por definir" y no debe enterarse de la sección. No se muestra quién hizo el cambio.
	 */
	private List<CambioSeccionRegistrado> cambiosDeSeccion(MatriculaActual matricula) {
		if (matricula == null || !"MATRICULADO".equals(matricula.estado())) {
			return List.of();
		}
		return consultas.cambiosDeSeccion(matricula.id()).stream()
				.map(c -> new CambioSeccionRegistrado(c.id(), c.origen(), c.destino(),
						MotivoCambioSeccion.etiquetaDe(c.motivo()), MotivoCambioSeccion.observacionDe(c.motivo()), null,
						c.realizadoEn()))
				.toList();
	}

	/**
	 * HU-32: la tarjeta "Datos del estudiante y apoderado"; la sección y su tutor, solo con la matrícula formalizada.
	 */
	private DatosEstudianteApoderado datos(HijoFila hijo, MatriculaActual matricula) {
		SeccionMatricula seccion = matricula == null ? null : matricula.seccionAsignada();
		var documentoYTutor = consultas.documentoYTutor(hijo.estudianteId(), seccion == null ? null : seccion.id());
		var apoderado = consultas.responsableDe(hijo.estudianteId());
		var emergencia = consultas.contactoDeEmergencia(hijo.estudianteId());
		return new DatosEstudianteApoderado(
				documentoYTutor.map(d -> d.documento()).orElse(null),
				seccion == null ? null : seccion.etiqueta(),
				seccion == null ? null : documentoYTutor.map(d -> d.tutor()).orElse(null),
				apoderado.map(a -> a.nombre()).orElse(null),
				apoderado.map(a -> PresentacionMatricula.unir(a.celular(), a.correo())).orElse(null),
				emergencia.map(c -> c.nombre() + " (" + c.parentesco() + ")"
						+ (c.celular() == null ? "" : " · " + c.celular())).orElse(null),
				PresentacionMatricula.resumenMedico(consultas.fichaMedica(hijo.estudianteId())));
	}

	/**
	 * HU-31: la cuota de matrícula se paga en línea con la matrícula PENDIENTE_PAGO y el periodo abierto (o, si es
	 * extemporánea, también con el periodo cerrado: HU-25). Solo bloquea
	 * la deuda vencida del propio hijo, no la de sus hermanos (acta del PO, 30/10; CAHU31-2).
	 */
	private static PagoMatricula pagoMatricula(CuotaMatriculaDetalle c, MatriculaActual m, PeriodoMatricula periodo,
			DeudaFamiliar deuda, HijoFila hijo) {
		String motivo = null;
		if (!"PENDIENTE_PAGO".equals(m.estado())) {
			motivo = "MATRICULADO".equals(m.estado())
					? "La matrícula ya está confirmada."
					: "La cuota se paga cuando el colegio valida la documentación.";
		} else if (c.estado() == EstadoCuota.EN_PROCESO) {
			motivo = "Tu pago está en proceso. Espera la confirmación de la pasarela.";
		} else if (c.estado() == EstadoCuota.PAGADA) {
			motivo = "La cuota ya está pagada; estamos confirmando la matrícula.";
		} else if ((periodo == null || !periodo.abierto()) && !m.extemporanea()) {
			motivo = "El periodo de matrícula no está abierto.";
		} else if (deuda.cuotas().stream().anyMatch(q -> q.estudianteId().equals(hijo.estudianteId()))) {
			motivo = "Primero paga las pensiones vencidas de " + hijo.nombre() + ".";
		}
		return new PagoMatricula(c.cuotaId(), c.concepto(), c.monto(), c.montoDescuento(), c.fechaVencimiento(),
				c.estado().name(), c.fechaPago(), c.responsable(), motivo == null, motivo);
	}

	private List<HijoFila> hijosDelUsuario(UUID usuarioId) {
		UUID persona = consultas.personaDeUsuario(usuarioId)
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("No existe el usuario."));
		return consultas.hijosDe(persona);
	}

	private DeudaFamiliar deudaDe(HijoFila hijo) {
		List<CuotaDeuda> cuotas = estadoCuenta.cuotasVencidas(List.of(hijo.estudianteId())).stream()
				.map(c -> new CuotaDeuda(c.estudianteId(), c.estudiante(), c.concepto(), c.fechaVencimiento(),
						c.saldo()))
				.toList();
		BigDecimal total = cuotas.stream().map(CuotaDeuda::monto).reduce(BigDecimal.ZERO, BigDecimal::add);
		return new DeudaFamiliar(total, cuotas);
	}

	/** Estado visible (PROGRAMADO, ABIERTO o CERRADO) calculado por Configuración con el reloj de la app. */
	private PeriodoMatricula aPeriodo(PeriodoFila p) {
		EstadoVisiblePeriodoMatricula estado = periodos.estadoEn(p.id(), reloj.instant());
		return new PeriodoMatricula(p.anio(), p.inicio(), p.cierre(), estado.name(),
				estado == EstadoVisiblePeriodoMatricula.ABIERTO);
	}

	/** Pasos del stepper de Figma: 1 Datos y documentos, 2 Validación, 3 Pago de matrícula, 4 Matriculado. */
	private static int pasoDe(String estado) {
		return switch (estado) {
			case "SECCION_RESERVADA" -> 1;
			case "EN_VALIDACION" -> 2;
			case "PENDIENTE_PAGO" -> 3;
			case "MATRICULADO" -> 4;
			default -> 0;
		};
	}

	private static String soles(BigDecimal monto) {
		return String.format(Locale.US, "S/ %,.2f", monto);
	}

	/** El apoderado ve la sección solo con la matrícula confirmada; antes figura como "Por definir". */
	private static String seccionVisible(MatriculaFila m) {
		return "MATRICULADO".equals(m.estado()) ? m.seccion() : null;
	}
}
