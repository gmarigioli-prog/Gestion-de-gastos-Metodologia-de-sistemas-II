/*
 * Lógica del front.
 * - Maneja las dos pantallas: login/registro y la de movimientos, y alterna
 *   entre ellas según haya o no una sesión iniciada.
 * - api(): función que envuelve fetch para hablar con el servidor, enviando
 *   la cookie de sesión y convirtiendo los errores en excepciones con su mensaje.
 * - Al cargar, consulta /api/auth/me: si la sesión sigue vigente entra
 *   directo a la app, y si no muestra el login.
 * - Acciones: registrarse, iniciar y cerrar sesión (/api/auth), cargar
 *   movimientos y deshacer el último (/api/movements).
 * - No guarda nada en el navegador: los movimientos y los totales llegan
 *   calculados desde el servidor y render() solo los dibuja.
 * - formatMoney y formatDate dan formato argentino (es-AR), y escapeHtml
 *   evita que lo escrito por el usuario se interprete como HTML.
 * Trabaja junto con index.html (los elementos que busca por id) y con las
 * rutas definidas en el servidor.
 */
const authScreen = document.querySelector("#auth-screen");
const appScreen = document.querySelector("#app");
const authForm = document.querySelector("#auth-form");
const authError = document.querySelector("#auth-error");
const appError = document.querySelector("#app-error");
const userLabel = document.querySelector("#user-label");
const logoutButton = document.querySelector("#logout-button");
const undoButton = document.querySelector("#undo-button");
const form = document.querySelector("#movement-form");
const list = document.querySelector("#movement-list");
const emptyState = document.querySelector("#empty-state");
const dateInput = document.querySelector("#movement-date");

let movements = [];
let totals = { ingreso: 0, gasto: 0, ahorro: 0 };
let isRegisterMode = false;

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = new Error(data?.error || "No se pudo completar la solicitud.");
    error.status = response.status;
    throw error;
  }
  return data;
}

document.querySelector("#auth-switch").addEventListener("click", () => {
  setAuthMode(!isRegisterMode);
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = document.querySelector("#auth-username").value;
  const password = document.querySelector("#auth-password").value;
  const endpoint = isRegisterMode ? "/api/auth/register" : "/api/auth/login";

  try {
    const user = await api(endpoint, {
      method: "POST",
      body: JSON.stringify({ username, password })
    });
    authForm.reset();
    authError.hidden = true;
    await startApp(user);
  } catch (error) {
    showAuthError(error.message);
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST" });
    movements = [];
    totals = { ingreso: 0, gasto: 0, ahorro: 0 };
    showAuth();
  } catch (error) {
    showAppError(error.message);
  }
});

function setAuthMode(register) {
  isRegisterMode = register;
  document.querySelector("#auth-title").textContent = register ? "Crear cuenta" : "Iniciar sesión";
  document.querySelector("#auth-submit").textContent = register ? "Registrarme" : "Ingresar";
  document.querySelector("#auth-switch-text").textContent = register ? "¿Ya tenés cuenta?" : "¿No tenés cuenta?";
  document.querySelector("#auth-switch").textContent = register ? "Iniciá sesión" : "Registrate";
  document.querySelector("#auth-password").autocomplete = register ? "new-password" : "current-password";
  authError.hidden = true;
}

function showAuth() {
  setAuthMode(false);
  authScreen.hidden = false;
  appScreen.hidden = true;
  logoutButton.hidden = true;
  userLabel.textContent = "Iniciá sesión";
}

function showAuthError(message) {
  authError.textContent = message;
  authError.hidden = false;
}

function showAppError(message) {
  appError.textContent = message;
  appError.hidden = false;
}

async function startApp(user) {
  authScreen.hidden = true;
  appScreen.hidden = false;
  logoutButton.hidden = false;
  userLabel.textContent = `Hola, ${user.username}`;
  dateInput.value = new Date().toISOString().slice(0, 10);
  await refreshMovements();
}

async function refreshMovements() {
  const data = await api("/api/movements");
  movements = data.movements;
  totals = data.totals;
  appError.hidden = true;
  render();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const movement = {
    type: document.querySelector("#movement-type").value,
    description: document.querySelector("#movement-description").value,
    amount: Number(document.querySelector("#movement-amount").value),
    date: dateInput.value
  };

  try {
    const data = await api("/api/movements", {
      method: "POST",
      body: JSON.stringify(movement)
    });
    movements = data.movements;
    totals = data.totals;
    appError.hidden = true;
    form.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
    render();
  } catch (error) {
    showAppError(error.message);
  }
});

undoButton.addEventListener("click", async () => {
  try {
    const data = await api("/api/movements/undo", { method: "POST" });
    movements = data.movements;
    totals = data.totals;
    appError.hidden = true;
    render();
  } catch (error) {
    showAppError(error.message);
  }
});

function render() {
  document.querySelector("#income-total").textContent = formatMoney(totals.ingreso);
  document.querySelector("#expense-total").textContent = formatMoney(totals.gasto);
  document.querySelector("#savings-total").textContent = formatMoney(totals.ahorro);
  document.querySelector("#balance").textContent = formatMoney(totals.balance);
  emptyState.hidden = movements.length > 0;
  list.innerHTML = movements.map(renderMovement).join("");
  undoButton.disabled = movements.length === 0;
}

function renderMovement(movement) {
  const symbols = { ingreso: "+", gasto: "-", ahorro: "A" };
  const labels = { ingreso: "Ingreso", gasto: "Gasto", ahorro: "Ahorro" };
  const sign = movement.type === "gasto" ? "-" : "+";

  return `
    <div class="movement">
      <div class="movement-main">
        <span class="movement-icon ${movement.type}">${symbols[movement.type]}</span>
        <div>
          <div class="movement-description">${escapeHtml(movement.description)}</div>
          <div class="movement-date">${labels[movement.type]} · ${formatDate(movement.date)}</div>
        </div>
      </div>
      <span class="movement-amount ${movement.type}">${sign}${formatMoney(movement.amount)}</span>
    </div>
  `;
}

function formatMoney(value) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format(value);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "medium" }).format(new Date(`${value}T12:00:00`));
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[character]));
}

api("/api/auth/me")
  .then(startApp)
  .catch((error) => {
    showAuth();
    if (error.status !== 401) showAuthError(error.message);
  });
