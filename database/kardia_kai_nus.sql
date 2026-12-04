-- =====================================================================
--  Kardia Kai nus · Centro de terapia psicológica
--  Script de creación de la base de datos del sistema de citas
--  Compatible con MySQL 8.0.16+ y MariaDB 10.4+ (XAMPP)
-- =====================================================================

DROP DATABASE IF EXISTS kardia_kai_nus;

CREATE DATABASE kardia_kai_nus
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE kardia_kai_nus;

-- ---------------------------------------------------------------------
-- 1. Servicios: tipos de terapia que ofrece el centro
-- ---------------------------------------------------------------------
CREATE TABLE servicios (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(60)  NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    CONSTRAINT uq_servicio_nombre UNIQUE (nombre)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 2. Oficinas del centro
-- ---------------------------------------------------------------------
CREATE TABLE oficinas (
    id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre    VARCHAR(60)  NOT NULL,
    direccion VARCHAR(200) NOT NULL,
    CONSTRAINT uq_oficina_nombre UNIQUE (nombre)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 3. Horario de atención de cada oficina
--    dia_semana: 1 = lunes, 2 = martes ... 6 = sábado, 7 = domingo
-- ---------------------------------------------------------------------
CREATE TABLE horarios_oficina (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    oficina_id    INT UNSIGNED     NOT NULL,
    dia_semana    TINYINT UNSIGNED NOT NULL,
    hora_apertura TIME             NOT NULL,
    hora_cierre   TIME             NOT NULL,
    CONSTRAINT fk_horario_oficina FOREIGN KEY (oficina_id)
        REFERENCES oficinas (id) ON DELETE CASCADE,
    CONSTRAINT uq_horario_dia   UNIQUE (oficina_id, dia_semana),
    CONSTRAINT ck_horario_dia   CHECK (dia_semana BETWEEN 1 AND 7),
    CONSTRAINT ck_horario_rango CHECK (hora_apertura < hora_cierre)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- 4. Citas: tabla principal del CRUD
-- ---------------------------------------------------------------------
CREATE TABLE citas (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre_paciente VARCHAR(100) NOT NULL,
    correo          VARCHAR(120) NOT NULL,
    telefono        CHAR(10)     NOT NULL,
    servicio_id     INT UNSIGNED NOT NULL,
    oficina_id      INT UNSIGNED NOT NULL,
    fecha           DATE         NOT NULL,
    hora            TIME         NOT NULL,
    motivo          VARCHAR(500) NULL,
    estado          ENUM('Pendiente', 'Confirmada') NOT NULL DEFAULT 'Pendiente',
    creada_en       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizada_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_cita_servicio FOREIGN KEY (servicio_id) REFERENCES servicios (id),
    CONSTRAINT fk_cita_oficina  FOREIGN KEY (oficina_id)  REFERENCES oficinas (id),

    -- Una oficina no puede tener dos citas el mismo día a la misma hora
    CONSTRAINT uq_cita_horario  UNIQUE (oficina_id, fecha, hora),

    -- Última línea de defensa si algún dato llega sin pasar por la API
    CONSTRAINT ck_cita_nombre   CHECK (CHAR_LENGTH(nombre_paciente) >= 3),
    CONSTRAINT ck_cita_telefono CHECK (telefono REGEXP '^[0-9]{10}$'),
    CONSTRAINT ck_cita_correo   CHECK (correo LIKE '%_@_%._%'),

    INDEX idx_cita_fecha (fecha, hora)
) ENGINE = InnoDB;

-- =====================================================================
--  Datos iniciales
-- =====================================================================

INSERT INTO servicios (nombre, descripcion) VALUES
('Psicoterapia individual',
 'Ansiedad, estrés, tristeza, autoestima, inseguridad, duelo y desarrollo personal.'),
('Terapia de pareja',
 'Comunicación, resolución de conflictos, límites y problemas de la relación.'),
('Terapia familiar',
 'Conflicto familiar, convivencia, comunicación entre padres e hijos y cambios en la familia.'),
('Psicología infantil y adolescente',
 'Dificultades emocionales, conductuales, escolares, sociales y de adaptación.');

INSERT INTO oficinas (nombre, direccion) VALUES
('Oficina 1', 'Calle y número, Colonia, Ciudad, Estado, C.P. 00000'),
('Oficina 2', 'Calle y número, Colonia, Ciudad, Estado, C.P. 00000'),
('Oficina 3', 'Calle y número, Colonia, Ciudad, Estado, C.P. 00000');

-- Oficina 1: lunes a viernes de 9:00 a 19:00 y sábados de 9:00 a 14:00
-- Oficina 2: lunes a viernes de 10:00 a 20:00
-- Oficina 3: martes y jueves de 10:00 a 18:00
INSERT INTO horarios_oficina (oficina_id, dia_semana, hora_apertura, hora_cierre) VALUES
(1, 1, '09:00', '19:00'), (1, 2, '09:00', '19:00'), (1, 3, '09:00', '19:00'),
(1, 4, '09:00', '19:00'), (1, 5, '09:00', '19:00'), (1, 6, '09:00', '14:00'),
(2, 1, '10:00', '20:00'), (2, 2, '10:00', '20:00'), (2, 3, '10:00', '20:00'),
(2, 4, '10:00', '20:00'), (2, 5, '10:00', '20:00'),
(3, 2, '10:00', '18:00'), (3, 4, '10:00', '18:00');

-- Citas de ejemplo (datos ficticios)
INSERT INTO citas
    (nombre_paciente, correo, telefono, servicio_id, oficina_id, fecha, hora, motivo, estado)
VALUES
('Mariana López Herrera', 'mariana.lopez@ejemplo.com', '5512345678', 1, 1,
 '2027-01-11', '10:00', 'Ansiedad por cambio de trabajo.', 'Confirmada'),
('Jorge Ramírez Soto', 'jorge.ramirez@ejemplo.com', '5587654321', 2, 3,
 '2027-01-12', '16:00', 'Problemas de comunicación en la pareja.', 'Pendiente'),
('Lucía Fernández Ortiz', 'lucia.fernandez@ejemplo.com', '5544332211', 3, 2,
 '2027-01-13', '18:00', NULL, 'Pendiente'),
('Andrés Castillo Ruiz', 'andres.castillo@ejemplo.com', '5599887766', 4, 1,
 '2027-01-16', '11:00', 'Dificultades de adaptación escolar de su hijo.', 'Pendiente');

-- =====================================================================
--  (Opcional) Usuario exclusivo para la aplicación.
--  Si lo usas, pon estos datos en el archivo .env
-- =====================================================================
-- CREATE USER 'kardia_app'@'localhost' IDENTIFIED BY 'CambiaEstaContrasena';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON kardia_kai_nus.* TO 'kardia_app'@'localhost';

-- =====================================================================
--  Consultas para comprobar (útiles para las evidencias)
-- =====================================================================
-- SELECT * FROM servicios;
-- SELECT * FROM oficinas;
-- SELECT * FROM horarios_oficina;
-- SELECT c.id, c.nombre_paciente, s.nombre AS servicio, o.nombre AS oficina,
--        c.fecha, c.hora, c.estado
-- FROM citas c
-- JOIN servicios s ON s.id = c.servicio_id
-- JOIN oficinas  o ON o.id = c.oficina_id
-- ORDER BY c.fecha, c.hora;
