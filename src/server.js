/**
 * Punto de entrada: comprueba la conexión a MySQL y levanta el servidor.
 *   npm start      → node src/server.js
 *   npm run dev    → se reinicia solo al guardar cambios
 */
const app = require('./app');
const { probarConexion, configuracion } = require('./config/db');

const PUERTO = Number(process.env.PORT) || 3000;

probarConexion()
  .then(() => {
    console.log(`✔ Conectado a MySQL (${configuracion.host}:${configuracion.port}, base ${configuracion.database})`);
    app.listen(PUERTO, () => {
      console.log(`✔ Servidor listo en http://localhost:${PUERTO}`);
      console.log(`  Página de citas: http://localhost:${PUERTO}/citas.html`);
    });
  })
  .catch((error) => {
    console.error('✘ No se pudo conectar a MySQL:', error.message);
    console.error('  Revisa que MySQL esté encendido y que los datos del archivo .env sean correctos.');
    process.exit(1);
  });
