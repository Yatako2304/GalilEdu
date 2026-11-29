package com.galiledu.pagos.dominio;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** HU-39: días de atraso y recargo por mora de una pensión (RF-91, RF-92). Tasa 2 %, tope 10 %, gracia 5 días. */
class CuotaTests {
	private static final BigDecimal TASA = BigDecimal.valueOf(2);
	private static final BigDecimal TOPE = BigDecimal.valueOf(10);
	private static final int GRACIA = 5;
	private static final LocalDate VENCE = LocalDate.of(2026, 9, 30);

	private static Cuota pension(String monto, String descuento) {
		return Cuota.pension(null, (short) 7, "Pensión de septiembre", new BigDecimal(monto), VENCE,
				new BigDecimal(descuento), null, null);
	}

	@DisplayName("Dentro de la gracia no hay recargo")
	@Test
	void dentroDeLaGraciaNoHayRecargo() {
		Cuota q = pension("600.00", "0");
		assertThat(q.recargo(VENCE.plusDays(GRACIA), GRACIA, TASA, TOPE)).isEqualByComparingTo("0");
	}

	@DisplayName("Cobra la tasa por cada treinta días completos como en figma")
	@Test
	void cobraLaTasaPorCadaTreintaDiasCompletosComoEnFigma() {
		Cuota q = pension("600.00", "0");
		// vencida pero aún sin 30 días completos: sin recargo
		assertThat(q.recargo(VENCE.plusDays(6), GRACIA, TASA, TOPE)).isEqualByComparingTo("0");
		// Figma P11: 32 días → S/ 12 y 63 días → S/ 24
		assertThat(q.diasAtraso(VENCE.plusDays(32))).isEqualTo(32);
		assertThat(q.recargo(VENCE.plusDays(32), GRACIA, TASA, TOPE)).isEqualByComparingTo("12.00");
		assertThat(q.recargo(VENCE.plusDays(63), GRACIA, TASA, TOPE)).isEqualByComparingTo("24.00");
	}

	@DisplayName("Nunca pasa del tope")
	@Test
	void nuncaPasaDelTope() {
		Cuota q = pension("600.00", "0");
		// 200 días: 6 periodos × 2 % = 12 %, pero el tope es 10 % de 600
		assertThat(q.recargo(VENCE.plusDays(200), GRACIA, TASA, TOPE)).isEqualByComparingTo("60.00");
	}

	@DisplayName("Se calcula sobre el capital con descuento")
	@Test
	void seCalculaSobreElCapitalConDescuento() {
		Cuota q = pension("600.00", "90.00");
		assertThat(q.capitalPendiente()).isEqualByComparingTo("510.00");
		assertThat(q.recargo(VENCE.plusDays(40), GRACIA, TASA, TOPE)).isEqualByComparingTo("10.20");
	}

	@DisplayName("Una cuota que no es pensión no genera mora")
	@Test
	void unaCuotaQueNoEsPensionNoGeneraMora() {
		Cuota q = Cuota.matricula(null, "Matrícula 2026", new BigDecimal("420.00"), VENCE, BigDecimal.ZERO, null,
				null);
		assertThat(q.recargo(VENCE.plusDays(60), GRACIA, TASA, TOPE)).isEqualByComparingTo("0");
	}

	@DisplayName("Una cuota extraordinaria guarda su motivo y no genera mora")
	@Test
	void unaCuotaExtraordinariaGuardaSuMotivoYNoGeneraMora() {
		Cuota q = Cuota.extraordinaria(null, "Paseo a Paracas", new BigDecimal("150.00"), VENCE,
				"Excursión de fin de bimestre", BigDecimal.ZERO, null, null, null);
		assertThat(q.getConceptoCodigo()).isEqualTo(Cuota.CONCEPTO_EXTRAORDINARIA);
		assertThat(q.getMotivo()).isEqualTo("Excursión de fin de bimestre");
		assertThat(q.getNumero()).isNull();
		assertThat(q.estaVencida(VENCE.plusDays(60), GRACIA)).isFalse();
		assertThat(q.recargo(VENCE.plusDays(60), GRACIA, TASA, TOPE)).isEqualByComparingTo("0");
	}
}
