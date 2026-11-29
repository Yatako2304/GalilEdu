package com.galiledu.academico.aplicacion;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.galiledu.academico.aplicacion.DtosConducta.ConductaDelPeriodo;
import com.galiledu.academico.aplicacion.DtosConducta.FilaConducta;
import com.galiledu.academico.aplicacion.DtosConducta.ModificacionConducta;
import com.galiledu.academico.aplicacion.DtosConducta.PeriodoConducta;
import com.galiledu.academico.aplicacion.DtosConducta.RegistroConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SeccionConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SolicitudConducta;
import com.galiledu.academico.aplicacion.DtosConducta.SolicitudModificacionConducta;
import com.galiledu.academico.dominio.NivelLogro;
import com.galiledu.academico.infraestructura.RepositorioConducta;
import com.galiledu.academico.infraestructura.RepositorioConducta.EstudianteFila;
import com.galiledu.academico.infraestructura.RepositorioConducta.PeriodoFila;
import com.galiledu.academico.infraestructura.RepositorioConducta.SeccionFila;
import com.galiledu.compartido.web.ExcepcionNegocio;

/**
 * HU-70 · Nota de conducta por periodo. El tutor o cotutor de una sección del año activo pone a cada estudiante un
 * nivel AD, A, B o C por periodo. Mismas reglas de plazo que las calificaciones (HU-59 y HU-60):
 * <ul>
 * <li>el lote solo <b>registra</b> notas que faltan, desde el inicio del periodo hasta su fecha límite de notas;</li>
 * <li>una nota ya puesta se <b>modifica</b>, o una que falta se registra <b>fuera de plazo</b>, con un motivo de 10 a
 * 500 caracteres, desde que empieza el periodo y mientras el año esté activo. Esos cambios quedan en el historial.</li>
 * </ul>
 * La conducta no entra en la nota de ninguna competencia.
 */
@Service
public class ServicioConducta {
	static final int MOTIVO_MINIMO = 10;
	static final int MOTIVO_MAXIMO = 500;

	private final RepositorioConducta repositorio;
	private final Clock reloj;

	public ServicioConducta(RepositorioConducta repositorio, Clock reloj) {
		this.repositorio = repositorio;
		this.reloj = reloj;
	}

	@Transactional(readOnly = true)
	public List<SeccionConducta> secciones(UUID usuarioId) {
		LocalDate hoy = LocalDate.now(reloj);
		return repositorio.seccionesDelTutor(usuarioId).stream()
				.map(s -> new SeccionConducta(s.id(), s.anio(), s.grado(), s.nombre(), s.cargo(),
						repositorio.periodos(s.anioEscolarId()).stream().map(p -> periodo(p, hoy)).toList()))
				.toList();
	}

	@Transactional(readOnly = true)
	public ConductaDelPeriodo consultar(UUID usuarioId, UUID seccionId, UUID periodoId) {
		SeccionFila seccion = seccion(usuarioId, seccionId);
		PeriodoFila periodo = periodoDe(seccion, periodoId);
		return conducta(seccion, periodo);
	}

	@Transactional
	public ConductaDelPeriodo registrar(UUID usuarioId, UUID seccionId, UUID periodoId,
			SolicitudConducta solicitud) {
		SeccionFila seccion = seccion(usuarioId, seccionId);
		PeriodoFila periodo = periodoDe(seccion, periodoId);
		LocalDate hoy = LocalDate.now(reloj);
		if (hoy.isBefore(periodo.fechaInicio())) {
			throw ExcepcionNegocio.conflicto("El periodo aún no empieza: todavía no se registra su conducta.");
		}
		if (hoy.isAfter(periodo.fechaLimiteNotas())) {
			throw ExcepcionNegocio.conflicto(
					"Ya pasó la fecha límite de notas del periodo: registra cada nota con «Modificar» e indica el motivo.");
		}
		List<RegistroConducta> notas = solicitud == null || solicitud.notas() == null ? List.of() : solicitud.notas();
		if (notas.isEmpty()) {
			throw ExcepcionNegocio.invalido("Elige la nota de conducta de al menos un estudiante.");
		}
		Set<UUID> vistas = new HashSet<>();
		for (RegistroConducta nota : notas) {
			ExcepcionNegocio.exigir(nota.matriculaId(), "Indica el estudiante de cada nota.");
			if (!vistas.add(nota.matriculaId())) {
				throw ExcepcionNegocio.invalido("Cada estudiante debe aparecer una sola vez.");
			}
			if (!repositorio.matriculadoEnSeccion(nota.matriculaId(), seccion.id())) {
				throw ExcepcionNegocio.invalido("Uno de los estudiantes no pertenece a la sección.");
			}
			nivel(nota.nivel());
		}
		for (RegistroConducta nota : notas) {
			String nivel = nivel(nota.nivel());
			String guardado = repositorio.registrarSiFalta(nota.matriculaId(), periodo.id(), seccion.anioEscolarId(),
					nivel, usuarioId);
			// Repetir la misma nota no cambia nada; cambiar una ya registrada exige motivo.
			if (!guardado.equals(nivel)) {
				throw ExcepcionNegocio.conflicto(
						"Una de las notas ya está registrada: para cambiarla usa «Modificar» e indica el motivo.");
			}
		}
		return conducta(seccion, periodo);
	}

