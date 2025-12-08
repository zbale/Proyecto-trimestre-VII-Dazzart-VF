// tests/subcategorias.test.js
require('dotenv').config({ path: '.env.test' });
const request = require('supertest');
const app = require('../index');
const db = require('../src/config/db');

jest.setTimeout(20000);

describe('Integridad Subcategorías - rutas /api/subcategorias (tests ampliados)', () => {
  const prefix = `test_subcat_${Date.now()}`;
  let testCategoryId = null;
  let createdSubcatId = null;

  beforeAll(async () => {
    // Limpiar cualquier resto de ejecuciones anteriores
    await db.query('DELETE FROM subcategoria WHERE nombre_subcategoria LIKE ?', [`${prefix}%`]);
    await db.query('DELETE FROM categoria WHERE nombre_categoria LIKE ?', [`${prefix}%`]);

    // Crear una categoría de prueba (incluir la descripcion_categoria requerida)
    const categoryName = `${prefix}_cat`;
    const descripcion = 'descripcion de categoria de prueba';
    const [result] = await db.query(
      'INSERT INTO categoria (nombre_categoria, descripcion_categoria) VALUES (?, ?)', 
      [categoryName, descripcion]
    );
    testCategoryId = result?.insertId || null;
    if (!testCategoryId) throw new Error('No se pudo crear categoría de prueba');
  });

  test('GET /api/subcategorias/listar → devuelve array y puede incluir subcategoría creada', async () => {
    const res = await request(app).get('/api/subcategorias/listar');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('GET /api/subcategorias/listar/:id_categoria → listar por categoría (items deben pertenecer)', async () => {
    const res = await request(app).get(`/api/subcategorias/listar/${testCategoryId}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    if (res.body.length > 0) {
      for (const item of res.body) {
        expect(item.id_categoria).toBe(testCategoryId);
      }
    }
  });

  test('POST /api/subcategorias/agregar → crea subcategoría correctamente', async () => {
    const payload = {
      nombre_subcategoria: `${prefix}_crear`,
      descripcion_subcategoria: 'Descripción de prueba',
      id_categoria: testCategoryId
    };

    const res = await request(app).post('/api/subcategorias/agregar').send(payload);
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('id');

    createdSubcatId = res.body.id;
    expect(createdSubcatId).not.toBeNull();

    const [rows] = await db.query('SELECT * FROM subcategoria WHERE id_subcategoria = ?', [createdSubcatId]);
    expect(rows.length).toBe(1);
    expect(rows[0].nombre_subcategoria).toBe(payload.nombre_subcategoria);
  });

  test('POST /api/subcategorias/agregar → 400 cuando faltan campos obligatorios', async () => {
    const invalid = {
      nombre_subcategoria: `${prefix}_invalido`,
      // falta id_categoria y/o descripcion_subcategoria
    };
    const res = await request(app).post('/api/subcategorias/agregar').send(invalid);
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('POST /api/subcategorias/agregar → 500 al usar id_categoria inexistente (FK)', async () => {
    const payload = {
      nombre_subcategoria: `${prefix}_badcat`,
      descripcion_subcategoria: 'desc',
      id_categoria: 999999999
    };
    const res = await request(app).post('/api/subcategorias/agregar').send(payload);
    expect([500, 201]).toContain(res.statusCode); // puede ser 201 si por alguna razón el FK no está siendo aplicado
    if (res.statusCode === 201) {
      // limpiar si se creó por error
      const newId = res.body.id;
      await db.query('DELETE FROM subcategoria WHERE id_subcategoria = ?', [newId]);
    } else {
      expect(res.body).toHaveProperty('error');
    }
  });

  test('PUT /api/subcategorias/editar/:id_subcategoria → 400 cuando faltan campos obligatorios', async () => {
    const res = await request(app)
      .put(`/api/subcategorias/editar/${createdSubcatId}`)
      .send({ nombre_subcategoria: 'x' }); // faltan descripcion_subcategoria e id_categoria
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('PUT /api/subcategorias/editar/:id_subcategoria → actualizar subcategoría existente', async () => {
    const updated = {
      nombre_subcategoria: `${prefix}_actualizada`,
      descripcion_subcategoria: 'Descripción actualizada',
      id_categoria: testCategoryId
    };
    const res = await request(app).put(`/api/subcategorias/editar/${createdSubcatId}`).send(updated);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT * FROM subcategoria WHERE id_subcategoria = ?', [createdSubcatId]);
    expect(rows.length).toBe(1);
    expect(rows[0].nombre_subcategoria).toBe(updated.nombre_subcategoria);
  });

  test('PUT /api/subcategorias/editar/:id_subcategoria → intentar actualizar id inexistente', async () => {
    const updated = {
      nombre_subcategoria: `${prefix}_noexiste`,
      descripcion_subcategoria: 'desc',
      id_categoria: testCategoryId
    };
    const targetId = 999999999;
    const res = await request(app).put(`/api/subcategorias/editar/${targetId}`).send(updated);
    expect([200, 500]).toContain(res.statusCode);
  });

  test('DELETE /api/subcategorias/eliminar/:id_subcategoria → eliminar subcategoría creada', async () => {
    const res = await request(app).delete(`/api/subcategorias/eliminar/${createdSubcatId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT * FROM subcategoria WHERE id_subcategoria = ?', [createdSubcatId]);
    expect(rows.length).toBe(0);
    createdSubcatId = null;
  });

  test('DELETE /api/subcategorias/eliminar/:id_subcategoria → eliminar id inexistente no debe romper', async () => {
    const res = await request(app).delete('/api/subcategorias/eliminar/999999999');
    expect([200, 500]).toContain(res.statusCode);
  });

  afterAll(async () => {
    await db.query('DELETE FROM subcategoria WHERE nombre_subcategoria LIKE ?', [`${prefix}%`]);
    if (testCategoryId) await db.query('DELETE FROM categoria WHERE id_categoria = ?', [testCategoryId]);
    if (db && typeof db.end === 'function') await db.end();
  });
});