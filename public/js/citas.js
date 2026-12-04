/**
 * Kardia Kai nus · Lógica del navegador para el módulo de citas
 *
 * - Pide los catálogos y las citas a la API con fetch().
 * - Valida el formulario antes de enviarlo (validación del cliente).
 * - Muestra junto a cada campo los errores que devuelve el servidor.
 * - Ver, Editar y Eliminar se hacen desde los botones de cada fila.
 *
 * Para comprobar la validación del SERVIDOR desde la página, abre
 *   http://localhost:3000/citas.html?validacion=servidor
 * En ese modo el navegador no valida y manda los datos tal cual.
 */
'use strict';

const API = '/api';
const DURACION_SESION = 60; // minutos
const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const CAMPOS = ['nombre_paciente', 'correo', 'telefono', 'servicio_id', 'oficina_id',
                'fecha', 'hora', 'estado', 'motivo'];
const VALIDAR_EN_NAVEGADOR = new URLSearchParams(location.search).get('validacion') !== 'servidor';

const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REGEX_TELEFONO = /^\d{10}$/;
const REGEX_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const estado = { servicios: [], oficinas: [], editandoId: null, idAEliminar: null };

const $ = (selector) => document.querySelector(selector);
const form = $('#form-cita');
const aviso = $('#aviso');
const btnGuardar = $('#btn-guardar');
const btnCancelar = $('#btn-cancelar');
const cuerpoTabla = $('#cuerpo-tabla');
const dialogoDetalle = $('#dialogo-detalle');
const dialogoEliminar = $('#dialogo-eliminar');

/* ------------------------------------------------------------------ */
/*  Fechas y horas                                                     */
/* ------------------------------------------------------------------ */

const dosDigitos = (n) => String(n).padStart(2, '0');

function hoyLocal() {
  const a = new Date();
  return `${a.getFullYear()}-${dosDigitos(a.getMonth() + 1)}-${dosDigitos(a.getDate())}`;
}

function minutosAhora() {
  const a = new Date();
  return a.getHours() * 60 + a.getMinutes();
}

function esFechaValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

function diaSemana(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return dia === 0 ? 7 : dia;
}

const aMinutos = (hora) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};
const aHora = (min) => `${dosDigitos(Math.floor(min / 60))}:${dosDigitos(min % 60)}`;