	@Transactional
	public FilaConducta modificar(UUID usuarioId, UUID seccionId, UUID periodoId, UUID matriculaId,
			SolicitudModificacionConducta solicitud) {
		SeccionFila seccion = seccion(usuarioId, seccionId);
		PeriodoFila periodo = periodoDe(seccion, periodoId);
		LocalDate hoy = LocalDate.now(reloj);
		if (hoy.isBefore(periodo.fechaInicio())) {
			throw ExcepcionNegocio.conflicto("El periodo aún no empieza: todavía no se registra su conducta.");
		}
		if (!repositorio.matriculadoEnSeccion(matriculaId, seccion.id())) {
			throw ExcepcionNegocio.invalido("El estudiante no pertenece a la sección.");
		}
		String nuevo = nivel(solicitud == null ? null : solicitud.nivel());
		String anterior = repositorio.nivelParaCambiar(matriculaId, periodo.id()).orElse(null);
		if (nuevo.equals(anterior)) {
			throw ExcepcionNegocio.invalido("La nueva nota es igual a la actual.");
		}
		boolean enPlazo = !hoy.isAfter(periodo.fechaLimiteNotas());
		// Registrar por primera vez dentro del plazo es parte del registro: no pide motivo ni deja historial.
		boolean conHistorial = anterior != null || !enPlazo;
		String motivo = solicitud.motivo() == null ? "" : solicitud.motivo().strip();
		if (conHistorial && motivo.length() < MOTIVO_MINIMO) {
			throw ExcepcionNegocio.invalido(
					"Explica el motivo (al menos " + MOTIVO_MINIMO + " caracteres): queda en el historial.");
		}
		if (motivo.length() > MOTIVO_MAXIMO) {
			throw ExcepcionNegocio.invalido("El motivo no puede pasar de " + MOTIVO_MAXIMO + " caracteres.");
		}
		if (anterior == null) {
			repositorio.registrarSiFalta(matriculaId, periodo.id(), seccion.anioEscolarId(), nuevo, usuarioId);
		} else {
			repositorio.cambiar(matriculaId, periodo.id(), nuevo, usuarioId);
		}
		if (conHistorial) {
			repositorio.registrarModificacion(matriculaId, periodo.id(), anterior, nuevo, motivo, usuarioId);
		}
		return repositorio.estudiantes(seccion.id(), periodo.id()).stream()
				.filter(e -> e.matriculaId().equals(matriculaId)).map(ServicioConducta::fila).findFirst()
				.orElseThrow();
	}

	@Transactional(readOnly = true)
	public List<ModificacionConducta> historial(UUID usuarioId, UUID seccionId, UUID periodoId, UUID matriculaId) {
		SeccionFila seccion = seccion(usuarioId, seccionId);
		PeriodoFila periodo = periodoDe(seccion, periodoId);
		if (!repositorio.matriculadoEnSeccion(matriculaId, seccion.id())) {
			throw ExcepcionNegocio.noEncontrado("El estudiante no pertenece a la sección.");
		}
		return repositorio.historial(matriculaId, periodo.id()).stream()
				.map(m -> new ModificacionConducta(m.nivelAnterior(), m.nivelNuevo(), m.motivo(), m.modificadoPor(),
						m.modificadoEn()))
				.toList();
	}

	private SeccionFila seccion(UUID usuarioId, UUID seccionId) {
		return repositorio.seccionDelTutor(usuarioId, seccionId)
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("No eres tutor ni cotutor de esta sección."));
	}

	private PeriodoFila periodoDe(SeccionFila seccion, UUID periodoId) {
		return repositorio.periodos(seccion.anioEscolarId()).stream().filter(p -> p.id().equals(periodoId))
				.findFirst()
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("El periodo no pertenece al año de la sección."));
	}

	private ConductaDelPeriodo conducta(SeccionFila seccion, PeriodoFila periodo) {
		List<FilaConducta> filas = repositorio.estudiantes(seccion.id(), periodo.id()).stream()
				.map(ServicioConducta::fila).toList();
		int registrados = (int) filas.stream().filter(f -> f.nivel() != null).count();
		return new ConductaDelPeriodo(seccion.id(), periodo(periodo, LocalDate.now(reloj)), registrados,
				filas.size(), filas);
	}

	private static FilaConducta fila(EstudianteFila e) {
		return new FilaConducta(e.matriculaId(), e.estudianteId(), e.nombres(), e.apellidos(), e.documento(),
				e.nivel(), e.nivel() == null ? null : NivelLogro.valueOf(e.nivel()).significado(),
				e.modificaciones());
	}

	/** Las secciones salen solo del año ACTIVO, así que el estado del periodo depende únicamente de la fecha. */
	private static PeriodoConducta periodo(PeriodoFila p, LocalDate hoy) {
		boolean empezo = !hoy.isBefore(p.fechaInicio());
		String estado = !empezo ? "PLANIFICADO" : hoy.isAfter(p.fechaFin()) ? "CERRADO" : "EN_CURSO";
		return new PeriodoConducta(p.id(), p.numero(), p.nombre(), p.fechaInicio(), p.fechaFin(),
				p.fechaLimiteNotas(), estado, empezo && !hoy.isAfter(p.fechaLimiteNotas()), empezo);
	}

	private static String nivel(String valor) {
		if (valor != null) {
			for (NivelLogro nivel : NivelLogro.values()) {
				if (nivel.name().equals(valor.strip())) {
					return nivel.name();
				}
			}
		}
		throw ExcepcionNegocio.invalido("La conducta se califica con un nivel AD, A, B o C.");
	}
}
