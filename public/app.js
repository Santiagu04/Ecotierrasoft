/**
 * app.js — EcoTierra
 * Lógica frontend del panel Administrador.
 */

const API = '/api';

// ─── Estado global ───────────────────────────────────────────
let productosGlobal = [];
let proveedoresGlobal = [];
let mySessionUser = null;
let sortActual = 'default';

// ─── Utilidades ──────────────────────────────────────────────

function showToast(msg, tipo = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `toast toast-${tipo} show`;
    setTimeout(() => t.classList.remove('show'), 3200);
}

function formatPrecio(v) {
    return '$' + Number(v).toLocaleString('es-CO');
}

function formatFecha(f) {
    if (!f) return '<span style="color:var(--text-muted)">—</span>';
    // MySQL puede devolver "2026-04-01T00:00:00.000Z" o "2026-04-01"
    const dateStr = String(f).split('T')[0]; // tomar solo YYYY-MM-DD
    const [y, m, d] = dateStr.split('-').map(Number);
    const fecha = new Date(y, m - 1, d);
    return fecha.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Calcula el precio tienda: precioProveedor / 0.7, redondeado al múltiplo de 100 arriba.
 */
function calcPrecioTienda(precioProveedor) {
    const raw = Number(precioProveedor) / 0.7;
    return Math.ceil(raw / 100) * 100;
}

/**
 * Color de fila según stock.
 * - cantidad = 0 → rojo
 * - cantidad <= 5 → amarillo/naranja
 * - cantidad > 5 → normal
 */
function applyRowColor(tr, cantidad) {
    const qty = Number(cantidad);
    tr.classList.remove('row-ok', 'row-low-stock', 'row-critical');
    if (qty === 0) tr.classList.add('row-critical');
    else if (qty <= 5) tr.classList.add('row-low-stock');
    else tr.classList.add('row-ok');
}

function updateFooter(lista) {
    const total = lista.length;
    const alerta = lista.filter(p => Number(p.cantidad) <= 5).length;
    document.getElementById('totalProductos').textContent = `Total productos: ${total}`;
    document.getElementById('enAlerta').textContent = `En alerta: ${alerta}`;
}

function checkLowStock() {
    if (sessionStorage.getItem('stockAlertShown')) return;
    const lowStock = productosGlobal.filter(p => Number(p.cantidad) <= 5);
    if (lowStock.length > 0) {
        document.getElementById('lowStockList').innerHTML = lowStock.map(p => `
            <div class="low-stock-item">
                <span>${escapeHtml(p.nombre)}</span>
                <span style="font-weight:600;">${p.cantidad} uds.</span>
            </div>
        `).join('');
        abrirModal('modalStockAlert');
        sessionStorage.setItem('stockAlertShown', 'true');
    }
}

// ─── Proveedores ──────────────────────────────────────────────

async function loadProveedores() {
    try {
        const res = await fetch(`${API}/proveedores`);
        const data = await res.json();
        if (data.ok) proveedoresGlobal = data.data;
    } catch (_) { }
    populateProveedorSelects();
}

function populateProveedorSelects() {
    const selects = [document.getElementById('proveedor_id'), document.getElementById('editProveedor')];
    selects.forEach(sel => {
        if (!sel) return;
        const currentVal = sel.value;
        sel.innerHTML = '<option value="">Selecciona proveedor</option>' +
            proveedoresGlobal.map(p => `<option value="${p.id}">${escapeHtml(p.nombre)}</option>`).join('');
        if (currentVal) sel.value = currentVal;
    });
}

// Modal nuevo proveedor
document.getElementById('btnNuevoProveedor')?.addEventListener('click', () => {
    document.getElementById('formProveedor').reset();
    hideFormAlert('modalProveedorAlert');
    abrirModal('modalProveedor');
});

document.getElementById('btnCerrarModalProveedor')?.addEventListener('click', () => cerrarModal('modalProveedor'));
document.getElementById('modalProveedor')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalProveedor') cerrarModal('modalProveedor');
});

