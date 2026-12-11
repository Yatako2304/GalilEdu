package com.galiledu.estudiantes.aplicacion;

import static com.galiledu.compartido.web.ExcepcionNegocio.exigir;

import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import jakarta.persistence.criteria.Predicate;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.galiledu.compartido.web.ExcepcionNegocio;
import com.galiledu.compartido.web.Pagina;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.CuentaFamiliar;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DatosAutorizado;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DatosContacto;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DatosEstudiante;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DatosFamiliar;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DatosFichaMedica;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.Disponibilidad;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.DocumentoAdjunto;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.EdicionEstudiante;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.EstudianteResumen;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.Familiar;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.FichaEstudiante;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.InscripcionRegistrada;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.PersonaEncontrada;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.SolicitudInscripcion;
import com.galiledu.estudiantes.aplicacion.DtosEstudiantes.VerificacionDocumento;
import com.galiledu.estudiantes.dominio.AutorizadoRecojo;
import com.galiledu.estudiantes.dominio.ContactoEmergencia;
import com.galiledu.estudiantes.dominio.DocumentoVinculo;
import com.galiledu.estudiantes.dominio.EstadoEstudiante;
import com.galiledu.estudiantes.dominio.Estudiante;
import com.galiledu.estudiantes.dominio.FichaMedica;
import com.galiledu.estudiantes.dominio.Parentesco;
import com.galiledu.estudiantes.dominio.SituacionEstudiante;
import com.galiledu.estudiantes.dominio.VinculoFamiliar;
import com.galiledu.estudiantes.infraestructura.DocumentoVinculoRepositorio;
import com.galiledu.estudiantes.infraestructura.EstudianteRepositorio;
import com.galiledu.personas.aplicacion.DatosPersona;
import com.galiledu.personas.aplicacion.ServicioPersonas;
import com.galiledu.personas.dominio.Persona;
import com.galiledu.usuarios.aplicacion.ServicioUsuarios;
import com.galiledu.usuarios.dominio.Rol;

/** HU-7: inscripción del estudiante con sus padres o apoderado, y consultas del listado/ficha. */
@Service
public class ServicioEstudiantes {
	/** Único país con departamento, provincia y distrito (catálogo de ubigeo del INEI en el frontend). */
	private static final String PAIS_CON_UBIGEO = "Perú";
	/** Nacionalidades del Paso 1 (NACIONALIDADES_ESTUDIANTE en el frontend). */
	private static final List<String> NACIONALIDADES = List.of("Peruana", "Extranjera");
	private static final String DOCUMENTO_EXISTE = "El documento ya está registrado dentro del sistema";
	private static final Map<Parentesco, String> NOMBRE_PARENTESCO = Map.of(Parentesco.PADRE, "Padre",
			Parentesco.MADRE, "Madre", Parentesco.APODERADO, "Apoderado");
	private static final ZoneId LIMA = ZoneId.of("America/Lima");
	/** Validación de la iteración 1 con el PO: padre, madre y apoderado deben ser mayores de edad. */
	private static final int MAYORIA_DE_EDAD = 18;
	/** Motivo de "no registra" que exige la observación. */
	private static final String MOTIVO_OTRO = "Otro";
	/** UUID que no es de ningún estudiante, para consultar "otro estudiante" cuando aún no tiene id. */
	private static final UUID NINGUNO = new UUID(0, 0);

	private final EstudianteRepositorio estudiantes;
	private final ServicioPersonas personas;
	private final ServicioUsuarios usuarios;
	private final DocumentoVinculoRepositorio documentos;

	public ServicioEstudiantes(EstudianteRepositorio estudiantes, ServicioPersonas personas,
			ServicioUsuarios usuarios, DocumentoVinculoRepositorio documentos) {
		this.documentos = documentos;
		this.estudiantes = estudiantes;
		this.personas = personas;
		this.usuarios = usuarios;
	}

	@Transactional
	public InscripcionRegistrada inscribir(SolicitudInscripcion s) {
		validar(s);
		return registrar(estudianteParaInscribir(s.estudiante()), s);
	}

	/**
	 * "Editar" del listado: mismas validaciones y pasos que la inscripción, sobre el mismo estudiante. Se reemplazan
	 * sus datos, ficha médica, familia, contactos y autorizados. Reglas del equipo: el documento se puede cambiar (si
	 * no es de otra persona); un estudiante matriculado no cambia de grado ni de año; cada familiar presente tiene
	 * cuenta (se crea o reactiva) y quien deja de serlo (lo quitan, no registra o falleció) pierde el rol Apoderado,
	 * salvo que sea familiar presente de otro estudiante. El documento que acredita al apoderado se conserva si el
	 * apoderado es el mismo.
	 */
	@Transactional
	public InscripcionRegistrada actualizar(UUID id, SolicitudInscripcion s) {
		Estudiante estudiante = obtener(id);
		DatosEstudiante d = s.estudiante();
		if (estudiante.getSituacion() == SituacionEstudiante.MATRICULADO
				&& (d.anioAcademico() != estudiante.getAnioAcademico()
						|| !d.gradoCodigo().equals(estudiante.getGradoCodigo()))) {
			throw ExcepcionNegocio
					.invalido("El estudiante está matriculado: no se puede cambiar el grado ni el año académico");
		}
		validar(s);
		Set<UUID> presentesAntes = presentes(estudiante);
		var acreditacion = acreditacionDe(estudiante);

		personas.actualizar(estudiante.getPersona(), d.persona());
		estudiante.vaciarRegistro();
		// El DELETE de lo anterior debe ejecutarse antes del INSERT de lo nuevo (claves únicas de padre, madre y ficha).
		estudiantes.flush();
		InscripcionRegistrada resultado = registrar(estudiante, s);

		acreditacion.ifPresent(a -> conservarAcreditacion(estudiante, a));
		presentesAntes.removeAll(presentes(estudiante));
		retirarCuentas(estudiante, presentesAntes);
		return resultado;
	}

