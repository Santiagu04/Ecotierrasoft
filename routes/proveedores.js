// routes/proveedores.js
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/proveedoresController');

const requireAuth = (req, res, next) => {
    if (!req.session || !req.session.usuarioId) {
        return res.status(401).json({ ok: false, mensaje: 'Debes iniciar sesión' });
    }
    next();
};

const requireAdmin = (req, res, next) => {
    if (req.session.usuarioRol !== 'administrador') {
        return res.status(403).json({ ok: false, mensaje: 'No tienes permisos' });
    }
    next();
};

router.get('/',    requireAuth, ctrl.getAll);
router.get('/:id', requireAuth, ctrl.getById);
router.post('/',   requireAuth, requireAdmin, ctrl.create);
router.put('/:id', requireAuth, requireAdmin, ctrl.update);
router.delete('/:id', requireAuth, requireAdmin, ctrl.remove);

module.exports = router;
