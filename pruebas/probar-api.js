/**
 * Prueba automática de la API de citas.
 *
 * Ejecuta las cinco operaciones CRUD y las validaciones, y muestra para
 * cada una la petición, el código HTTP recibido y la respuesta del servidor.
 * Sirve como evidencia: toma captura de la terminal al terminar.
 *
 * Uso (con el servidor encendido en otra terminal):
 *   npm run pruebas
 */
const PUERTO = process.env.PORT || 3000;
const BASE = process.env.API_URL || `http://localhost:${PUERTO}/api`;

const tty = process.stdout.isTTY;
const pintar = (codigo) => (texto) => (tty ? `\x1b[${codigo}m${texto}\x1b[0m` : texto);
const verde = pintar('32');
const rojo = pintar('31');
const gris = pintar('90');
const negrita = pintar('1');
const cian = pintar('36');

let correctas = 0;
let fallidas = 0;

/* ---------------------------------------------------------------- */

async function pedir(metodo, ruta, cuerpo, { crudo = false } = {}) {
  const opciones = { method: metodo, headers: { 'Content-Type': 'application/json' } };
  if (cuerpo !== undefined) opciones.body = crudo ? cuerpo : JSON.stringify(cuerpo);
  const respuesta = await fetch(BASE + ruta, opciones);
  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }
  return { estado: respuesta.status, datos };
}

function seccion(texto) {
  console.log(`\n${negrita(cian(`━━━ ${texto} ━━━`))}`);
}

function sangrar(texto) {
  return texto.split('\n').map((l) => `    ${l}`).join('\n');
}

function comprobar(descripcion, metodo, ruta, respuesta, esperado, mostrar = respuesta.datos) {
  const ok = respuesta.estado === esperado;
  if (ok) correctas++;
  else fallidas++;
  console.log(`\n${ok ? verde('✔') : rojo('✘')} ${negrita(descripcion)}`);
  console.log(gris(`  ${metodo} /api${ruta}  →  ${respuesta.estado}` +
                   (ok ? '' : `  (se esperaba ${esperado})`)));
  if (mostrar !== undefined && mostrar !== null) {
    console.log(sangrar(JSON.stringify(mostrar, null, 2)));
  }
  return ok;
}

/* ---------------------------------------------------------------- */

const dos = (n) => String(n).padStart(2, '0');
const aTexto = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;

/** Próxima fecha (a partir de mañana + semanasExtra) que cae en el día ISO pedido. */
function proximo(diaIso, semanasExtra = 0) {
  const f = new Date();
  f.setDate(f.getDate() + 1);
  while (((f.getDay() + 6) % 7) + 1 !== diaIso) f.setDate(f.getDate() + 1);
  f.setDate(f.getDate() + 7 * semanasExtra);
  return aTexto(f);
}

/** Busca en la Oficina 2 (L-V 10:00-20:00) dos horas seguidas libres para las pruebas. */
async function buscarHueco() {
  const { datos: citas } = await pedir('GET', '/citas');
  for (let semana = 4; semana < 30; semana++) {
    const fecha = proximo(3, semana); // miércoles
    const ocupadas = new Set(
      (citas || []).filter((c) => c.oficina_id === 2 && c.fecha === fecha).map((c) => c.hora)
    );
    for (let h = 10; h <= 18; h++) {
      const hora = `${dos(h)}:00`;
      const siguiente = `${dos(h + 1)}:00`;
      if (!ocupadas.has(hora) && !ocupadas.has(siguiente)) return { fecha, hora, siguiente };
    }
  }
  throw new Error('No se encontró un horario libre para las pruebas.');
}

/* ---------------------------------------------------------------- */

