# PLANTILLA DE REPORTE DE ERROR (Frontend)

## Número de Bug
**BG001**

## Nombre del Tester
**José Zabaleta**

## Titulo
No se pueden actualizar los datos del usuario - Error en validación de campo correo_electronico (userController).

## Día del Reporte
**13/11/2025**

## Sistema Operativo
**Windows 11**

## Browser
**Chrome, Firefox, Edge.**

## Prioridad
**Alta** (Afectaba la funcionalidad principal de descuentos)

## Asignado a
**José Zabaleta**

---

## Descripción
Descripción detallada del bug encontrado, se recomienda describir el nombre de la historia de usuario y el criterio de aceptación que esta fallando en caso de tenerlo.

Los usuarios no podían actualizar sus datos personales (nombre, teléfono, dirección, etc.) desde su perfil. Aunque los datos se cargaban correctamente en el formulario, al intentar guardar los cambios, el sistema retornaba un error y no actualizaba ningún campo.

El problema radicaba en el **controlador de usuarios (userController.js)** en la función `actualizarUsuario`, específicamente en la validación de campos:

1. **Error en la validación del campo correo electrónico**: El controller estaba validando un campo llamado `correo_electronico` contra la base de datos, pero la consulta SQL esperaba recibir el parámetro como `correo`, causando un desajuste entre lo que enviaba el frontend y lo que el backend procesaba.

2. **Campo fantasma en validación**: El sistema estaba intentando validar un campo `email_verificado` que no existía en la tabla `usuario` de la base de datos, causando que la consulta SQL fallara silenciosamente.

3. **Falta de manejo de errores**: Los errores no se mostraban correctamente en el frontend, solo apareció un mensaje genérico sin indicar cuál era el campo problemático.

---

## Pasos para la reproducción

### Paso 1
Ingresar a la página web de DAZZART "http://67.202.48.5/" y hacer clic en Iniciar Sesión.

### Paso 2
Autenticarse como Cliente con las siguientes credenciales:
- **Usuario**: jose_test
- **Contraseña**: Test1234

### Paso 3
Ir a la sección "Mi Perfil" o "Mis Datos" desde el menú de usuario.

### Paso 4
Hacer clic en el botón "Editar Perfil" o "Actualizar Datos".

### Paso 5
Modificar los siguientes campos:
- **Teléfono**: Cambiar de "3001234567" a "3109876543"
- **Dirección**: Cambiar de "Calle 1 # 2" a "Carrera 5 # 10"
- **Nombre**: Cambiar de "José" a "José David"

### Paso 6
Hacer clic en el botón "Guardar" o "Actualizar".

### Paso 7
Esperar respuesta del servidor.

### Datos de prueba usados
| Campo | Valor Original | Nuevo Valor |
|-------|-----------------|------------|
| Nombre | José | José David |
| Teléfono | 3001234567 | 3109876543 |
| Dirección | Calle 1 # 2 | Carrera 5 # 10 |
| Correo | jose_test@gmail.com | (Sin cambios) |

---

## Resultado Esperado
Aquí se escribe lo que debería pasar según la funcionalidad descrita en la historia de usuario y criterios de aceptación.
## Resultado Esperado
Aquí se escribe lo que debería pasar según la funcionalidad descrita en la historia de usuario y criterios de aceptación.

Al hacer clic en "Guardar" o "Actualizar":
- ✓ El sistema debe validar que todos los campos sean válidos
- ✓ Debe verificarse que el correo electrónico sea único (si se modifica)
- ✓ Debe verificarse que el nombre de usuario sea único (si se modifica)
- ✓ Los datos deben actualizarse en la base de datos
- ✓ Debe mostrarse un mensaje de éxito: "Usuario actualizado correctamente."
- ✓ El perfil debe reflejar inmediatamente los cambios realizados
- ✓ Si no se cambió la contraseña, esta debe mantenerse igual
- ✓ Si se cambió la contraseña, debe encriptarse correctamente

## Resultado Actual
Aquí se escribe lo que esta ocurriendo realmente en el sistema.

Los descuentos no aparecían en la página de inicio (carrousel vacío de descuentos).

Los descuentos no aparecían en el detalle del producto.

Los descuentos no aparecían en el carrito ni en el resumen de pedidos.

## Resultado Actual
Aquí se escribe lo que esta ocurriendo realmente en el sistema.

