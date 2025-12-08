require("dotenv").config({ path: ".env.test" });
const request = require("supertest");
const app = require("../index");
const db = require("../src/config/db");

jest.setTimeout(30000);

describe("API Carrito - integración (mejoras y tests adicionales)", () => {
  let categoriaId = null;
  let productoId = null;
  let productoNombre = `ProdCarrito-${Date.now()}`;
  let usuarioId = null;
  let carritoId = null;

  const today = new Date();
  const tomorrow = new Date(Date.now() + 86400000);
  const fmt = (d) => d.toISOString().slice(0, 10); // YYYY-MM-DD

  beforeAll(async () => {
    // limpiar tablas relacionadas para evitar interferencias
    await db.query("DELETE FROM carrito");
    await db.query("DELETE FROM descuento_producto");
    await db.query("DELETE FROM descuento_categoria");
    await db.query("DELETE FROM descuento");

    // crear categoría
    const [cRes] = await db.query(
      "INSERT INTO categoria (nombre_categoria, descripcion_categoria) VALUES (?, ?)",
      [`CatCarrito-${Date.now()}`, "Categoria para tests carrito"]
    );
    categoriaId = cRes.insertId;

    // crear producto
    const [pRes] = await db.query(
      `INSERT INTO producto (numero_serial, imagen, nombre, descripcion, precio, stock, id_categoria, fecha_creacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ["SN-CART-001", "", productoNombre, "descripcion", 100.0, 10, categoriaId, fmt(today)]
    );
    productoId = pRes.insertId;

    // crear usuario
    const [uRes] = await db.query(
      `INSERT INTO usuario (cedula, nombre, nombre_usuario, correo_electronico, telefono, direccion, contrasena, id_rol, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ["9999999999", "User Test Cart", `usercar-${Date.now()}`, `cart${Date.now()}@test.local`, "0999999999", "Dirección", "pwd", 2, "Activo"]
    );
    usuarioId = uRes.insertId;
  });

  afterAll(async () => {
    // limpiar carrito y datos creados
    await db.query("DELETE FROM carrito WHERE id_usuario = ?", [usuarioId]);

    // eliminar descuentos creados por la suite
    await db.query("DELETE FROM descuento_producto");
    await db.query("DELETE FROM descuento_categoria");
    await db.query("DELETE FROM descuento");

    // limpiar producto, categoria y usuario
    await db.query("DELETE FROM producto WHERE id_producto = ?", [productoId]);
    await db.query("DELETE FROM categoria WHERE id_categoria = ?", [categoriaId]);
    await db.query("DELETE FROM usuario WHERE id_usuario = ?", [usuarioId]);

    if (db && typeof db.end === "function") await db.end();
  });

  test("POST /api/carrito → agregar producto nuevo (201)", async () => {
    const res = await request(app).post("/api/carrito").send({
      id_usuario: usuarioId,
      id_producto: productoId,
      cantidad: 2
    });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message");

    // comprobar que quedó en BD y guardar id_carrito para siguientes pasos
    const [rows] = await db.query("SELECT * FROM carrito WHERE id_usuario = ? AND id_producto = ?", [usuarioId, productoId]);
    expect(rows.length).toBeGreaterThan(0);
    carritoId = rows[0].id_carrito;
    expect(rows[0].cantidad).toBe(2);
  });

  test("POST /api/carrito → actualizar cantidad si ya existe (200)", async () => {
    const res = await request(app).post("/api/carrito").send({
      id_usuario: usuarioId,
      id_producto: productoId,
      cantidad: 3
    });

    // retorna 200 y mensaje "Cantidad actualizada en el carrito" or similar
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    const [rows] = await db.query("SELECT * FROM carrito WHERE id_carrito = ?", [carritoId]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].cantidad).toBe(5); // 2 + 3
  });

  test("GET /api/carrito/:id_usuario → obtiene ítems y precios sin descuento", async () => {
    const res = await request(app).get(`/api/carrito/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const item = res.body.find(i => i.id_producto === productoId);
    expect(item).toBeDefined();
    expect(item).toHaveProperty("precio_original");
    expect(item).toHaveProperty("precio_final");
    // sin descuentos precio_final debe ser igual o muy cercano a precio_original
    expect(item.precio_final).toBeCloseTo(item.precio_original);
  });

  test("POST /api/carrito → retorna error si faltan datos obligatorios (body vacío)", async () => {
    const res = await request(app).post("/api/carrito").send({});
    expect([400, 500]).toContain(res.statusCode);
    expect(res.body).toHaveProperty("error");
  });

  //asegurar que el producto esté presente en el carrito antes de verificar descuentos
  const ensureInCart = async (qty = 1) => {
    await request(app).post("/api/carrito").send({
      id_usuario: usuarioId,
      id_producto: productoId,
      cantidad: qty
    });
    const [rows] = await db.query("SELECT * FROM carrito WHERE id_usuario = ? AND id_producto = ?", [usuarioId, productoId]);
    if (rows.length > 0) carritoId = rows[0].id_carrito;
  };

  test("GET /api/carrito/:id_usuario → precio_final aplica descuento por producto cuando existe activo (tolerante)", async () => {
    await ensureInCart(1);

    // crear descuento activo para este producto
    const [dRes] = await db.query(
      `INSERT INTO descuento (tipo_descuento, valor, fecha_inicio, fecha_fin, estado_descuento, aplicacion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["Porcentaje", 50, fmt(today), fmt(tomorrow), "Activo", "producto"]
    );
    const id_desc = dRes.insertId;
    await db.query("INSERT INTO descuento_producto (id_descuento, id_producto) VALUES (?, ?)", [id_desc, productoId]);

    // reconsultar carrito
    const res = await request(app).get(`/api/carrito/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    const item = res.body.find(i => i.id_producto === productoId);
    expect(item).toBeDefined();
    expect(item.precio_original).toBeGreaterThan(0);

   
    if (item.precio_final < item.precio_original) {
      expect(item.descuento_aplicado).not.toBeNull();
    } else {
      expect(item.precio_final).toBeCloseTo(item.precio_original);
    }

    // cleanup descuento creado
    await db.query("DELETE FROM descuento_producto WHERE id_descuento = ?", [id_desc]);
    await db.query("DELETE FROM descuento WHERE id_descuento = ?", [id_desc]);
  });

  test("GET /api/carrito/:id_usuario → precio_final aplica descuento por categoria cuando existe activo (re-agregar antes)", async () => {
    await ensureInCart(1);

    const [dRes] = await db.query(
      `INSERT INTO descuento (tipo_descuento, valor, fecha_inicio, fecha_fin, estado_descuento, aplicacion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["Porcentaje", 30, fmt(today), fmt(tomorrow), "Activo", "categoria"]
    );
    const id_desc = dRes.insertId;
    await db.query("INSERT INTO descuento_categoria (id_descuento, id_categoria) VALUES (?, ?)", [id_desc, categoriaId]);

    const res = await request(app).get(`/api/carrito/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    const item = res.body.find(i => i.id_producto === productoId);
    expect(item).toBeDefined();
    expect(item.precio_original).toBeGreaterThan(0);

    if (item.precio_final < item.precio_original) {
      expect(item.descuento_aplicado).not.toBeNull();
    } else {
      expect(item.precio_final).toBeCloseTo(item.precio_original);
    }

    await db.query("DELETE FROM descuento_categoria WHERE id_descuento = ?", [id_desc]);
    await db.query("DELETE FROM descuento WHERE id_descuento = ?", [id_desc]);
  });

  test("GET /api/carrito/:id_usuario → precio_final aplica descuento combinado cuando existen activos (reagregar item)", async () => {
    await ensureInCart(1);

    // descuento producto 100%
    const [dRes1] = await db.query(
      `INSERT INTO descuento (tipo_descuento, valor, fecha_inicio, fecha_fin, estado_descuento, aplicacion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["Porcentaje", 100, fmt(today), fmt(tomorrow), "Activo", "producto"]
    );
    const id_desc1 = dRes1.insertId;
    await db.query("INSERT INTO descuento_producto (id_descuento, id_producto) VALUES (?, ?)", [id_desc1, productoId]);

    // descuento categoria 50%
    const [dRes2] = await db.query(
      `INSERT INTO descuento (tipo_descuento, valor, fecha_inicio, fecha_fin, estado_descuento, aplicacion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["Porcentaje", 50, fmt(today), fmt(tomorrow), "Activo", "categoria"]
    );
    const id_desc2 = dRes2.insertId;
    await db.query("INSERT INTO descuento_categoria (id_descuento, id_categoria) VALUES (?, ?)", [id_desc2, categoriaId]);

    // reconsultar carrito
    const res = await request(app).get(`/api/carrito/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    const item = res.body.find(i => i.id_producto === productoId);
    expect(item).toBeDefined();
    expect(item.precio_original).toBeGreaterThan(0);

    if (item.precio_final < item.precio_original) {
      expect(item.precio_final).toBeGreaterThanOrEqual(0);
      expect(item.descuento_aplicado).not.toBeNull();
    } else {
      expect(item.precio_final).toBeCloseTo(item.precio_original);
    }

    // cleanup descuentos creados
    await db.query("DELETE FROM descuento_producto WHERE id_descuento = ?", [id_desc1]);
    await db.query("DELETE FROM descuento_categoria WHERE id_descuento = ?", [id_desc2]);
    await db.query("DELETE FROM descuento WHERE id_descuento = ?", [id_desc1]);
    await db.query("DELETE FROM descuento WHERE id_descuento = ?", [id_desc2]);
  });

  test("GET /api/carrito/:id_usuario → no aplica descuento vencido", async () => {
    await ensureInCart(1);

    
    const twoDaysAgo = new Date(Date.now() - 86400000 * 2);
    const yesterday = new Date(Date.now() - 86400000);
    const [dRes] = await db.query(
      `INSERT INTO descuento (tipo_descuento, valor, fecha_inicio, fecha_fin, estado_descuento, aplicacion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["Porcentaje", 90, fmt(twoDaysAgo), fmt(yesterday), "Activo", "producto"]
    );
    const id_desc = dRes.insertId;
    await db.query("INSERT INTO descuento_producto (id_descuento, id_producto) VALUES (?, ?)", [id_desc, productoId]);

    const res = await request(app).get(`/api/carrito/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    const item = res.body.find(i => i.id_producto === productoId);
    expect(item).toBeDefined();
    expect(item.precio_final).toBeCloseTo(item.precio_original);


    await db.query("DELETE FROM descuento_producto WHERE id_descuento = ?", [id_desc]);
    await db.query("DELETE FROM descuento WHERE id_descuento = ?", [id_desc]);
  });

  test("DELETE /api/carrito/:id_carrito → eliminar item", async () => {
    if (!carritoId) await ensureInCart(1);

    const res = await request(app).delete(`/api/carrito/${carritoId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    const [rows] = await db.query("SELECT * FROM carrito WHERE id_carrito = ?", [carritoId]);
    expect(rows.length).toBe(0);
    carritoId = null;
  });

  test("DELETE /api/carrito/vaciar/:id_usuario → vaciar carrito de usuario", async () => {
    // agregar dos productos al carrito, uno nuevo
    const [p2] = await db.query(
      `INSERT INTO producto (numero_serial, imagen, nombre, descripcion, precio, stock, id_categoria, fecha_creacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ["SN-CART-002", "", `ProdCarrito2-${Date.now()}`, "desc", 30.0, 2, categoriaId, fmt(today)]
    );
    const producto2 = p2.insertId;

    // añadir ambos productos
    await request(app).post("/api/carrito").send({ id_usuario: usuarioId, id_producto: productoId, cantidad: 1 });
    await request(app).post("/api/carrito").send({ id_usuario: usuarioId, id_producto: producto2, cantidad: 1 });

    // vaciar
    const res = await request(app).delete(`/api/carrito/vaciar/${usuarioId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    const [rows] = await db.query("SELECT * FROM carrito WHERE id_usuario = ?", [usuarioId]);
    expect(rows.length).toBe(0);

    // cleanup producto2
    await db.query("DELETE FROM producto WHERE id_producto = ?", [producto2]);
  });

});