document.getElementById('formProveedor')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = document.getElementById('provNombre').value.trim();
    const contacto = document.getElementById('provContacto').value.trim();
    const persona_cargo = document.getElementById('provPersona').value.trim();

    if (!nombre || !contacto || !persona_cargo) {
        showFormAlert('modalProveedorAlert', 'Completa todos los campos', 'error');
        return;
    }

    const btn = e.submitter;
    btn.disabled = true;
    btn.textContent = 'Guardando…';

    try {
        const res = await fetch(`${API}/proveedores`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre, contacto, persona_cargo }),
        });
        const data = await res.json();

        if (!data.ok) {
            showFormAlert('modalProveedorAlert', data.mensaje || 'Error al guardar', 'error');
            return;
        }

        showToast('Proveedor registrado');
        await loadProveedores();
        // Auto-seleccionar el nuevo proveedor
        document.getElementById('proveedor_id').value = data.data.id;
        cerrarModal('modalProveedor');
    } catch (_) {
        showFormAlert('modalProveedorAlert', 'Error de conexión', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar proveedor';
    }
});

// Modal detalle / editar proveedor
document.getElementById('btnCerrarDetalleProveedor')?.addEventListener('click', () => cerrarModal('modalDetalleProveedor'));
document.getElementById('modalDetalleProveedor')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalDetalleProveedor') cerrarModal('modalDetalleProveedor');
});

async function mostrarDetalleProveedor(id) {
    try {
        const res = await fetch(`${API}/proveedores/${id}`);
        const data = await res.json();
        if (!data.ok) return;
        const p = data.data;
        document.getElementById('detalleProvTitulo').textContent = p.nombre;
        document.getElementById('detProvNombre').textContent = p.nombre;
        document.getElementById('detProvContacto').textContent = p.contacto;
        document.getElementById('detProvPersona').textContent = p.persona_cargo;
        
        // Reset state to view mode
        document.getElementById('vistaDetalleProveedor').style.display = 'flex';
        document.getElementById('formEditarProveedor').style.display = 'none';
        
        // Populate edit form
        document.getElementById('editProvId').value = p.id;
        document.getElementById('editProvNombre').value = p.nombre;
        document.getElementById('editProvContacto').value = p.contacto;
        document.getElementById('editProvPersona').value = p.persona_cargo;

        abrirModal('modalDetalleProveedor');
    } catch (_) { showToast('Error al cargar proveedor', 'error'); }
}

// Logic for Provider Edit
document.getElementById('btnHabilitarEdicionProv')?.addEventListener('click', () => {
    document.getElementById('vistaDetalleProveedor').style.display = 'none';
    document.getElementById('formEditarProveedor').style.display = 'block';
    hideFormAlert('modalEditarProveedorAlert');
});

document.getElementById('btnCancelarEdicionProv')?.addEventListener('click', () => {
    document.getElementById('formEditarProveedor').style.display = 'none';
    document.getElementById('vistaDetalleProveedor').style.display = 'flex';
});

