# Kardia Kai nus · Sistema de citas

Módulo de citas para el sitio del centro de terapia psicológica **Kardia Kai nus**.
Permite agendar, consultar, modificar y eliminar citas (CRUD) desde la página web.

- **Cliente:** HTML5, CSS3 y JavaScript (Fetch API)
- **Servidor:** Node.js + Express (API REST)
- **Base de datos:** MySQL 8 o MariaDB (XAMPP), conexión con `mysql2`

## Requisitos

- Node.js 18 o superior
- MySQL 8.0.16+ o MariaDB 10.4+

## Instalación

1. Ejecuta el script `database/kardia_kai_nus.sql` en MySQL Workbench o phpMyAdmin.
2. Revisa el archivo `.env` y escribe la contraseña de tu usuario de MySQL en `DB_PASSWORD`.
3. Copia tus imágenes a `public/img/`:
   `terapia-individual.jpg`, `terapia-pareja.jpg`, `terapia-familiar.jpg`, `psicologia-infantil.jpg`.
4. Instala las dependencias:

   ```bash
   npm install
   ```

5. Inicia el servidor:

   ```bash
   npm start
   ```

6. Abre <http://localhost:3000> (página principal) o <http://localhost:3000/citas.html> (citas).

## Pruebas

Con el servidor encendido, en otra terminal:

```bash
npm run pruebas
```

El script ejecuta las cinco operaciones CRUD y 13 casos de validación, y muestra el
código HTTP y la respuesta de cada uno.

También puedes usar `pruebas/peticiones.http` (extensión REST Client de VS Code) o
copiar esas peticiones a Postman.

Para ver la validación del servidor desde la página, abre
<http://localhost:3000/citas.html?validacion=servidor>.

## API

| Operación | Método | Ruta | Respuesta |
| --- | --- | --- | --- |
| Crear cita | POST | `/api/citas` | 201, 400, 409 |
| Listar citas | GET | `/api/citas` | 200 |
| Consultar una cita | GET | `/api/citas/:id` | 200, 400, 404 |
| Actualizar cita | PUT | `/api/citas/:id` | 200, 400, 404, 409 |
| Eliminar cita | DELETE | `/api/citas/:id` | 200, 400, 404 |
| Servicios | GET | `/api/servicios` | 200 |
| Oficinas con horario | GET | `/api/oficinas` | 200 |

## Estructura

```
kardia-kai-nus/
├── database/
│   └── kardia_kai_nus.sql        Script de creación de la base de datos
├── public/                       Archivos que ve el navegador
│   ├── index.html                Página principal
│   ├── citas.html                Página del CRUD de citas
│   ├── css/TerapiaPsicologica.css
│   ├── js/citas.js               Validación del cliente y llamadas a la API
│   └── img/                      Imágenes de la página
├── src/
│   ├── config/db.js              Configuración de la conexión a MySQL
│   ├── routes/                   Rutas de la API
│   ├── middlewares/              Validaciones del servidor
│   ├── controllers/              Lógica de cada operación
│   ├── models/                   Consultas SQL
│   ├── utils/fechas.js           Funciones de fecha y hora
│   ├── app.js                    Configuración de Express
│   └── server.js                 Punto de entrada
├── pruebas/
│   ├── probar-api.js             Prueba automática (npm run pruebas)
│   └── peticiones.http           Peticiones para REST Client o Postman
├── .env                          Datos de conexión (no se sube a Git)
├── .env.example                  Plantilla de .env
└── package.json
```
