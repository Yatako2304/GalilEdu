package com.galiledu.pagos.infraestructura;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.galiledu.pagos.dominio.LoteCuota;

public interface LoteCuotaRepositorio extends JpaRepository<LoteCuota, UUID> {
}