function unirLista(elementos) {
  if (elementos.length <= 1) return elementos.join('');
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`;
}

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const DIAS_CORTOS = ['', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/** "2027-01-11" → "lun 11/01/2027" */
function fechaLegible(texto) {
  const [a, m, d] = texto.split('-');
  return `${DIAS_CORTOS[diaSemana(texto)]} ${d}/${m}/${a}`;
}

/** "Lunes a viernes, 09:00 a 19:00 · Sábado, 09:00 a 14:00" */
function describirHorario(horarios) {
  const grupos = [];
  for (const h of horarios) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.apertura === h.hora_apertura && ultimo.cierre === h.hora_cierre) {
      ultimo.dias.push(h.dia_semana);
    } else {
      grupos.push({ dias: [h.dia_semana], apertura: h.hora_apertura, cierre: h.hora_cierre });
    }
  }
  return grupos.map((g) => {
    const seguidos = g.dias.every((d, i) => i === 0 || d === g.dias[i - 1] + 1);
    const dias = g.dias.length >= 3 && seguidos
      ? `${DIAS[g.dias[0]]} a ${DIAS[g.dias[g.dias.length - 1]]}`
      : unirLista(g.dias.map((d) => DIAS[d]));
    return `${mayuscula(dias)}, ${g.apertura} a ${g.cierre}`;
  }).join(' · ');
}

/* ------------------------------------------------------------------ */
/*  Comunicación con la API                                            */
/* ------------------------------------------------------------------ */

async function pedir(ruta, opciones = {}) {
  const respuesta = await fetch(API + ruta, {
    ...opciones,
    headers: { 'Content-Type': 'application/json' },
  });

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const error = new Error((datos && datos.mensaje) || `Error ${respuesta.status}`);
    error.estado = respuesta.status;
    error.errores = (datos && datos.errores) || {};
    throw error;
  }
  return datos;
}

/* ------------------------------------------------------------------ */
/*  Validación del cliente (las mismas reglas que el servidor)         */
/* ------------------------------------------------------------------ */

function leerFormulario() {
  const f = Object.fromEntries(new FormData(form));
  return {
    nombre_paciente: (f.nombre_paciente || '').trim().replace(/\s+/g, ' '),
    correo: (f.correo || '').trim().toLowerCase(),
    telefono: (f.telefono || '').replace(/[\s()-]/g, ''),
    servicio_id: f.servicio_id || '',
    oficina_id: f.oficina_id || '',
    fecha: f.fecha || '',
    hora: (f.hora || '').slice(0, 5),
    motivo: (f.motivo || '').trim(),
    estado: f.estado || 'Pendiente',
  };
}

function revisarHorario(oficina, fecha, hora) {
  const dia = diaSemana(fecha);
  const turno = oficina.horarios.find((h) => h.dia_semana === dia);
  if (!turno) {
    const dias = unirLista(oficina.horarios.map((h) => DIAS[h.dia_semana]));
    return { campo: 'fecha', mensaje: `${oficina.nombre} no atiende en ${DIAS[dia]}. Días de atención: ${dias}.` };
  }
  const inicio = aMinutos(hora);
  const apertura = aMinutos(turno.hora_apertura);
  const cierre = aMinutos(turno.hora_cierre);
  if (inicio < apertura || inicio + DURACION_SESION > cierre) {
    return {
      campo: 'hora',
      mensaje: `El ${DIAS[dia]} ${oficina.nombre} atiende de ${aHora(apertura)} a ${aHora(cierre)}. ` +
               `Elige una hora entre ${aHora(apertura)} y ${aHora(cierre - DURACION_SESION)}.`,
    };
  }
  if (fecha === hoyLocal() && inicio <= minutosAhora()) {
    return { campo: 'hora', mensaje: 'Esa hora ya pasó. Elige una hora posterior.' };
  }
  return null;
}

function validarFormulario(d) {
  const errores = {};

  if (!d.nombre_paciente) errores.nombre_paciente = 'El nombre es obligatorio.';
  else if (d.nombre_paciente.length < 3 || d.nombre_paciente.length > 100)
    errores.nombre_paciente = 'El nombre debe tener entre 3 y 100 caracteres.';
  else if (!REGEX_NOMBRE.test(d.nombre_paciente))
    errores.nombre_paciente = 'El nombre solo puede llevar letras y espacios.';

  if (!d.correo) errores.correo = 'El correo es obligatorio.';
  else if (d.correo.length > 120 || !REGEX_CORREO.test(d.correo))
    errores.correo = 'Escribe un correo válido, por ejemplo nombre@dominio.com.';

  if (!d.telefono) errores.telefono = 'El teléfono es obligatorio.';
  else if (!REGEX_TELEFONO.test(d.telefono))
    errores.telefono = 'El teléfono debe tener exactamente 10 dígitos.';

  if (!d.servicio_id) errores.servicio_id = 'Elige el tipo de terapia.';
  if (!d.oficina_id) errores.oficina_id = 'Elige una oficina.';

  if (!d.fecha) errores.fecha = 'La fecha es obligatoria.';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) errores.fecha = 'La fecha debe tener el formato AAAA-MM-DD.';
  else if (!esFechaValida(d.fecha)) errores.fecha = 'Esa fecha no existe en el calendario.';
  else if (d.fecha < hoyLocal()) errores.fecha = 'La fecha no puede ser anterior a hoy.';

  if (!d.hora) errores.hora = 'La hora es obligatoria.';
  else if (!REGEX_HORA.test(d.hora)) errores.hora = 'La hora no es válida (formato HH:MM).';

  if (d.motivo.length > 500) errores.motivo = 'El motivo no puede pasar de 500 caracteres.';

  // Horario de la oficina, con los datos que ya mandó el servidor
  if (!errores.oficina_id && !errores.fecha && !errores.hora) {
    const oficina = estado.oficinas.find((o) => String(o.id) === d.oficina_id);
    const problema = oficina && revisarHorario(oficina, d.fecha, d.hora);
    if (problema) errores[problema.campo] = problema.mensaje;
  }

  return errores;
}

function limpiarErrores() {
  for (const campo of CAMPOS) {
    const salida = document.getElementById(`error-${campo}`);
    if (salida) salida.textContent = '';
    document.getElementById(campo)?.removeAttribute('aria-invalid');
  }
}

/** Escribe cada error bajo su campo. Devuelve true si marcó algún campo. */
function mostrarErrores(errores) {
  let primero = null;
  for (const [campo, mensaje] of Object.entries(errores)) {
    const salida = document.getElementById(`error-${campo}`);
    const control = document.getElementById(campo);
    if (!salida || !control) continue;
    salida.textContent = mensaje;
    control.setAttribute('aria-invalid', 'true');
    if (campo === 'estado') $('#campo-estado').hidden = false;
    primero = primero || control;
  }
  if (primero) primero.focus(); // el navegador desplaza la página hasta el campo
  return primero !== null;
}

/* ------------------------------------------------------------------ */
/*  Mensajes                                                           */
/* ------------------------------------------------------------------ */

function mostrarAviso(texto, tipo = 'info', desplazar = true) {
  aviso.textContent = texto;
  aviso.className = `aviso aviso--${tipo}`;
  aviso.hidden = false;
  if (desplazar) aviso.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function ocultarAviso() {
  aviso.hidden = true;
  aviso.textContent = '';
}

/* ------------------------------------------------------------------ */
/*  READ: catálogos y lista de citas                                   */
/* ------------------------------------------------------------------ */

function llenarSelect(select, elementos, textoVacio) {
  select.replaceChildren(
    new Option(textoVacio, ''),
    ...elementos.map((e) => new Option(e.nombre, e.id))
  );
}

async function cargarCatalogos() {
  const [servicios, oficinas] = await Promise.all([pedir('/servicios'), pedir('/oficinas')]);
  estado.servicios = servicios;
  estado.oficinas = oficinas;
  llenarSelect($('#servicio_id'), servicios, 'Elige una terapia');
  llenarSelect($('#oficina_id'), oficinas, 'Elige una oficina');
}

function mostrarHorarioOficina() {
  const oficina = estado.oficinas.find((o) => String(o.id) === $('#oficina_id').value);
  $('#horario-oficina').textContent = oficina ? `Horario: ${describirHorario(oficina.horarios)}` : '';
}

function celda(fila, contenido, clase) {
  const td = document.createElement('td');
  td.textContent = contenido; // textContent evita inyectar HTML
  if (clase) td.className = clase;
  fila.append(td);
  return td;
}

function botonAccion(texto, accion, cita, peligro = false) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = peligro ? 'accion accion--peligro' : 'accion';
  boton.textContent = texto;
  boton.dataset.accion = accion;
  boton.dataset.id = cita.id;
  boton.setAttribute('aria-label', `${texto} la cita de ${cita.nombre_paciente}`);
  return boton;
}

function pintarTabla(citas) {
  cuerpoTabla.replaceChildren();
  $('#sin-citas').hidden = citas.length > 0;

  for (const cita of citas) {
    const fila = document.createElement('tr');
    fila.dataset.id = cita.id;
    celda(fila, cita.id);
    celda(fila, cita.nombre_paciente, 'paciente');
    celda(fila, cita.servicio, 'terapia');
    celda(fila, cita.oficina);
    celda(fila, fechaLegible(cita.fecha));
    celda(fila, cita.hora);

    const etiqueta = document.createElement('span');
    etiqueta.className = cita.estado === 'Confirmada' ? 'etiqueta etiqueta--confirmada' : 'etiqueta';
    etiqueta.textContent = cita.estado;
    celda(fila, '').append(etiqueta);

    const acciones = document.createElement('div');
    acciones.className = 'acciones-fila';
    acciones.append(
      botonAccion('Ver', 'ver', cita),
      botonAccion('Editar', 'editar', cita),
      botonAccion('Eliminar', 'eliminar', cita, true)
    );
    celda(fila, '').append(acciones);

    cuerpoTabla.append(fila);
  }
}

async function cargarCitas() {
  try {
    pintarTabla(await pedir('/citas'));
  } catch (error) {
    mostrarAviso(`No se pudieron cargar las citas: ${error.message}`, 'error');
  }
}

function resaltarFila(id) {
  const fila = cuerpoTabla.querySelector(`tr[data-id="${id}"]`);
  if (!fila) return;
  fila.classList.add('resaltada');
  setTimeout(() => fila.classList.remove('resaltada'), 5000);
}

/* ------------------------------------------------------------------ */
/*  READ (una): ventana de detalle                                     */
/* ------------------------------------------------------------------ */

async function verDetalle(id) {
  try {
    const cita = await pedir(`/citas/${id}`);
    const datos = [
      ['Id', cita.id],
      ['Paciente', cita.nombre_paciente],
      ['Correo', cita.correo],
      ['Teléfono', cita.telefono],
      ['Terapia', cita.servicio],
      ['Oficina', cita.oficina],
      ['Fecha', fechaLegible(cita.fecha)],
      ['Hora', cita.hora],
      ['Estado', cita.estado],
      ['Motivo', cita.motivo || '—'],
      ['Registrada', cita.creada_en],
      ['Última modificación', cita.actualizada_en],
    ];
    const lista = $('#detalle');
    lista.replaceChildren();
    for (const [nombre, valor] of datos) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = nombre;
      dd.textContent = valor;
      lista.append(dt, dd);
    }
    dialogoDetalle.showModal();
  } catch (error) {
    mostrarAviso(error.message, 'error');
    if (error.estado === 404) cargarCitas();
  }
}

/* ------------------------------------------------------------------ */
/*  CREATE y UPDATE: formulario                                        */
/* ------------------------------------------------------------------ */

function actualizarContador() {
  $('#contador-motivo').textContent = `${$('#motivo').value.length} / 500`;
}

function modoNuevo() {
  estado.editandoId = null;
  form.reset();
  limpiarErrores();
  $('#titulo-formulario').textContent = 'Nueva cita';
  btnGuardar.textContent = 'Agendar cita';
  btnCancelar.hidden = true;
  $('#campo-estado').hidden = true;
  mostrarHorarioOficina();
  actualizarContador();
}

async function editar(id) {
  try {
    const cita = await pedir(`/citas/${id}`);
    modoNuevo();
    estado.editandoId = cita.id;
    for (const campo of CAMPOS) {
      form.elements[campo].value = cita[campo] ?? '';
    }
    $('#titulo-formulario').textContent = `Editar cita #${cita.id}`;
    btnGuardar.textContent = 'Guardar cambios';
    btnCancelar.hidden = false;
    $('#campo-estado').hidden = false;
    mostrarHorarioOficina();
    actualizarContador();
    ocultarAviso();
    $('#formulario-cita').scrollIntoView({ behavior: 'smooth' });
    $('#nombre_paciente').focus({ preventScroll: true });
  } catch (error) {
    mostrarAviso(error.message, 'error');
    if (error.estado === 404) cargarCitas();
  }
}

