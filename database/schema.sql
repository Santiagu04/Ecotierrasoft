-- ============================================================
-- EcoTierra — Esquema de base de datos
-- Motor: MySQL 8+
-- ============================================================

CREATE DATABASE IF NOT EXISTS ecotierra
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ecotierra;

-- ------------------------------------------------------------
-- Tabla: usuarios
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  nombre        VARCHAR(120)      NOT NULL,
  correo        VARCHAR(255)      NOT NULL,
  contrasena_hash VARCHAR(255)    NOT NULL,
  rol           ENUM('administrador','auxiliar') NOT NULL DEFAULT 'auxiliar',
  activo        TINYINT(1)        NOT NULL DEFAULT 1,
  creado_en     TIMESTAMP         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: proveedores
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS proveedores (
  id              INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  nombre          VARCHAR(255)    NOT NULL,
  contacto        VARCHAR(255)    NOT NULL,
  persona_cargo   VARCHAR(180)    NOT NULL,
  creado_en       TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uq_proveedores_nombre (nombre)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Tabla: productos_insumos
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productos_insumos (
  id                  INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  nombre              VARCHAR(255)  NOT NULL,
  categoria           VARCHAR(100)  NOT NULL COMMENT 'Producto o Servicio',
  proveedor_id        INT UNSIGNED  NULL,
  fecha_ingreso       DATE          NOT NULL,
  fecha_vencimiento   DATE          NULL,
  cantidad            INT UNSIGNED  NOT NULL DEFAULT 0,
  precio_proveedor    DECIMAL(12,2) NOT NULL DEFAULT 0,
  precio_tienda       DECIMAL(12,2) NOT NULL DEFAULT 0,
  stock_minimo        INT UNSIGNED  NOT NULL DEFAULT 5,
  notas               TEXT          NULL,
  ultima_actualizacion TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                    ON UPDATE CURRENT_TIMESTAMP,
  creado_por          INT UNSIGNED  NULL,

  PRIMARY KEY (id),
  UNIQUE KEY uq_productos_nombre (nombre),
  CONSTRAINT fk_productos_usuario
    FOREIGN KEY (creado_por) REFERENCES usuarios (id)
    ON DELETE SET NULL,
  CONSTRAINT fk_productos_proveedor
    FOREIGN KEY (proveedor_id) REFERENCES proveedores (id)
    ON DELETE SET NULL
) ENGINE=InnoDB;
