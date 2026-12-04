/**
 * Validación de los datos de una cita en el servidor.
 *
 * Se ejecuta ANTES del controlador en POST /api/citas y PUT /api/citas/:id.
 * Aunque el navegador ya valida el formulario, el servidor vuelve a validar
 * todo porque cualquiera puede enviar peticiones sin usar la página
 * (Postman, Thunder Client, curl...).
 *
 *  1. Limpia los datos (quita espacios de sobra, pasa el correo a minúsculas...).
 *  2. Revisa formato: obligatorios, longitudes, correo, teléfono, fecha y hora.
 *  3. Revisa reglas que dependen de la base de datos:
 *     - que el servicio y la oficina existan,
 *     - que la oficina abra ese día y a esa hora,
 *     - que el horario no esté ocupado por otra cita.
 *
 * Si algo falla responde 400 (datos inválidos) o 409 (horario ocupado)
 * con un objeto { mensaje, errores: { campo: "explicación" } }.
 */
const Catalogo = require('../models/catalogo.model');
const Cita = require('../models/cita.model');
const {
  NOMBRES_DIA, hoyLocal, minutosAhora, esFechaValida,
  diaSemana, aMinutos, aHora, unirLista,
} = require('../utils/fechas');

const DURACION_SESION = 60; // minutos
const ESTADOS = ['Pendiente', 'Confirmada'];

const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REGEX_TELEFONO = /^\d{10}$/;
const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d(:00)?$/;
const REGEX_ID = /^[1-9]\d{0,9}$/;

const texto = (valor) => (valor === undefined || valor === null ? '' : String(valor).trim());

/** Paso 1: normaliza lo que llega en el cuerpo de la petición. */
function limpiar(cuerpo = {}) {
  return {
    nombre_paciente: texto(cuerpo.nombre_paciente).replace(/\s+/g, ' '),
    correo: texto(cuerpo.correo).toLowerCase(),
    telefono: texto(cuerpo.telefono).replace(/[\s()-]/g, ''),
    servicio_id: texto(cuerpo.servicio_id),
    oficina_id: texto(cuerpo.oficina_id),
    fecha: texto(cuerpo.fecha),
    hora: texto(cuerpo.hora),
    motivo: texto(cuerpo.motivo),
    estado: texto(cuerpo.estado) || 'Pendiente',
  };
}

/** Paso 2: reglas de formato. Devuelve { campo: mensaje } con los errores. */
function validarFormato(d, hoy = hoyLocal()) {
  const errores = {};

  if (!d.nombre_paciente) {
    errores.nombre_paciente = 'El nombre es obligatorio.';
  } else if (d.nombre_paciente.length < 3 || d.nombre_paciente.length > 100) {
    errores.nombre_paciente = 'El nombre debe tener entre 3 y 100 caracteres.';
  } else if (!REGEX_NOMBRE.test(d.nombre_paciente)) {
    errores.nombre_paciente = 'El nombre solo puede llevar letras y espacios.';
  }

  if (!d.correo) {
    errores.correo = 'El correo es obligatorio.';
  } else if (d.correo.length > 120 || !REGEX_CORREO.test(d.correo)) {
    errores.correo = 'Escribe un correo válido, por ejemplo nombre@dominio.com.';
  }

  if (!d.telefono) {
    errores.telefono = 'El teléfono es obligatorio.';
  } else if (!REGEX_TELEFONO.test(d.telefono)) {
    errores.telefono = 'El teléfono debe tener exactamente 10 dígitos.';
  }

  if (!d.servicio_id) {
    errores.servicio_id = 'Elige el tipo de terapia.';
  } else if (!REGEX_ID.test(d.servicio_id)) {
    errores.servicio_id = 'El tipo de terapia no es válido.';
  }

  if (!d.oficina_id) {
    errores.oficina_id = 'Elige una oficina.';
  } else if (!REGEX_ID.test(d.oficina_id)) {
    errores.oficina_id = 'La oficina no es válida.';
  }

  if (!d.fecha) {
    errores.fecha = 'La fecha es obligatoria.';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) {
    errores.fecha = 'La fecha debe tener el formato AAAA-MM-DD.';
  } else if (!esFechaValida(d.fecha)) {
    errores.fecha = 'Esa fecha no existe en el calendario.';
  } else if (d.fecha < hoy) {
    errores.fecha = 'La fecha no puede ser anterior a hoy.';
  }

  if (!d.hora) {
    errores.hora = 'La hora es obligatoria.';
  } else if (!REGEX_HORA.test(d.hora)) {
    errores.hora = 'La hora no es válida (formato HH:MM).';
  }

  if (d.motivo.length > 500) {
    errores.motivo = 'El motivo no puede pasar de 500 caracteres.';
  }

  if (!ESTADOS.includes(d.estado)) {
    errores.estado = 'El estado debe ser Pendiente o Confirmada.';
  }

  return errores;
}