document.getElementById('formEditarProveedor')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editProvId').value;
    const nombre = document.getElementById('editProvNombre').value.trim();
    const contacto = document.getElementById('editProvContacto').value.trim();
    const persona_cargo = document.getElementById('editProvPersona').value.trim();

    if (!nombre || !contacto || !persona_cargo) {
        showFormAlert('modalEditarProveedorAlert', 'Completa todos los campos principales', 'error');
        return;
    }

    const btn = e.submitter;
    btn.disabled = true;
    btn.textContent = 'Guardando…';

    try {
        const res = await fetch(`${API}/proveedores/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre, contacto, persona_cargo }),
        });
        const data = await res.json();

        if (!data.ok) {
            showFormAlert('modalEditarProveedorAlert', data.mensaje || 'Error al guardar', 'error');
            return;
        }

        showToast('Proveedor actualizado');
        await loadProveedores();
        mostrarDetalleProveedor(id); // Reload the modal view mode
        
        // Refresh inventory if the updated provider is referenced
        await loadInventario();
    } catch (_) {
        showFormAlert('modalEditarProveedorAlert', 'Error de conexión', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar cambios';
    }
});

// ─── Tabla de inventario ─────────────────────────────────────

function renderTabla(lista) {
    const tbody = document.getElementById('tbodyInventario');

    if (!lista.length) {
        tbody.innerHTML = `
      <tr><td colspan="9">
        <div class="empty-state">
          <span class="material-symbols-outlined" style="font-size: 2.5rem; color: var(--text-muted)">inbox_customize</span>
          <p>No hay productos en el inventario.</p>
        </div>
      </td></tr>`;
        updateFooter([]);
        return;
    }

    tbody.innerHTML = lista.map(p => {
        const provLink = p.proveedor_nombre
            ? `<a href="#" class="prov-link" data-prov-id="${p.proveedor_id}" style="color: var(--verde-dark); text-decoration: underline; cursor: pointer;">${escapeHtml(p.proveedor_nombre)}</a>`
            : '<span style="color:var(--text-muted)">—</span>';

        const btnNotaStr = p.notas 
            ? `<button class="btn-action btn-nota" data-id="${p.id}" data-nota="${escapeHtml(p.notas)}" title="Ver nota" style="border-color: var(--verde-dark); color: var(--verde-dark);"><span class="material-symbols-outlined" style="font-size: 1rem; vertical-align: middle;">chat</span></button>`
            : `<button class="btn-action btn-nota" data-id="${p.id}" data-nota="" title="Sin nota" disabled style="opacity: 0.4; border-color: var(--border-light); cursor: not-allowed;"><span class="material-symbols-outlined" style="font-size: 1rem; vertical-align: middle;">chat</span></button>`;

        return `
    <tr data-id="${p.id}">
      <td>${escapeHtml(p.nombre)}</td>
      <td><span class="ubicacion-badge ${p.categoria === 'Servicio' ? 'secondary' : ''}">${escapeHtml(p.categoria)}</span></td>
      <td>${provLink}</td>
      <td style="font-weight:600;">${p.cantidad}</td>
      <td>${formatPrecio(p.precio_proveedor)}</td>
      <td style="font-weight:600; color: var(--verde-dark);">${formatPrecio(p.precio_tienda)}</td>
      <td>${formatFecha(p.fecha_ingreso)}</td>
      <td>${formatFecha(p.fecha_vencimiento)}</td>
      <td style="white-space: nowrap;">
        ${btnNotaStr}
        <button class="btn-action btn-edit" data-id="${p.id}" title="Editar">Editar</button>
        <button class="btn-action btn-delete" data-id="${p.id}" title="Eliminar">Eliminar</button>
      </td>
    </tr>`;
    }).join('');

    // Colores de fila
    lista.forEach(p => {
        const tr = tbody.querySelector(`tr[data-id="${p.id}"]`);
        if (tr) applyRowColor(tr, p.cantidad);
    });

    updateFooter(lista);

    // Listeners
    tbody.querySelectorAll('.btn-edit').forEach(btn =>
        btn.addEventListener('click', () => abrirModalEdicion(Number(btn.dataset.id)))
    );
    tbody.querySelectorAll('.btn-delete').forEach(btn =>
        btn.addEventListener('click', () => abrirModalEliminar(Number(btn.dataset.id)))
    );
    tbody.querySelectorAll('.prov-link').forEach(link =>
        link.addEventListener('click', (e) => { e.preventDefault(); mostrarDetalleProveedor(Number(link.dataset.provId)); })
    );
    tbody.querySelectorAll('.btn-nota').forEach(btn =>
        btn.addEventListener('click', () => {
            const nota = btn.dataset.nota;
            if (nota) {
                document.getElementById('detalleNotaContenido').textContent = nota;
                abrirModal('modalNota');
            }
        })
    );
}

// ─── Carga de inventario ─────────────────────────────────────

async function loadInventario() {
    try {
        const res = await fetch(`${API}/inventario`);
        const data = await res.json();
        if (!data.ok) throw new Error();
        productosGlobal = data.data;
        const q = document.getElementById('buscador').value.trim().toLowerCase();
        if (q) filtrarTabla(q);
        else renderTabla(ordenarProductos(productosGlobal));
    } catch (_) {
        showToast('No se pudo cargar el inventario', 'error');
    }
}

function ordenarProductos(lista) {
    const copia = [...lista];
    switch (sortActual) {
        case 'nombre_asc':
            return copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        case 'tipo':
            return copia.sort((a, b) => a.categoria.localeCompare(b.categoria, 'es'));
        case 'proveedor':
            return copia.sort((a, b) => (a.proveedor_nombre || '').localeCompare(b.proveedor_nombre || '', 'es'));
        case 'stock_alerta':
            return copia.sort((a, b) => Number(a.cantidad) - Number(b.cantidad));
        default:
            return copia;
    }
}

function filtrarTabla(q) {
    let filtrados = productosGlobal.filter(p =>
        p.nombre.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q) ||
        (p.proveedor_nombre || '').toLowerCase().includes(q)
    );
    renderTabla(ordenarProductos(filtrados));
}

// ─── Sesión de usuario ───────────────────────────────────────

async function initSession() {
    try {
        const res = await fetch(`${API}/auth/me`);
        const data = await res.json();
        if (!data.ok) { window.location.href = '/'; return; }
        if (data.usuario.rol !== 'administrador') {
            window.location.href = '/auxiliar.html'; return;
        }
        mySessionUser = data.usuario;
        document.getElementById('sidebarNombre').textContent = data.usuario.nombre;
    } catch (_) { window.location.href = '/'; }
}

// ─── Pestañas ────────────────────────────────────────────────

function setupTabs() {
    const tabAgregar = document.getElementById('tabAgregar');
    const tabVer = document.getElementById('tabVer');
    const paneAdd = document.getElementById('paneAgregar');
    const paneVer = document.getElementById('paneVer');

    function activarTab(tab) {
        [tabAgregar, tabVer].forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
        [paneAdd, paneVer].forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        if (tab === tabAgregar) { paneAdd.classList.add('active'); }
        else { paneVer.classList.add('active'); loadInventario(); }
    }

    tabAgregar.addEventListener('click', () => activarTab(tabAgregar));
    tabVer.addEventListener('click', () => activarTab(tabVer));
    document.getElementById('btnCancelarForm').addEventListener('click', () => activarTab(tabVer));
}

// ─── Formulario de alta ──────────────────────────────────────

function resetFormAlta() {
    const form = document.getElementById('productForm');
    form.reset();
    document.getElementById('productoId').value = '';
    document.getElementById('precio_tienda_preview').value = '$0';
    document.getElementById('vencimientoGroup').style.display = 'none';
    if(document.getElementById('notas')) document.getElementById('notas').value = '';
    hideFormAlert('formAlert');
    form.querySelectorAll('input, select').forEach(el => el.classList.remove('error'));
}

function showFormAlert(id, msg, tipo = 'error') {
    const el = document.getElementById(id);
    el.textContent = msg;
    el.className = `form-alert ${tipo} visible`;
}

function hideFormAlert(id) {
    const el = document.getElementById(id);
    el.textContent = '';
    el.className = 'form-alert';
}

// Precio tienda preview (formulario alta)
document.getElementById('precio_proveedor')?.addEventListener('input', function () {
    const val = Number(this.value) || 0;
    document.getElementById('precio_tienda_preview').value = val > 0 ? formatPrecio(calcPrecioTienda(val)) : '$0';
});

// Toggle fecha vencimiento (alta)
document.getElementById('tieneVencimiento')?.addEventListener('change', function () {
    document.getElementById('vencimientoGroup').style.display = this.checked ? 'block' : 'none';
    if (!this.checked) document.getElementById('fecha_vencimiento').value = '';
});

// Toggle fecha vencimiento (edición)
document.getElementById('editTieneVencimiento')?.addEventListener('change', function () {
    document.getElementById('editVencimientoGroup').style.display = this.checked ? 'block' : 'none';
    if (!this.checked) document.getElementById('editFechaVencimiento').value = '';
});

// Precio tienda preview (edición)
document.getElementById('editPrecioProveedor')?.addEventListener('input', function () {
    const val = Number(this.value) || 0;
    document.getElementById('editPrecioTiendaPreview').value = val > 0 ? formatPrecio(calcPrecioTienda(val)) : '$0';
});

// Fecha de ingreso default: hoy
function setDefaultFechaIngreso() {
    const el = document.getElementById('fecha_ingreso');
    if (el && !el.value) {
        const hoy = new Date().toISOString().split('T')[0];
        el.value = hoy;
    }
}

// Submit alta
document.getElementById('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFormAlert('formAlert');

    const nombre = document.getElementById('nombre').value.trim();
    const categoria = document.getElementById('categoria').value;
    const proveedor_id = document.getElementById('proveedor_id').value;
    const fecha_ingreso = document.getElementById('fecha_ingreso').value;
    const cantidad = document.getElementById('cantidad').value;
    const precio_proveedor = document.getElementById('precio_proveedor').value;
    const tieneVenc = document.getElementById('tieneVencimiento').checked;
    const fecha_vencimiento = tieneVenc ? document.getElementById('fecha_vencimiento').value : null;
    const notas = document.getElementById('notas') ? document.getElementById('notas').value.trim() : '';

    if (!nombre || !categoria || !proveedor_id || !fecha_ingreso || !cantidad || !precio_proveedor) {
        showFormAlert('formAlert', 'Por favor completa todos los campos requeridos');
        return;
    }

    if (tieneVenc && !fecha_vencimiento) {
        showFormAlert('formAlert', 'Selecciona la fecha de vencimiento o desmarca la casilla');
        return;
    }

    const btn = document.getElementById('btnGuardar');
    btn.disabled = true;
    btn.textContent = 'Guardando…';

    try {
        const res = await fetch(`${API}/inventario`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad: Math.floor(Number(cantidad)), precio_proveedor: Number(precio_proveedor), notas }),
        });
        const data = await res.json();

        if (!data.ok) {
            if (data.code === 'NOMBRE_DUPLICADO') showFormAlert('formAlert', 'Ya existe un producto con ese nombre');
            else showFormAlert('formAlert', data.mensaje || 'Error al guardar');
            return;
        }

        showFormAlert('formAlert', 'Producto registrado exitosamente', 'success');
        await loadInventario();
        resetFormAlta();
        setTimeout(() => document.getElementById('tabVer').click(), 1200);
        showToast('Producto registrado exitosamente');
    } catch (_) {
        showFormAlert('formAlert', 'Error de conexión. Intenta de nuevo.');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Guardar producto';
    }
});

// ─── Modal de edición ────────────────────────────────────────

function abrirModalEdicion(id) {
    const p = productosGlobal.find(item => item.id === id);
    if (!p) return;

    document.getElementById('editId').value = p.id;
    document.getElementById('editNombre').value = p.nombre;
    document.getElementById('editCategoria').value = p.categoria;
    document.getElementById('editProveedor').value = p.proveedor_id || '';
    document.getElementById('editFechaIngreso').value = p.fecha_ingreso ? p.fecha_ingreso.split('T')[0] : '';
    document.getElementById('editCantidad').value = p.cantidad;
    document.getElementById('editPrecioProveedor').value = p.precio_proveedor;
    document.getElementById('editPrecioTiendaPreview').value = formatPrecio(p.precio_tienda);
    if(document.getElementById('editNotas')) document.getElementById('editNotas').value = p.notas || '';

    const tieneVenc = !!p.fecha_vencimiento;
    document.getElementById('editTieneVencimiento').checked = tieneVenc;
    document.getElementById('editVencimientoGroup').style.display = tieneVenc ? 'block' : 'none';
    document.getElementById('editFechaVencimiento').value = tieneVenc ? p.fecha_vencimiento.split('T')[0] : '';

    hideFormAlert('modalAlert');
    abrirModal('modalEdicion');
}

document.getElementById('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFormAlert('modalAlert');

    const id = document.getElementById('editId').value;
    const nombre = document.getElementById('editNombre').value.trim();
    const categoria = document.getElementById('editCategoria').value;
    const proveedor_id = document.getElementById('editProveedor').value;
    const fecha_ingreso = document.getElementById('editFechaIngreso').value;
    const cantidad = document.getElementById('editCantidad').value;
    const precio_proveedor = document.getElementById('editPrecioProveedor').value;
    const tieneVenc = document.getElementById('editTieneVencimiento').checked;
    const fecha_vencimiento = tieneVenc ? document.getElementById('editFechaVencimiento').value : null;
    const notas = document.getElementById('editNotas') ? document.getElementById('editNotas').value.trim() : '';

    if (!nombre || !categoria || !proveedor_id || !fecha_ingreso || !cantidad || !precio_proveedor) {
        showFormAlert('modalAlert', 'Completa todos los campos requeridos');
        return;
    }

    const btn = e.submitter;
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }

    try {
        const res = await fetch(`${API}/inventario/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad: Math.floor(Number(cantidad)), precio_proveedor: Number(precio_proveedor), notas }),
        });
        const data = await res.json();

        if (!data.ok) {
            if (data.code === 'NOMBRE_DUPLICADO') showFormAlert('modalAlert', 'Ya existe un producto con ese nombre');
            else showFormAlert('modalAlert', data.mensaje || 'Error al actualizar');
            return;
        }

        cerrarModal('modalEdicion');
        await loadInventario();
        showToast('Producto actualizado correctamente');
    } catch (_) {
        showFormAlert('modalAlert', 'Error de conexión.');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Guardar cambios'; }
    }
});

