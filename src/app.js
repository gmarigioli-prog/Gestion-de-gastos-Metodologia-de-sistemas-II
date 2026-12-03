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
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { database } from "./database.js";

const COOKIE_NAME = "finanzapp-token";
const TOKEN_DURATION_SECONDS = 7 * 24 * 60 * 60;
const MOVEMENT_TYPES = new Set(["ingreso", "gasto", "ahorro"]);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function createSessionToken(userId) {
  const token = randomBytes(32).toString("base64url");
  database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  database.prepare(
    "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)"
  ).run(hashToken(token), userId, Date.now() + TOKEN_DURATION_SECONDS * 1000);
  return token;
}

function setSessionCookie(response, token) {
  response.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_DURATION_SECONDS * 1000,
    path: "/"
  });
}

function clearSessionCookie(response) {
  response.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/"
  });
}

function cookieValue(request, name) {
  const cookies = request.headers.cookie?.split(";") ?? [];
  const cookie = cookies.find((part) => part.trim().startsWith(`${name}=`));
  return cookie ? cookie.trim().slice(name.length + 1) : null;
}

function requireAuthentication(request, response, next) {
  const token = cookieValue(request, COOKIE_NAME);
  if (!token) return response.status(401).json({ error: "Debes iniciar sesión." });

  const session = database.prepare(
    "SELECT user_id AS userId FROM sessions WHERE id = ? AND expires_at > ?"
  ).get(hashToken(token), Date.now());
  if (!session) return response.status(401).json({ error: "La sesión no es válida." });

  request.userId = session.userId;
  return next();
}

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function movementResponse(userId) {
  const movements = database.prepare(`
    SELECT id, type, description, amount, date, created_at AS createdAt
    FROM movements
    WHERE user_id = ?
    ORDER BY created_at DESC, id DESC
  `).all(userId);
  const totals = database.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE 0 END), 0) AS ingreso,
      COALESCE(SUM(CASE WHEN type = 'gasto' THEN amount ELSE 0 END), 0) AS gasto,
      COALESCE(SUM(CASE WHEN type = 'ahorro' THEN amount ELSE 0 END), 0) AS ahorro
    FROM movements
    WHERE user_id = ?
  `).get(userId);
  totals.balance = totals.ingreso - totals.gasto - totals.ahorro;
  return { movements, totals };
}

const registerUser = database.transaction((username, passwordHash) => {
  const result = database.prepare(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)"
  ).run(username, passwordHash);
  const userId = Number(result.lastInsertRowid);
  const token = createSessionToken(userId);
  return { userId, username, token };
});

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.post("/api/auth/register", asyncRoute(async (request, response) => {
    const body = request.body ?? {};
    const username = typeof body.username === "string"
      ? body.username.trim().toLowerCase()
      : "";
    const password = body.password;
    if (username.length < 3 || username.length > 30 || typeof password !== "string" || password.length < 4) {
      return response.status(400).json({
        error: "El usuario debe tener entre 3 y 30 caracteres y la contraseña al menos 4."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const user = registerUser(username, passwordHash);
      setSessionCookie(response, user.token);
      return response.status(201).json({ username: user.username });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return response.status(409).json({ error: "Ese usuario ya existe." });
      }
      throw error;
    }
  }));

  app.post("/api/auth/login", asyncRoute(async (request, response) => {
    const body = request.body ?? {};
    const username = typeof body.username === "string"
      ? body.username.trim().toLowerCase()
      : "";
    const password = body.password;
    if (!username || typeof password !== "string") {
      return response.status(400).json({ error: "Usuario y contraseña son obligatorios." });
    }

    const user = database.prepare(
      "SELECT id, username, password_hash AS passwordHash FROM users WHERE username = ?"
    ).get(username);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ error: "Usuario o contraseña incorrectos." });
    }
    setSessionCookie(response, createSessionToken(user.id));
    return response.json({ username: user.username });
  }));

  app.post("/api/auth/logout", (request, response) => {
    const token = cookieValue(request, COOKIE_NAME);
    if (token) {
      database.prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
    }
    clearSessionCookie(response);
    return response.status(204).end();
  });

  app.get("/api/auth/me", requireAuthentication, (request, response) => {
    const user = database.prepare("SELECT username FROM users WHERE id = ?").get(request.userId);
    if (!user) return response.status(401).json({ error: "La sesión no es válida." });
    return response.json({ username: user.username });
  });

  app.get("/api/movements", requireAuthentication, (request, response) => {
    response.json(movementResponse(request.userId));
  });

  app.post("/api/movements", requireAuthentication, (request, response) => {
    const { type, description, amount, date } = request.body ?? {};
    if (
      !MOVEMENT_TYPES.has(type) ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 60 ||
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !validDate(date)
    ) {
      return response.status(400).json({ error: "Los datos del movimiento no son válidos." });
    }

    database.prepare(`
      INSERT INTO movements (user_id, type, description, amount, date)
      VALUES (?, ?, ?, ?, ?)
    `).run(request.userId, type, description.trim(), amount, date);
    return response.status(201).json(movementResponse(request.userId));
  });

  app.post("/api/movements/undo", requireAuthentication, (request, response) => {
    const result = database.prepare(`
      DELETE FROM movements
      WHERE id = (
        SELECT id FROM movements
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT 1
      )
    `).run(request.userId);
    if (result.changes === 0) {
      return response.status(404).json({ error: "No hay movimientos para deshacer." });
    }
    return response.json(movementResponse(request.userId));
  });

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
