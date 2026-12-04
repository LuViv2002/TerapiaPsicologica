/**
 * Controlador de citas: recibe la petición ya validada, llama al modelo
 * y arma la respuesta HTTP (código de estado + JSON).
 */
const Cita = require('../models/cita.model');

/** Traduce errores de MySQL a respuestas entendibles. */
function errorDeBaseDeDatos(error, res, next) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      mensaje: 'El horario ya está ocupado.',
      errores: { hora: 'Ya hay una cita en esa oficina, fecha y hora.' },
    });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      mensaje: 'Revisa los datos de la cita.',
      errores: { general: 'El servicio o la oficina no existen.' },
    });
  }
  if (error.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || error.code === 'ER_CONSTRAINT_FAILED') {
    return res.status(400).json({
      mensaje: 'Revisa los datos de la cita.',
      errores: { general: 'La base de datos rechazó un dato con formato incorrecto.' },
    });
  }
  return next(error);
}

// GET /api/citas  →  READ (todas)
async function listar(req, res, next) {
  try {
    const citas = await Cita.listar();
    res.json(citas);
  } catch (error) {
    next(error);
  }
}

// GET /api/citas/:id  →  READ (una)
async function obtener(req, res, next) {
  try {
    const cita = await Cita.obtenerPorId(Number(req.params.id));
    if (!cita) {
      return res.status(404).json({ mensaje: `No existe una cita con id ${req.params.id}.` });
    }
    res.json(cita);
  } catch (error) {
    next(error);
  }
}

// POST /api/citas  →  CREATE
async function crear(req, res, next) {
  try {
    const cita = await Cita.crear(req.cita);
    res.status(201).json({ mensaje: 'Cita agendada correctamente.', cita });
  } catch (error) {
    errorDeBaseDeDatos(error, res, next);
  }
}

// PUT /api/citas/:id  →  UPDATE
async function actualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existente = await Cita.obtenerPorId(id);
    if (!existente) {
      return res.status(404).json({ mensaje: `No existe una cita con id ${id}.` });
    }
    const cita = await Cita.actualizar(id, req.cita);
    res.json({ mensaje: 'Cita actualizada correctamente.', cita });
  } catch (error) {
    errorDeBaseDeDatos(error, res, next);
  }
}

// DELETE /api/citas/:id  →  DELETE
async function eliminar(req, res, next) {
  try {
    const id = Number(req.params.id);
    const eliminada = await Cita.eliminar(id);
    if (!eliminada) {
      return res.status(404).json({ mensaje: `No existe una cita con id ${id}.` });
    }
    res.json({ mensaje: `Cita ${id} eliminada correctamente.` });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
