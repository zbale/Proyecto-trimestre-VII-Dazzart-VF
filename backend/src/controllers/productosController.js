const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

// ------------------------------------------------------
// LISTAR TODOS LOS PRODUCTOS + APLICAR DESCUENTOS
// ------------------------------------------------------
exports.listarProductos = async (req, res) => {
  try {
    const [productos] = await pool.query('SELECT * FROM producto');

    const [descuentos] = await pool.query(`
      SELECT d.*, dp.id_producto, dc.id_categoria
      FROM descuento d
      LEFT JOIN descuento_producto dp ON d.id_descuento = dp.id_descuento
      LEFT JOIN descuento_categoria dc ON d.id_descuento = dc.id_descuento
      WHERE d.estado_descuento = 'Activo'
      AND NOW() BETWEEN d.fecha_inicio AND d.fecha_fin
    `);

    // Map de descuentos
    const descuentosPorProducto = {};
    const descuentosPorCategoria = {};

    for (const desc of descuentos) {
      if (desc.id_producto) {
        if (!descuentosPorProducto[desc.id_producto]) {
          descuentosPorProducto[desc.id_producto] = desc;
        }
      }
      if (desc.id_categoria) {
        if (!descuentosPorCategoria[desc.id_categoria]) {
          descuentosPorCategoria[desc.id_categoria] = desc;
        }
      }
    }

    const productosConDesc = productos.map(prod => {
      let descuento = descuentosPorProducto[prod.id_producto] ||
                      descuentosPorCategoria[prod.id_categoria];

      let precio_final = Number(prod.precio);
      let descuento_aplicado = null;

      if (descuento) {
        descuento_aplicado = {
          id_descuento: descuento.id_descuento,
          tipo_descuento: descuento.tipo_descuento,
          valor: Number(descuento.valor),
          aplicacion: descuento.aplicacion
        };

        const precioBase = Number(prod.precio);
        const valorDesc = Number(descuento.valor);
        const tipo = (descuento.tipo_descuento || "").toLowerCase();

        if (tipo === "porcentaje") {
          precio_final = Math.round(precioBase - (precioBase * valorDesc / 100));
        } else if (["valor", "fijo"].includes(tipo)) {
          precio_final = Math.max(0, precioBase - valorDesc);
        }

        precio_final = Number(precio_final.toFixed(2));
      }

      return {
        ...prod,
        precio_final,
        descuento_aplicado
      };
    });

    res.json(productosConDesc);
  } catch (error) {
    console.error("Error listarProductos:", error);
    res.status(500).json({ error: 'Error al listar productos' });
  }
};

// ------------------------------------------------------
// LISTAR IMÁGENES DEL DIRECTORIO /public/img
// ------------------------------------------------------
exports.listarImagenes = async (req, res) => {
  try {
    const imgDir = path.join(__dirname, '../public/img');
    const files = await fs.promises.readdir(imgDir);

    const imagenes = files.filter(f =>
      /\.(png|jpg|jpeg|gif|webp)$/i.test(f)
    );

    res.json({ imagenes });
  } catch (error) {
    console.error("Error listarImagenes:", error);
    res.status(500).json({ error: 'Error al listar imágenes' });
  }
};

// ------------------------------------------------------
// OBTENER UN PRODUCTO INDIVIDUAL + DESCUENTO
// ------------------------------------------------------
exports.obtenerProducto = async (req, res) => {
  try {
    const id = req.params.id;

    const [rows] = await pool.query('SELECT * FROM producto WHERE id_producto = ?', [id]);
    if (!rows.length)
      return res.status(404).json({ error: 'Producto no encontrado' });

    const prod = rows[0];

    // Buscar descuento del producto
    const [descuentoProducto] = await pool.query(`
      SELECT d.*
      FROM descuento d
      INNER JOIN descuento_producto dp ON d.id_descuento = dp.id_descuento
      WHERE dp.id_producto = ?
        AND d.estado_descuento = 'Activo'
        AND NOW() BETWEEN d.fecha_inicio AND d.fecha_fin
      LIMIT 1
    `, [id]);

    // Si no tiene descuento de producto → buscar por categoría
    let descuento = descuentoProducto[0];
    if (!descuento) {
      const [descuentoCategoria] = await pool.query(`
        SELECT d.*
        FROM descuento d
        INNER JOIN descuento_categoria dc ON d.id_descuento = dc.id_descuento
        WHERE dc.id_categoria = ?
          AND d.estado_descuento = 'Activo'
          AND NOW() BETWEEN d.fecha_inicio AND d.fecha_fin
        LIMIT 1
      `, [prod.id_categoria]);

      descuento = descuentoCategoria[0];
    }

    let precio_final = Number(prod.precio);
    let descuento_aplicado = null;

    if (descuento) {
      descuento_aplicado = {
        id_descuento: descuento.id_descuento,
        tipo_descuento: descuento.tipo_descuento,
        valor: Number(descuento.valor),
        aplicacion: descuento.aplicacion
      };

      const precioBase = Number(prod.precio);
      const valor = Number(descuento.valor);
      const tipo = (descuento.tipo_descuento || '').toLowerCase();

      if (tipo === 'porcentaje') {
        precio_final = Math.round(precioBase - (precioBase * valor / 100));
      } else {
        precio_final = Math.max(0, precioBase - valor);
      }

      precio_final = Number(precio_final.toFixed(2));
    }

    res.json({
      ...prod,
      precio_final,
      descuento_aplicado
    });

  } catch (error) {
    console.error("Error obtenerProducto:", error);
    res.status(500).json({ error: 'Error al obtener producto' });
  }
};

