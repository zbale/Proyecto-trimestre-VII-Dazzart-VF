require('dotenv').config();

const createApp = require('./src/app');  // debe exportar la app sin levantar servidor
const app = createApp();

const PORT = process.env.PORT || 3001;

// ⛔ NO LEVANTES EL SERVIDOR SI ESTÁS EN TEST
if (process.env.NODE_ENV !== "test") {

 const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║         🚀 BACKEND DAZZART INICIADO');
  console.log(`║         🌐 URL Publica: http://100.30.49.76:${PORT}`);
  console.log(`║         🔒 URL Privada: http://172.31.29.194:${PORT}`);
  console.log('║         ✅ Status: ESCUCHANDO');
  console.log('╚════════════════════════════════════════════════════╝\n');
});

  server.on('error', (err) => {
    console.error('❌ Error del servidor:', err);
    process.exit(1);
  });

  process.on('SIGTERM', () => {
    console.log('\n⚠️  SIGTERM recibido, cerrando servidor gracefully...');
    server.close(() => {
      console.log('✅ Servidor cerrado');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('\n⚠️  SIGINT recibido, cerrando servidor gracefully...');
    server.close(() => {
      console.log('✅ Servidor cerrado');
      process.exit(0);
    });
  });

}

// Exporta app para supertest
module.exports = app;