async function guardar(evento) {
  evento.preventDefault();
  limpiarErrores();

  const datos = leerFormulario();
  if (VALIDAR_EN_NAVEGADOR) {
    const errores = validarFormulario(datos);
    if (Object.keys(errores).length > 0) {
      mostrarAviso('Revisa los campos marcados en rojo.', 'error', false);
      mostrarErrores(errores);
      return;
    }
  }

  const editando = estado.editandoId !== null;
  btnGuardar.disabled = true;
  btnGuardar.textContent = 'Guardando…';

  try {
    const respuesta = editando
      ? await pedir(`/citas/${estado.editandoId}`, { method: 'PUT', body: JSON.stringify(datos) })
      : await pedir('/citas', { method: 'POST', body: JSON.stringify(datos) });

    modoNuevo();
    await cargarCitas();
    mostrarAviso(`${respuesta.mensaje} (id ${respuesta.cita.id})`, 'exito');
    resaltarFila(respuesta.cita.id);
  } catch (error) {
    const general = error.errores && error.errores.general;
    mostrarAviso(general ? `${error.message} ${general}` : error.message, 'error', false);
    if (!mostrarErrores(error.errores || {})) aviso.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = estado.editandoId !== null ? 'Guardar cambios' : 'Agendar cita';
  }
}

