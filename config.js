// ─────────────────────────────────────────────────────────────
//  LO ÚNICO QUE NECESITAS TOCAR ESTÁ EN ESTE ARCHIVO
// ─────────────────────────────────────────────────────────────

// Nombre de tu hermana. Si lo dejas vacío, no aparece ningún saludo.
export const NOMBRE = '';

// Minutos antes del inicio en que aparece el botón VER PARTIDO.
export const MINUTOS_ANTES = 999999;

// Cambia esta URL si fctv33 cambia de dominio o si quieres apuntar directo a la sección de LaLiga.
const FCTV33 = { nombre: 'FCTV33', url: 'https://fctv33.com/' };

// Dónde se ve cada competición.
//  · Con UNA plataforma, el botón la abre directamente.
//  · Con VARIAS, el botón deja elegir.
export const PLATAFORMAS = {
  'esp.1': [FCTV33], // LaLiga
  'uefa.champions': [FCTV33], // Champions League
  otras: [FCTV33], // Copa, Supercopa, amistosos…
};

// Enlace exacto para un partido concreto (opcional). Tiene prioridad.
// La clave es la fecha del partido: 'AAAA-MM-DD'.
export const ENLACES_POR_PARTIDO = {
  // '2027-01-02': { nombre: 'FCTV33', url: 'https://fctv33.com/...' },
};

// La clave es la fecha del partido: 'AAAA-MM-DD'.
export const ENLACES_POR_PARTIDO = {
  // '2027-01-02': { nombre: 'DAZN', url: 'https://www.dazn.com/...' },
};
