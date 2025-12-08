require("dotenv").config({ path: ".env.test" });
const request = require("supertest");
const app = require("../index");
const db = require("../src/config/db");

describe("API Descuentos - integración", () => {
  let categoriaId = null;
  let productoId = null;
  let productoNombre = `ProductoTest-${Date.now()}`;
  let descuentoProductoId = null;
  let descuentoCategoriaId = null;

  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const inTwoDays = new Date(today.getTime() + 2 * 24 * 60 * 60 * 1000);

  const fmt = (d) => d.toISOString().slice(0, 10); // YYYY-MM-DD

  beforeAll(async () => {
    // crear categoría
    await db.query("DELETE FROM descuento_producto");
    await db.query("DELETE FROM descuento_categoria");
    await db.query("DELETE FROM descuento");

    const [cRes] = await db.query(
      "INSERT INTO categoria (nombre_categoria, descripcion_categoria) VALUES (?, ?)",
      [`CatTest-${Date.now()}`, "Categoria para tests"]
    );
    categoriaId = cRes.insertId;

    // crear producto
    const [pRes] = await db.query(
      `INSERT INTO producto (numero_serial, imagen, nombre, descripcion, precio, stock, id_categoria, fecha_creacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ["SN-001", "", productoNombre, "Desc test", 10.0, 5, categoriaId, fmt(today)]
    );
    productoId = pRes.insertId;
  });

  afterAll(async () => {
    // limpiar descuentos, producto y categoria creados
    await db.query("DELETE FROM descuento_producto WHERE id_producto = ?", [productoId]);
    await db.query("DELETE FROM descuento_categoria WHERE id_categoria = ?", [categoriaId]);

    // --- FIX IMPORTANTE: placeholders dinámicos ---
    const ids = [descuentoProductoId, descuentoCategoriaId].filter(Boolean);
    if (ids.length > 0) {
      const placeholders = ids.map(() => "?").join(",");
      await db.query(`DELETE FROM descuento WHERE id_descuento IN (${placeholders})`, ids);
    }
    // -------------------------------------------------

    await db.query("DELETE FROM producto WHERE id_producto = ?", [productoId]);
    await db.query("DELETE FROM categoria WHERE id_categoria = ?", [categoriaId]);

    if (db && typeof db.end === "function") await db.end();
  });

  test("POST /api/descuentos → crear descuento por producto (Activo)", async () => {
    const res = await request(app).post("/api/descuentos").send({
      tipo_descuento: "Porcentaje",
      valor: 10,
      fecha_inicio: fmt(yesterday),
      fecha_fin: fmt(inTwoDays),
      estado_descuento: "Activo",
      aplicacion: "producto",
      nombre_producto: productoNombre
    });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message");
    // encontrar id del descuento creado
    const [rows] = await db.query(
      "SELECT d.id_descuento FROM descuento d JOIN descuento_producto dp ON d.id_descuento = dp.id_descuento WHERE dp.id_producto = ?",
      [productoId]
    );
    descuentoProductoId = rows[0]?.id_descuento || null;
    expect(descuentoProductoId).not.toBeNull();
  });

  test("POST /api/descuentos → NO permitir otro descuento activo para mismo producto", async () => {
    const res = await request(app).post("/api/descuentos").send({
      tipo_descuento: "Porcentaje",
      valor: 15,
      fecha_inicio: fmt(yesterday),
      fecha_fin: fmt(inTwoDays),
      estado_descuento: "Activo",
      aplicacion: "producto",
      nombre_producto: productoNombre
    });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  test("POST /api/descuentos → crear descuento por categoría (inactivo) OK", async () => {
    const res = await request(app).post("/api/descuentos").send({
      tipo_descuento: "Fijo",
      valor: 5,
      fecha_inicio: fmt(tomorrow),  
      fecha_fin: fmt(inTwoDays),
      estado_descuento: "Inactivo",
      aplicacion: "categoria",
      id_categoria: categoriaId
    });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message");

    // capturar id categoria descuento
    const [rows] = await db.query("SELECT id_descuento FROM descuento_categoria WHERE id_categoria = ?", [categoriaId]);
    descuentoCategoriaId = rows[0]?.id_descuento || null;
    expect(descuentoCategoriaId).not.toBeNull();
  });

  test("GET /api/descuentos → listar descuentos", async () => {
    const res = await request(app).get("/api/descuentos");
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    // Debe contener los descuentos creados
    const ids = res.body.map((d) => d.id_descuento);
    expect(ids).toEqual(expect.arrayContaining([descuentoProductoId, descuentoCategoriaId].filter(Boolean)));
  });

  test("GET /api/descuentos/:id → obtener descuento por id", async () => {
    const res = await request(app).get(`/api/descuentos/${descuentoProductoId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("id_descuento", descuentoProductoId);
  });

  test("PUT /api/descuentos/:id → actualizar descuento (poner Inactivo)", async () => {
    const res = await request(app).put(`/api/descuentos/${descuentoProductoId}`).send({
      tipo_descuento: "Porcentaje",
      valor: 12,
      fecha_inicio: fmt(yesterday),
      fecha_fin: fmt(inTwoDays),
      estado_descuento: "Inactivo"
    });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    // verificar cambio en la BD
    const [rows] = await db.query("SELECT estado_descuento, valor FROM descuento WHERE id_descuento = ?", [descuentoProductoId]);
    expect(rows[0]?.estado_descuento).toBe("Inactivo");
    expect(Number(rows[0]?.valor)).toBeCloseTo(12);
  });

  test("DELETE /api/descuentos/:id → eliminar descuento", async () => {
    const res = await request(app).delete(`/api/descuentos/${descuentoCategoriaId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("message");

    // confirmar eliminación
    const [rows] = await db.query("SELECT * FROM descuento WHERE id_descuento = ?", [descuentoCategoriaId]);
    expect(rows.length).toBe(0);
    // quitar referencia para cleanup
    descuentoCategoriaId = null;
  });
});
