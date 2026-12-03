/*
 * Servidor web de FinanzApp (Express): define la API y sirve la página.
 * - Autenticación: registro e inicio de sesión con contraseñas hasheadas
 *   (bcrypt). La sesión es un token aleatorio guardado en una cookie httpOnly;
 *   en la tabla sessions se guarda solo su hash y vence a los 7 días.
 * - requireAuthentication: middleware que valida la cookie y deja el
 *   usuario en request.userId, para que cada uno vea solo sus datos.
 * - Rutas de la API: /api/auth (register, login, logout, me) y /api/movements
 *   (listar con totales, agregar con validación y deshacer el último).
 * - También ofrece /health y sirve los archivos de public/ (index.html para
 *   cualquier otra ruta).
 * Usa `database` (database.js) y exporta createApp(), que arma la aplicación
 * lista para que el archivo de arranque la ponga a escuchar.
 */
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAuthController } from "./controllers/auth.controller.js";
import { createMovementController } from "./controllers/movement.controller.js";
import { database } from "./database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createApp() {
  const app = express();
  const auth = createAuthController(database);
  const movements = createMovementController(database);
  app.use(express.json({ limit: "10kb" }));

  app.post("/api/auth/register", asyncRoute(auth.register));
  app.post("/api/auth/login", asyncRoute(auth.login));
  app.post("/api/auth/logout", auth.logout);
  app.get("/api/auth/me", auth.requireAuthentication, auth.me);

  app.get("/api/movements", auth.requireAuthentication, movements.list);
  app.post("/api/movements", auth.requireAuthentication, movements.create);
  app.post("/api/movements/undo", auth.requireAuthentication, movements.undo);

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use(express.static(path.join(__dirname, "..", "public")));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(__dirname, "..", "public", "index.html"));
  });

  app.use((error, _request, response, _next) => {
    console.error(error);
    response.status(500).json({ error: "Ocurrió un error interno." });
  });

  return app;
}
