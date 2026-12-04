/**
 * Rutas del CRUD de citas. Se montan en /api/citas (ver src/app.js).
 *
 *  Método  Ruta              Middleware(s)            Operación
 *  ------  ----------------  -----------------------  -----------------
 *  POST    /api/citas        validarCita              CREATE
 *  GET     /api/citas        —                        READ (todas)
 *  GET     /api/citas/:id    validarId                READ (una)
 *  PUT     /api/citas/:id    validarId, validarCita   UPDATE
 *  DELETE  /api/citas/:id    validarId                DELETE
 */
const { Router } = require('express');
const citas = require('../controllers/citas.controller');
const validarId = require('../middlewares/validarId');
const { validarCita } = require('../middlewares/validarCita');

const router = Router();

router.post('/', validarCita, citas.crear);
router.get('/', citas.listar);
router.get('/:id', validarId, citas.obtener);
router.put('/:id', validarId, validarCita, citas.actualizar);
router.delete('/:id', validarId, citas.eliminar);

module.exports = router;
