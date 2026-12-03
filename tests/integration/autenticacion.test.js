// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const page = readFileSync(resolve(process.cwd(), "public/index.html"), "utf8");

async function loadApp() {
  vi.resetModules();
  document.open();
  document.write(page);
  document.close();
  await import("../../public/app.js");
}

function response(status, body = null) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

async function submitAuth(username, password, register = false) {
  if (register) document.querySelector("#auth-switch").click();
  document.querySelector("#auth-username").value = username;
  document.querySelector("#auth-password").value = password;
  document.querySelector("#auth-form").dispatchEvent(
    new Event("submit", { bubbles: true, cancelable: true })
  );
}

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(401, { error: "Debes iniciar sesión." })));
  await loadApp();
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("Autenticación de usuarios", () => {
  it("envía el registro al servidor y no persiste credenciales en el navegador", async () => {
    fetch.mockImplementation(async (url) => {
      if (url === "/api/auth/register") return response(201, { username: "marta" });
      if (url === "/api/movements") {
        return response(200, {
          movements: [],
          totals: { ingreso: 0, gasto: 0, ahorro: 0, balance: 0 }
        });
      }
      return response(401, { error: "Debes iniciar sesión." });
    });

    await submitAuth(" Marta ", "example-password", true);
    await vi.waitFor(() => expect(document.querySelector("#app").hidden).toBe(false));

    expect(fetch).toHaveBeenCalledWith("/api/auth/register", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ username: " Marta ", password: "example-password" })
    }));
    expect(localStorage.length).toBe(0);
    expect(document.querySelector("#user-label").textContent).toBe("Hola, marta");
  });

  it("muestra los errores devueltos por el backend", async () => {
    fetch.mockImplementation(async (url) => (
      url === "/api/auth/register"
        ? response(409, { error: "Ese usuario ya existe." })
        : response(401, { error: "Debes iniciar sesión." })
    ));

    await submitAuth("marta", "example-password", true);
    await vi.waitFor(() => expect(document.querySelector("#auth-error").hidden).toBe(false));

    expect(document.querySelector("#auth-error").textContent).toBe("Ese usuario ya existe.");
    expect(localStorage.length).toBe(0);
  });

  it("restaura una sesión del servidor y la cierra mediante la API", async () => {
    fetch.mockImplementation(async (url, options = {}) => {
      if (url === "/api/auth/me") return response(200, { username: "ana" });
      if (url === "/api/movements") {
        return response(200, {
          movements: [],
          totals: { ingreso: 0, gasto: 0, ahorro: 0, balance: 0 }
        });
      }
      if (url === "/api/auth/logout") return response(204);
      return response(401, { error: "Debes iniciar sesión." });
    });
    await loadApp();

    await vi.waitFor(() => expect(document.querySelector("#app").hidden).toBe(false));
    document.querySelector("#logout-button").click();
    await vi.waitFor(() => expect(document.querySelector("#auth-screen").hidden).toBe(false));

    expect(fetch).toHaveBeenCalledWith("/api/auth/logout", expect.objectContaining({ method: "POST" }));
    expect(localStorage.length).toBe(0);
  });
});
