// Lectura y clasificación de partidos. Sin acceso a la página, para poder probarlo aparte.
export const BARCA = '83';
const API = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const MIN = 60_000;
const DURACION_MAX = 210 * MIN; // prórroga y penaltis incluidos

const COMPETICIONES = {
  'esp.1': 'LaLiga',
  'uefa.champions': 'Champions League',
  'esp.copa_del_rey': 'Copa del Rey',
  'esp.super_cup': 'Supercopa de España',
  'esp.joan_gamper': 'Trofeo Joan Gamper',
  'club.friendly': 'Amistoso',
  'uefa.super_cup': 'Supercopa de Europa',
  'fifa.cwc': 'Mundial de Clubes',
};

const texto = (v) => (v && typeof v === 'object' ? v.displayValue : v);
const urlSegura = (u) => (/^https:\/\//.test(u || '') ? u : '');

function equipo(c) {
  return {
    id: String(c.team.id),
    nombre: c.team.displayName || '',
    escudo: urlSegura(c.team.logos?.[0]?.href || c.team.logo),
    goles: texto(c.score) ?? null,
    penaltis: c.shootoutScore ?? c.score?.shootoutScore ?? null,
    gana: c.winner === true,
  };
}

export function normalizar(ev, liga = ev.league) {
  const c = ev.competitions?.[0];
  const local = c?.competitors?.find((x) => x.homeAway === 'home');
  const visitante = c?.competitors?.find((x) => x.homeAway === 'away');
  if (!local || !visitante) return null;
  const st = c.status || ev.status || {};
  const slug = liga?.slug || '';
  return {
    id: String(ev.id),
    inicio: Date.parse(ev.date || c.date),
    horaFija: (c.timeValid ?? ev.timeValid) !== false,
    slug,
    competicion: COMPETICIONES[slug] || liga?.name || 'Partido',
    neutral: c.neutralSite === true || /super_cup/.test(slug),
    estadio: c.venue?.fullName || '',
    tipo: st.type?.name || '',
    estado: st.type?.state || 'pre',
    terminado: st.type?.completed === true,
    reloj: st.displayClock || '',
    local: equipo(local),
    visitante: equipo(visitante),
  };
}

const suspendido = (p) => /POSTPONED|CANCELED|ABANDONED|SUSPENDED/.test(p.tipo);

// Reparte los partidos: el que manda en portada, resultados y calendario.
export function clasificar(partidos, ahora, minutosAntes) {
  const orden = [...partidos].sort((a, b) => a.inicio - b.inicio);
  const activo = (p) => !p.terminado && !suspendido(p) && ahora < p.inicio + DURACION_MAX;
  const actual =
    orden.find((p) => p.estado === 'in' && activo(p)) ||
    orden.find((p) => activo(p)) || null;
  let fase = 'nada';
  if (actual) {
    if (actual.estado === 'in') fase = 'directo';
    else if (!actual.horaFija) fase = 'proximo';
    else if (ahora >= actual.inicio) fase = 'empezando';
    else if (ahora >= actual.inicio - minutosAntes * MIN) fase = 'previa';
    else fase = 'proximo';
  }
  return {
    actual,
    fase,
    resultados: orden.filter((p) => p.terminado && !suspendido(p)).reverse(),
    calendario: orden.filter(
      (p) => p !== actual && !p.terminado && (p.inicio > ahora || (suspendido(p) && ahora - p.inicio < 30 * 86_400_000)),
    ),
  };
}

export function minuto(p) {
  const t = p.tipo;
  if (/HALFTIME/.test(t)) return 'Descanso';
  if (/SHOOTOUT/.test(t)) return 'Penaltis';
  if (/END_OF_REGULATION|END_OF_EXTRATIME/.test(t)) return 'Pausa';
  return p.reloj && p.reloj !== "0'" ? p.reloj : 'En juego';
}

export function signo(p) {
  const [yo, otro] = p.local.id === BARCA ? [p.local, p.visitante] : [p.visitante, p.local];
  if (yo.gana) return 'G';
  if (otro.gana) return 'P';
  const d = Number(yo.goles) - Number(otro.goles);
  return d > 0 ? 'G' : d < 0 ? 'P' : 'E';
}

async function pedir(ruta) {
  const r = await fetch(`${API}/${ruta}`, { signal: AbortSignal.timeout(12_000), cache: 'no-store' });
  if (!r.ok) throw new Error(`La fuente de datos respondió ${r.status}`);
  return r.json();
}

// Descarga ambos calendarios. `previos` evita perder un partido en juego
// si la fuente lo saca de una lista antes de meterlo en la otra.
export async function descargar(previos = [], ahora = Date.now()) {
  const [jugados, futuros] = await Promise.all([
    pedir(`all/teams/${BARCA}/schedule`),
    pedir(`all/teams/${BARCA}/schedule?fixture=true`),
  ]);
  const mapa = new Map();
  for (const p of previos) if (Math.abs(ahora - p.inicio) < DURACION_MAX) mapa.set(p.id, p);
  for (const ev of [...(futuros.events || []), ...(jugados.events || [])]) {
    const p = normalizar(ev);
    if (p) mapa.set(p.id, p);
  }
  return actualizarDirecto([...mapa.values()], ahora);
}

// Marcador y minuto al momento, solo para el partido que se está jugando.
export async function actualizarDirecto(partidos, ahora = Date.now()) {
  const vivo = partidos.find(
    (p) => !p.terminado && !suspendido(p) && p.slug && ahora >= p.inicio - 5 * MIN && ahora < p.inicio + DURACION_MAX,
  );
  if (!vivo) return partidos;
  const d = await pedir(`${vivo.slug}/summary?event=${encodeURIComponent(vivo.id)}`);
  const cab = d.header?.competitions?.[0];
  if (!cab) return partidos;
  const nuevo = normalizar({ id: vivo.id, date: cab.date, competitions: [cab] }, { slug: vivo.slug });
  if (!nuevo) return partidos;
  const mezcla = {
    ...vivo,
    ...nuevo,
    competicion: vivo.competicion,
    estadio: vivo.estadio,
    horaFija: vivo.horaFija,
    neutral: vivo.neutral,
    local: { ...nuevo.local, escudo: nuevo.local.escudo || vivo.local.escudo },
    visitante: { ...nuevo.visitante, escudo: nuevo.visitante.escudo || vivo.visitante.escudo },
  };
  return partidos.map((p) => (p.id === vivo.id ? mezcla : p));
}
