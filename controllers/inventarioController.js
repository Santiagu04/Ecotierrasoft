// controllers/inventarioController.js
// Lógica CRUD para la tabla productos_insumos — EcoTierra.

const pool = require('../models/db');

/**
 * Calcula el precio tienda a partir del precio proveedor:
 * precioProveedor / 0.7, luego redondeado al múltiplo de 100 hacia arriba.
 */
function calcPrecioTienda(precioProveedor) {
    const raw = Number(precioProveedor) / 0.7;
    return Math.ceil(raw / 100) * 100;
}

/**
 * GET /api/inventario
 * Retorna todos los productos con datos del proveedor.
 */
const getAll = async (req, res) => {
    try {
        const [filas] = await pool.query(
            `SELECT p.id, p.nombre, p.categoria, p.proveedor_id,
                    pv.nombre AS proveedor_nombre,
                    p.fecha_ingreso, p.fecha_vencimiento,
                    p.cantidad, p.precio_proveedor, p.precio_tienda,
                    p.stock_minimo, p.notas, p.ultima_actualizacion
             FROM productos_insumos p
             LEFT JOIN proveedores pv ON p.proveedor_id = pv.id
             ORDER BY p.nombre ASC`
        );
        return res.json({ ok: true, data: filas });
    } catch (error) {
        console.error('Error al obtener inventario:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al obtener inventario' });
    }
};

/**
 * POST /api/inventario
 * Body: { nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad, precio_proveedor }
 * Solo administradores.
 */
const create = async (req, res) => {
    const { nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad, precio_proveedor, notas } = req.body;

    // Validar campos obligatorios
    if (!nombre || !categoria || !proveedor_id || !fecha_ingreso || cantidad === undefined || precio_proveedor === undefined) {
        return res.status(400).json({
            ok: false,
            mensaje: 'Por favor completa todos los campos requeridos',
        });
    }

    // Validar categoria
    if (categoria !== 'Producto' && categoria !== 'Servicio') {
        return res.status(400).json({ ok: false, mensaje: 'El tipo debe ser Producto o Servicio' });
    }

    const precioTienda = calcPrecioTienda(precio_proveedor);

    try {
        // Verificar nombre duplicado
        const [existentes] = await pool.query(
            'SELECT id FROM productos_insumos WHERE LOWER(nombre) = LOWER(?) LIMIT 1',
            [nombre.trim()]
        );

        if (existentes.length > 0) {
            return res.status(409).json({
                ok: false,
                code: 'NOMBRE_DUPLICADO',
                mensaje: 'Ya existe un producto con ese nombre',
            });
        }

        const [resultado] = await pool.query(
            `INSERT INTO productos_insumos
             (nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad, precio_proveedor, precio_tienda, stock_minimo, notas, creado_por)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 5, ?, ?)`,
            [
                nombre.trim(),
                categoria,
                Number(proveedor_id),
                fecha_ingreso,
                fecha_vencimiento || null,
                Math.floor(Number(cantidad)),
                Number(precio_proveedor),
                precioTienda,
                notas || null,
                req.session.usuarioId,
            ]
        );

        const [nuevo] = await pool.query(
            `SELECT p.*, pv.nombre AS proveedor_nombre
             FROM productos_insumos p
             LEFT JOIN proveedores pv ON p.proveedor_id = pv.id
             WHERE p.id = ?`,
            [resultado.insertId]
        );

        return res.status(201).json({ ok: true, data: nuevo[0] });
    } catch (error) {
        console.error('Error al crear producto:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al registrar producto' });
    }
};

/**
 * PUT /api/inventario/:id
 * Admin: todos los campos. Auxiliar: solo cantidad.
 */
const update = async (req, res) => {
    const { id } = req.params;
    const esAuxiliar = req.session.usuarioRol === 'auxiliar';

    if (esAuxiliar) {
        const { cantidad } = req.body;
        if (cantidad === undefined) {
            return res.status(400).json({ ok: false, mensaje: 'Por favor ingresa la cantidad' });
        }

        try {
            const [existentes] = await pool.query('SELECT id FROM productos_insumos WHERE id = ?', [id]);
            if (existentes.length === 0) {
                return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
            }

            await pool.query('UPDATE productos_insumos SET cantidad = ? WHERE id = ?', [Math.floor(Number(cantidad)), id]);

            const [actualizado] = await pool.query(
                `SELECT p.*, pv.nombre AS proveedor_nombre
                 FROM productos_insumos p
                 LEFT JOIN proveedores pv ON p.proveedor_id = pv.id
                 WHERE p.id = ?`, [id]
            );
            return res.json({ ok: true, data: actualizado[0] });
        } catch (error) {
            console.error('Error al actualizar producto:', error);
            return res.status(500).json({ ok: false, mensaje: 'Error al actualizar producto' });
        }
    }

    // Admin: edición completa
    const { nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad, precio_proveedor, notas } = req.body;

    if (!nombre || !categoria || !proveedor_id || !fecha_ingreso || cantidad === undefined || precio_proveedor === undefined) {
        return res.status(400).json({ ok: false, mensaje: 'Por favor completa todos los campos requeridos' });
    }

    const precioTienda = calcPrecioTienda(precio_proveedor);

    try {
        const [existentes] = await pool.query('SELECT id FROM productos_insumos WHERE id = ?', [id]);
        if (existentes.length === 0) {
            return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
        }

        // Verificar nombre duplicado excluyendo el actual
        const [duplicados] = await pool.query(
            'SELECT id FROM productos_insumos WHERE LOWER(nombre) = LOWER(?) AND id <> ? LIMIT 1',
            [nombre.trim(), id]
        );
        if (duplicados.length > 0) {
            return res.status(409).json({
                ok: false, code: 'NOMBRE_DUPLICADO',
                mensaje: 'Ya existe un producto con ese nombre',
            });
        }

        await pool.query(
            `UPDATE productos_insumos
             SET nombre = ?, categoria = ?, proveedor_id = ?, fecha_ingreso = ?, fecha_vencimiento = ?,
                 cantidad = ?, precio_proveedor = ?, precio_tienda = ?, stock_minimo = 5, notas = ?
             WHERE id = ?`,
            [
                nombre.trim(), categoria, Number(proveedor_id), fecha_ingreso,
                fecha_vencimiento || null, Math.floor(Number(cantidad)),
                Number(precio_proveedor), precioTienda, notas || null, id,
            ]
        );

        const [actualizado] = await pool.query(
            `SELECT p.*, pv.nombre AS proveedor_nombre
             FROM productos_insumos p
             LEFT JOIN proveedores pv ON p.proveedor_id = pv.id
             WHERE p.id = ?`, [id]
        );
        return res.json({ ok: true, data: actualizado[0] });
    } catch (error) {
        console.error('Error al actualizar producto:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al actualizar producto' });
    }
};

/**
 * DELETE /api/inventario/:id
 */
const remove = async (req, res) => {
    const { id } = req.params;
    try {
        const [existentes] = await pool.query('SELECT id FROM productos_insumos WHERE id = ?', [id]);
        if (existentes.length === 0) {
            return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
        }
        await pool.query('DELETE FROM productos_insumos WHERE id = ?', [id]);
        return res.json({ ok: true, mensaje: 'Producto eliminado correctamente' });
    } catch (error) {
        console.error('Error al eliminar producto:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al eliminar producto' });
    }
};

module.exports = { getAll, create, update, remove };