// ------------------------------------------------------
// AGREGAR UN NUEVO PRODUCTO
// ------------------------------------------------------
exports.agregarProducto = async (req, res) => {
  try {
    const {
      numero_serial,
      nombre,
      descripcion,
      precio,
      stock,
      id_categoria,
      id_subcategoria,
      fecha_creacion
    } = req.body;

    // Soporta subida con multer -> req.file.filename
    const imagen = req.file?.filename || (req.body.imagen ? req.body.imagen.replace(/^\/img\/|^\/?\/?img\//, '') : null);

    await pool.query(
      `INSERT INTO producto (numero_serial, nombre, descripcion, precio, stock, id_categoria, id_subcategoria, fecha_creacion, imagen)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [numero_serial || null, nombre, descripcion, precio, stock, id_categoria, id_subcategoria || null, fecha_creacion || new Date(), imagen]
    );

    res.status(201).json({ message: 'Producto agregado' });
  } catch (error) {
    console.error("Error agregarProducto:", error);
    res.status(500).json({ error: 'Error al agregar producto' });
  }
};

// ------------------------------------------------------
// ACTUALIZAR PRODUCTO
// ------------------------------------------------------
exports.actualizarProducto = async (req, res) => {
  try {
    const id = req.params.id;
    const {
      numero_serial,
      nombre,
      descripcion,
      precio,
      stock,
      id_categoria,
      id_subcategoria,
      imagen // nombre de imagen (string)
    } = req.body;

    // 1. Obtener el producto actual para tomar la fecha_creacion e imagen actual
    const [rows] = await pool.query(
      "SELECT fecha_creacion, imagen FROM producto WHERE id_producto = ?", [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Producto no encontrado" });
    }

    const fechaCreacionActual = rows[0].fecha_creacion;
    const imagenActual = rows[0].imagen;

    // 2. Gestionar la imagen (si llega por multer o por nombre)
    let nuevaImagen = imagenActual;
    if (req.file) {
      nuevaImagen = req.file.filename;
      // borrar imagen antigua si existe y es distinta de la nueva
      try {
        if (imagenActual && imagenActual !== nuevaImagen) {
          const filePath = path.join(__dirname, '../public/img', imagenActual);
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn("No se pudo borrar imagen antigua:", err);
      }
    } else if (imagen && imagen !== imagenActual) {
      nuevaImagen = imagen.replace(/^\/img\/|^\/?\/?img\//, '');
    }

    // 3. Ejecutar UPDATE usando fechaCreacionActual para no enviarla null
    await pool.query(
      `UPDATE producto SET numero_serial=?, nombre=?, descripcion=?, precio=?, stock=?, id_categoria=?, id_subcategoria=?, fecha_creacion=?, imagen=? WHERE id_producto=?`,
      [
        numero_serial || null,
        nombre,
        descripcion,
        precio,
        stock,
        id_categoria,
        id_subcategoria || null,
        fechaCreacionActual,
        nuevaImagen,
        id
      ]
    );

    res.json({ message: "Producto actualizado correctamente" });
  } catch (error) {
    console.error("Error actualizarProducto:", error);
    res.status(500).json({ error: "Error al actualizar producto" });
  }
};

// ------------------------------------------------------
// ELIMINAR PRODUCTO Y SU IMAGEN
// ------------------------------------------------------
exports.eliminarProducto = async (req, res) => {
  try {
    const id = req.params.id;

    // Consultar imagen asociada
    const [rows] = await pool.query('SELECT imagen FROM producto WHERE id_producto = ?', [id]);
    if (rows.length && rows[0].imagen) {
      const filePath = path.join(__dirname, '../public/img', rows[0].imagen);
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (err) {
        console.warn("No se pudo borrar la imagen física:", err);
      }
    }

    await pool.query('DELETE FROM producto WHERE id_producto = ?', [id]);
    res.json({ message: 'Producto eliminado' });
  } catch (error) {
    console.error("Error eliminarProducto:", error);
    res.status(500).json({ error: 'Error al eliminar producto' });
  }
};
