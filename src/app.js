/**
 * Configuración de la aplicación Express:
 * middlewares globales, archivos estáticos, rutas y manejo de errores.
 */
const path = require('path');
const express = require('express');

const citasRoutes = require('./routes/citas.routes');
const catalogosRoutes = require('./routes/catalogos.routes');

const app = express();

// Convierte el cuerpo JSON de las peticiones en req.body
app.use(express.json({ limit: '20kb' }));

// Sirve la página web (HTML, CSS, JS e imágenes) desde /public
app.use(express.static(path.join(__dirname, '..', 'public')));

// API REST
app.use('/api/citas', citasRoutes);
app.use('/api', catalogosRoutes);

// Cualquier otra ruta de la API que no exista
app.use('/api', (req, res) => {
  res.status(404).json({ mensaje: `La ruta ${req.method} ${req.originalUrl} no existe.` });
});

// Manejador central de errores (Express lo reconoce por sus 4 parámetros)
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ mensaje: 'El cuerpo de la petición no es un JSON válido.' });
  }
  console.error('Error no controlado:', error);
  res.status(500).json({ mensaje: 'Ocurrió un error en el servidor. Intenta de nuevo.' });
});

module.exports = app;