// ─── Modal de eliminación ────────────────────────────────────

let productoAEliminar = null;

function abrirModalEliminar(id) {
    const p = productosGlobal.find(item => item.id === id);
    productoAEliminar = id;
    document.getElementById('confirmMsg').textContent =
        `¿Estás seguro de que deseas eliminar "${p ? p.nombre : 'este producto'}"? Esta acción no se puede deshacer.`;
    abrirModal('modalEliminar');
}

document.getElementById('btnConfirmarEliminar').addEventListener('click', async () => {
    if (!productoAEliminar) return;
    const btn = document.getElementById('btnConfirmarEliminar');
    btn.disabled = true; btn.textContent = 'Eliminando…';
    try {
        const res = await fetch(`${API}/inventario/${productoAEliminar}`, { method: 'DELETE' });
        const data = await res.json();
        if (!data.ok) { showToast(data.mensaje || 'Error al eliminar', 'error'); return; }
        cerrarModal('modalEliminar');
        productoAEliminar = null;
        await loadInventario();
        showToast('Producto eliminado correctamente');
    } catch (_) { showToast('Error de conexión', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Sí, eliminar'; }
});

// ─── Control de modales ──────────────────────────────────────

function abrirModal(id) {
    document.getElementById(id).classList.add('open');
    document.body.style.overflow = 'hidden';
}

function cerrarModal(id) {
    document.getElementById(id).classList.remove('open');
    document.body.style.overflow = '';
}

document.getElementById('btnCerrarModal').addEventListener('click', () => cerrarModal('modalEdicion'));
document.getElementById('btnCancelarEdit').addEventListener('click', () => cerrarModal('modalEdicion'));
document.getElementById('btnCancelarEliminar').addEventListener('click', () => cerrarModal('modalEliminar'));

// Cerrar Modal Notas
document.getElementById('btnCerrarModalNota')?.addEventListener('click', () => cerrarModal('modalNota'));
document.getElementById('btnEntendidoNota')?.addEventListener('click', () => cerrarModal('modalNota'));

['modalEdicion', 'modalEliminar', 'modalStockAlert', 'modalToggleUsuario', 'modalEliminarUsuario', 'modalNota'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', (e) => {
        if (e.target.id === id) cerrarModal(id);
    });
});

