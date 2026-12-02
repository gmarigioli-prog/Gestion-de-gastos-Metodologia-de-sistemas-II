const usuarioService = require('../services/usuario.service')

const estadosHttp = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  PERSISTENCE_ERROR: 500
}

function responderResultado(res, resultado, respuestaExitosa) {
  if (!resultado.ok) {
    const status = estadosHttp[resultado.code] || 500
    const body = resultado.code === 'NOT_FOUND'
      ? { msg: resultado.message }
      : { error: resultado.message }

    return res.status(status).json(body)
  }

  return respuestaExitosa(resultado.value)
}

const getUsuarioAll = async (_req, res) => {
  const resultado = await usuarioService.listar()
  return responderResultado(res, resultado, (usuarios) => res.status(200).json(usuarios))
}

const getUsuarioById = async (req, res) => {
  const resultado = await usuarioService.buscarPorId(Number(req.params.id))
  return responderResultado(res, resultado, (usuario) => res.status(200).json(usuario))
}

const postNewUsuario = async (req, res) => {
  const resultado = await usuarioService.crear(req.body)
  return responderResultado(res, resultado, (usuario) => res.status(201).json({
    msg: 'Usuario creado correctamente',
    usuario
  }))
}

const putUsuarioById = async (req, res) => {
  const resultado = await usuarioService.actualizar(Number(req.params.id), req.body)
  return responderResultado(res, resultado, (usuario) => res.status(200).json({
    msg: 'Usuario modificado correctamente',
    usuario
  }))
}

const deleteUsuarioById = async (req, res) => {
  const resultado = await usuarioService.eliminar(Number(req.params.id))
  return responderResultado(res, resultado, (usuario) => res.status(200).json({
    msg: 'Usuario eliminado correctamente',
    usuario
  }))
}

module.exports = {
  getUsuarioAll,
  getUsuarioById,
  postNewUsuario,
  putUsuarioById,
  deleteUsuarioById
}
