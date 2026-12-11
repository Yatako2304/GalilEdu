package com.galiledu.estudiantes;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

import jakarta.persistence.EntityManager;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.galiledu.PruebaIntegracion;
import com.galiledu.estudiantes.infraestructura.EstudianteRepositorio;
import com.jayway.jsonpath.JsonPath;

/** Listado de estudiantes: la paginación debe ser estable aunque varios se hayan creado en el mismo instante. */
class ListadoEstudiantesIT extends PruebaIntegracion {
	@Autowired
	private EntityManager entityManager;

	@MockitoSpyBean
	private EstudianteRepositorio estudiantes;

	@Test
	@DisplayName("El listado ordena por fecha de creación y desempata por id para que el orden no cambie entre páginas")
	@SuppressWarnings("unchecked")
	void ordenConDesempatePorId() throws Exception {
		mvc.perform(conToken(get("/estudiantes?page=1&size=8"), token(PERSONAL_ADMINISTRATIVO), null))
				.andExpect(status().isOk());

		ArgumentCaptor<Pageable> pagina = ArgumentCaptor.forClass(Pageable.class);
		verify(estudiantes).findAll(any(Specification.class), pagina.capture());
		assertEquals(Sort.by(Sort.Order.desc("creadoEn"), Sort.Order.asc("id")), pagina.getValue().getSort());
	}

	@Test
	@DisplayName("Con estudiantes creados en el mismo instante, ninguno se repite ni se pierde entre páginas")
	void paginacionEstableConFechasIguales() throws Exception {
		// Como tras una carga masiva o un script: todos con la misma fecha de creación.
		entityManager.flush();
		entityManager.createNativeQuery("UPDATE estudiantes.estudiante SET creado_en = TIMESTAMPTZ '2026-01-01 08:00'")
				.executeUpdate();
		entityManager.clear();

		String personal = token(PERSONAL_ADMINISTRATIVO);
		List<String> vistos = new ArrayList<>();
		int total;
		int paginas;
		int pagina = 1;
		do {
			String r = mvc.perform(conToken(get("/estudiantes?page=" + pagina + "&size=2"), personal, null))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
			vistos.addAll(JsonPath.<List<String>>read(r, "$.data[*].id"));
			total = JsonPath.<Integer>read(r, "$.meta.total");
			paginas = JsonPath.<Integer>read(r, "$.meta.totalPages");
			pagina++;
		} while (pagina <= paginas);

		assertEquals(total, vistos.size(), "Recorrer todas las páginas debe devolver el total");
		assertEquals(vistos.size(), new HashSet<>(vistos).size(), "Ningún estudiante debe repetirse: " + vistos);
	}
}
