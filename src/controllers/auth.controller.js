import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";

const COOKIE_NAME = "finanzapp-token";
const TOKEN_DURATION_SECONDS = 7 * 24 * 60 * 60;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function createSessionToken(database, userId) {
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

export function createAuthController(database) {
  const registerUser = database.transaction((username, passwordHash) => {
    const result = database.prepare(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)"
    ).run(username, passwordHash);
    const userId = Number(result.lastInsertRowid);
    const token = createSessionToken(database, userId);
    return { userId, username, token };
  });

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

  async function register(request, response) {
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
  }

  async function login(request, response) {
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
    setSessionCookie(response, createSessionToken(database, user.id));
    return response.json({ username: user.username });
  }

  function logout(request, response) {
    const token = cookieValue(request, COOKIE_NAME);
    if (token) {
      database.prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
    }
    clearSessionCookie(response);
    return response.status(204).end();
  }

  function me(request, response) {
    const user = database.prepare("SELECT username FROM users WHERE id = ?").get(request.userId);
    if (!user) return response.status(401).json({ error: "La sesión no es válida." });
    return response.json({ username: user.username });
  }

  return { register, login, logout, me, requireAuthentication };
}