/** Paso 3b: ¿la oficina atiende ese día y a esa hora? Devuelve null si todo está bien. */
function revisarHorario(oficina, fecha, hora, ahora = new Date()) {
  const dia = diaSemana(fecha);
  const turno = oficina.horarios.find((h) => h.dia_semana === dia);

  if (!turno) {
    const dias = unirLista(oficina.horarios.map((h) => NOMBRES_DIA[h.dia_semana]));
    return {
      campo: 'fecha',
      mensaje: `${oficina.nombre} no atiende en ${NOMBRES_DIA[dia]}. Días de atención: ${dias}.`,
    };
  }

  const inicio = aMinutos(hora);
  const apertura = aMinutos(turno.hora_apertura);
  const cierre = aMinutos(turno.hora_cierre);
  if (inicio < apertura || inicio + DURACION_SESION > cierre) {
    return {
      campo: 'hora',
      mensaje: `El ${NOMBRES_DIA[dia]} ${oficina.nombre} atiende de ${aHora(apertura)} a ${aHora(cierre)}. ` +
               `Elige una hora entre ${aHora(apertura)} y ${aHora(cierre - DURACION_SESION)}.`,
    };
  }

  if (fecha === hoyLocal(ahora) && inicio <= minutosAhora(ahora)) {
    return { campo: 'hora', mensaje: 'Esa hora ya pasó. Elige una hora posterior.' };
  }

  return null;
}

function responder(res, estadoHttp, errores) {
  return res.status(estadoHttp).json({
    mensaje: estadoHttp === 409 ? 'El horario ya está ocupado.' : 'Revisa los datos de la cita.',
    errores,
  });
}

/** Middleware de Express. */
async function validarCita(req, res, next) {
  try {
    const datos = limpiar(req.body || {});

    // Paso 2: formato
    const errores = validarFormato(datos);
    if (Object.keys(errores).length > 0) return responder(res, 400, errores);

    datos.hora = datos.hora.slice(0, 5);
    datos.servicio_id = Number(datos.servicio_id);
    datos.oficina_id = Number(datos.oficina_id);

    // Paso 3: reglas que consultan la base de datos
    if (!(await Catalogo.existeServicio(datos.servicio_id))) {
      errores.servicio_id = 'El tipo de terapia elegido no existe.';
    }

    const oficina = await Catalogo.obtenerOficina(datos.oficina_id);
    if (!oficina) {
      errores.oficina_id = 'La oficina elegida no existe.';
    } else {
      const problema = revisarHorario(oficina, datos.fecha, datos.hora);
      if (problema) errores[problema.campo] = problema.mensaje;
    }

    if (Object.keys(errores).length > 0) return responder(res, 400, errores);

    const idActual = req.params.id ? Number(req.params.id) : 0;
    if (await Cita.horarioOcupado(datos.oficina_id, datos.fecha, datos.hora, idActual)) {
      return responder(res, 409, {
        hora: `Ya hay una cita en ${oficina.nombre} el ${datos.fecha.split('-').reverse().join('/')} a las ${datos.hora}. Elige otro horario.`,
      });
    }

    // Datos limpios y validados, listos para el controlador
    req.cita = { ...datos, motivo: datos.motivo || null };
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { validarCita, limpiar, validarFormato, revisarHorario, DURACION_SESION };
