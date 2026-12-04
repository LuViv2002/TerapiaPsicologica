/**
 * Controlador de catálogos: llena los <select> del formulario de citas.
 */
const Catalogo = require('../models/catalogo.model');

// GET /api/servicios
async function servicios(req, res, next) {
  try {
    res.json(await Catalogo.listarServicios());
  } catch (error) {
    next(error);
  }
}

// GET /api/oficinas  (incluye el horario de cada una)
async function oficinas(req, res, next) {
  try {
    res.json(await Catalogo.listarOficinas());
  } catch (error) {
    next(error);
  }
}

module.exports = { servicios, oficinas };
