import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const usuarioRoutes = require('../../src/routes/usuario.routes');
let server;
let baseUrl;

beforeEach(async () => {
  const app = express();
  app.use(express.json());
  app.use('/usuarios', usuarioRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/usuarios`;
});

afterEach(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

describe('rutas de usuarios', () => {
  it('rechaza ids que no son enteros positivos antes de llamar al controlador', async () => {
    const response = await fetch(`${baseUrl}/1abc`);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'El id del usuario no es válido'
    });
  });

  it('valida los datos de creación antes de delegar al controlador', async () => {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nombre: 'Ana' })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Nombre, apellido y email son obligatorios'
    });
  });

  it('rechaza actualizaciones vacías o con campos ajenos al usuario', async () => {
    const response = await fetch(`${baseUrl}/1`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 2 })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Se requiere al menos un campo válido para actualizar'
    });
  });
});
