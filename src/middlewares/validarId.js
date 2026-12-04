/**
 * Revisa que el :id de la URL sea un número entero positivo.
 * Ejemplo: /api/citas/abc o /api/citas/-3 → 400 Bad Request.
 */
function validarId(req, res, next) {
  if (!/^[1-9]\d{0,9}$/.test(req.params.id)) {
    return res.status(400).json({ mensaje: 'El id debe ser un número entero positivo.' });
  }
  next();
}

module.exports = validarId;
