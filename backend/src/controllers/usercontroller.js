const bcrypt = require('bcrypt');
const db = require('../config/db');

//  Registrar usuario como cliente desde frontend público
exports.registerUser = async (req, res) => {
  const {
    nombre,
    nombre_usuario,
    correo_electronico,
    telefono,
    contrasena,
    cedula,
    direccion
  } = req.body;

  try {
    // Verificar si ya existe un usuario con el mismo nombre_usuario o correo
    const [rows] = await db.query(
      `SELECT * FROM usuario WHERE nombre_usuario = ? OR correo_electronico = ?`,
      [nombre_usuario, correo_electronico]
    );

    if (rows.length > 0) {
  const existeUsuario = rows.some(u => u.nombre_usuario === nombre_usuario);
  const existeCorreo = rows.some(u => u.correo_electronico === correo_electronico);

  let mensajeError = '';
  if (existeUsuario && existeCorreo) {
    mensajeError = 'El nombre de usuario y el correo electrónico ya están registrados';
  } else if (existeUsuario) {
    mensajeError = 'El nombre de usuario ya está registrado';
  } else if (existeCorreo) {
    mensajeError = 'El correo electrónico ya está registrado';
  } else {
    mensajeError = 'El usuario o correo ya existe en el sistema'; // mensaje por defecto
  }

  return res.status(400).json({ error: mensajeError });
}

    // Validaciones básicas del teléfono y cédula (solo números, 10 dígitos)
    const soloNumeros = /^\d{10}$/;
    if (!soloNumeros.test(telefono)) {
      return res.status(400).json({ error: 'El teléfono debe tener exactamente 10 dígitos numéricos' });
    }
    if (!soloNumeros.test(cedula)) {
      return res.status(400).json({ error: 'La cédula debe tener exactamente 10 dígitos numéricos' });
    }

    // Si no existe, continuar con el registro
    const hashedPassword = await bcrypt.hash(contrasena, 10);
    const id_rol = 2; // 2 = cliente

    const sql = `
      INSERT INTO usuario 
      (nombre, nombre_usuario, correo_electronico, telefono, contrasena, cedula, direccion, id_rol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.query(sql, [
      nombre,
      nombre_usuario,
      correo_electronico,
      telefono,
      hashedPassword,
      cedula,
      direccion,
      id_rol
    ]);

    res.status(201).json({ message: 'Usuario registrado con éxito' });
  } catch (error) {
    console.error('Error en el registro:', error);
    res.status(500).json({ error: 'Error al registrar el usuario' });
  }
};

// Lista usuarios en el crud usuarios //
exports.listarUsuarios = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT u.*, r.nombre_rol AS rol
      FROM usuario u
      JOIN roles r ON u.id_rol = r.id_rol
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error en listarUsuarios:', error); //  muestra el error en consola
    res.status(500).json({ error: 'Error al obtener los usuarios' });
  }
};

//Agregar el usuario desde el crud usuarios //
exports.agregarUsuario = async (req, res) => {
  const {
    cedula,
    nombre,
    nombre_usuario,
    correo,
    telefono,
    direccion,
    contrasena,
    id_rol
  } = req.body;

  try {
    // Validar si ya existe el correo o nombre de usuario
    const [usuariosExistentes] = await db.query(
      `SELECT * FROM usuario WHERE correo_electronico = ? OR nombre_usuario = ?`,
      [correo, nombre_usuario]
    );

    if (usuariosExistentes.length > 0) {
      return res.status(400).json({
        error: 'Ya existe un usuario con ese correo electrónico o nombre de usuario'
      });
    }

    const hashedPassword = await bcrypt.hash(contrasena, 10);

    await db.query(`
      INSERT INTO usuario 
      (cedula, nombre, nombre_usuario, correo_electronico, telefono, direccion, contrasena, id_rol) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [cedula, nombre, nombre_usuario, correo, telefono, direccion, hashedPassword, id_rol]
    );

    res.status(201).json({ message: 'Usuario creado' });
  } catch (error) {
    console.error('Error al agregar usuario:', error);
    res.status(500).json({ error: error.message });
  }
};

