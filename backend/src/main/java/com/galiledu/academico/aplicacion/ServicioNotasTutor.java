package com.galiledu.academico.aplicacion;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasApoderado;
import com.galiledu.academico.aplicacion.DtosReportesNotas.NotasSeccion;
import com.galiledu.academico.infraestructura.ArchivoConsolidadoSeccion;
import com.galiledu.academico.infraestructura.RepositorioConducta;
import com.galiledu.academico.infraestructura.RepositorioReportesNotas;
import com.galiledu.academico.infraestructura.RepositorioReportesNotas.MatriculaHijoFila;
import com.galiledu.compartido.web.ExcepcionNegocio;

/**
 * HU-70 · Notas de la sección a cargo del tutor o cotutor. Solo lectura: es el mismo detalle de sección que ve el
 * Coordinador desde la HU-63 (nota oficial de cada competencia por estudiante, sus ítems y su libreta), limitado a
 * las secciones ACTIVAS del año ACTIVO que tutora el usuario (la misma regla de la conducta y la asistencia). Las
 * notas las registra y modifica el docente de cada curso.
 */
@Service
public class ServicioNotasTutor {
	private final RepositorioConducta tutorias;
	private final RepositorioReportesNotas matriculas;
	private final ServicioReportesNotas reportes;
	private final ServicioNotasApoderado notas;

	public ServicioNotasTutor(RepositorioConducta tutorias, RepositorioReportesNotas matriculas,
			ServicioReportesNotas reportes, ServicioNotasApoderado notas) {
		this.tutorias = tutorias;
		this.matriculas = matriculas;
		this.reportes = reportes;
		this.notas = notas;
	}

	/** La nota oficial de cada competencia de cada estudiante de la sección. 404 si no es una sección a su cargo. */
	@Transactional(readOnly = true)
	public NotasSeccion notasSeccion(UUID usuarioId, UUID seccionId) {
		exigirSeccion(usuarioId, seccionId);
		return reportes.notasSeccion(seccionId);
	}

	/** Un consolidado de toda la sección: el periodo elegido o todos los periodos y la nota final. */
	@Transactional(readOnly = true)
	public byte[] consolidado(UUID usuarioId, UUID seccionId, UUID periodoId) {
		NotasSeccion seccion = notasSeccion(usuarioId, seccionId);
		if (periodoId != null && seccion.notas().periodos().stream().noneMatch(p -> p.id().equals(periodoId))) {
			throw ExcepcionNegocio.invalido("El periodo no pertenece al año escolar de esta sección.");
		}
		return ArchivoConsolidadoSeccion.pdf(seccion, periodoId);
	}

	/** Las notas de un estudiante de su sección, con los ítems que calificó cada docente. */
	@Transactional(readOnly = true)
	public NotasApoderado notasMatricula(UUID usuarioId, UUID matriculaId) {
		exigirMatricula(usuarioId, matriculaId);
		return notas.notasMatricula(matriculaId);
	}

	/** La libreta en PDF de un estudiante de su sección (la misma del apoderado). */
	@Transactional(readOnly = true)
	public byte[] libreta(UUID usuarioId, UUID matriculaId) {
		exigirMatricula(usuarioId, matriculaId);
		return notas.libretaMatricula(matriculaId);
	}

	private void exigirSeccion(UUID usuarioId, UUID seccionId) {
		if (tutorias.seccionDelTutor(usuarioId, seccionId).isEmpty()) {
			throw ExcepcionNegocio.noEncontrado("No eres tutor ni cotutor de esta sección.");
		}
	}

	/** Conocer el id de la matrícula de otra sección no da acceso: responde igual que si no existiera. */
	private void exigirMatricula(UUID usuarioId, UUID matriculaId) {
		UUID seccionId = matriculas.matricula(matriculaId).map(MatriculaHijoFila::seccionId).orElse(null);
		if (seccionId == null || tutorias.seccionDelTutor(usuarioId, seccionId).isEmpty()) {
			throw ExcepcionNegocio.noEncontrado("El estudiante no es de una sección a tu cargo.");
		}
	}
}
