require('dotenv').config({ path: '.env.test' });
const request = require('supertest');
const app = require('../index');
const db = require('../src/config/db');

describe('API Categorías - integración', () => {
  const pref = `GPU-${Date.now()}`;
  let createdId = null;

  beforeAll(async () => {
    await db.query('DELETE FROM categoria WHERE nombre_categoria LIKE ?', [`${pref}%`]);
  });

  afterAll(async () => {
    await db.query('DELETE FROM categoria WHERE nombre_categoria LIKE ?', [`${pref}%`]);
    if (db && typeof db.end === 'function') await db.end();
  });

  test('POST /api/categorias/agregar → crear nueva categoría', async () => {
    const res = await request(app).post('/api/categorias/agregar').send({
      nombre: `${pref}-Tarjetas Gráficas NVIDIA`,
      descripcion: 'Categoría de GPUs NVIDIA para gaming, creación de contenido y diseño profesional.'
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query(
      'SELECT id_categoria FROM categoria WHERE nombre_categoria = ?',
      [`${pref}-Tarjetas Gráficas NVIDIA`]
    );

    expect(rows.length).toBeGreaterThan(0);
    createdId = rows[0].id_categoria;
  });

  test('GET /api/categorias/listar → listar incluye la categoría creada', async () => {
    const res = await request(app).get('/api/categorias/listar');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);

    const found = res.body.some(
      c => c.nombre_categoria === `${pref}-Tarjetas Gráficas NVIDIA`
    );

    expect(found).toBe(true);
  });

  test('PUT /api/categorias/editar/:id → editar categoría', async () => {
    const res = await request(app)
      .put(`/api/categorias/editar/${createdId}`)
      .send({
        nombre: `${pref}-Tarjetas Gráficas AMD`,
        descripcion: 'Categoría actualizada para GPUs AMD Radeon RX de última generación.'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query(
      'SELECT nombre_categoria, descripcion_categoria FROM categoria WHERE id_categoria = ?',
      [createdId]
    );

    expect(rows[0].nombre_categoria).toBe(`${pref}-Tarjetas Gráficas AMD`);
    expect(rows[0].descripcion_categoria).toBe(
      'Categoría actualizada para GPUs AMD Radeon RX de última generación.'
    );
  });

  test('DELETE /api/categorias/eliminar/:id → eliminar categoría', async () => {
    const res = await request(app).delete(`/api/categorias/eliminar/${createdId}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
  });
});