	/** Personas de los vínculos que están presentes (registradas y no fallecidas): son las que tienen cuenta. */
	private static Set<UUID> presentes(Estudiante e) {
		Set<UUID> ids = new LinkedHashSet<>();
		e.getVinculos().stream()
				.map(VinculoFamiliar::getPersona)
				.filter(p -> p != null && !p.isFallecido())
				.forEach(p -> ids.add(p.getId()));
		return ids;
	}

	/**
	 * Quien dejó de ser familiar presente de este estudiante pierde el rol Apoderado, salvo que lo siga siendo de otro
	 * estudiante. Los fallecidos de la inscripción también lo pierden (un fallecido no tiene cuenta).
	 */
	private void retirarCuentas(Estudiante e, Set<UUID> candidatos) {
		Set<UUID> ids = new LinkedHashSet<>(candidatos);
		e.getVinculos().stream()
				.map(VinculoFamiliar::getPersona)
				.filter(p -> p != null && p.isFallecido())
				.forEach(p -> ids.add(p.getId()));
		for (UUID id : ids) {
			if (!estudiantes.esFamiliarPresenteDeOtro(id, e.getId())) {
				usuarios.retirarRolApoderado(id);
			}
		}
	}

	/** Reglas de los cinco pasos, antes de guardar nada (para no dejar una inscripción a medias). */
	private static void validar(SolicitudInscripcion s) {
		// Regla de Figma (paso 3): al menos padre o madre; si no hay ninguno, el apoderado es obligatorio. Un padre o
		// una madre fallecidos se registran, pero no cuentan como presentes.
		boolean hayPadres = s.padre().presente() || s.madre().presente();
		boolean hayApoderado = s.apoderado() != null && s.apoderado().presente();
		if (!hayPadres && !hayApoderado) {
			throw ExcepcionNegocio.invalido(
					"No hay padre ni madre presentes (registrados y no fallecidos): debes registrar un apoderado");
		}
		if (s.apoderado() != null && s.apoderado().esFallecido()) {
			throw ExcepcionNegocio.invalido("El apoderado no puede estar fallecido");
		}
		exigirMotivo(s.padre(), "Indica el motivo por el que no se registra al padre", "Padre");
		exigirMotivo(s.madre(), "Indica el motivo por el que no se registra a la madre", "Madre");
		DatosFamiliar responsable = switch (s.responsable() == null ? Parentesco.APODERADO : s.responsable()) {
			case PADRE -> s.padre();
			case MADRE -> s.madre();
			case APODERADO -> s.apoderado();
		};
		if (responsable != null && responsable.esFallecido()) {
			throw ExcepcionNegocio.invalido("El responsable de matrícula no puede ser una persona fallecida");
		}
		exigirPaso1(s.estudiante());
		exigirPaso2(s.fichaMedica());
		exigirPaso3(s);
	}