// Actualiza el usuario que trajo obtener usuario y los actualiza con update se omite el campo id_rol por que en el componente se aplico readonly//
exports.actualizarUsuario = async (req, res) => {
  const {
    nombre,
    nombre_usuario,
    correo, // legacy name used in admin UI
    correo_electronico, // accept both
    telefono,
    direccion,
    contrasena,
  } = req.body;
  const { id } = req.params;

  try {
    // Usar el campo que venga para validaciones
    const emailToCheck = correo_electronico ?? correo;

    // Verificar unicidad solo si se envía el campo
    if (nombre_usuario !== undefined) {
      const [usuarioNombre] = await db.query(
        "SELECT id_usuario FROM usuario WHERE nombre_usuario = ? AND id_usuario != ?",
        [nombre_usuario, id]
      );
      if (usuarioNombre.length > 0) {
        return res.status(400).json({ error: "El nombre de usuario ya está en uso." });
      }
    }

    if (emailToCheck !== undefined) {
      const [usuarioCorreo] = await db.query(
        "SELECT id_usuario FROM usuario WHERE correo_electronico = ? AND id_usuario != ?",
        [emailToCheck, id]
      );
      if (usuarioCorreo.length > 0) {
        return res.status(400).json({ error: "El correo electrónico ya está registrado." });
      }
    }

    // Obtener valores actuales para no sobrescribir con null/undefined
    const [existingRows] = await db.query("SELECT * FROM usuario WHERE id_usuario = ?", [id]);
    if (existingRows.length === 0) return res.status(404).json({ error: "Usuario no encontrado." });
    const existing = existingRows[0];

    // Si algún campo viene undefined, conservar el valor actual
    const updatedNombre = nombre !== undefined ? nombre : existing.nombre;
    const updatedNombreUsuario = nombre_usuario !== undefined ? nombre_usuario : existing.nombre_usuario;
    const updatedCorreo = emailToCheck !== undefined ? emailToCheck : existing.correo_electronico;
    const updatedTelefono = telefono !== undefined ? telefono : existing.telefono;
    const updatedDireccion = direccion !== undefined ? direccion : existing.direccion;

    await db.query(
      `
      UPDATE usuario SET 
        nombre = ?, 
        nombre_usuario = ?, 
        correo_electronico = ?, 
        telefono = ?, 
        direccion = ?
      WHERE id_usuario = ?
      `,
      [updatedNombre, updatedNombreUsuario, updatedCorreo, updatedTelefono, updatedDireccion, id]
    );

    if (contrasena && contrasena.trim() !== "") {
      const hashedPassword = await bcrypt.hash(contrasena, 10);
      await db.query("UPDATE usuario SET contrasena = ? WHERE id_usuario = ?", [hashedPassword, id]);
    }

    res.json({ message: "Usuario actualizado correctamente." });
  } catch (error) {
    console.error("Error al actualizar usuario:", error);
    res.status(500).json({ error: "Error interno del servidor al actualizar el usuario." });
  }
};


exports.cambiarEstadoUsuario = async (req, res) => {
  const { id } = req.params;
  let { estado } = req.body;

  try {
    // normalizar estado a valores válidos para la BD
    if (typeof estado === 'string') {
      const l = estado.trim().toLowerCase();
      if (l === 'activo' || l === 'inactivo') {
        estado = l === 'activo' ? 'Activo' : 'Inactivo';
      } else {
        return res.status(400).json({ error: 'Estado inválido. Use "Activo" o "Inactivo".' });
      }
    } else {
      return res.status(400).json({ error: 'Estado inválido.' });
    }

    //  Verificar que el usuario exista
    const [rows] = await db.query(
      "SELECT id_usuario, correo_electronico FROM usuario WHERE id_usuario = ?",
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Usuario no encontrado" });

    const usuario = rows[0];

    // Bloquear si es el admin principal e intentan inactivarlo
    if (
      (usuario.id_usuario === 1 ||
        usuario.correo_electronico === "josecrack13113@gmail.com") &&
      estado === "Inactivo"
    ) {
      return res.status(403).json({
        error: "No se puede desactivar al administrador principal",
      });
    }

    await db.query(
      "UPDATE usuario SET estado = ? WHERE id_usuario = ?",
      [estado, id]
    );

    res.json({ message: `Usuario ${estado}` });
  } catch (error) {
    console.error("Error al cambiar estado:", error);
    res.status(500).json({ error: "Error al cambiar el estado del usuario" });
  }
};


// obtiene los datos de un usuario en especifico para posteriormente actualizar los datos con el update de actualizar usuario //

exports.obtenerUsuarioPorId = async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await db.query(`
      SELECT u.*, r.nombre_rol AS rol
      FROM usuario u
      JOIN roles r ON u.id_rol = r.id_rol
      WHERE u.id_usuario = ?
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json(rows[0]); // Contiene: id_rol, rol (nombre), y demás campos
  } catch (error) {
    console.error('Error al obtener usuario:', error);
    res.status(500).json({ error: 'Error al obtener el usuario' });
  }
};