const MOVEMENT_TYPES = new Set(["ingreso", "gasto", "ahorro"]);

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function movementResponse(database, userId) {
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

export function createMovementController(database) {
  const createMovement = database.transaction((userId, movement) => {
    const previousState = database.prepare(`
      SELECT id, type, description, amount, date, created_at
      FROM movements
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
    `).all(userId);

    database.prepare(`
      INSERT INTO movement_mementos (user_id, state_json)
      VALUES (?, ?)
    `).run(userId, JSON.stringify(previousState));
    database.prepare(`
      INSERT INTO movements (user_id, type, description, amount, date)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, movement.type, movement.description, movement.amount, movement.date);
  });

  const restorePreviousState = database.transaction((userId) => {
    const memento = database.prepare(`
      SELECT id, state_json
      FROM movement_mementos
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 1
    `).get(userId);
    if (!memento) return false;

    const previousState = JSON.parse(memento.state_json);
    database.prepare("DELETE FROM movements WHERE user_id = ?").run(userId);
    const restoreMovement = database.prepare(`
      INSERT INTO movements (id, user_id, type, description, amount, date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const movement of previousState) {
      restoreMovement.run(
        movement.id,
        userId,
        movement.type,
        movement.description,
        movement.amount,
        movement.date,
        movement.created_at
      );
    }
    database.prepare("DELETE FROM movement_mementos WHERE id = ?").run(memento.id);
    return true;
  });

  function list(request, response) {
    return response.json(movementResponse(database, request.userId));
  }

  function create(request, response) {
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

    createMovement(request.userId, {
      type,
      description: description.trim(),
      amount,
      date
    });
    return response.status(201).json(movementResponse(database, request.userId));
  }

  function undo(request, response) {
    if (!restorePreviousState(request.userId)) {
      return response.status(404).json({ error: "No hay movimientos para deshacer." });
    }
    return response.json(movementResponse(database, request.userId));
  }

  return { list, create, undo };
}