async function main() {
  console.log(negrita('Kardia Kai nus · Prueba de la API de citas'));
  console.log(gris(`Servidor: ${BASE}`));
  console.log(gris(`Fecha y hora de la prueba: ${new Date().toLocaleString('es-MX')}`));

  const { fecha, hora, siguiente } = await buscarHueco();

  const citaNueva = {
    nombre_paciente: 'Paciente de Prueba',
    correo: 'Paciente.Prueba@Ejemplo.com',
    telefono: '55 1234 5678',
    servicio_id: 1,
    oficina_id: 2,
    fecha,
    hora,
    motivo: 'Cita creada por el script de pruebas.',
  };

  /* ====================== CRUD ====================== */
  seccion('OPERACIONES CRUD');

  // 1. CREATE
  let r = await pedir('POST', '/citas', citaNueva);
  comprobar('1. CREATE · Agendar una cita nueva', 'POST', '/citas', r, 201);
  const id = r.datos && r.datos.cita && r.datos.cita.id;
  if (!id) {
    console.log(rojo('\nNo se pudo crear la cita; se detienen las pruebas.'));
    process.exit(1);
  }

  // 2. READ (todas)
  r = await pedir('GET', '/citas');
  const incluida = Array.isArray(r.datos) && r.datos.some((c) => c.id === id);
  comprobar(`2. READ · Listar todas las citas (${Array.isArray(r.datos) ? r.datos.length : 0} en total, incluye la #${id}: ${incluida ? 'sí' : 'no'})`,
            'GET', '/citas', r, 200, null);
  if (Array.isArray(r.datos)) {
    console.table(r.datos.map((c) => ({
      id: c.id, paciente: c.nombre_paciente, terapia: c.servicio,
      oficina: c.oficina, fecha: c.fecha, hora: c.hora, estado: c.estado,
    })));
  }

  // 3. READ (una)
  r = await pedir('GET', `/citas/${id}`);
  comprobar(`3. READ · Consultar la cita #${id}`, 'GET', `/citas/${id}`, r, 200);

  // 4. UPDATE
  const cambios = {
    ...citaNueva,
    hora: siguiente,
    estado: 'Confirmada',
    motivo: 'Horario cambiado y cita confirmada por teléfono.',
  };
  r = await pedir('PUT', `/citas/${id}`, cambios);
  comprobar(`4. UPDATE · Cambiar la hora a ${siguiente} y confirmar la cita #${id}`, 'PUT', `/citas/${id}`, r, 200);

  // 5. DELETE
  r = await pedir('DELETE', `/citas/${id}`);
  comprobar(`5. DELETE · Eliminar la cita #${id}`, 'DELETE', `/citas/${id}`, r, 200);

  r = await pedir('GET', `/citas/${id}`);
  comprobar(`   Comprobación: la cita #${id} ya no existe`, 'GET', `/citas/${id}`, r, 404);

  /* ====================== VALIDACIONES ====================== */
  seccion('VALIDACIONES DEL SERVIDOR');

  r = await pedir('POST', '/citas', {});
  comprobar('V1. Campos obligatorios vacíos', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', {
    ...citaNueva, nombre_paciente: 'Ana123', correo: 'correo-sin-arroba',
    telefono: '12345', estado: 'Cancelada',
  });
  comprobar('V2. Formatos incorrectos (nombre, correo, teléfono y estado)', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', { ...citaNueva, fecha: '2020-01-15' });
  comprobar('V3. Fecha anterior a hoy', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', { ...citaNueva, fecha: '2027-02-30' });
  comprobar('V4. Fecha que no existe en el calendario (30 de febrero)', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', { ...citaNueva, oficina_id: 3, fecha: proximo(1, 4), hora: '11:00' });
  comprobar('V5. Día en que la oficina no atiende (Oficina 3 en lunes)', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', { ...citaNueva, oficina_id: 1, fecha: proximo(6, 4), hora: '15:00' });
  comprobar('V6. Hora fuera del horario (Oficina 1 el sábado a las 15:00)', 'POST', '/citas', r, 400);

  r = await pedir('POST', '/citas', { ...citaNueva, servicio_id: 99, oficina_id: 99 });
  comprobar('V7. Servicio y oficina que no existen', 'POST', '/citas', r, 400);

  const primera = await pedir('POST', '/citas', citaNueva);
  r = await pedir('POST', '/citas', { ...citaNueva, nombre_paciente: 'Otra Persona', correo: 'otra@ejemplo.com' });
  comprobar('V8. Horario ocupado: otra cita en la misma oficina, fecha y hora', 'POST', '/citas', r, 409);
  if (primera.datos && primera.datos.cita) await pedir('DELETE', `/citas/${primera.datos.cita.id}`);

  r = await pedir('GET', '/citas/abc');
  comprobar('V9. Id que no es un número', 'GET', '/citas/abc', r, 400);

  r = await pedir('GET', '/citas/999999');
  comprobar('V10. Consultar una cita que no existe', 'GET', '/citas/999999', r, 404);

  r = await pedir('PUT', '/citas/999999', citaNueva);
  comprobar('V11. Actualizar una cita que no existe', 'PUT', '/citas/999999', r, 404);

  r = await pedir('DELETE', '/citas/999999');
  comprobar('V12. Eliminar una cita que no existe', 'DELETE', '/citas/999999', r, 404);

  r = await pedir('POST', '/citas', '{"nombre_paciente": "Ana",', { crudo: true });
  comprobar('V13. Cuerpo con JSON mal formado', 'POST', '/citas', r, 400);

  /* ====================== RESUMEN ====================== */
  const total = correctas + fallidas;
  seccion('RESUMEN');
  const linea = `${correctas} de ${total} comprobaciones correctas`;
  console.log(fallidas === 0 ? verde(`✔ ${linea}`) : rojo(`✘ ${linea} (${fallidas} fallaron)`));
  process.exitCode = fallidas === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(rojo(`\nNo se pudo completar la prueba: ${error.message}`));
  console.error('¿Está encendido el servidor? Ejecuta "npm start" en otra terminal.');
  process.exit(1);
});
