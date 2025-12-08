
// backend/src/app.test.js
require('dotenv').config({ path: '.env.test' });
const request = require('supertest');
const app = require("../index");
const db = require('../src/config/db');

jest.setTimeout(30000);

describe('Integración endpoints /api/pedidos (createApp)', () => {
  // use app from require("../index")
  let categoriaId = null;
  let productoId = null;
  let usuarioId = null;
  let pedidoId = null;
  const initialStock = 10;
  const precio = 200.0;

  beforeAll(async () => {
    // Defensive cleanup
    await db.query('DELETE FROM descuento_producto');
    await db.query('DELETE FROM descuento_categoria');
    await db.query('DELETE FROM descuento');
    await db.query('DELETE FROM pedidos');
    await db.query('DELETE FROM producto WHERE nombre LIKE ?', ['test_producto_pedidos%']);
    await db.query('DELETE FROM usuario WHERE nombre_usuario LIKE ?', ['test_usuario_pedidos%']);
    await db.query('DELETE FROM categoria WHERE nombre_categoria LIKE ?', ['test_categoria_pedidos%']);

    // crear categoria
    const [cRes] = await db.query(
      'INSERT INTO categoria (nombre_categoria, descripcion_categoria) VALUES (?, ?)',
      ['test_categoria_pedidos', 'categoria para tests pedidos']
    );
    categoriaId = cRes.insertId;

    // crear producto
    const [pRes] = await db.query(
      `INSERT INTO producto (numero_serial, imagen, nombre, descripcion, precio, stock, id_categoria, fecha_creacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      ['SN-TEST-PED', '', `test_producto_pedidos_${Date.now()}`, 'producto prueba pedidos', precio, initialStock, categoriaId]
    );
    productoId = pRes.insertId;

   // crear usuario con rol 2 para que los endpoints de listado lo incluyan
    const [uRes] = await db.query(
      `INSERT INTO usuario (cedula, nombre, nombre_usuario, correo_electronico, telefono, direccion, contrasena, id_rol, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['1111111111', 'Usuario Prueba Pedidos', `test_usuario_pedidos_${Date.now()}`, `pedidos${Date.now()}@test.local`, '0999999999', 'Calle Test', 'pwd', 2, 'Activo']
    );
    usuarioId = uRes.insertId;
  });

  test('POST /api/pedidos → crear pedido reduce stock y crea pedido', async () => {
    const body = {
      id_usuario: usuarioId,
      direccion: 'Calle Prueba 1',
      productos: [{ id_producto: productoId, cantidad: 2 }],
      total_productos: 2,
      total: precio * 2
    };

    const res = await request(app).post('/api/pedidos').send(body);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('id_factura');
    pedidoId = res.body.id_factura;

    // verificar que el stock haya disminuido
    const [prodRows] = await db.query('SELECT stock FROM producto WHERE id_producto = ?', [productoId]);
    expect(prodRows.length).toBe(1);
    expect(prodRows[0].stock).toBe(initialStock - 2);

   //verificar que el pedido exista y que los productos se hayan parseado
    const [pedidoRows] = await db.query('SELECT * FROM pedidos WHERE id_factura = ?', [pedidoId]);
    expect(pedidoRows.length).toBe(1);
    const pedido = pedidoRows[0];
    expect(typeof pedido.productos === 'string').toBe(true);
    const parsed = JSON.parse(pedido.productos);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0]).toHaveProperty('id_producto', productoId);
    expect(parsed[0]).toHaveProperty('cantidad', 2);
  });

  test('POST /api/pedidos → error cuando producto no existe', async () => {
    const body = {
      id_usuario: usuarioId,
      direccion: 'Calle Prueba 1',
      productos: [{ id_producto: 999999999, cantidad: 1 }],
      total_productos: 1,
      total: 100
    };
    const res = await request(app).post('/api/pedidos').send(body);
    expect(res.statusCode).toBe(500);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/no encontrado/i);
  });

  test('POST /api/pedidos → error cuando stock insuficiente', async () => {
    // solicitar una cantidad mayor que el stock restante
    const [pr] = await db.query('SELECT stock FROM producto WHERE id_producto = ?', [productoId]);
    const remaining = pr[0].stock;
    const body = {
      id_usuario: usuarioId,
      direccion: 'Calle Prueba 1',
      productos: [{ id_producto: productoId, cantidad: remaining + 100 }],
      total_productos: remaining + 100,
      total: precio * (remaining + 100)
    };
    const res = await request(app).post('/api/pedidos').send(body);
    expect(res.statusCode).toBe(500);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatch(/stock insuficiente/i);
  });

  test('GET /api/pedidos/:id → obtener pedido por id', async () => {
    const res = await request(app).get(`/api/pedidos/${pedidoId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('id_factura', pedidoId);
    expect(Array.isArray(res.body.productos)).toBe(true);
  });

  test('GET /api/pedidos/usuario/:id_usuario → obtener pedidos por usuario', async () => {
    const res = await request(app).get(`/api/pedidos/usuario/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some(p => p.id_factura === pedidoId)).toBeTruthy();
  });

  test('GET /api/pedidos → listar pedidos (filtra por id_rol=2)', async () => {
    const res = await request(app).get('/api/pedidos');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    // nuestro pedido debería estar presente (el usuario tenía el rol 2)
    expect(res.body.some(p => p.id_factura === pedidoId)).toBeTruthy();
  });

  test('PUT /api/pedidos/actualizar-estado/:id_factura → 400 para estado inválido', async () => {
    const res = await request(app)
      .put(`/api/pedidos/actualizar-estado/${pedidoId}`)
      .send({ nuevo_estado: 'estado-incorrecto' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('PUT /api/pedidos/actualizar-estado/:id_factura → actualizar a "en proceso"', async () => {
    const res = await request(app)
      .put(`/api/pedidos/actualizar-estado/${pedidoId}`)
      .send({ nuevo_estado: 'en proceso' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT estado FROM pedidos WHERE id_factura = ?', [pedidoId]);
    expect(rows.length).toBe(1);
    expect(rows[0].estado).toBe('en proceso');
  });

  test('PUT /api/pedidos/actualizar-estado/:id_factura → actualizar a "entregado" mueve a papelera', async () => {
    const res = await request(app)
      .put(`/api/pedidos/actualizar-estado/${pedidoId}`)
      .send({ nuevo_estado: 'entregado' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT estado, en_papelera FROM pedidos WHERE id_factura = ?', [pedidoId]);
    expect(rows.length).toBe(1);
    expect(rows[0].estado).toBe('entregado');
    expect(rows[0].en_papelera).toBe(1);
  });

  test('PUT /api/pedidos/restaurar/:id_factura → restaurar pedido desde papelera', async () => {
    const res = await request(app).put(`/api/pedidos/restaurar/${pedidoId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT estado, en_papelera FROM pedidos WHERE id_factura = ?', [pedidoId]);
    expect(rows.length).toBe(1);
    expect(rows[0].en_papelera).toBe(0);
    expect(rows[0].estado).toBe('pendiente');
  });

  test('PUT /api/pedidos/cancelar/:id_factura → cancelar pedido y mover a papelera', async () => {
    const res = await request(app).put(`/api/pedidos/cancelar/${pedidoId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT estado, en_papelera FROM pedidos WHERE id_factura = ?', [pedidoId]);
    expect(rows.length).toBe(1);
    expect(rows[0].estado).toBe('cancelado');
    expect(rows[0].en_papelera).toBe(1);
  });

  test('DELETE /api/pedidos/vaciar-papelera → elimina pedidos en papelera con fecha anterior a 7 días', async () => {
   // insertar una orden basura con fecha_eliminado anterior a 8 días
    const [ins] = await db.query(
      `INSERT INTO pedidos (id_usuario, direccion, productos, total_productos, total, estado, en_papelera, fecha_eliminado)
       VALUES (?, ?, ?, ?, ?, 'cancelado', 1, DATE_SUB(NOW(), INTERVAL 8 DAY))`,
      [usuarioId, 'dir old', JSON.stringify([]), 0, 0]
    );
    const oldPedidoId = ins.insertId;

    const res = await request(app).delete('/api/pedidos/vaciar-papelera');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('deleted');
    expect(res.body.deleted).toBeGreaterThanOrEqual(1);

    // asegurar que el pedido viejo ya no exista
    const [rows] = await db.query('SELECT * FROM pedidos WHERE id_factura = ?', [oldPedidoId]);
    expect(rows.length).toBe(0);
  });

  afterAll(async () => {
    // limpieza de datos de prueba
    if (pedidoId) await db.query('DELETE FROM pedidos WHERE id_factura = ?', [pedidoId]);
    await db.query('DELETE FROM pedidos WHERE id_usuario = ?', [usuarioId]);
    await db.query('DELETE FROM producto WHERE id_producto = ?', [productoId]);
    await db.query('DELETE FROM categoria WHERE id_categoria = ?', [categoriaId]);
    await db.query('DELETE FROM usuario WHERE id_usuario = ?', [usuarioId]);
    await db.query('DELETE FROM descuento_producto');
    await db.query('DELETE FROM descuento_categoria');
    await db.query('DELETE FROM descuento');

    if (db && typeof db.end === 'function') await db.end();
  });
});