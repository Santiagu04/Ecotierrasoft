-- ============================================================
-- EcoTierra — Datos de prueba (seed)
-- ============================================================

USE ecotierra;

INSERT INTO usuarios (nombre, correo, contrasena_hash, rol) VALUES
(
  'Administrador EcoTierra',
  'admin@ecotierra.com',
  '$2b$10$I4exnf.YZNbQfjixKB3tXupuppNxNUDMiNZp/umlX/Q6ib1qFV/6W',
  'administrador'
),
(
  'Auxiliar EcoTierra',
  'auxiliar@ecotierra.com',
  '$2b$10$Cf2K7ek4/ThYI0uQPg1OReMPsqNIICqUISiJh9OxJxDyXx/qBZxYS',
  'auxiliar'
);

INSERT INTO proveedores (nombre, contacto, persona_cargo) VALUES
('AgroVerde S.A.S', '310-555-1234', 'Carlos Méndez'),
('Semillas del Campo', '320-555-5678', 'Laura Gutiérrez');

INSERT INTO productos_insumos (nombre, categoria, proveedor_id, fecha_ingreso, fecha_vencimiento, cantidad, precio_proveedor, precio_tienda, stock_minimo, creado_por) VALUES
('Abono orgánico 5kg',    'Producto',  1, '2026-04-01', '2026-10-01', 45, 10500, 15000, 5, 1),
('Semillas de tomate',    'Producto',  2, '2026-04-05', '2027-04-05',  8,  5600,  8000, 5, 1),
('Maceta biodegradable',  'Producto',  1, '2026-04-10', NULL,          0,  3500,  5000, 5, 1),
('Asesoría de cultivo',   'Servicio',  2, '2026-04-12', NULL,         30, 42000, 60000, 5, 1);
