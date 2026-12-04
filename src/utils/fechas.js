/**
 * Funciones de apoyo para fechas y horas.
 * Las fechas se manejan como texto "AAAA-MM-DD" y las horas como "HH:MM",
 * igual que las envía un <input type="date"> y un <input type="time">.
 */

const NOMBRES_DIA = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const dosDigitos = (n) => String(n).padStart(2, '0');

/** Fecha de hoy según el reloj del servidor, en formato AAAA-MM-DD. */
function hoyLocal(ahora = new Date()) {
  return `${ahora.getFullYear()}-${dosDigitos(ahora.getMonth() + 1)}-${dosDigitos(ahora.getDate())}`;
}

/** Minutos transcurridos del día actual (para no agendar horas que ya pasaron). */
function minutosAhora(ahora = new Date()) {
  return ahora.getHours() * 60 + ahora.getMinutes();
}

/** true si el texto es una fecha real del calendario (descarta 2027-02-30). */
function esFechaValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d;
}

/** Día de la semana ISO: 1 = lunes ... 7 = domingo. */
function diaSemana(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 = domingo
  return dia === 0 ? 7 : dia;
}

/** "10:30" → 630 */
function aMinutos(hora) {
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
}

/** 630 → "10:30" */
function aHora(minutos) {
  return `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`;
}

/** ["martes", "jueves"] → "martes y jueves" */
function unirLista(elementos) {
  if (elementos.length <= 1) return elementos.join('');
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`;
}

module.exports = {
  NOMBRES_DIA,
  hoyLocal,
  minutosAhora,
  esFechaValida,
  diaSemana,
  aMinutos,
  aHora,
  unirLista,
};
