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

function movementState(movements) {
  const totals = movements.reduce((result, movement) => {
    result[movement.type] += movement.amount;
    return result;
  }, { ingreso: 0, gasto: 0, ahorro: 0 });
  totals.balance = totals.ingreso - totals.gasto - totals.ahorro;
  return { movements: [...movements], totals };
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("Movimientos", () => {
  it("envía altas y deshacer al backend y muestra la respuesta", async () => {
    let movements = [];
    fetch.mockImplementation(async (url, options = {}) => {
      if (url === "/api/auth/me") return response(200, { username: "ana" });
      if (url === "/api/movements" && options.method === "POST") {
        movements = [{ ...JSON.parse(options.body), id: 1 }, ...movements];
        return response(201, movementState(movements));
      }
      if (url === "/api/movements/undo") {
        movements = movements.slice(1);
        return response(200, movementState(movements));
      }
      if (url === "/api/movements") return response(200, movementState(movements));
      return response(401, { error: "Debes iniciar sesión." });
    });

    await loadApp();
    await vi.waitFor(() => expect(document.querySelector("#app").hidden).toBe(false));

    document.querySelector("#movement-type").value = "ingreso";
    document.querySelector("#movement-description").value = "Sueldo";
    document.querySelector("#movement-amount").value = "1000000";
    document.querySelector("#movement-date").value = "2026-11-27";
    document.querySelector("#movement-form").dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true })
    );

    await vi.waitFor(() => expect(document.querySelector(".movement-description")?.textContent).toBe("Sueldo"));
    expect(fetch).toHaveBeenCalledWith("/api/movements", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        type: "ingreso",
        description: "Sueldo",
        amount: 1000000,
        date: "2026-11-27"
      })
    }));
    expect(document.querySelector("#income-total").textContent).toContain("1.000.000");
    expect(localStorage.length).toBe(0);

    document.querySelector("#undo-button").click();
    await vi.waitFor(() => expect(document.querySelector("#empty-state").hidden).toBe(false));
    expect(fetch).toHaveBeenCalledWith("/api/movements/undo", expect.objectContaining({ method: "POST" }));
    expect(localStorage.length).toBe(0);
  });
});
