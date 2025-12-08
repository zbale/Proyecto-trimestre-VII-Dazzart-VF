require('dotenv').config({ path: '.env.test' });
const request = require('supertest');
const app = require('../index');
const db = require('../src/config/db');

jest.setTimeout(20000);

describe('Integración rutas /api/productos', () => {
  const prefix = `test_prod_${Date.now()}`;
  let testCategoryId = null;
  let testSubcatId = null;
  let createdProductId = null;
  // serial corto y único compatible con la columna DB
  const serial = `SN-ROG-${Date.now().toString().slice(-6)}`;

  beforeAll(async () => {
    // limpiar restos
    await db.query('DELETE FROM producto WHERE numero_serial LIKE ?', [`${prefix}%`]);
    await db.query('DELETE FROM subcategoria WHERE nombre_subcategoria LIKE ?', [`${prefix}%`]);
    await db.query('DELETE FROM categoria WHERE nombre_categoria LIKE ?', [`${prefix}%`]);

    // crear categoria obligatoria (descripcion requerida)
    const [cat] = await db.query(
      'INSERT INTO categoria (nombre_categoria, descripcion_categoria) VALUES (?, ?)',
      [`${prefix}_cat`, 'descripcion cat prueba']
    );
    testCategoryId = cat.insertId;

    // crear subcategoria (requiere id_categoria y descripcion)
    const [sub] = await db.query(
      'INSERT INTO subcategoria (nombre_subcategoria, descripcion_subcategoria, id_categoria) VALUES (?, ?, ?)',
      [`${prefix}_sub`, 'descripcion sub prueba', testCategoryId]
    );
    testSubcatId = sub.insertId;
  });

  test('GET /api/productos/listar → devuelve array', async () => {
    const res = await request(app).get('/api/productos/listar');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('POST /api/productos/agregar → agrega producto correctamente', async () => {
    const payload = {
      numero_serial: serial,
      nombre: 'ASUS ROG Strix G15 (RTX 4070, 16GB RAM, 1TB SSD)',
      descripcion: 'Laptop gaming 15.6" IPS 240Hz — Ryzen 9, 16GB DDR5, SSD 1TB, refrigeración avanzada, RGB keyboard.',
      precio: 1599.99,
      stock: 20,
      id_categoria: testCategoryId,
      id_subcategoria: testSubcatId,
      fecha_creacion: '2025-11-01',
      imagen: 'asus-rog-strix-g15.jpg'
    };

    const res = await request(app).post('/api/productos/agregar').send(payload);
    expect(res.statusCode).toBe(201); // el controlador devuelve 201 y el insertId
    expect(res.body).toHaveProperty('message');

    // recuperar id del producto creado
    const [rows] = await db.query('SELECT * FROM producto WHERE numero_serial = ?', [serial]);
    expect(rows.length).toBeGreaterThan(0);
    createdProductId = rows[0].id_producto;
  });

  test('GET /api/productos/:id → devuelve producto con precio_final y descuento_aplicado (si aplica)', async () => {
    const res = await request(app).get(`/api/productos/${createdProductId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('id_producto', createdProductId);
    expect(res.body).toHaveProperty('precio_final');
    expect(res.body).toHaveProperty('descuento_aplicado');
  });

  test('PUT /api/productos/editar/:id → actualiza producto', async () => {
    const updated = {
      numero_serial: serial,
      nombre: 'ASUS ROG Strix G15 (RTX 4070) - Edición 2025',
      descripcion: 'Versión actualizada con optimizaciones térmicas y mejor autonomía. Ideal para gaming y creación de contenido.',
      precio: 1399.99,
      stock: 25,
      id_categoria: testCategoryId,
      id_subcategoria: testSubcatId,
      imagen: 'asus-rog-strix-g15-offer.jpg'
    };
    const res = await request(app).put(`/api/productos/editar/${createdProductId}`).send(updated);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT * FROM producto WHERE id_producto = ?', [createdProductId]);
    expect(rows.length).toBe(1);
    expect(rows[0].nombre).toBe(updated.nombre);
    expect(Number(rows[0].precio)).toBe(Number(updated.precio));
  });

  test('GET /api/productos/listar-imagenes → devuelve listado de imágenes (array)', async () => {
    const res = await request(app).get('/api/productos/listar-imagenes');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('imagenes');
    expect(Array.isArray(res.body.imagenes)).toBe(true);
  });

  test('DELETE /api/productos/eliminar/:id → elimina producto', async () => {
    const res = await request(app).delete(`/api/productos/eliminar/${createdProductId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');

    const [rows] = await db.query('SELECT * FROM producto WHERE id_producto = ?', [createdProductId]);
    expect(rows.length).toBe(0);
    createdProductId = null;
  });

  afterAll(async () => {
    // limpieza final
    await db.query('DELETE FROM producto WHERE numero_serial LIKE ?', [`${prefix}%`]);
    if (testSubcatId) await db.query('DELETE FROM subcategoria WHERE id_subcategoria = ?', [testSubcatId]);
    if (testCategoryId) await db.query('DELETE FROM categoria WHERE id_categoria = ?', [testCategoryId]);
    if (db && typeof db.end === 'function') await db.end();
  });
});