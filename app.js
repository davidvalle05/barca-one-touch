import { NOMBRE, MINUTOS_ANTES, PLATAFORMAS, ENLACES_POR_PARTIDO } from './config.js';
import { BARCA, clasificar, descargar, actualizarDirecto, minuto, signo } from './datos.js';

const $ = (id) => document.getElementById(id);
const CLAVE = 'barca-one-touch-v1';
const demo = new URLSearchParams(location.search).get('demo');

let partidos = [];
let fecha = 0; // última descarga correcta
let error = false;
let ocupado = false;
let verTodos = false;

// Crea elementos con texto plano: nada de lo que llega de fuera se interpreta como HTML.
function el(etiqueta, clase, ...hijos) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  n.append(...hijos.filter((h) => h !== null && h !== undefined && h !== ''));
  return n;
}
function escudo(eq, clase) {
  const caja = el('span', `escudo ${clase || ''}`);
  if (eq.escudo) {
    const i = el('img');
    i.src = eq.escudo;
    i.alt = '';
    i.onerror = () => i.replaceWith(eq.nombre.slice(0, 3).toUpperCase());
    caja.append(i);
  } else caja.append(eq.nombre.slice(0, 3).toUpperCase());
  return caja;
}

const f = (op) => new Intl.DateTimeFormat('es-ES', op);
const fHora = f({ hour: '2-digit', minute: '2-digit' });
const fLarga = f({ weekday: 'long', day: 'numeric', month: 'long' });
const fCorta = f({ day: 'numeric', month: 'short' });
const fSemana = f({ weekday: 'short' });
const fMes = f({ month: 'long', year: 'numeric' });
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function claveDia(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dia(ms, ahora) {
  const manana = new Date(ahora);
  manana.setDate(manana.getDate() + 1);
  if (claveDia(ms) === claveDia(ahora)) return 'Hoy';
  if (claveDia(ms) === claveDia(manana.getTime())) return 'Mañana';
  return mayus(fLarga.format(ms));
}
function falta(ms) {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  if (d) return `Faltan ${d} d y ${h} h`;
  if (h) return `Faltan ${h} h y ${min % 60} min`;
  return min === 1 ? 'Falta 1 min' : `Faltan ${min} min`;
}

function plataformas(p) {
  const propia = ENLACES_POR_PARTIDO[claveDia(p.inicio)];
  return propia ? [propia] : PLATAFORMAS[p.slug] || PLATAFORMAS.otras;
}

function boton(p) {
  const lista = plataformas(p);
  const uno = lista.length === 1;
  const b = el(uno ? 'a' : 'button', 'ver', el('span', 'punto'), 'VER PARTIDO');
  b.id = 'ver-partido';
  if (uno) {
    b.href = lista[0].url;
    b.target = '_blank';
    b.rel = 'noopener noreferrer';
  } else {
    b.type = 'button';
    b.onclick = () => {
      $('opciones').replaceChildren(
        ...lista.map((x) => {
          const a = el('a', '', x.nombre);
          a.href = x.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.onclick = () => $('elegir').close();
          return a;
        }),
      );
      $('elegir').showModal();
    };
  }
  return el('div', 'accion', b, el('p', 'nota', uno ? `Se abre en ${lista[0].nombre}` : 'Acceso a la retransmisión externa'));
}

function pintarPortada({ actual: p, fase }, ahora) {
  const caja = $('portada');
  if (!p) {
    caja.replaceChildren(
      el('p', 'comp', partidos.length ? 'Sin partidos programados' : error ? 'No se han podido cargar los partidos' : 'Cargando partidos…'),
      el('p', 'nota', partidos.length ? 'En cuanto se anuncie el próximo, aparecerá aquí.' : error ? 'Comprueba la conexión y pulsa Actualizar.' : ''),
    );
    return;
  }
  const directo = fase === 'directo';
  const centro = directo
    ? el('strong', 'marcador', `${p.local.goles ?? 0}`, el('i', '', '–'), `${p.visitante.goles ?? 0}`)
    : el('strong', 'marcador hora', p.horaFija ? fHora.format(p.inicio) : 'Hora por confirmar');
  if (!directo && !p.horaFija) centro.classList.add('pend');
  const lado = (e) => el('div', 'lado', escudo(e, 'grande'), el('span', 'nombre', e.nombre));

  let linea;
  if (directo) linea = el('p', 'estado vivo', el('span', 'punto'), minuto(p));
  else if (fase === 'empezando') linea = el('p', 'estado', 'A punto de empezar');
  else if (p.horaFija) linea = el('p', 'estado', falta(p.inicio - ahora));
  else linea = el('p', 'estado', 'Fecha provisional');

  caja.replaceChildren(
    el('p', 'comp', `${directo ? 'En directo' : 'Próximo partido'} · ${p.competicion}`),
    el('div', 'duelo', lado(p.local), centro, lado(p.visitante)),
    linea,
    el('p', 'cuando', [dia(p.inicio, ahora), p.estadio].filter(Boolean).join(' · ')),
    fase === 'proximo'
      ? el('p', 'nota aviso', `El botón VER PARTIDO aparecerá aquí ${MINUTOS_ANTES} minutos antes.`)
      : boton(p),
  );
}

function filaResultado(p) {
  const s = signo(p);
  const marca = el('span', `signo ${s}`, s);
  marca.setAttribute('aria-label', { G: 'Ganado', E: 'Empatado', P: 'Perdido' }[s]);
  marca.setAttribute('role', 'img');
  const rival = p.local.id === BARCA ? p.visitante : p.local;
  const casa = p.local.id === BARCA;
  const pen = /PEN/.test(p.tipo)
    ? p.local.penaltis !== null && p.visitante.penaltis !== null
      ? ` · Penaltis ${p.local.penaltis}–${p.visitante.penaltis}`
      : ' · Penaltis'
    : '';
  return el(
    'li', '',
    escudo(rival),
    el('div', 'quien', el('b', '', rival.nombre), el('small', '', `${fCorta.format(p.inicio)} · ${p.neutral ? 'Campo neutral' : casa ? 'En casa' : 'Fuera'} · ${p.competicion}${pen}`)),
    el('strong', 'tanteo', `${p.local.goles}–${p.visitante.goles}`),
    marca,
  );
}

function filaCalendario(p) {
  const casa = p.local.id === BARCA;
  const rival = casa ? p.visitante : p.local;
  const aplazado = p.tipo && !/SCHEDULED/.test(p.tipo) && p.estado !== 'in';
  return el(
    'li', '',
    el('div', 'fecha', el('b', '', String(new Date(p.inicio).getDate())), el('small', '', fSemana.format(p.inicio))),
    escudo(rival),
    el('div', 'quien', el('b', '', rival.nombre), el('small', '', `${p.neutral ? 'Campo neutral' : casa ? 'En casa' : 'Fuera'} · ${p.competicion}`)),
    el('span', p.horaFija && !aplazado ? 'horario' : 'horario pend', aplazado ? 'Aplazado' : p.horaFija ? fHora.format(p.inicio) : 'Por confirmar'),
  );
}

function pintar() {
  const ahora = Date.now();
  const datos = clasificar(partidos, ahora, MINUTOS_ANTES);
  pintarPortada(datos, ahora);

  $('lista-resultados').replaceChildren(...datos.resultados.slice(0, verTodos ? undefined : 6).map(filaResultado));
  $('mas').hidden = verTodos || datos.resultados.length <= 6;
  $('sin-resultados').hidden = datos.resultados.length > 0;

  const meses = [];
  let mes = '';
  let lista;
  for (const p of datos.calendario) {
    const m = mayus(fMes.format(p.inicio));
    if (m !== mes) {
      mes = m;
      lista = el('ul', 'filas');
      meses.push(el('h3', '', m), lista);
    }
    lista.append(filaCalendario(p));
  }
  $('meses').replaceChildren(...meses);
  $('sin-calendario').hidden = datos.calendario.length > 0;

  $('actualizado').textContent = demo
    ? 'Demostración: este partido en directo es inventado.'
    : ocupado ? 'Actualizando…'
    : error ? (fecha ? `Sin conexión. Datos del ${fCorta.format(fecha)}, ${fHora.format(fecha)}.` : 'Sin conexión con la fuente de datos.')
    : fecha ? `Actualizado a las ${fHora.format(fecha)}` : '';
  return datos;
}

async function cargar(soloDirecto = false) {
  if (ocupado) return;
  ocupado = true;
  $('actualizar').disabled = true;
  if (!soloDirecto) pintar();
  try {
    partidos = soloDirecto ? await actualizarDirecto(partidos) : await descargar(partidos);
    if (demo === 'directo') simular();
    fecha = Date.now();
    error = false;
    if (!demo) try { localStorage.setItem(CLAVE, JSON.stringify({ partidos, fecha })); } catch { /* sin espacio: no pasa nada */ }
  } catch (e) {
    console.error(e);
    error = true;
  } finally {
    ocupado = false;
    $('actualizar').disabled = false;
    pintar();
  }
}

// ?demo=directo enseña cómo se verá la app durante un partido.
function simular() {
  const p = partidos.filter((x) => !x.terminado).sort((a, b) => a.inicio - b.inicio)[0];
  if (!p) return;
  const barcaLocal = p.local.id === BARCA;
  Object.assign(p, { inicio: Date.now() - 80 * 60_000, estado: 'in', tipo: 'STATUS_SECOND_HALF', reloj: "67'", slug: p.slug });
  p.local.goles = barcaLocal ? '2' : '1';
  p.visitante.goles = barcaLocal ? '1' : '2';
}

// En directo: cada 30 s. El resto del tiempo: cada 10 min, y siempre al volver a la app.
let ultimo = 0;
function latido() {
  if (document.hidden) return;
  const { fase } = pintar();
  if (demo && ultimo) return; // la demostración se carga una sola vez
  const t = Date.now() - ultimo;
  const vivo = fase === 'directo' || fase === 'empezando';
  if (t > 600_000) { ultimo = Date.now(); cargar(); }
  else if (vivo && Date.now() - fecha >= 29_000) cargar(true);
}

if (NOMBRE) { $('saludo').textContent = `Hola, ${NOMBRE}`; $('saludo').hidden = false; }
if (!demo) try {
  const g = JSON.parse(localStorage.getItem(CLAVE));
  if (Array.isArray(g?.partidos)) ({ partidos, fecha } = g);
} catch { /* primera visita */ }

$('mas').onclick = () => { verTodos = true; pintar(); };
$('actualizar').onclick = () => { ultimo = Date.now(); cargar(); };
$('cerrar').onclick = () => $('elegir').close();
$('elegir').onclick = (e) => { if (e.target === $('elegir')) $('elegir').close(); };

// Aviso de instalación: solo en iPhone y solo si aún no está instalada.
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('instalar').hidden = instalada || !/iPhone|iPad/.test(navigator.userAgent);

const enlaces = [...document.querySelectorAll('nav a')];
const observador = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) for (const a of enlaces) {
    if (a.hash === `#${e.target.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}, { rootMargin: '-45% 0px -50% 0px' });
for (const s of document.querySelectorAll('main > section')) observador.observe(s);

pintar();
latido();
setInterval(latido, 15_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { if (Date.now() - fecha > 60_000) ultimo = 0; latido(); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
