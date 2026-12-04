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

  it("deshace movimientos restaurando el memento de SQLite solo para ese usuario", async () => {
    const ana = await register("ana-undo");
    const luis = await register("luis-undo");
    const postMovement = (cookie, description, amount) => request("/api/movements", {
      cookie,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ingreso",
        description,
        amount,
        date: "2026-11-27"
      })
    });

    await postMovement(ana.cookie, "Estado previo", 100);
    await postMovement(ana.cookie, "Movimiento a deshacer", 25);
    await postMovement(luis.cookie, "Movimiento de Luis", 50);

    const undone = await request("/api/movements/undo", {
      cookie: ana.cookie,
      method: "POST"
    });
    expect(undone.status).toBe(200);
    expect((await undone.json()).movements.map(({ description }) => description))
      .toEqual(["Estado previo"]);

    const luisMovements = await request("/api/movements", { cookie: luis.cookie });
    expect((await luisMovements.json()).movements.map(({ description }) => description))
      .toEqual(["Movimiento de Luis"]);

    const undoneAgain = await request("/api/movements/undo", {
      cookie: ana.cookie,
      method: "POST"
    });
    expect(undoneAgain.status).toBe(200);
    expect((await undoneAgain.json()).movements).toEqual([]);

    const noMoreUndo = await request("/api/movements/undo", {
      cookie: ana.cookie,
      method: "POST"
    });
    expect(noMoreUndo.status).toBe(404);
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
