import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { database } from "../../src/database.js";

let server;
let baseUrl;

async function request(path, { cookie, ...options } = {}) {
  const headers = { ...options.headers };
  if (cookie) headers.Cookie = cookie;
  return fetch(`${baseUrl}${path}`, { ...options, headers });
}

async function register(username) {
  const response = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "example-password" })
  });
  const cookies = response.headers.getSetCookie();
  return { response, cookie: cookies[0]?.split(";")[0] };
}

beforeAll(async () => {
  await new Promise((resolve) => {
    server = createApp().listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  database.exec("DELETE FROM movements; DELETE FROM sessions; DELETE FROM users;");
});

afterAll(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  database.close();
});

describe("API con SQLite", () => {
  it("requiere sesión para acceder a movimientos", async () => {
    const response = await request("/api/movements");
    expect(response.status).toBe(401);
  });

  it("aísla movimientos por el usuario autenticado", async () => {
    const ana = await register("ana");
    const luis = await register("luis");
    expect(ana.response.status).toBe(201);
    expect(luis.response.status).toBe(201);

    const created = await request("/api/movements", {
      cookie: ana.cookie,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "gasto",
        description: "Comida",
        amount: 25,
        date: "2026-11-27",
        userId: 2
      })
    });
    expect(created.status).toBe(201);
    expect((await created.json()).movements).toHaveLength(1);

    const anaMovements = await request("/api/movements", { cookie: ana.cookie });
    const luisMovements = await request("/api/movements", { cookie: luis.cookie });
    expect((await anaMovements.json()).movements.map(({ description }) => description)).toEqual(["Comida"]);
    expect((await luisMovements.json()).movements).toEqual([]);
  });

  it("valida movimientos y revoca la sesión al cerrar sesión", async () => {
    const { cookie } = await register("marta");
    const duplicate = await register("MARTA");
    expect(duplicate.response.status).toBe(409);

    const invalidMovement = await request("/api/movements", {
      cookie,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "transferencia", amount: -1 })
    });
    expect(invalidMovement.status).toBe(400);

    const logout = await request("/api/auth/logout", { cookie, method: "POST" });
    expect(logout.status).toBe(204);
    const afterLogout = await request("/api/movements", { cookie });
    expect(afterLogout.status).toBe(401);
  });
});