// Sidebar
const btnToggle = document.getElementById('btnToggleSidebar');
const btnCerrarSide = document.getElementById('btnCerrarSidebar');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('sidebarOverlay');

const toggleSidebar = () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('visible');
    document.querySelector('.dashboard').classList.toggle('sidebar-collapsed');
};
if (btnToggle) btnToggle.addEventListener('click', toggleSidebar);
if (btnCerrarSide) btnCerrarSide.addEventListener('click', toggleSidebar);
if (overlay) overlay.addEventListener('click', toggleSidebar);

// Stock Alert
document.getElementById('btnCerrarStockAlert')?.addEventListener('click', () => cerrarModal('modalStockAlert'));
document.getElementById('btnEntendidoStock')?.addEventListener('click', () => cerrarModal('modalStockAlert'));

// Buscador
document.getElementById('buscador').addEventListener('input', function () {
    filtrarTabla(this.value.toLowerCase().trim());
});

document.getElementById('ordenador').addEventListener('change', function () {
    sortActual = this.value;
    const q = document.getElementById('buscador').value.toLowerCase().trim();
    if (q) filtrarTabla(q);
    else renderTabla(ordenarProductos(productosGlobal));
});

// User Dropdown
const userDropdown = document.getElementById('userDropdown');
if (userDropdown) {
    userDropdown.addEventListener('click', () => userDropdown.classList.toggle('open'));
    document.addEventListener('click', (e) => {
        if (!userDropdown.contains(e.target)) userDropdown.classList.remove('open');
    });
}

