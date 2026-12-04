/*
 * Conexión con la base de datos SQLite.
 * - Abre el archivo de la base (por defecto data/finanzapp.db, o la ruta
 *   de la variable DATABASE_PATH) y lo crea si no existe.
 * - Activa las claves foráneas para que funcionen las relaciones entre tablas.
 * - Ejecuta schema.sql para crear las tablas que falten.
 * Exporta `database`, que usan los demás archivos para consultar y guardar datos.
 */
import Database from "better-sqlite3";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databasePath = path.resolve(process.env.DATABASE_PATH || "data/finanzapp.db");
const schemaPath = fileURLToPath(new URL("./schema.sql", import.meta.url));

mkdirSync(path.dirname(databasePath), { recursive: true });

export const database = new Database(databasePath);
database.pragma("foreign_keys = ON");
database.exec(readFileSync(schemaPath, "utf8"));
