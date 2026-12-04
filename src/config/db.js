/**
 * Configuración de la conexión a MySQL.
 *
 * Los datos de conexión se leen del archivo .env (copia .env.example).
 * Se usa un "pool": un grupo de conexiones abiertas que el servidor
 * reutiliza en cada petición en lugar de abrir una conexión nueva cada vez.
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

const configuracion = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kardia_kai_nus',
  waitForConnections: true,
  connectionLimit: 10,
  // DATE y DATETIME llegan como texto ("2027-01-11") y no como objeto Date,
  // así se evitan desfases por la zona horaria.
  dateStrings: true,
};

// Las bases de datos en la nube (por ejemplo TiDB Cloud) exigen conexión cifrada.
// En la computadora local se deja DB_SSL=false.
if (process.env.DB_SSL === 'true') {
  configuracion.ssl = { minVersion: 'TLSv1.2', rejectUnauthorized: true };
}

const pool = mysql.createPool(configuracion);

/** Comprueba que MySQL responde. Se llama al arrancar el servidor. */
async function probarConexion() {
  const conexion = await pool.getConnection();
  try {
    await conexion.ping();
  } finally {
    conexion.release();
  }
}

module.exports = { pool, probarConexion, configuracion };
