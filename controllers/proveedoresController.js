// controllers/proveedoresController.js
// CRUD para proveedores / organizaciones.

const pool = require('../models/db');

/**
 * GET /api/proveedores
 * Retorna todos los proveedores.
 */
const getAll = async (req, res) => {
    try {
        const [filas] = await pool.query(
            'SELECT id, nombre, contacto, persona_cargo, creado_en FROM proveedores ORDER BY nombre ASC'
        );
        return res.json({ ok: true, data: filas });
    } catch (error) {
        console.error('Error al obtener proveedores:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al obtener proveedores' });
    }
};

/**
 * GET /api/proveedores/:id
 * Retorna un proveedor por ID.
 */
const getById = async (req, res) => {
    try {
        const [filas] = await pool.query(
            'SELECT id, nombre, contacto, persona_cargo, creado_en FROM proveedores WHERE id = ?',
            [req.params.id]
        );
        if (filas.length === 0) {
            return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
        }
        return res.json({ ok: true, data: filas[0] });
    } catch (error) {
        console.error('Error al obtener proveedor:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al obtener proveedor' });
    }
};

/**
 * POST /api/proveedores
 * Body: { nombre, contacto, persona_cargo }
 */
const create = async (req, res) => {
    const { nombre, contacto, persona_cargo } = req.body;

    if (!nombre || !contacto || !persona_cargo) {
        return res.status(400).json({
            ok: false,
            mensaje: 'Todos los campos son obligatorios (nombre, contacto, persona a cargo)',
        });
    }

    try {
        // Verificar nombre duplicado
        const [existentes] = await pool.query(
            'SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER(?) LIMIT 1',
            [nombre.trim()]
        );
        if (existentes.length > 0) {
            return res.status(409).json({
                ok: false,
                code: 'NOMBRE_DUPLICADO',
                mensaje: 'Ya existe un proveedor con ese nombre',
            });
        }

        const [resultado] = await pool.query(
            'INSERT INTO proveedores (nombre, contacto, persona_cargo) VALUES (?, ?, ?)',
            [nombre.trim(), contacto.trim(), persona_cargo.trim()]
        );

        const [nuevo] = await pool.query('SELECT * FROM proveedores WHERE id = ?', [resultado.insertId]);
        return res.status(201).json({ ok: true, data: nuevo[0] });
    } catch (error) {
        console.error('Error al crear proveedor:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al registrar proveedor' });
    }
};

/**
 * PUT /api/proveedores/:id
 * Body: { nombre, contacto, persona_cargo }
 */
const update = async (req, res) => {
    const { id } = req.params;
    const { nombre, contacto, persona_cargo } = req.body;

    if (!nombre || !contacto || !persona_cargo) {
        return res.status(400).json({ ok: false, mensaje: 'Todos los campos son obligatorios' });
    }

    try {
        const [existentes] = await pool.query('SELECT id FROM proveedores WHERE id = ?', [id]);
        if (existentes.length === 0) {
            return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
        }

        const [duplicados] = await pool.query(
            'SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER(?) AND id <> ? LIMIT 1',
            [nombre.trim(), id]
        );
        if (duplicados.length > 0) {
            return res.status(409).json({ ok: false, code: 'NOMBRE_DUPLICADO', mensaje: 'Ya existe un proveedor con ese nombre' });
        }

        await pool.query(
            'UPDATE proveedores SET nombre = ?, contacto = ?, persona_cargo = ? WHERE id = ?',
            [nombre.trim(), contacto.trim(), persona_cargo.trim(), id]
        );

        const [actualizado] = await pool.query('SELECT * FROM proveedores WHERE id = ?', [id]);
        return res.json({ ok: true, data: actualizado[0] });
    } catch (error) {
        console.error('Error al actualizar proveedor:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al actualizar proveedor' });
    }
};

/**
 * DELETE /api/proveedores/:id
 */
const remove = async (req, res) => {
    const { id } = req.params;
    try {
        const [existentes] = await pool.query('SELECT id FROM proveedores WHERE id = ?', [id]);
        if (existentes.length === 0) {
            return res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
        }
        await pool.query('DELETE FROM proveedores WHERE id = ?', [id]);
        return res.json({ ok: true, mensaje: 'Proveedor eliminado correctamente' });
    } catch (error) {
        if (error.errno === 1451) {
            return res.status(409).json({ ok: false, mensaje: 'No se puede eliminar: el proveedor tiene productos asociados' });
        }
        console.error('Error al eliminar proveedor:', error);
        return res.status(500).json({ ok: false, mensaje: 'Error al eliminar proveedor' });
    }
};

module.exports = { getAll, getById, create, update, remove };
