// models/db.js
// Módulo de conexión a MySQL usando mysql2/promise con pool de conexiones.

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'ecotierra',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+00:00',
});

// Verificar conexión y aplicar migraciones al iniciar
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Conexión a MySQL establecida correctamente.');

    // Migración: tabla proveedores
    await conn.query(`CREATE TABLE IF NOT EXISTS proveedores (
      id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
      nombre        VARCHAR(255) NOT NULL,
      contacto      VARCHAR(255) NOT NULL,
      persona_cargo VARCHAR(180) NOT NULL,
      creado_en     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_proveedores_nombre (nombre)
    ) ENGINE=InnoDB`);

    // Migración: columna activo en usuarios
    try {
      await conn.query(`ALTER TABLE usuarios ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1`);
    } catch (e) { if (e.errno !== 1060) console.warn('⚠️ activo:', e.message); }

    // Migraciones para nuevos campos en productos_insumos
    const newCols = [
      { name: 'proveedor_id', sql: 'INT UNSIGNED NULL' },
      { name: 'fecha_ingreso', sql: "DATE NULL" },
      { name: 'fecha_vencimiento', sql: 'DATE NULL' },
      { name: 'precio_proveedor', sql: 'DECIMAL(12,2) NOT NULL DEFAULT 0' },
      { name: 'precio_tienda', sql: 'DECIMAL(12,2) NOT NULL DEFAULT 0' },
      { name: 'notas', sql: 'TEXT NULL' },
    ];

    for (const col of newCols) {
      try {
        await conn.query(`ALTER TABLE productos_insumos ADD COLUMN ${col.name} ${col.sql}`);
        console.log(`✅ Migración: columna "${col.name}" añadida.`);
      } catch (e) { if (e.errno !== 1060) console.warn(`⚠️ ${col.name}:`, e.message); }
    }

    // Migración: cambiar cantidad de DECIMAL a INT si es necesario
    try {
      await conn.query(`ALTER TABLE productos_insumos MODIFY COLUMN cantidad INT UNSIGNED NOT NULL DEFAULT 0`);
    } catch (e) { console.warn('⚠️ cantidad migration:', e.message); }

    // Migración: stock_minimo siempre 5
    try {
      await conn.query(`ALTER TABLE productos_insumos MODIFY COLUMN stock_minimo INT UNSIGNED NOT NULL DEFAULT 5`);
      await conn.query(`UPDATE productos_insumos SET stock_minimo = 5`);
    } catch (e) { console.warn('⚠️ stock_minimo migration:', e.message); }

    // Agregar FK de proveedor si no existe
    try {
      await conn.query(`ALTER TABLE productos_insumos ADD CONSTRAINT fk_productos_proveedor FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE SET NULL`);
    } catch (e) { if (e.errno !== 1826 && e.errno !== 1061 && !e.message.includes('Duplicate')) console.warn('⚠️ FK proveedor:', e.message); }

    conn.release();
  } catch (err) {
    console.error('❌ Error fatal de base de datos:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;
