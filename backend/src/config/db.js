const path = require("path");
const dotenv = require("dotenv");
const mysql = require("mysql2/promise");

// Seleccionar archivo de entorno
const envFile = process.env.NODE_ENV === "test" ? ".env.test" : ".env";

dotenv.config({
  path: path.resolve(__dirname, envFile),
});

// Crear pool de conexiones a MySQL
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// SOLO EN PRODUCCIÓN: probar conexión
if (process.env.NODE_ENV !== "test") {
  (async () => {
    try {
      const connection = await pool.getConnection();
      console.log(`Conectado a MySQL (${process.env.DB_NAME}) correctamente.`);
      connection.release();
    } catch (error) {
      console.error("Error al conectar a MySQL:", error);
    }
  })();
}

// Exportar pool correctamente
module.exports = pool;
