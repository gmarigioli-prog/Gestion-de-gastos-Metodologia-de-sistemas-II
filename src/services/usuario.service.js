const usuarioRepository = require('../repositories/usuario.repository')

function resultadoError(code, message, cause) {
  return { ok: false, code, message, cause }
}

function validarId(id) {
  return Number.isSafeInteger(id) && id > 0
}

function validarDatosUsuario(datos) {
  return datos !== null &&
    typeof datos === 'object' &&
    !Array.isArray(datos) &&
    typeof datos.nombre === 'string' && datos.nombre.trim() !== '' &&
    typeof datos.apellido === 'string' && datos.apellido.trim() !== '' &&
    typeof datos.email === 'string' && datos.email.trim() !== ''
}

function validarCambios(cambios) {
  if (!cambios || typeof cambios !== 'object' || Array.isArray(cambios)) {
    return false
  }

  const campos = Object.keys(cambios)
  return campos.length > 0 && campos.every((campo) => {
    if (campo === 'isActive') return typeof cambios[campo] === 'boolean'
    return ['nombre', 'apellido', 'email'].includes(campo) &&
      typeof cambios[campo] === 'string' &&
      cambios[campo].trim() !== ''
  })
}

function crearUsuarioService(repository = usuarioRepository) {
  return {
    async listar() {
      try {
        return { ok: true, value: await repository.listar() }
      } catch (error) {
        return resultadoError(
          'PERSISTENCE_ERROR',
          'No se pudieron obtener los datos de los usuarios',
          error
        )
      }
    },

    async buscarPorId(id) {
      if (!validarId(id)) {
        return resultadoError('VALIDATION_ERROR', 'El id del usuario no es válido')
      }

      try {
        const usuario = await repository.buscarPorId(id)
        if (!usuario) {
          return resultadoError('NOT_FOUND', `No existe el usuario con el id ${id}`)
        }
        return { ok: true, value: usuario }
      } catch (error) {
        return resultadoError(
          'PERSISTENCE_ERROR',
          'No se pudo obtener el detalle del usuario',
          error
        )
      }
    },

    async crear(datos) {
      if (!validarDatosUsuario(datos)) {
        return resultadoError('VALIDATION_ERROR', 'Nombre, apellido y email son obligatorios')
      }

      const fecha = new Date().toISOString().split('T')[0]
      try {
        const usuario = await repository.crear({
          nombre: datos.nombre,
          apellido: datos.apellido,
          email: datos.email,
          fechaAlta: fecha,
          modificacion: fecha,
          isActive: true
        })
        return { ok: true, value: usuario }
      } catch (error) {
        return resultadoError('PERSISTENCE_ERROR', 'No se pudo crear el usuario', error)
      }
    },

    async actualizar(id, cambios) {
      if (!validarId(id)) {
        return resultadoError('VALIDATION_ERROR', 'El id del usuario no es válido')
      }
      if (!validarCambios(cambios)) {
        return resultadoError(
          'VALIDATION_ERROR',
          'Se requiere al menos un campo válido para actualizar'
        )
      }

      try {
        const usuario = await repository.actualizar(id, {
          ...cambios,
          modificacion: new Date().toISOString().split('T')[0]
        })
        if (!usuario) {
          return resultadoError('NOT_FOUND', `No existe el usuario con id ${id}`)
        }
        return { ok: true, value: usuario }
      } catch (error) {
        return resultadoError('PERSISTENCE_ERROR', 'No se pudo modificar el usuario', error)
      }
    },

    async eliminar(id) {
      if (!validarId(id)) {
        return resultadoError('VALIDATION_ERROR', 'El id del usuario no es válido')
      }

      try {
        const usuario = await repository.eliminar(id)
        if (!usuario) {
          return resultadoError('NOT_FOUND', `No existe el usuario con id ${id}`)
        }
        return { ok: true, value: usuario }
      } catch (error) {
        return resultadoError('PERSISTENCE_ERROR', 'No se pudo eliminar el usuario', error)
      }
    }
  }
}

module.exports = {
  ...crearUsuarioService(),
  crearUsuarioService
}