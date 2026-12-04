/**
 * Rutas de solo lectura para los catálogos. Se montan en /api.
 */
const { Router } = require('express');
const catalogos = require('../controllers/catalogos.controller');

const router = Router();

router.get('/servicios', catalogos.servicios);
router.get('/oficinas', catalogos.oficinas);

module.exports = router;
