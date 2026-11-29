-- =====================================================================
-- V27 · Nota de conducta por periodo (HU-70, vista del tutor).
-- El tutor o cotutor de la sección califica la conducta de cada estudiante una vez por periodo académico,
-- siempre con un nivel AD, A, B o C (aunque la escala del año sea vigesimal). No entra en la nota de ninguna
-- competencia. Cada cambio de una nota ya registrada, o el registro fuera de plazo, deja una fila en el historial.
-- =====================================================================

-- Destino de la clave compuesta de nota_conducta: la matrícula y el periodo son del mismo año escolar.
ALTER TABLE matricula.matricula
    ADD CONSTRAINT uq_matricula_id_anio UNIQUE (id, anio_escolar_id);

CREATE TABLE academico.nota_conducta (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matricula_id     UUID        NOT NULL,
    periodo_id       UUID        NOT NULL,
    anio_escolar_id  UUID        NOT NULL,
    nivel            VARCHAR(2)  NOT NULL,
    registrado_por   UUID        NOT NULL REFERENCES seguridad.usuario (id),
    registrado_en    TIMESTAMPTZ NOT NULL DEFAULT now(),
    modificado_por   UUID REFERENCES seguridad.usuario (id),
    modificado_en    TIMESTAMPTZ,
    CONSTRAINT uq_nota_conducta_matricula_periodo UNIQUE (matricula_id, periodo_id),
    CONSTRAINT fk_nota_conducta_matricula FOREIGN KEY (matricula_id, anio_escolar_id)
        REFERENCES matricula.matricula (id, anio_escolar_id),
    CONSTRAINT fk_nota_conducta_periodo FOREIGN KEY (periodo_id, anio_escolar_id)
        REFERENCES configuracion.periodo_academico (id, anio_escolar_id),
    CONSTRAINT ck_nota_conducta_nivel CHECK (nivel IN ('AD', 'A', 'B', 'C')),
    CONSTRAINT ck_nota_conducta_modificacion CHECK ((modificado_por IS NULL) = (modificado_en IS NULL))
);

CREATE INDEX ix_nota_conducta_periodo ON academico.nota_conducta (periodo_id);

COMMENT ON TABLE academico.nota_conducta IS
    'Nota de conducta de un estudiante en un periodo (HU-70): un nivel AD, A, B o C que pone el tutor o cotutor.';

-- Historial: nivel_anterior NULL = la nota se registró fuera de plazo (después de la fecha límite de notas).
CREATE TABLE academico.modificacion_conducta (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matricula_id    UUID         NOT NULL REFERENCES matricula.matricula (id),
    periodo_id      UUID         NOT NULL REFERENCES configuracion.periodo_academico (id),
    nivel_anterior  VARCHAR(2),
    nivel_nuevo     VARCHAR(2)   NOT NULL,
    motivo          VARCHAR(500) NOT NULL,
    modificado_por  UUID         NOT NULL REFERENCES seguridad.usuario (id),
    modificado_en   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_modificacion_conducta_nivel CHECK (
        (nivel_anterior IS NULL OR nivel_anterior IN ('AD', 'A', 'B', 'C'))
        AND nivel_nuevo IN ('AD', 'A', 'B', 'C')),
    CONSTRAINT ck_modificacion_conducta_cambio CHECK (nivel_anterior IS DISTINCT FROM nivel_nuevo),
    CONSTRAINT ck_modificacion_conducta_motivo CHECK (length(btrim(motivo)) > 0)
);

CREATE INDEX ix_modificacion_conducta_matricula_periodo
    ON academico.modificacion_conducta (matricula_id, periodo_id, modificado_en DESC);

COMMENT ON TABLE academico.modificacion_conducta IS
    'Historial de la nota de conducta (HU-70): cambios con motivo y registros fuera de plazo. Solo se agregan filas.';