/* ------------------------------------------------------------------ */
/*  DELETE: confirmación y borrado                                     */
/* ------------------------------------------------------------------ */

function pedirConfirmacion(id) {
  const fila = cuerpoTabla.querySelector(`tr[data-id="${id}"]`);
  const [, paciente, , oficina, fecha, hora] = [...fila.cells].map((c) => c.textContent);
  estado.idAEliminar = id;
  $('#texto-eliminar').textContent =
    `Se eliminará la cita de ${paciente} del ${fecha} a las ${hora} en ${oficina}. Esta acción no se puede deshacer.`;
  dialogoEliminar.showModal();
  $('#btn-no-eliminar').focus();
}

async function eliminar() {
  const id = estado.idAEliminar;
  dialogoEliminar.close();
  try {
    const respuesta = await pedir(`/citas/${id}`, { method: 'DELETE' });
    if (String(estado.editandoId) === String(id)) modoNuevo();
    await cargarCitas();
    mostrarAviso(respuesta.mensaje, 'exito');
  } catch (error) {
    mostrarAviso(error.message, 'error');
    cargarCitas();
  }
}

/* ------------------------------------------------------------------ */
/*  Arranque                                                           */
/* ------------------------------------------------------------------ */

function conectarEventos() {
  form.addEventListener('submit', guardar);
  btnCancelar.addEventListener('click', () => { modoNuevo(); ocultarAviso(); });
  $('#btn-recargar').addEventListener('click', cargarCitas);
  $('#oficina_id').addEventListener('change', mostrarHorarioOficina);
  $('#motivo').addEventListener('input', actualizarContador);

  // Al corregir un campo se quita su mensaje de error
  form.addEventListener('input', (e) => {
    const campo = e.target.name;
    if (!campo) return;
    e.target.removeAttribute('aria-invalid');
    const salida = document.getElementById(`error-${campo}`);
    if (salida) salida.textContent = '';
  });

  cuerpoTabla.addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-accion]');
    if (!boton) return;
    const { accion, id } = boton.dataset;
    if (accion === 'ver') verDetalle(id);
    if (accion === 'editar') editar(id);
    if (accion === 'eliminar') pedirConfirmacion(id);
  });

  $('#btn-confirmar-eliminar').addEventListener('click', eliminar);
  $('#btn-no-eliminar').addEventListener('click', () => dialogoEliminar.close());
}

async function iniciar() {
  conectarEventos();

  if (VALIDAR_EN_NAVEGADOR) {
    $('#fecha').min = hoyLocal();
  } else {
    const nota = document.createElement('p');
    nota.className = 'aviso';
    nota.textContent = 'Modo de prueba: la validación del navegador está apagada. ' +
                       'Los errores que aparezcan los manda el servidor.';
    form.before(nota);
  }

  try {
    await cargarCatalogos();
  } catch {
    mostrarAviso('No hay conexión con el servidor. Revisa que esté encendido (npm start).', 'error');
    return;
  }
  await cargarCitas();
}

iniciar();