Al intentar guardar los cambios:
- ❌ El sistema retornaba error: "Error interno del servidor al actualizar el usuario."
- ❌ Los datos no se guardaban en la base de datos
- ❌ El formulario no mostraba mensaje de error específico
- ❌ La validación fallaba silenciosamente
- ❌ El usuario no sabía cuál era el campo problemático

**Causa identificada**: El controlador `userController.js` en la función `actualizarUsuario` estaba validando un campo `email_verificado` que no existía en la tabla `usuario`, causando que la consulta SQL SELECT retornara undefined y fallara la validación de duplicados.an `descuento` y otros `descuento_aplicado`.

```javascript
// ❌ Inconsistencia
SELECT ... AS descuento_aplicado
SELECT ... AS descuento
```

## Causas Raíz Identificadas

### 1. Campo Fantasma en Validación
**Archivo afectado**: `backend/src/controllers/usercontroller.js` (línea ~160)

El controller intentaba validar un campo `email_verificado` que no existía en la tabla `usuario`:

```javascript
// ❌ INCORRECTO - Campo que no existe en BD
const [usuarioCorreo] = await db.query(
  "SELECT email_verificado FROM usuario WHERE correo_electronico = ? AND id_usuario != ?",
  [correo, id]
);
```

**Tabla usuario** en la BD solo contiene estos campos:
```sql
id_usuario, nombre, nombre_usuario, correo_electronico, telefono, 
contrasena, cedula, direccion, estado, id_rol
```

No existe el campo `email_verificado`.

### 2. Desajuste Entre Frontend y Backend
**Archivo afectado**: `backend/src/controllers/usercontroller.js` (línea ~138)

El frontend enviaba `correo_electronico` pero el controller esperaba `correo`:

```javascript
// ❌ INCORRECTO - Espera "correo" pero BD tiene "correo_electronico"
const { correo } = req.body;

// Luego usa:
"SELECT ... WHERE correo_electronico = ?",
[correo, id]  // Aquí usa la variable correcta pero el nombre confunde
```

### 3. Falta de Validación Clara de Duplicados
## Solución Implementada

### 1. Corregir Campo en Validación de Correo
Se eliminó la referencia al campo inexistente `email_verificado` y se validó correctamente:

```javascript
// ✓ CORRECTO - Validar solo el campo que existe
const [usuarioCorreo] = await db.query(
  "SELECT id_usuario FROM usuario WHERE correo_electronico = ? AND id_usuario != ?",
  [correo, id]
);
```

### 2. Estandarizar Nombres de Variables
Se aseguró que el nombre de variable coincidiera con el campo de la BD:

```javascript
// ✓ CORRECTO - Variable "correo" representa "correo_electronico"
const { correo } = req.body;
// Se usa en la consulta como:
"... WHERE correo_electronico = ?", [correo]
```

### 3. Agregar Validación Explícita
Se mejoró el manejo de errores para ser más descriptivo:

```javascript
if (usuarioCorreo.length > 0) {
  return res.status(400).json({ 
## Archivos Modificados

| Archivo | Cambios |
|---------|---------|
| `backend/src/controllers/usercontroller.js` | Remover validación de campo inexistente `email_verificado` |
| `backend/src/controllers/usercontroller.js` | Corregir consulta SELECT para validar duplicados |
| `backend/src/controllers/usercontroller.js` | Mejorar mensajes de error |
| `frontend/src/components/cliente/ModalProducto.jsx` | Ajustar lectura de prop descuento |

---

## Estado del Bug

| Aspecto | Detalle |
|--------|---------|
| **Estado** | ✅ RESUELTO |
| **Fecha de Resolución** | 13/11/2025 |
## Verificación Final

- ✅ Los datos del usuario se actualizan correctamente
- ✅ El teléfono se guarda en la base de datos
- ✅ La dirección se guarda en la base de datos
- ✅ El nombre se actualiza sin problemas
- ✅ Las validaciones de duplicados funcionan correctamente
- ✅ El sistema valida que el correo no esté duplicado
## Notas Adicionales

Se recomienda:
1. Implementar validación de campos en frontend antes de enviar
2. Agregar logs de auditoría para cambios de datos de usuario
3. Verificar que todos los campos referenciados en queries existan en la BD
4. Implementar unit tests para funciones de actualización
5. Documentar los campos exactos de cada tabla en el proyecto
- ✅ Frontend lee correctamente la estructura de datos

---

## Notas Adicionales

Se recomienda:
1. Implementar unit tests para validación de descuentos
2. Agregar logs para seguimiento de descuentos aplicados
3. Crear endpoint de auditoría para descuentos
4. Documentar el manejo de zona horaria en el proyecto
