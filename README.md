# 🌿 EcoTierra — Sistema de Inventario

Sistema de gestión de inventario con roles de usuario (Administrador / Auxiliar), construido con **Node.js**, **Express**, **MySQL** y **Vanilla JavaScript**.

## Características

- **Autenticación por roles** — Administrador y Auxiliar con permisos diferenciados
- **Inventario completo** — CRUD de productos con etiquetas, categorías y control de stock
- **Alertas de stock bajo** — Notificación visual cuando productos caen bajo el mínimo
- **Gestión de usuarios** — Crear, editar, deshabilitar y eliminar usuarios (solo Admin)
- **Diseño responsive** — Funcional en escritorio, tablet y móvil
- **Facturación** — (Próximamente)
- **Estadísticas** — (Próximamente)

## Paleta de Colores

| Color | HEX | Uso |
|-------|-----|-----|
| Café Chocolate | `#4D2C19` | Sidebar, texto principal |
| Crema Suave | `#F2E6B1` | Fondos, acentos cálidos |
| Verde Hoja | `#94C15B` | Botones primarios, éxito |
| Naranja Cítrico | `#F58220` | Alertas, badges |
| Ocre Canela | `#BA7E35` | Elementos secundarios |

## Requisitos

- Node.js >= 18
- MySQL 8+

## Instalación

```bash
npm install
```

## Configuración

Copia `.env.example` a `.env` y configura las variables:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=tu_contraseña
DB_NAME=ecotierra
PORT=3000
SESSION_SECRET=tu_secreto
```

## Base de datos

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

## Ejecución

```bash
npm run dev     # Desarrollo con hot-reload
npm start       # Producción
```
