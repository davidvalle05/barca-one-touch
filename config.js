// ─────────────────────────────────────────────────────────────
//  LO ÚNICO QUE NECESITAS TOCAR ESTÁ EN ESTE ARCHIVO
// ─────────────────────────────────────────────────────────────

// Nombre de tu hermana. Si lo dejas vacío, no aparece ningún saludo.
export const NOMBRE = '';

// Minutos antes del inicio en que aparece el botón VER PARTIDO.
export const MINUTOS_ANTES = 30;

const MOVISTAR = { nombre: 'Movistar Plus+', url: 'https://www.movistarplus.es/' };
const DAZN = { nombre: 'DAZN', url: 'https://www.dazn.com/es-ES/home' };
const RTVE = { nombre: 'RTVE Play', url: 'https://www.rtve.es/play/' };

// Dónde se ve cada competición.
//  · Con UNA plataforma, el botón la abre directamente.
//  · Con VARIAS, el botón deja elegir.
// Deja solo las que tu hermana tenga contratadas.
export const PLATAFORMAS = {
  'esp.1': [MOVISTAR, DAZN], // LaLiga
  'uefa.champions': [MOVISTAR], // Champions League
  otras: [MOVISTAR, DAZN, RTVE], // Copa, Supercopa, amistosos…
};

// Enlace exacto para un partido concreto (opcional). Tiene prioridad.
// La clave es la fecha del partido: 'AAAA-MM-DD'.
export const ENLACES_POR_PARTIDO = {
  // '2027-01-02': { nombre: 'DAZN', url: 'https://www.dazn.com/...' },
};