	/**
	 * Guarda los datos de los pasos en el estudiante y asegura la cuenta de cada familiar presente (validación de la
	 * iteración 1 con el PO: no solo la del responsable de matrícula).
	 */
	private InscripcionRegistrada registrar(Estudiante estudiante, SolicitudInscripcion s) {
		DatosEstudiante d = s.estudiante();
		Persona personaEstudiante = estudiante.getPersona();
		estudiante.lugarNacimiento(d.paisNacimiento(), d.departamentoNacimiento(), d.provinciaNacimiento(),
				d.distritoNacimiento());
		boolean tieneDiscapacidad = Boolean.TRUE.equals(d.tieneDiscapacidad());
		estudiante.datosSocioculturales(d.referenciaDomicilio(), d.tieneInternet(), d.lenguaMaterna(),
				d.segundaLengua(), d.autoidentificacionEtnica(), tieneDiscapacidad,
				tieneDiscapacidad ? d.discapacidadDetalle() : null);
		estudiante.procedencia(d.colegioProcedencia(), d.gestionProcedencia());
		estudiante.datosAcademicos(d.anioAcademico().shortValue(), d.gradoCodigo(), d.formaIngreso());
		estudiante.setModoSalida(s.modoSalida());

		estudiante.asignarFichaMedica(fichaMedica(s.fichaMedica()));

		Map<Parentesco, DatosFamiliar> familiares = new java.util.EnumMap<>(Parentesco.class);
		familiares.put(Parentesco.PADRE, s.padre());
		familiares.put(Parentesco.MADRE, s.madre());
		if (s.apoderado() != null) {
			familiares.put(Parentesco.APODERADO, s.apoderado());
		}
		VinculoFamiliar responsable = null;
		for (var entrada : familiares.entrySet()) {
			VinculoFamiliar vinculo = vinculo(estudiante, entrada.getKey(), entrada.getValue());
			if (vinculo == null) {
				continue;
			}
			if (entrada.getKey() == s.responsable()) {
				vinculo.marcarResponsable();
				responsable = vinculo;
			}
			estudiante.agregarVinculo(vinculo);
		}
		if (responsable == null || responsable.getPersona() == null) {
			throw ExcepcionNegocio
					.invalido("El responsable de matrícula debe ser el padre, la madre o el apoderado registrado");
		}
		if (responsable.getPersona().isFallecido()) {
			throw ExcepcionNegocio.invalido("El responsable de matrícula no puede ser una persona fallecida");
		}

		short orden = 1;
		for (DatosContacto c : s.contactos()) {
			estudiante.agregarContacto(new ContactoEmergencia(c.nombreCompleto().strip(), c.parentesco().strip(),
					vacio(c.telefonoFijo()), vacio(c.celular()), orden++));
		}
		if (s.autorizados() != null) {
			for (DatosAutorizado a : s.autorizados()) {
				estudiante.agregarAutorizado(new AutorizadoRecojo(a.nombreCompleto().strip(), a.relacion().strip()));
			}
		}
		estudiantes.save(estudiante);

		// Paso 5: el correo y el celular del responsable (los usa la matrícula y los pagos).
		Persona personaResponsable = responsable.getPersona();
		completarContacto(personaResponsable, s.correoResponsable(), s.celularResponsable());

		// Cada padre, madre o apoderado presente tiene cuenta (rol Apoderado); si no la tiene, se crea y sus
		// credenciales se envían a su correo. El fallecido no tiene cuenta.
		List<CuentaFamiliar> cuentas = new ArrayList<>();
		for (VinculoFamiliar v : estudiante.getVinculos()) {
			Persona p = v.getPersona();
			if (p == null || p.isFallecido()) {
				continue;
			}
			boolean nueva = !usuarios.tieneCuenta(p.getId());
			var cuenta = asegurarCuenta(v.getParentesco(), p);
			cuentas.add(new CuentaFamiliar(v.getParentesco(), p.nombreCompleto(), cuenta.getNombreUsuario(),
					p.getCorreo(), nueva));
		}
		Parentesco parentescoResponsable = responsable.getParentesco();
		CuentaFamiliar delResponsable = cuentas.stream()
				.filter(c -> c.parentesco() == parentescoResponsable)
				.findFirst().orElseThrow();
		retirarCuentas(estudiante, Set.of());

		return new InscripcionRegistrada(estudiante.getId(), personaEstudiante.nombreCompleto(),
				personaResponsable.nombreCompleto(), delResponsable.usuario(), delResponsable.nueva(), cuentas);
	}

	/** Crea o reactiva la cuenta del familiar; el mensaje de error dice de quién es ("Madre: ..."). */
	private com.galiledu.usuarios.dominio.Usuario asegurarCuenta(Parentesco parentesco, Persona p) {
		try {
			return usuarios.asegurarRol(p, Rol.APODERADO);
		} catch (ExcepcionNegocio e) {
			throw ExcepcionNegocio.invalido(NOMBRE_PARENTESCO.get(parentesco) + ": " + e.getMessage());
		}
	}