// Logout
const doLogout = async () => {
    sessionStorage.removeItem('stockAlertShown');
    await fetch(`${API}/auth/logout`, { method: 'POST' });
    window.location.href = '/';
};
document.getElementById('btnLogoutDrop')?.addEventListener('click', doLogout);

// ─── Gestión de Usuarios ────────────────────────────────────

let usuariosCache = [];

document.getElementById('btnAdminUsuarios').addEventListener('click', () => {
    abrirModal('modalUsuarios');
    loadUsuarios();
});

document.getElementById('btnCerrarModalUsuarios').addEventListener('click', () => cerrarModal('modalUsuarios'));

async function loadUsuarios() {
    try {
        const res = await fetch(`${API}/usuarios`);
        const data = await res.json();
        const tbody = document.getElementById('tbodyUsuarios');
        if (!data.ok) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--red-alert)">Error</td></tr>`; return; }
        usuariosCache = data.data;
        if (usuariosCache.length === 0) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;">Sin usuarios</td></tr>`; return; }
        tbody.innerHTML = usuariosCache.map(u => `
            <tr style="${!u.activo ? 'opacity: 0.55;' : ''}">
                <td style="padding: 10px; border-bottom: 1px solid var(--border)">${escapeHtml(u.nombre)}${!u.activo ? ' <span style="font-size:0.75rem;color:var(--red-alert);font-weight:600;">(deshabilitado)</span>' : ''}</td>
                <td style="padding: 10px; border-bottom: 1px solid var(--border)">${escapeHtml(u.correo)}</td>
                <td style="padding: 10px; border-bottom: 1px solid var(--border)"><span style="text-transform:capitalize;font-size:0.8rem;background:var(--bg-main);padding:2px 6px;border-radius:4px;">${escapeHtml(u.rol)}</span></td>
                <td style="padding: 10px; border-bottom: 1px solid var(--border); text-align: right; white-space: nowrap;">
                    <button class="btn-action btn-edit" onclick="abrirModalEditUsuario(${u.id})"><span class="material-symbols-outlined" style="font-size:1.1rem">edit</span></button>
                    <button class="btn-action" style="color:${u.activo ? 'var(--verde-dark)' : 'var(--text-muted)'};border-color:${u.activo ? 'var(--verde)' : 'var(--border)'};" onclick="confirmarToggleUsuario(${u.id})"><span class="material-symbols-outlined" style="font-size:1.1rem">${u.activo ? 'power_settings_new' : 'power_off'}</span></button>
                    <button class="btn-action btn-delete" onclick="confirmarEliminarUsuario(${u.id})"><span class="material-symbols-outlined" style="font-size:1.1rem">person_remove</span></button>
                </td>
            </tr>
        `).join('');
    } catch (_) { document.getElementById('tbodyUsuarios').innerHTML = `<tr><td colspan="4" style="text-align:center;">Error</td></tr>`; }
}

