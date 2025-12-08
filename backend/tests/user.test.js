require("dotenv").config({ path: ".env.test" });
const request = require("supertest");
const app = require("../index");
const db = require("../src/config/db");
const bcrypt = require("bcrypt");

// Datos base para usar en pruebas
let createdUserId = null;
let testEmail = `c.alvarez.${Date.now()}@example.com`;

describe("Pruebas del módulo de Usuarios", () => {

    // Limpieza inicial
    beforeAll(async () => {
        await db.query("DELETE FROM usuario WHERE correo_electronico = ?", [testEmail]);
    });

    //  1. Registrar usuario
    test("POST /api/usuarios/register → debe registrar un usuario nuevo", async () => {
        const res = await request(app)
            .post("/api/usuarios/register")
            .send({
                nombre: "Carlos Álvarez",
                nombre_usuario: "calvarez_ec",
                correo_electronico: testEmail,
                contrasena: "Passw0rd!",
                id_rol: 2,
                telefono: "0987654321",
                direccion: "Av. La Pradera 456, Quito, EC",
                estado: "Activo",
                cedula: "1712345678"
            });

        expect(res.statusCode).toBe(201);
        expect(res.body).toHaveProperty("message");

        // Obtener id del usuario creado para tests siguientes
        const [rows] = await db.query("SELECT id_usuario FROM usuario WHERE correo_electronico = ?", [testEmail]);
        createdUserId = rows[0]?.id_usuario || null;
        expect(createdUserId).not.toBeNull();
    });

    // 🔹 2. Evitar duplicado
    test("POST /api/usuarios/register → NO debe permitir correo existente", async () => {
        const res = await request(app)
            .post("/api/usuarios/register")
            .send({
                nombre: "Duplicado",
                nombre_usuario: "duplicado_test",
                correo_electronico: testEmail,
                contrasena: "AnotherPass1!",
                id_rol: 2,
                telefono: "0999990000",
                direccion: "Calle Falsa 123",
                estado: "Activo",
                cedula: "1712345679"
            });

        expect(res.statusCode).toBe(400);
    });

    //  3. Listar usuarios
    test("GET /api/usuarios → debe listar usuarios", async () => {
        const res = await request(app).get("/api/usuarios");

        expect(res.statusCode).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    //  4. Editar usuario
    test("PUT /api/usuarios/:id → debe actualizar usuario", async () => {
        if (!createdUserId) return expect(createdUserId).not.toBeNull();

        const res = await request(app)
            .put(`/api/usuarios/${createdUserId}`)
            .send({
                nombre: "Carlos A. Álvarez",
                nombre_usuario: "calvarez_oficial",
                correo_electronico: testEmail,
                telefono: "0990011223",
                direccion: "Calle Innovación 10, Quito, EC",
                cedula: "1712345678"
            });

        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty("message");
    });

    // 5. Cambiar estado
    test("PUT /api/usuarios/:id/estado → debe actualizar estado", async () => {
        if (!createdUserId) return expect(createdUserId).not.toBeNull();

        const res = await request(app)
            .put(`/api/usuarios/${createdUserId}/estado`)
            .send({
                estado: "activo"
            });

        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty("message");
    });

    //  6. Obtener por ID
    test("GET /api/usuarios/usuario/:id → debe obtener un usuario", async () => {
        if (!createdUserId) return expect(createdUserId).not.toBeNull();

        const res = await request(app).get(`/api/usuarios/usuario/${createdUserId}`);

        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty("id_usuario");
        expect(res.body.id_usuario).toBe(createdUserId);
    });

    // Limpieza de usuarios creados por estas pruebas
    afterAll(async () => {
        if (createdUserId) {
            await db.query("DELETE FROM usuario WHERE id_usuario = ?", [createdUserId]);
        }
    });

});


describe("Pruebas de Login", () => {
    let loginEmail = `andres.perez.${Date.now()}@example.com`;
    let loginPassword = "LoginP@ss2025";
    let loginUserId = null;

    // Crear usuario real para login
    beforeAll(async () => {
        const hashPass = await bcrypt.hash(loginPassword, 10);

        // Agrego telefono y cedula para evitar errores de DB por campos sin default
        const [result] = await db.query(
            `INSERT INTO usuario (nombre, nombre_usuario, correo_electronico, contrasena, id_rol, telefono, direccion, estado, cedula)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                "Andrés Pérez",
                "andresp_test",
                loginEmail,
                hashPass,
                1,
                "0998877665",
                "Calle Comercio 22, Guayaquil",
                "activo",
                "0923456789"
            ]
        );

        loginUserId = result?.insertId || null;
    });

    //  1. Login correcto
    test("POST /api/login → login exitoso", async () => {
        const res = await request(app)
            .post("/api/login/login")
            .send({
                correo_electronico: loginEmail,
                contrasena: loginPassword
            });

        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty("token");
        expect(res.body.user).toHaveProperty("correo_electronico", loginEmail);
    });

    //  2. Contraseña incorrecta
    test("POST /api/login → contraseña incorrecta", async () => {
        const res = await request(app)
            .post("/api/login/login")
            .send({
                correo_electronico: loginEmail,
                contrasena: "wrongPassword!"
            });

        expect(res.statusCode).toBe(401);
        expect(res.body).toHaveProperty("message", "Contraseña incorrecta");
    });

    //  3. Usuario no existe
    test("POST /api/login → usuario no encontrado", async () => {
        const res = await request(app)
            .post("/api/login/login")
            .send({
                correo_electronico: "noexiste.user@example.com",
                contrasena: "123456"
            });

        expect(res.statusCode).toBe(401);
        expect(res.body).toHaveProperty("message", "Usuario no encontrado");
    });

    //  4. Falta de credenciales
    test("POST /api/login → faltan datos", async () => {
        const res = await request(app)
            .post("/api/login/login")
            .send({});

        expect(res.statusCode).toBe(400);
    });

    afterAll(async () => {
        // eliminar el usuario creado para login
        if (loginUserId) {
            await db.query("DELETE FROM usuario WHERE id_usuario = ?", [loginUserId]);
        }
    });
});

// Cerrar la conexión a la BD al final del archivo para evitar handles abiertos
afterAll(async () => {
    if (db && typeof db.end === "function") {
        await db.end();
    }
});
