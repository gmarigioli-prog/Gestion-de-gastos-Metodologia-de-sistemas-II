# FinanzApp - Gestor personal de gastos

Aplicación web para registrar y visualizar movimientos financieros personales. Permite crear una cuenta, iniciar sesión y llevar un control separado de **ingresos, gastos y ahorros**. Los usuarios, sesiones y movimientos se guardan en SQLite y el servidor entrega a cada usuario únicamente sus propios movimientos.

El proyecto se desarrolla como parte de la materia **Metodología de Sistemas II** de la Tecnicatura Universitaria en Programación de la UTN durante el año 2026.

## Funcionalidades

- Registro e inicio de sesión gestionados por el servidor.
- Sesión autenticada mediante una cookie `HttpOnly`; el navegador no almacena credenciales ni tokens.
- Registro de ingresos, gastos y ahorros.
- Cálculo automático de:
  - Balance disponible.
  - Total de ingresos.
  - Total de gastos.
  - Total de ahorros.
- Separación de movimientos por usuario validada por el servidor.
- Listado de actividad ordenado por la fecha de registro.
- Formato de moneda y fechas para Argentina.

## Tecnologías

- Node.js
- Express
- JavaScript
- HTML y CSS
- Vitest
- SQLite con consultas SQL directas mediante `better-sqlite3`
- bcryptjs para el hash de contraseñas

## Requisitos

- Node.js 20 o superior
- npm 10 o superior
- Git

## Instalación

1. Clonar el repositorio:

```bash
git clone https://github.com/gmarigioli-prog/Gestion-de-gastos-Metodologia-de-sistemas-II.git
cd Gestion-de-gastos-Metodologia-de-sistemas-II
```

2. Instalar las dependencias:

```bash
npm install
```

3. Configurar la ubicación de la base de datos:

```powershell
Copy-Item .env.example .env
```

La base y sus tablas se crean automáticamente al iniciar el servidor. `DATABASE_PATH` apunta por defecto a `data/finanzapp.db`.

## Ejecución

Iniciar el servidor con recarga automática (o usar `npm start` sin recarga):

```bash
npm run dev
```

Iniciar el servidor normalmente:

```bash
npm start
```

Abrir `http://localhost:3000` en el navegador.

La aplicación expone además el endpoint de estado:

```text
GET /health
```

La API autenticada usa estos endpoints:

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
GET  /api/movements
POST /api/movements
POST /api/movements/undo
```

Las rutas de movimientos requieren la cookie de sesión y toman la identidad del usuario desde esa sesión, no desde los datos enviados por el navegador. Los totales también se calculan en el servidor.

Respuesta:

```json
{
  "status": "ok"
}
```

El puerto puede configurarse mediante la variable de entorno `PORT`:

```bash
PORT=4000 npm start
```

En Windows PowerShell:

```powershell
$env:PORT=4000
npm start
```

## Uso

1. Abrir la aplicación.
2. Registrar una cuenta o iniciar sesión.
3. Completar el formulario con tipo de movimiento, descripción, monto y fecha.
4. Guardar el registro.
5. Consultar el balance y los totales calculados en la pantalla principal.
6. Cerrar sesión desde el encabezado cuando corresponda.

Los usuarios y movimientos permanecen en la base SQLite del servidor. Borrar los datos del navegador no elimina los registros de la base. Los registros creados antes de esta migración en `localStorage` no se importan automáticamente y la nueva interfaz no los consulta.

## Pruebas

Ejecutar toda la suite:

```bash
npm test
```

Las pruebas de integración cubren autenticación, aislamiento de movimientos entre usuarios, persistencia SQLite y deshacer. La base aislada de pruebas se crea automáticamente en `tests/finanzapp-test.db`.

### Prueba End to End

Instalar Chromium de Playwright una vez:

```bash
npx playwright install chromium
```

Ejecutar el flujo completo desde el navegador:

```bash
npm run test:e2e
```

La prueba inicia la aplicación en un servidor aislado y usa `tests/finanzapp-e2e.db`, sin reutilizar la base de datos de desarrollo. Recorre el registro, la creación de ingresos, gastos y ahorros, el cálculo de totales, la persistencia tras recargar, deshacer y volver a iniciar sesión.

## Arquitectura del proyecto

```text
.
├── public/
│   ├── app.js        # Interacción de interfaz y llamadas a la API
│   ├── index.html    # Interfaz de autenticación y movimientos
│   └── styles.css    # Estilos de la aplicación
├── src/
│   ├── app.js        # API, autenticación y reglas de acceso
│   ├── database.js   # Conexión SQLite
│   ├── schema.sql    # Tablas e índices SQLite
│   ├── factories/    # Factory de notificaciones
│   ├── models/       # Modelo de usuario
│   └── index.js      # Inicio del servidor Express
├── tests/
│   ├── integration/  # Pruebas de integración
│   └── unit/         # Pruebas unitarias
├── docs/
│   └── decisiones.md # Patrones y decisiones de diseño
├── package.json
└── README.md
```

## Estado y próximos pasos

El proyecto cuenta con una interfaz funcional y un backend conectado a SQLite. Entre las mejoras previstas se encuentran:

- Agregar gestión de perfiles de usuario.
- Completar el envío de notificaciones por correo mediante la factory existente.

## Integrantes

- Painenahuel Luna Ignacio
- Zanconi Gianluca
- Marigioli Gino
- Federico Luengo

## Documentación adicional

Las decisiones técnicas y los patrones considerados están documentados en [docs/decisiones.md](docs/decisiones.md).