document.getElementById('formCrearUsuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFormAlert('modalUsuariosAlert');
    const payload = {
        nombre: document.getElementById('newUserName').value.trim(),
        correo: document.getElementById('newUserEmail').value.trim(),
        contrasena: document.getElementById('newUserPass').value,
        rol: document.getElementById('newUserRol').value
    };
    const btn = e.submitter;
    btn.disabled = true; btn.textContent = 'Creando...';
    try {
        const res = await fetch(`${API}/usuarios`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!data.ok) { showFormAlert('modalUsuariosAlert', data.mensaje, 'error'); }
        else { showFormAlert('modalUsuariosAlert', 'Usuario creado', 'success'); document.getElementById('formCrearUsuario').reset(); loadUsuarios(); showToast('Nuevo usuario creado'); }
    } catch (_) { showFormAlert('modalUsuariosAlert', 'Error de conexión', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Crear Perfil'; }
});

// Toggle / Eliminar usuario
let usuarioToggleId = null;
window.confirmarToggleUsuario = (id) => {
    const user = usuariosCache.find(u => u.id === id);
    if (!user) return;
    usuarioToggleId = id;
    const activo = !!user.activo;
    document.getElementById('toggleUsuarioTitulo').textContent = activo ? '¿Deshabilitar usuario?' : '¿Habilitar usuario?';
    document.getElementById('toggleUsuarioMsg').textContent = activo
        ? `"${user.nombre}" no podrá iniciar sesión.`
        : `"${user.nombre}" podrá volver a iniciar sesión.`;
    document.getElementById('toggleUsuarioIcon').textContent = activo ? 'power_settings_new' : 'power_off';
    document.getElementById('toggleUsuarioIcon').style.color = activo ? 'var(--red-alert)' : 'var(--verde)';
    abrirModal('modalToggleUsuario');
};

document.getElementById('btnConfirmarToggle').addEventListener('click', async () => {
    if (!usuarioToggleId) return;
    const btn = document.getElementById('btnConfirmarToggle');
    btn.disabled = true; btn.textContent = 'Guardando…';
    try {
        const res = await fetch(`${API}/usuarios/${usuarioToggleId}/toggle`, { method: 'PATCH' });
        const data = await res.json();
        if (!data.ok) showToast(data.mensaje, 'error');
        else { showToast(data.mensaje); cerrarModal('modalToggleUsuario'); loadUsuarios(); }
    } catch (_) { showToast('Error', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Confirmar'; usuarioToggleId = null; }
});
document.getElementById('btnCancelarToggle').addEventListener('click', () => { cerrarModal('modalToggleUsuario'); usuarioToggleId = null; });

let usuarioEliminarId = null;
window.confirmarEliminarUsuario = (id) => {
    const user = usuariosCache.find(u => u.id === id);
    if (!user) return;
    usuarioEliminarId = id;
    document.getElementById('eliminarUsuarioMsg').textContent = `¿Eliminar a "${user.nombre}"? No se puede deshacer.`;
    abrirModal('modalEliminarUsuario');
};

document.getElementById('btnConfirmarEliminarUsuario').addEventListener('click', async () => {
    if (!usuarioEliminarId) return;
    const btn = document.getElementById('btnConfirmarEliminarUsuario');
    btn.disabled = true; btn.textContent = 'Eliminando…';
    try {
        const res = await fetch(`${API}/usuarios/${usuarioEliminarId}`, { method: 'DELETE' });
        const data = await res.json();
        if (!data.ok) showToast(data.mensaje, 'error');
        else { showToast('Usuario eliminado'); cerrarModal('modalEliminarUsuario'); loadUsuarios(); }
    } catch (_) { showToast('Error', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Sí, eliminar'; usuarioEliminarId = null; }
});
document.getElementById('btnCancelarEliminarUsuario').addEventListener('click', () => { cerrarModal('modalEliminarUsuario'); usuarioEliminarId = null; });

// Editar usuario
window.abrirModalEditUsuario = (id) => {
    const user = usuariosCache.find(u => u.id === id);
    if (!user) return;
    document.getElementById('editUserId').value = user.id;
    document.getElementById('editUserName').value = user.nombre;
    document.getElementById('editUserEmail').value = user.correo;
    document.getElementById('editUserPass').value = '';
    document.getElementById('editUserRol').value = user.rol;
    hideFormAlert('modalEditarUsuarioAlert');
    abrirModal('modalEditarUsuario');
};
document.getElementById('btnCerrarModalEditarUsuario').addEventListener('click', () => cerrarModal('modalEditarUsuario'));
document.getElementById('formEditarUsuario').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    const id = document.getElementById('editUserId').value;
    const payload = { nombre: document.getElementById('editUserName').value.trim(), correo: document.getElementById('editUserEmail').value.trim(), rol: document.getElementById('editUserRol').value, contrasena: document.getElementById('editUserPass').value };
    btn.disabled = true; btn.textContent = 'Guardando...';
    try {
        const res = await fetch(`${API}/usuarios/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!data.ok) showFormAlert('modalEditarUsuarioAlert', data.mensaje, 'error');
        else { showToast('Usuario actualizado'); cerrarModal('modalEditarUsuario'); loadUsuarios(); }
    } catch (_) { showFormAlert('modalEditarUsuarioAlert', 'Error', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Guardar cambios'; }
});

// Cambiar contraseña
document.getElementById('btnAdminCambiarPass').addEventListener('click', () => {
    document.getElementById('formCambiarPass').reset();
    hideFormAlert('modalPassAlert');
    abrirModal('modalPass');
});
document.getElementById('btnCerrarModalPass').addEventListener('click', () => cerrarModal('modalPass'));
document.getElementById('modalPass')?.addEventListener('click', (e) => { if (e.target.id === 'modalPass') cerrarModal('modalPass'); });

document.getElementById('formCambiarPass').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    const actual = document.getElementById('oldPass').value;
    const nueva = document.getElementById('newPass').value;
    if (!actual || !nueva) return showFormAlert('modalPassAlert', 'Completa ambos campos', 'error');
    btn.disabled = true; btn.textContent = 'Actualizando...';
    try {
        const res = await fetch(`${API}/usuarios/me/password`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actual, nueva }) });
        const data = await res.json();
        if (!data.ok) showFormAlert('modalPassAlert', data.mensaje, 'error');
        else { showToast('Contraseña actualizada'); cerrarModal('modalPass'); }
    } catch (_) { showFormAlert('modalPassAlert', 'Error', 'error'); }
    finally { btn.disabled = false; btn.textContent = 'Actualizar'; }
});

// ─── Inicialización ──────────────────────────────────────────

(async () => {
    await initSession();
    setupTabs();
    await loadProveedores();
    setDefaultFechaIngreso();
    await loadInventario();
    checkLowStock();
})();
