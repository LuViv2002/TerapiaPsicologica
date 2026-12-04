/**
 * Modelo de los catálogos: servicios (tipos de terapia) y oficinas.
 * Solo se consultan; el CRUD del sistema es sobre las citas.
 */
const { pool } = require('../config/db');

async function listarServicios() {
  const [filas] = await pool.query(
    'SELECT id, nombre, descripcion FROM servicios ORDER BY id'
  );
  return filas;
}

async function existeServicio(id) {
  const [filas] = await pool.query('SELECT id FROM servicios WHERE id = ?', [id]);
  return filas.length > 0;
}

/** Une cada oficina con su horario de atención. */
function agruparHorarios(oficinas, horarios) {
  return oficinas.map((oficina) => ({
    ...oficina,
    horarios: horarios
      .filter((h) => Number(h.oficina_id) === Number(oficina.id))
      .map((h) => ({
        dia_semana: Number(h.dia_semana),
        hora_apertura: String(h.hora_apertura).slice(0, 5),
        hora_cierre: String(h.hora_cierre).slice(0, 5),
      })),
  }));
}

async function listarOficinas() {
  const [oficinas] = await pool.query(
    'SELECT id, nombre, direccion FROM oficinas ORDER BY id'
  );
  const [horarios] = await pool.query(
    `SELECT oficina_id, dia_semana, hora_apertura, hora_cierre
       FROM horarios_oficina
      ORDER BY oficina_id, dia_semana`
  );
  return agruparHorarios(oficinas, horarios);
}

/** Devuelve una oficina con su horario, o null si no existe. */
async function obtenerOficina(id) {
  const [oficinas] = await pool.query(
    'SELECT id, nombre, direccion FROM oficinas WHERE id = ?',
    [id]
  );
  if (oficinas.length === 0) return null;
  const [horarios] = await pool.query(
    `SELECT oficina_id, dia_semana, hora_apertura, hora_cierre
       FROM horarios_oficina
      WHERE oficina_id = ?
      ORDER BY dia_semana`,
    [id]
  );
  return agruparHorarios(oficinas, horarios)[0];
}

module.exports = { listarServicios, existeServicio, listarOficinas, obtenerOficina };