	private Estudiante obtener(UUID id) {
		return estudiantes.findById(id)
				.filter(x -> !x.isEliminado())
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("El estudiante no existe"));
	}

	/** Documento del apoderado copiado en memoria, para volver a enlazarlo después de reemplazar los vínculos. */
	private record Acreditacion(UUID personaApoderado, String tipo, String nombreArchivo, String tipoMime,
			byte[] contenido) {
	}

	private Optional<Acreditacion> acreditacionDe(Estudiante e) {
		return e.getVinculos().stream()
				.filter(v -> v.getParentesco() == Parentesco.APODERADO && v.getPersona() != null)
				.findFirst()
				.flatMap(v -> documentos.findById(v.getId())
						.map(doc -> new Acreditacion(v.getPersona().getId(), doc.getTipo(), doc.getNombreArchivo(),
								doc.getTipoMime(), doc.getContenido())));
	}

	/** Si el apoderado sigue siendo la misma persona, su documento pasa al vínculo nuevo. */
	private void conservarAcreditacion(Estudiante e, Acreditacion a) {
		e.getVinculos().stream()
				.filter(v -> v.getParentesco() == Parentesco.APODERADO && v.getPersona() != null
						&& v.getPersona().getId().equals(a.personaApoderado()))
				.findFirst()
				.ifPresent(v -> {
					DocumentoVinculo copia = new DocumentoVinculo(v.getId());
					copia.reemplazar(a.tipo(), a.nombreArchivo(), a.tipoMime(), a.contenido());
					documentos.save(copia);
				});
	}

	/**
	 * Un documento nuevo crea la persona y el estudiante. Si el documento es de un estudiante eliminado, se
	 * reutiliza su registro (mismo id, con su historial): se restaura y sus datos se reemplazan por los de la nueva
	 * inscripción. Un estudiante activo o retirado no se puede inscribir de nuevo.
	 */
	private Estudiante estudianteParaInscribir(DatosEstudiante d) {
		var previo = personas.buscarPorDocumento(d.persona().numeroDocumento())
				.flatMap(p -> estudiantes.findByPersonaId(p.getId()));
		if (previo.isEmpty()) {
			// Si el documento es de otra persona (no estudiante), crear() lo rechaza como duplicado.
			return new Estudiante(personas.crear(d.persona()));
		}
		Estudiante e = previo.get();
		VerificacionDocumento v = verificacion(e);
		if (!v.permitido()) {
			throw ExcepcionNegocio.conflicto(v.mensaje());
		}
		personas.actualizar(e.getPersona(), d.persona());
		e.restaurar();
		e.vaciarRegistro();
		// El DELETE de lo anterior debe ejecutarse antes del INSERT de lo nuevo (claves únicas de padre, madre y ficha).
		estudiantes.flush();
		return e;
	}

	/**
	 * Paso 3: ¿el correo de un padre, madre o apoderado nuevo está libre? El correo es único entre personas. No dice
	 * de quién es.
	 */
	@Transactional(readOnly = true)
	public boolean correoDisponible(String correo) {
		return personas.correoDisponible(correo);
	}

	/** Paso 1: ¿se puede inscribir un estudiante con este documento? Se consulta antes de pasar al paso 2. */
	@Transactional(readOnly = true)
	public VerificacionDocumento verificarDocumento(String numeroDocumento) {
		return personas.buscarPorDocumento(numeroDocumento)
				.map(p -> estudiantes.findByPersonaId(p.getId())
						.map(ServicioEstudiantes::verificacion)
						.orElseGet(
								() -> new VerificacionDocumento(Disponibilidad.OTRA_PERSONA, false, DOCUMENTO_EXISTE)))
				.orElseGet(() -> new VerificacionDocumento(Disponibilidad.LIBRE, true, null));
	}

	/** Los mensajes no dicen de quién es el documento. */
	private static VerificacionDocumento verificacion(Estudiante e) {
		if (e.isEliminado()) {
			// Sin mensaje: reutilizar el registro eliminado es interno, quien inscribe no lo ve.
			return new VerificacionDocumento(Disponibilidad.REUTILIZABLE, true, null);
		}
		if (e.getEstado() == EstadoEstudiante.RETIRADO) {
			return new VerificacionDocumento(Disponibilidad.ESTUDIANTE_RETIRADO, false,
					DOCUMENTO_EXISTE + ": es de un estudiante inactivo (retirado). Reactívalo desde el listado.");
		}
		return new VerificacionDocumento(Disponibilidad.ESTUDIANTE_ACTIVO, false, DOCUMENTO_EXISTE);
	}

	@Transactional
	public void retirar(UUID id) {
		Estudiante e = visible(id);
		if (e.getEstado() == EstadoEstudiante.RETIRADO) {
			throw ExcepcionNegocio.conflicto("El estudiante ya está inactivo");
		}
		e.retirar();
	}

	/**
	 * Retiro del colegio (lo llama Matrícula al retirar la matrícula): deja al estudiante RETIRADO. Si ya lo estaba, no
	 * hace nada. No toca las cuentas de la familia.
	 */
	@Transactional
	public void marcarRetirado(UUID id) {
		Estudiante e = visible(id);
		if (e.getEstado() != EstadoEstudiante.RETIRADO) {
			e.retirar();
		}
	}

	/**
	 * Lo llama Matrícula al confirmarse la matrícula de un año (queda MATRICULADO): la ficha pasa a ese año y al grado
	 * de la matrícula. Para un alumno nuevo no cambia nada (ya estaba inscrito para ese año y grado).
	 */
	@Transactional
	public void cursarAnio(UUID id, int anio, String gradoCodigo) {
		visible(id).cursarAnio((short) anio, gradoCodigo);
	}

	@Transactional
	public void reactivar(UUID id) {
		Estudiante e = visible(id);
		if (e.getEstado() != EstadoEstudiante.RETIRADO) {
			throw ExcepcionNegocio.conflicto("El estudiante ya está activo");
		}
		e.reactivar();
	}

	@Transactional
	public void eliminar(UUID id) {
		visible(id).eliminar();
	}

	private Estudiante visible(UUID id) {
		return estudiantes.findById(id).filter(x -> !x.isEliminado())
				.orElseThrow(() -> ExcepcionNegocio.noEncontrado("El estudiante no existe"));
	}

	@Transactional(readOnly = true)
	public Pagina<EstudianteResumen> listar(String texto, SituacionEstudiante estado, int pagina, int tamano) {
		Specification<Estudiante> filtro = (raiz, consulta, cb) -> {
			List<Predicate> condiciones = new ArrayList<>();
			condiciones.add(cb.isFalse(raiz.get("eliminado")));
			if (texto != null && !texto.isBlank()) {
				var p = raiz.join("persona");
				String patron = "%" + texto.strip().toLowerCase() + "%";
				var nombre = cb.lower(cb.concat(cb.concat(cb.concat(p.get("nombres"), " "),
						cb.concat(p.get("apellidoPaterno"), " ")), cb.coalesce(p.<String>get("apellidoMaterno"), "")));
				condiciones.add(cb.or(cb.like(nombre, patron), cb.like(p.get("numeroDocumento"), patron),
						cb.like(cb.lower(cb.coalesce(p.<String>get("correo"), "")), patron)));
			}
			if (estado != null) {
				condiciones.add(cb.equal(raiz.get("situacion"), estado.name()));
			}
			return cb.and(condiciones.toArray(Predicate[]::new));
		};
		// El id desempata: con varios estudiantes creados en el mismo instante (carga masiva o un script),
		// ordenar solo por fecha deja el orden indefinido y un mismo estudiante se repite entre páginas.
		var orden = Sort.by("creadoEn").descending().and(Sort.by("id"));
		var resultado = estudiantes.findAll(filtro,
				PageRequest.of(Math.max(0, pagina - 1), Math.clamp(tamano, 1, 100), orden));
		return Pagina.de(resultado, ServicioEstudiantes::resumen);
	}

	@Transactional(readOnly = true)
	public FichaEstudiante ficha(UUID id) {
		Estudiante e = obtener(id);
		var familia = e.getVinculos().stream().map(v -> {
			Persona p = v.getPersona();
			return new Familiar(p == null ? null : p.getId(), v.getParentesco(),
					p == null ? null : p.nombreCompleto(), p == null ? null : documento(p),
					p == null ? null : p.getCelular(),
					v.getRelacion(), v.isViveConEstudiante(), v.isEsResponsableMatricula(), v.getMotivoNoRegistra(),
					documentos.findResumenByVinculoId(v.getId())
							.map(d -> new DocumentoAdjunto(d.getTipo(), d.getNombreArchivo(), d.getSubidoEn()))
							.orElse(null),
					p != null && p.isFallecido());
		}).toList();
		// Hermanos: otros estudiantes vinculados a los mismos padres/apoderado.
		var hermanos = e.getVinculos().stream()
				.map(VinculoFamiliar::getPersona).filter(Objects::nonNull)
				.flatMap(p -> estudiantes.vinculadosA(p.getId()).stream())
				.filter(h -> !h.getId().equals(e.getId()))
				.distinct()
				.map(ServicioEstudiantes::resumen)
				.toList();
		return new FichaEstudiante(e.getId(), e.getSituacion(), e.gradoDescriptivo(), e.getAnioAcademico(),
				DatosPersona.de(e.getPersona()), datosEstudiante(e, null), datosFicha(e.getFichaMedica()), familia,
				contactos(e), e.getModoSalida(), autorizados(e), hermanos);
	}

	/** "Editar": la inscripción con la misma forma que se envía al registrar, para precargar el asistente. */
	@Transactional(readOnly = true)
	public EdicionEstudiante edicion(UUID id) {
		Estudiante e = obtener(id);
		Map<Parentesco, VinculoFamiliar> porParentesco = new java.util.EnumMap<>(Parentesco.class);
		e.getVinculos().forEach(v -> porParentesco.put(v.getParentesco(), v));
		Optional<VinculoFamiliar> responsable = e.getVinculos().stream()
				.filter(VinculoFamiliar::isEsResponsableMatricula)
				.findFirst();
		Persona pr = responsable.map(VinculoFamiliar::getPersona).orElse(null);
		VinculoFamiliar apoderado = porParentesco.get(Parentesco.APODERADO);
		var datos = new SolicitudInscripcion(datosEstudiante(e, DatosPersona.de(e.getPersona())),
				datosFicha(e.getFichaMedica()), familiar(porParentesco.get(Parentesco.PADRE)),
				familiar(porParentesco.get(Parentesco.MADRE)), apoderado == null ? null : familiar(apoderado),
				contactos(e), e.getModoSalida(), autorizados(e),
				responsable.map(VinculoFamiliar::getParentesco).orElse(null),
				pr == null ? null : pr.getCorreo(), pr == null ? null : pr.getCelular());
		List<Parentesco> conCuenta = e.getVinculos().stream()
				.filter(v -> v.getPersona() != null && usuarios.tieneCuenta(v.getPersona().getId())
						&& !usuarios.cuentaEliminada(v.getPersona().getId()))
				.map(VinculoFamiliar::getParentesco)
				.toList();
		DocumentoAdjunto acreditacion = apoderado == null
				? null
				: documentos.findResumenByVinculoId(apoderado.getId())
						.map(d -> new DocumentoAdjunto(d.getTipo(), d.getNombreArchivo(), d.getSubidoEn()))
						.orElse(null);
		return new EdicionEstudiante(e.getId(), datos,
				e.getSituacion() == SituacionEstudiante.MATRICULADO, conCuenta, acreditacion);
	}

	private static DatosEstudiante datosEstudiante(Estudiante e, DatosPersona persona) {
		return new DatosEstudiante(persona, e.getPaisNacimiento(), e.getDepartamentoNacimiento(),
				e.getProvinciaNacimiento(), e.getDistritoNacimiento(), e.getReferenciaDomicilio(), e.getTieneInternet(),
				e.getLenguaMaterna(), e.getSegundaLengua(), e.getAutoidentificacionEtnica(), e.isTieneDiscapacidad(),
				e.getDiscapacidadDetalle(), e.getColegioProcedencia(), e.getGestionProcedencia(),
				(int) e.getAnioAcademico(), e.getGradoCodigo(), e.getFormaIngreso());
	}

	private static DatosFichaMedica datosFicha(FichaMedica f) {
		return f == null
				? null
				: new DatosFichaMedica(f.getTipoSangre(), f.getPesoKg(), f.getEstaturaM(), f.getTipoSeguro(),
						f.isTieneAlergias(), f.getAlergiasAlimentarias(), f.getAlergiasMedicamentosas(),
						f.getFiebreMaxima(), f.isHaConvulsionado(), f.isTieneEnfermedad(), f.getEnfermedadDetalle(),
						f.isTomaMedicamento(), f.getMedicamentoDetalle(), f.getObservaciones());
	}

	/** Vínculo → datos del Paso 3 (con los datos completos de la persona, para poder corregirlos). */
	private static DatosFamiliar familiar(VinculoFamiliar v) {
		if (v == null || v.getPersona() == null) {
			return new DatosFamiliar(true, v == null ? null : v.getMotivoNoRegistra(),
					v == null ? null : v.getObservacion(), null, null, null, null, null, false);
		}
		return new DatosFamiliar(false, null, null, v.getPersona().getId(), DatosPersona.de(v.getPersona()),
				v.isViveConEstudiante(), v.isTienePatriaPotestad(), v.getRelacion(), v.getPersona().isFallecido());
	}

	private static List<DatosContacto> contactos(Estudiante e) {
		return e.getContactos().stream()
				.map(c -> new DatosContacto(c.getNombreCompleto(), c.getParentesco(), c.getTelefonoFijo(),
						c.getCelular()))
				.toList();
	}

	private static List<DatosAutorizado> autorizados(Estudiante e) {
		return e.getAutorizados().stream()
				.map(a -> new DatosAutorizado(a.getNombreCompleto(), a.getRelacion()))
				.toList();
	}

	/** "Busca por documento: si ya está registrado (por ejemplo, por un hermano), solo se vincula." */
	@Transactional(readOnly = true)
	public PersonaEncontrada buscarPersona(String numeroDocumento) {
		Persona p = personas.buscarPorDocumento(numeroDocumento)
				.orElseThrow(
						() -> ExcepcionNegocio.noEncontrado("No está registrada en GalilEdu. Completa sus datos."));
		if (estudiantes.existsByPersonaId(p.getId())) {
			throw ExcepcionNegocio.conflicto("El documento corresponde a un estudiante, no a un familiar");
		}
		var aCargo = estudiantes.vinculadosA(p.getId()).stream()
				.map(e -> e.getPersona().nombreCompleto() + " (" + e.gradoDescriptivo() + ")")
				.toList();
		return new PersonaEncontrada(p.getId(), DatosPersona.de(p), usuarios.tieneCuenta(p.getId()),
				usuarios.cuentaEliminada(p.getId()), aCargo, p.isFallecido());
	}

	private VinculoFamiliar vinculo(Estudiante estudiante, Parentesco parentesco, DatosFamiliar d) {
		if (d == null) {
			return null;
		}
		if (!d.registra()) {
			if (parentesco == Parentesco.APODERADO) {
				return null;
			}
			return VinculoFamiliar.noRegistra(parentesco, vacio(d.motivo()), vacio(d.observacion()));
		}
		Persona persona;
		if (d.personaId() == null) {
			persona = personas.crear(d.persona());
		} else {
			persona = personas.obtener(d.personaId());
			// Al editar se pueden corregir sus datos (también los ve un hermano: es la misma persona).
			if (d.persona() != null) {
				actualizarFamiliar(persona, d.persona());
			} else {
				// Solo se vincula: su edad se revisa con la fecha de nacimiento que ya tenía.
				exigirMayorDeEdad(parentesco, persona.getFechaNacimiento());
			}
		}
		boolean fallecido = d.esFallecido();
		if (fallecido && !persona.isFallecido() && estudiantes.esResponsableDeOtro(persona.getId(),
				Optional.ofNullable(estudiante.getId()).orElse(NINGUNO))) {
			throw ExcepcionNegocio.invalido(NOMBRE_PARENTESCO.get(parentesco)
					+ ": es responsable de matrícula de otro estudiante. "
					+ "Primero cambia al responsable de sus otros estudiantes.");
		}
		// Es un dato de la persona: si tiene otros hijos en el colegio, también figura como fallecido allí.
		persona.setFallecido(fallecido);
		// Un fallecido no vive con el estudiante ni tiene la patria potestad.
		return VinculoFamiliar.conPersona(parentesco, persona, vacio(d.relacion()),
				!fallecido && Boolean.TRUE.equals(d.viveConEstudiante()),
				!fallecido && Boolean.TRUE.equals(d.tienePatriaPotestad()));
	}

	/**
	 * Paso 1 (Figma, igual que estudianteSchema del frontend): todo es obligatorio salvo apellido materno, correo,
	 * referencia, teléfono de casa, segunda lengua y autoidentificación étnica. Departamento, provincia y distrito de
	 * nacimiento solo van (y son obligatorios) si nació en el Perú. El formato de cada dato lo valida DatosPersona.
	 */
	private static void exigirPaso1(DatosEstudiante d) {
		DatosPersona p = d.persona();
		exigir(p.sexo(), "Selecciona el sexo");
		exigir(p.fechaNacimiento(), "Ingresa la fecha de nacimiento");
		exigir(p.nacionalidad(), "Selecciona la nacionalidad");
		if (!NACIONALIDADES.contains(p.nacionalidad().strip())) {
			throw ExcepcionNegocio.invalido("La nacionalidad del estudiante debe ser Peruana o Extranjera");
		}
		exigir(d.paisNacimiento(), "Selecciona el país");
		if (PAIS_CON_UBIGEO.equals(d.paisNacimiento().strip())) {
			exigir(d.departamentoNacimiento(), "Selecciona el departamento");
			exigir(d.provinciaNacimiento(), "Selecciona la provincia");
			exigir(d.distritoNacimiento(), "Selecciona el distrito de nacimiento");
		} else if (!vacios(d.departamentoNacimiento(), d.provinciaNacimiento(), d.distritoNacimiento())) {
			throw ExcepcionNegocio
					.invalido("Departamento, provincia y distrito de nacimiento solo se indican si nació en el Perú");
		}
		exigir(p.direccion(), "Ingresa la dirección");
		exigir(p.distrito(), "Selecciona el distrito");
		exigir(d.tieneInternet(), "Selecciona si tiene acceso a internet / dispositivo");
		exigir(d.lenguaMaterna(), "Selecciona la lengua materna");
		if (Boolean.TRUE.equals(d.tieneDiscapacidad())) {
			exigir(d.discapacidadDetalle(), "Indica cuál es la discapacidad");
		}
		exigir(d.colegioProcedencia(), "Ingresa el colegio de procedencia");
		exigir(d.gestionProcedencia(), "Selecciona la gestión");
		exigir(d.formaIngreso(), "Selecciona la forma de ingreso");
	}

	private static boolean vacios(String... textos) {
		return Arrays.stream(textos).allMatch(t -> t == null || t.isBlank());
	}

	/**
	 * Paso 3: padre, madre o apoderado nuevo, con los mismos obligatorios que un usuario (CAHU6-2), porque cada
	 * familiar presente tendrá cuenta, y mayor de edad. El padre o la madre fallecidos solo necesitan sus datos de
	 * identidad (y también ser mayores de edad). El mensaje dice de quién es el dato ("Madre: Ingresa el celular").
	 * Se revisa antes de guardar nada, para no dejar una inscripción a medias.
	 */
	private static void exigirPaso3(SolicitudInscripcion s) {
		exigirFamiliar(Parentesco.PADRE, s.padre());
		exigirFamiliar(Parentesco.MADRE, s.madre());
		exigirFamiliar(Parentesco.APODERADO, s.apoderado());
	}

	private static void exigirFamiliar(Parentesco parentesco, DatosFamiliar d) {
		if (d == null || !d.registra()) {
			return;
		}
		// La relación es del vínculo, no de la persona: se pide aunque el apoderado ya esté registrado.
		if (parentesco == Parentesco.APODERADO && (d.relacion() == null || d.relacion().isBlank())) {
			throw ExcepcionNegocio.invalido("Apoderado: Selecciona la relación");
		}
		// Ya registrado sin datos (solo se vincula): no se revisa. Con datos (nuevo, o editado al editar): sí.
		if (d.persona() == null) {
			return;
		}
		try {
			if (d.esFallecido()) {
				d.persona().exigirIdentidad();
			} else {
				d.persona().exigirCompletos();
			}
		} catch (ExcepcionNegocio e) {
			throw ExcepcionNegocio.invalido(NOMBRE_PARENTESCO.get(parentesco) + ": " + e.getMessage());
		}
		// También el fallecido: un padre o una madre no puede ser menor de edad.
		exigirMayorDeEdad(parentesco, d.persona().fechaNacimiento());
	}

	/** Validación de la iteración 1 con el PO: padre, madre y apoderado deben ser mayores de edad. */
	private static void exigirMayorDeEdad(Parentesco parentesco, LocalDate fechaNacimiento) {
		if (fechaNacimiento != null
				&& Period.between(fechaNacimiento, LocalDate.now(LIMA)).getYears() < MAYORIA_DE_EDAD) {
			throw ExcepcionNegocio.invalido(NOMBRE_PARENTESCO.get(parentesco) + ": Debe ser mayor de edad");
		}
	}

	/**
	 * Corrige los datos de un familiar ya registrado. Si tiene cuenta, conserva su usuario y su contraseña aunque
	 * cambie el correo: no se generan ni se envían credenciales nuevas (decisión del 2026-11-19).
	 */
	private void actualizarFamiliar(Persona persona, DatosPersona datos) {
		personas.actualizar(persona, datos);
	}

	private static void exigirMotivo(DatosFamiliar d, String mensaje, String quien) {
		if (d.registra()) {
			return;
		}
		if (d.motivo() == null || d.motivo().isBlank()) {
			throw ExcepcionNegocio.invalido(mensaje);
		}
		if (MOTIVO_OTRO.equals(d.motivo().strip()) && (d.observacion() == null || d.observacion().isBlank())) {
			throw ExcepcionNegocio.invalido(quien + ": Indica la observación");
		}
	}

	private static void completarContacto(Persona p, String correo, String celular) {
		if (correo != null && !correo.isBlank()) {
			p.setCorreo(correo.strip().toLowerCase());
		}
		if (celular != null && !celular.isBlank()) {
			p.setCelular(celular.replace(" ", ""));
		}
		if (p.getCorreo() == null) {
			throw ExcepcionNegocio.invalido("El responsable de matrícula necesita un correo de acceso");
		}
	}

	/**
	 * Paso 2 (igual que fichaMedicaSchema del frontend): todo es obligatorio salvo observaciones. Si tiene alergias, al
	 * menos una de las dos; si padece una enfermedad o toma un medicamento, "¿Cuál?". Formatos y rangos:
	 * DatosFichaMedica.
	 */
	private static void exigirPaso2(DatosFichaMedica f) {
		exigir(f.tipoSangre(), "Selecciona el tipo de sangre");
		exigir(f.pesoKg(), "Ingresa el peso");
		exigir(f.estaturaM(), "Ingresa la estatura");
		exigir(f.tipoSeguro(), "Selecciona el tipo de seguro");
		if (Boolean.TRUE.equals(f.tieneAlergias()) && vacios(f.alergiasAlimentarias(), f.alergiasMedicamentosas())) {
			throw ExcepcionNegocio.invalido("Indica al menos una alergia (alimentaria o medicamentosa)");
		}
		exigir(f.fiebreMaxima(), "Indica hasta cuántos grados de fiebre ha llegado");
		if (Boolean.TRUE.equals(f.tieneEnfermedad())) {
			exigir(f.enfermedadDetalle(), "Indica cuál es la enfermedad");
		}
		if (Boolean.TRUE.equals(f.tomaMedicamento())) {
			exigir(f.medicamentoDetalle(), "Indica cuál es el medicamento");
		}
	}

	/** Los detalles de una respuesta "No" no se guardan aunque lleguen. */
	private static FichaMedica fichaMedica(DatosFichaMedica f) {
		boolean alergias = Boolean.TRUE.equals(f.tieneAlergias());
		boolean enfermedad = Boolean.TRUE.equals(f.tieneEnfermedad());
		boolean medicamento = Boolean.TRUE.equals(f.tomaMedicamento());
		return new FichaMedica(vacio(f.tipoSangre()), f.pesoKg(), f.estaturaM(), vacio(f.tipoSeguro()),
				alergias, alergias ? vacio(f.alergiasAlimentarias()) : null,
				alergias ? vacio(f.alergiasMedicamentosas()) : null,
				vacio(f.fiebreMaxima()), Boolean.TRUE.equals(f.haConvulsionado()),
				enfermedad, enfermedad ? vacio(f.enfermedadDetalle()) : null,
				medicamento, medicamento ? vacio(f.medicamentoDetalle()) : null,
				vacio(f.observaciones()));
	}

	static EstudianteResumen resumen(Estudiante e) {
		String responsable = e.getVinculos().stream()
				.filter(VinculoFamiliar::isEsResponsableMatricula)
				.map(VinculoFamiliar::getPersona).filter(Objects::nonNull)
				.map(Persona::nombreCorto)
				.findFirst().orElse("—");
		return new EstudianteResumen(e.getId(), e.getPersona().nombreCompleto(), documento(e.getPersona()),
				e.gradoDescriptivo(), e.getAnioAcademico(), e.getSituacion(), responsable);
	}

	private static String documento(Persona p) {
		return (p.getTipoDocumento() == com.galiledu.personas.dominio.TipoDocumento.DNI ? "DNI " : "CE ")
				+ p.getNumeroDocumento();
	}

	private static String vacio(String v) {
		return v == null || v.isBlank() ? null : v.strip();
	}
}
