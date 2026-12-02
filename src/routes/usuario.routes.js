const { Router } = require('express')
const {
  getUsuarioAll,
  getUsuarioById,
  postNewUsuario,
  putUsuarioById,
  deleteUsuarioById
} = require('../controllers/usuario.controller')

const rutas = Router()

function validarId(req, res, next) {
  const { id } = req.params
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({ error: 'El id del usuario no es válido' })
  }
  return next()
}

function esObjeto(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validarCreacion(req, res, next) {
  const { body } = req
  const campos = ['nombre', 'apellido', 'email']
  if (
    !esObjeto(body) ||
    Object.keys(body).some((campo) => !campos.includes(campo)) ||
    campos.some((campo) => typeof body[campo] !== 'string' || body[campo].trim() === '')
  ) {
    return res.status(400).json({
      error: 'Nombre, apellido y email son obligatorios'
    })
  }
  return next()
}

function validarActualizacion(req, res, next) {
  const { body } = req
  const camposTexto = ['nombre', 'apellido', 'email']
  const camposPermitidos = [...camposTexto, 'isActive']
  if (
    !esObjeto(body) ||
    Object.keys(body).length === 0 ||
    Object.keys(body).some((campo) => !camposPermitidos.includes(campo)) ||
    Object.entries(body).some(([campo, valor]) => {
      if (campo === 'isActive') return typeof valor !== 'boolean'
      return typeof valor !== 'string' || valor.trim() === ''
    })
  ) {
    return res.status(400).json({
      error: 'Se requiere al menos un campo válido para actualizar'
    })
  }
  return next()
}

rutas.get('/', getUsuarioAll)
rutas.get('/:id', validarId, getUsuarioById)
rutas.post('/', validarCreacion, postNewUsuario)
rutas.put('/:id', validarId, validarActualizacion, putUsuarioById)
rutas.delete('/:id', validarId, deleteUsuarioById)

module.exports = rutas

