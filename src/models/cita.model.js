/**
 * Modelo de citas: aquí están todas las consultas SQL de la tabla citas.
 * Todas usan parámetros "?" (consultas preparadas) para evitar inyección SQL.
 */
const { pool } = require('../config/db');

const CONSULTA_BASE = `
  SELECT c.id, c.nombre_paciente, c.correo, c.telefono,
         c.servicio_id, s.nombre AS servicio,
         c.oficina_id,  o.nombre AS oficina,
         c.fecha, c.hora, c.motivo, c.estado,
         c.creada_en, c.actualizada_en
    FROM citas c
    JOIN servicios s ON s.id = c.servicio_id
    JOIN oficinas  o ON o.id = c.oficina_id`;

/** MySQL devuelve la hora como "10:00:00"; la interfaz usa "10:00". */
function formatear(fila) {
  return { ...fila, hora: String(fila.hora).slice(0, 5) };
}

// READ: todas las citas, de la más próxima a la más lejana
async function listar() {
  const [filas] = await pool.query(`${CONSULTA_BASE} ORDER BY c.fecha, c.hora, c.id`);
  return filas.map(formatear);
}

// READ: una cita por su id
async function obtenerPorId(id) {
  const [filas] = await pool.query(`${CONSULTA_BASE} WHERE c.id = ?`, [id]);
  return filas.length ? formatear(filas[0]) : null;
}

// CREATE
async function crear(cita) {
  const [resultado] = await pool.query(
    `INSERT INTO citas
       (nombre_paciente, correo, telefono, servicio_id, oficina_id, fecha, hora, motivo, estado)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cita.nombre_paciente, cita.correo, cita.telefono,
      cita.servicio_id, cita.oficina_id, cita.fecha, cita.hora,
      cita.motivo, cita.estado,
    ]
  );
  return obtenerPorId(resultado.insertId);
}

// UPDATE
async function actualizar(id, cita) {
  await pool.query(
    `UPDATE citas
        SET nombre_paciente = ?, correo = ?, telefono = ?,
            servicio_id = ?, oficina_id = ?, fecha = ?, hora = ?,
            motivo = ?, estado = ?
      WHERE id = ?`,
    [
      cita.nombre_paciente, cita.correo, cita.telefono,
      cita.servicio_id, cita.oficina_id, cita.fecha, cita.hora,
      cita.motivo, cita.estado, id,
    ]
  );
  return obtenerPorId(id);
}

// DELETE: devuelve true si se borró una fila
async function eliminar(id) {
  const [resultado] = await pool.query('DELETE FROM citas WHERE id = ?', [id]);
  return resultado.affectedRows > 0;
}

/**
 * ¿Ya hay otra cita en esa oficina, fecha y hora?
 * Al editar se excluye la propia cita (excluirId).
 */
async function horarioOcupado(oficinaId, fecha, hora, excluirId = 0) {
  const [filas] = await pool.query(
    `SELECT id FROM citas
      WHERE oficina_id = ? AND fecha = ? AND hora = ? AND id <> ?
      LIMIT 1`,
    [oficinaId, fecha, hora, excluirId]
  );
  return filas.length > 0;
}

module.exports = { listar, obtenerPorId, crear, actualizar, eliminar, horarioOcupado };
