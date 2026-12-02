const fs = require('node:fs').promises
const path = require('node:path')

const archivoUsuarios = path.resolve(__dirname, '../../data/usuarios.json')

async function leerUsuarios() {
  try {
    const data = await fs.readFile(archivoUsuarios, 'utf8')
    const usuarios = JSON.parse(data)
    if (!Array.isArray(usuarios)) {
      throw new TypeError('El archivo de usuarios debe contener una lista')
    }
    return usuarios
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function guardarUsuarios(usuarios) {
  await fs.writeFile(archivoUsuarios, JSON.stringify(usuarios, null, 2), 'utf8')
}

async function listar() {
  return leerUsuarios()
}

async function buscarPorId(id) {
  const usuarios = await leerUsuarios()
  return usuarios.find((usuario) => usuario.id === id) || null
}

async function crear(datosUsuario) {
  const usuarios = await leerUsuarios()
  const ids = usuarios.map((usuario) => usuario.id)
  const nuevoUsuario = {
    id: (ids.length > 0 ? Math.max(...ids) : 0) + 1,
    ...datosUsuario
  }

  usuarios.push(nuevoUsuario)
  await guardarUsuarios(usuarios)
  return nuevoUsuario
}

async function actualizar(id, cambios) {
  const usuarios = await leerUsuarios()
  const indice = usuarios.findIndex((usuario) => usuario.id === id)
  if (indice === -1) return null

  usuarios[indice] = { ...usuarios[indice], ...cambios }
  await guardarUsuarios(usuarios)
  return usuarios[indice]
}

async function eliminar(id) {
  const usuarios = await leerUsuarios()
  const indice = usuarios.findIndex((usuario) => usuario.id === id)
  if (indice === -1) return null

  const [usuarioEliminado] = usuarios.splice(indice, 1)
  await guardarUsuarios(usuarios)
  return usuarioEliminado
}

module.exports = {
  listar,
  buscarPorId,
  crear,
  actualizar,
  eliminar
}