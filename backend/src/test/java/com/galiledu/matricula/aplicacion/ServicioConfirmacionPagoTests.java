package com.galiledu.matricula.aplicacion;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.galiledu.estudiantes.aplicacion.ServicioEstudiantes;
import com.galiledu.matricula.infraestructura.ConsultasMatricula;
import com.galiledu.matricula.infraestructura.ConsultasMatricula.CursoMatriculado;
import com.galiledu.pagos.aplicacion.ServicioCronograma;

/** Al confirmarse la matrícula por el pago, la ficha del estudiante pasa al año y al grado de la matrícula. */
class ServicioConfirmacionPagoTests {
	private final ConsultasMatricula consultas = mock(ConsultasMatricula.class);
	private final ServicioEstudiantes estudiantes = mock(ServicioEstudiantes.class);
	private final ServicioConfirmacionPago confirmacion = new ServicioConfirmacionPago(consultas,
			mock(ServicioCronograma.class), estudiantes, Clock.fixed(Instant.parse("2026-12-02T15:00:00Z"),
					ZoneId.of("America/Lima")));
	private final UUID matricula = UUID.randomUUID();
	private final UUID estudiante = UUID.randomUUID();

	@DisplayName("Un continuador confirmado pasa su ficha al año y grado de la matrícula")
	@Test
	void unContinuadorConfirmadoPasaSuFichaAlNuevoAnio() {
		when(consultas.matricularPorPago(any(), any())).thenReturn(Optional.of("MAT-2027-0001"));
		when(consultas.cursoMatriculado(matricula))
				.thenReturn(Optional.of(new CursoMatriculado(estudiante, 2027, "SEC-5")));

		confirmacion.matricular(matricula);

		verify(estudiantes).cursarAnio(estudiante, 2027, "SEC-5");
	}

	@DisplayName("Si la matrícula no estaba pendiente de pago la ficha no cambia")
	@Test
	void siNoEstabaPendienteLaFichaNoCambia() {
		when(consultas.matricularPorPago(any(), any())).thenReturn(Optional.empty());

		confirmacion.matricular(matricula);

		verify(estudiantes, never()).cursarAnio(any(), anyInt(), anyString());
	}
}
