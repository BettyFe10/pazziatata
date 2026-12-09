import { h } from './ui.js';

// Mazzo napoletano da 40 carte: quattro semi, dall'asso al re.
// Disegni nostri, fatti da zero in SVG, seguendo le convenzioni delle napoletane:
// carta stretta e lunga, bordo bianco con filetto nero, niente numeri negli angoli
// (si contano i semi), una sola tavolozza di colori piatti per tutto il mazzo,
// spade e bastoni lunghi e incrociati, figure intere in piedi su una pedana colorata.
export const SEMI = [
  { id: 'denari', name: 'denari', color: '#B7791F', ink: '#7A4E0B', tint: '#FBF1D9' },
  { id: 'coppe', name: 'coppe', color: '#C62828', ink: '#7A1C14', tint: '#FBE6E3' },
  { id: 'spade', name: 'spade', color: '#1F5FA8', ink: '#173A6B', tint: '#E4ECF8' },
  { id: 'bastoni', name: 'bastoni', color: '#2E7D32', ink: '#1C4A26', tint: '#E3F2E6' },
];
export const FIGURE = { 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
export const MAZZO = SEMI.flatMap((s) => Array.from({ length: 10 }, (_, i) => ({ v: i + 1, s: s.id })));
export const cardName = (c) => `${FIGURE[c.v] || c.v} di ${c.s}`;
export const valore = (k) => MAZZO[k].v;

const NS = 'http://www.w3.org/2000/svg';

// Tavolozza unica, come nella stampa tradizionale.
const K = '#1B1714';
const R = '#C62828';
const Y = '#F0B21C';
const B = '#1F5FA8';
const G = '#2E7D32';
const F = '#F4CDA5';
const W = '#FFFDF6';
const BR = '#7A4A1C';
const SW = 'stroke="' + K + '" stroke-linejoin="round"';

// I semi. Denari e coppe stanno in un quadrato di circa 26 unità;
// spade e bastoni sono lunghi 56 unità, in verticale, centrati in 0,0.
const GLYPH = {
  denari: `<circle r="12" fill="${Y}" ${SW} stroke-width="1.3"/>
    <circle r="9.2" fill="none" stroke="${R}" stroke-width="1.8"/>
    <circle r="9.2" fill="none" ${SW} stroke-width=".5"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 -2.2 Q1.9 -4.6 0 -7.2 Q-1.9 -4.6 0 -2.2z" transform="rotate(${a})" fill="${R}" ${SW} stroke-width=".4"/>`).join('')}
    <circle r="2.3" fill="${G}" ${SW} stroke-width=".6"/>`,
  coppe: `<path d="M-9.5 -12.5h19c0 9.5-4.2 13.6-9.5 13.6s-9.5-4.1-9.5-13.6z" fill="${Y}" ${SW} stroke-width="1.2"/>
    <path d="M-9.1 -8.6h18.2" stroke="${R}" stroke-width="2.6"/>
    <path d="M-7.4 -4.6h14.8" stroke="${B}" stroke-width="1.6"/>
    <ellipse cy="-12.5" rx="9.5" ry="2.3" fill="${R}" ${SW} stroke-width="1"/>
    <rect x="-1.3" y="0.6" width="2.6" height="9.6" fill="${Y}" ${SW} stroke-width=".8"/>
    <ellipse cy="4.2" rx="2.9" ry="2" fill="${B}" ${SW} stroke-width=".8"/>
    <ellipse cy="11.8" rx="7.4" ry="2.4" fill="${R}" ${SW} stroke-width="1"/>`,
  spade: `<path d="M0 -28 L2.9 -22 L2.9 14 L-2.9 14 L-2.9 -22 Z" fill="${B}" ${SW} stroke-width="1"/>
    <path d="M0 -23 V12" stroke="#A9C8EC" stroke-width="1.1"/>
    <path d="M-9.5 14 h19 v3.2 h-19z" fill="${Y}" ${SW} stroke-width=".9"/>
    <circle cx="-10.5" cy="15.6" r="1.8" fill="${Y}" ${SW} stroke-width=".8"/><circle cx="10.5" cy="15.6" r="1.8" fill="${Y}" ${SW} stroke-width=".8"/>
    <rect x="-1.9" y="17.2" width="3.8" height="8" fill="${R}" ${SW} stroke-width=".8"/>
    <circle cy="27" r="2.6" fill="${Y}" ${SW} stroke-width=".8"/>`,
  bastoni: `<path d="M-2.2 28 L-3.2 9 L-6 6.5 L-3.6 5.2 L-4.4 -6 L-7.2 -9 L-4.8 -10.4 Q-6.6 -24 0 -28 Q6.6 -24 5.2 -13 L7.6 -11 L5 -9.8 L4.2 2 L6.8 4.6 L3.9 5.8 L2.2 28 Z" fill="#E09A36" ${SW} stroke-width="1"/>
    <path d="M-1.2 -24 Q-3.4 -12 -1.6 4" fill="none" stroke="#F6CB7A" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="2" cy="-17" rx="1.2" ry="1.7" fill="${BR}"/><ellipse cx="-1.6" cy="-1" rx="1" ry="1.5" fill="${BR}"/><ellipse cx="1.2" cy="12" rx=".9" ry="1.4" fill="${BR}"/>
    <path d="M-2.7 18.5 h5.4" stroke="${R}" stroke-width="2.4"/><path d="M-2.6 21.8 h5.2" stroke="${G}" stroke-width="1.6"/>`,
};
const LONG = { spade: true, bastoni: true };
const g = (suitId, x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${GLYPH[suitId]}</g>`;

// Disposizione dei semi tondi (denari, coppe), carta da 100 x 172.
const ROUND = {
  2: [[50, 50, 1.5], [50, 122, 1.5]],
  3: [[50, 40, 1.35], [50, 86, 1.35], [50, 132, 1.35]],
  4: [[31, 50, 1.3], [69, 50, 1.3], [31, 122, 1.3], [69, 122, 1.3]],
  5: [[31, 42, 1.2], [69, 42, 1.2], [50, 86, 1.2], [31, 130, 1.2], [69, 130, 1.2]],
  6: [[31, 38, 1.15], [69, 38, 1.15], [31, 86, 1.15], [69, 86, 1.15], [31, 134, 1.15], [69, 134, 1.15]],
  7: [[31, 34, 1.08], [69, 34, 1.08], [50, 62, 1.08], [31, 90, 1.08], [69, 90, 1.08], [31, 138, 1.08], [69, 138, 1.08]],
};
// Spade e bastoni si incrociano a reticolo, come nelle carte vere.
const X = (x, sc, a) => [[x, 86, sc, a], [x, 86, sc, -a]];
const CROSS = {
  2: X(50, 1.75, 24),
  3: [...X(50, 1.75, 26), [50, 86, 1.75, 0]],
  4: [...X(30, 1.62, 15), ...X(70, 1.62, 15)],
  5: [...X(28, 1.6, 14), ...X(72, 1.6, 14), [50, 86, 1.6, 0]],
  6: [...X(25, 1.5, 9), ...X(50, 1.5, 9), ...X(75, 1.5, 9)],
  7: [...X(25, 1.5, 9), ...X(50, 1.5, 16), ...X(75, 1.5, 9), [50, 86, 1.5, 0]],
};

// Il mascherone baffuto del tre di bastoni.
const MASCHERA = `<g transform="translate(50 86)">
  <circle r="10.5" fill="${F}" ${SW} stroke-width="1"/>
  <path d="M-8 -5 Q-4 -9 -1 -5 M1 -5 Q4 -9 8 -5" fill="none" stroke="${K}" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="-4.2" cy="-2.4" r="1.2" fill="${K}"/><circle cx="4.2" cy="-2.4" r="1.2" fill="${K}"/>
  <path d="M0 -2 L-1.6 2.4 H1.6 Z" fill="#E2A97F" ${SW} stroke-width=".5"/>
  <path d="M0 3.6 Q-5 2 -11 5.8 Q-6 3.8 -3.5 6.4 Q-1.4 5 0 5.6 Q1.4 5 3.5 6.4 Q6 3.8 11 5.8 Q5 2 0 3.6z" fill="${K}"/>
  <path d="M-3 8 Q0 9.6 3 8" fill="none" stroke="${R}" stroke-width="1.2" stroke-linecap="round"/>
</g>`;

function pips(c) {
  if (LONG[c.s]) {
    const out = CROSS[c.v].map(([x, y, s, r]) => g(c.s, x, y, s, r)).join('');
    return c.v === 3 && c.s === 'bastoni' ? out + MASCHERA : out;
  }
  const out = ROUND[c.v].map(([x, y, s]) => g(c.s, x, y, s)).join('');
  if (c.v === 7 && c.s === 'denari') {
    // il settebello: una ghirlanda attorno al denaro centrale
    return out + `<g transform="translate(50 62)" fill="${G}" ${SW} stroke-width=".5">
      ${[-150, -120, -60, -30, 30, 60, 120, 150].map((a) => `<ellipse rx="2" ry="4.4" transform="rotate(${a}) translate(0 -18.5)"/>`).join('')}</g>`;
  }
  return out;
}

// Gli assi: un seme grande e ornato.
function asso(s) {
  if (s === 'denari') {
    const ala = `<path d="M50 50 L22 34 L27 44 L17 45 L26 52 L20 58 L34 57 L44 62 Z" fill="${K}"/>`;
    return `${g('denari', 50, 110, 2.55)}
      <g>${ala}<g transform="matrix(-1 0 0 1 100 0)">${ala}</g>
      <path d="M44 62 L50 47 L56 62 L53 72 L47 72 Z" fill="${K}"/>
      <path d="M45 46 Q42 38 46 34 M55 46 Q58 38 54 34" fill="none" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="45" cy="32" r="3.4" fill="${K}"/><circle cx="55" cy="32" r="3.4" fill="${K}"/>
      <path d="M42 32 l-3.4 1.2 l3 1.4z M58 32 l3.4 1.2 l-3 1.4z" fill="${Y}" ${SW} stroke-width=".4"/>
      <path d="M41.5 28.6 l1.4 -3.2 l1.6 2 l1.3 -2.6 l1.2 3.6z M52.5 28.6 l1.2 -3.6 l1.3 2.6 l1.6 -2 l1.4 3.2z" fill="${Y}" ${SW} stroke-width=".4"/>
      </g>
      <circle cx="50" cy="152" r="5.5" fill="none" ${SW} stroke-width="1"/>`;
  }
  if (s === 'coppe') {
    return `<path d="M50 16 C62 24 68 22 74 16 C70 28 60 30 50 26 C40 30 30 28 26 16 C32 22 38 24 50 16Z" fill="${G}" ${SW} stroke-width=".8"/>
      ${g('coppe', 50, 90, 3.2)}
      <path d="M26 150 Q50 140 74 150" fill="none" stroke="${R}" stroke-width="2"/>`;
  }
  const foglie = `<g fill="${G}" ${SW} stroke-width=".6">
    <ellipse cx="38" cy="40" rx="3" ry="7" transform="rotate(-40 38 40)"/><ellipse cx="64" cy="56" rx="3" ry="7" transform="rotate(40 64 56)"/>
    <ellipse cx="34" cy="120" rx="3" ry="7" transform="rotate(-30 34 120)"/><ellipse cx="66" cy="132" rx="3" ry="7" transform="rotate(30 66 132)"/></g>`;
  const nastro = `<path d="M30 74 Q50 66 70 80 L68 86 Q50 74 32 80 Z" fill="${R}" ${SW} stroke-width=".8"/>`;
  return `${foglie}${g(s, 50, 86, 2.5, s === 'spade' ? 0 : -10)}${nastro}`;
}

// Le figure: fante, cavallo e re, intere, in piedi su una pedana verde, con il seme in mano.
function figura(v, s) {
  const pedana = `<path d="M12 148 h76 v10 h-76z" fill="${G}" ${SW} stroke-width="1"/><path d="M12 151.5 h76" stroke="#5FA463" stroke-width="1"/>`;
  const occhi = (cx, cy) => `<circle cx="${cx - 3.4}" cy="${cy}" r=".95" fill="${K}"/><circle cx="${cx + 3.4}" cy="${cy}" r=".95" fill="${K}"/>`;
  const tiene = (x, y, sc, rot) => (LONG[s] ? g(s, x, y, sc, rot) : g(s, x, y + 4, sc * 1.15));
  if (v === 8) {
    return `${pedana}
      <rect x="40.5" y="114" width="8" height="34" fill="${B}" ${SW} stroke-width="1"/>
      <rect x="51.5" y="114" width="8" height="34" fill="${R}" ${SW} stroke-width="1"/>
      <ellipse cx="43.5" cy="148" rx="6" ry="2.4" fill="${K}"/><ellipse cx="57" cy="148" rx="6" ry="2.4" fill="${K}"/>
      <path d="M34 120 L37 80 Q50 73 63 80 L66 120 Q50 126 34 120Z" fill="${R}" ${SW} stroke-width="1.1"/>
      <path d="M50 77 V123" stroke="${Y}" stroke-width="3"/>
      <rect x="35.5" y="99" width="29" height="4.2" fill="${Y}" ${SW} stroke-width=".8"/>
      <path d="M37.5 81 Q29.5 94 30.5 109 L35.5 109 Q36.5 96 41 86Z" fill="${B}" ${SW} stroke-width="1"/>
      <circle cx="33" cy="111" r="3" fill="${F}" ${SW} stroke-width=".8"/>
      <path d="M43 79 Q50 86 57 79 L55 76 Q50 80 45 76Z" fill="${W}" ${SW} stroke-width=".8"/>
      <circle cx="50" cy="66" r="9" fill="${F}" ${SW} stroke-width="1"/>
      <path d="M41 66 Q41 56 50 56 Q59 56 59 66 Q57 61 50 61 Q43 61 41 66Z" fill="${BR}" ${SW} stroke-width=".6"/>
      <ellipse cx="49" cy="56" rx="12.5" ry="4" fill="${R}" ${SW} stroke-width=".9" transform="rotate(-8 49 56)"/>
      <path d="M57 53 Q72 42 66 58 Q64 52 57 53Z" fill="${Y}" ${SW} stroke-width=".7"/>
      ${occhi(50, 67)}<path d="M47.5 71.5 Q50 73 52.5 71.5" fill="none" stroke="${K}" stroke-width=".8" stroke-linecap="round"/>
      <path d="M62.5 81 Q70.5 87 72 97 L67 99 Q64.5 91 59 87Z" fill="${B}" ${SW} stroke-width="1"/>
      ${tiene(70, 86, LONG[s] ? .9 : .82, 8)}
      <circle cx="69.5" cy="99.5" r="3" fill="${F}" ${SW} stroke-width=".8"/>`;
  }
  if (v === 9) {
    const zampa = (x) => `<path d="M${x} 122 L${x - 1} 146 L${x + 5} 146 L${x + 5} 122Z" fill="${W}" ${SW} stroke-width="1"/><path d="M${x - 1.5} 145 h7.5 v3 h-7.5z" fill="${K}"/>`;
    return `${pedana}
      <path d="M24 110 Q10 118 14 140 Q18 128 25 119Z" fill="${BR}" ${SW} stroke-width=".8"/>
      ${zampa(27)}${zampa(35)}${zampa(60)}${zampa(68)}
      <ellipse cx="48" cy="114" rx="26" ry="13" fill="${W}" ${SW} stroke-width="1.1"/>
      <path d="M64 108 Q70 92 74 82 L83 83 Q84 93 77 101 L72 117Z" fill="${W}" ${SW} stroke-width="1.1"/>
      <path d="M73 80 Q80 72 88 80 L93 91 Q91 96 85 94 L80 90Z" fill="${W}" ${SW} stroke-width="1.1"/>
      <path d="M76 77 L78 70 L81 77Z" fill="${W}" ${SW} stroke-width=".8"/>
      <circle cx="84" cy="83" r="1" fill="${K}"/>
      <path d="M72 80 Q66 94 64 108 Q68 96 76 84Z" fill="${BR}"/>
      <path d="M86 86 L76 98" stroke="${R}" stroke-width="1.4"/>
      <path d="M35 102 h27 v15 Q48.5 123 35 117Z" fill="${R}" ${SW} stroke-width="1"/>
      <path d="M36 116 Q48.5 121 61 116" fill="none" stroke="${Y}" stroke-width="1.6" stroke-dasharray="1.6 1.4"/>
      <path d="M45 103 L46 126 L53 126 L52 103Z" fill="${Y}" ${SW} stroke-width=".9"/>
      <path d="M44.5 125 h10 v4 h-10z" fill="${K}"/>
      <path d="M40 104 L42 76 Q50 70 58 76 L58 104Z" fill="${B}" ${SW} stroke-width="1"/>
      <path d="M41 90 h17" stroke="${Y}" stroke-width="2.4"/>
      <circle cx="50" cy="63" r="8" fill="${F}" ${SW} stroke-width="1"/>
      <ellipse cx="50" cy="56" rx="12.5" ry="3" fill="${R}" ${SW} stroke-width=".9"/>
      <path d="M43 56 Q44 47 50 47 Q56 47 57 56Z" fill="${R}" ${SW} stroke-width=".9"/><path d="M43.6 53.5 h12.8" stroke="${Y}" stroke-width="1.6"/>
      ${occhi(50, 64)}
      <path d="M57.5 77 Q64 72 66 64 L61.5 62 Q59.5 69 55 73Z" fill="${B}" ${SW} stroke-width="1"/>
      ${tiene(66, LONG[s] ? 46 : 52, LONG[s] ? .78 : .72, 14)}
      <circle cx="64" cy="62" r="2.8" fill="${F}" ${SW} stroke-width=".8"/>`;
  }
  const ermellino = (x0, x1, y0, y1) => Array.from({ length: 6 }, (_, i) => `<path d="M${x0 + ((x1 - x0) * ((i % 2) + 0.5)) / 2} ${y0 + ((y1 - y0) * (i + 0.5)) / 6} l-.9 2 h1.8z" fill="${K}"/>`).join('');
  return `${pedana}
    <path d="M36 84 Q23 110 25 148 L35 148 L39 96Z" fill="${B}" ${SW} stroke-width="1"/>
    <path d="M64 84 Q77 110 75 148 L65 148 L61 96Z" fill="${B}" ${SW} stroke-width="1"/>
    <path d="M31 148 L37 84 Q50 76 63 84 L69 148Z" fill="${R}" ${SW} stroke-width="1.1"/>
    <path d="M46 84 L44 148 L56 148 L54 84Z" fill="${W}" ${SW} stroke-width=".9"/>${ermellino(44.5, 55.5, 90, 146)}
    <path d="M37 85 Q50 96 63 85 L61 80 Q50 89 39 80Z" fill="${W}" ${SW} stroke-width=".9"/>
    <circle cx="46" cy="106" r="3" fill="${F}" ${SW} stroke-width=".8"/>
    <circle cx="50" cy="68" r="9.2" fill="${F}" ${SW} stroke-width="1"/>
    <path d="M40.8 69 Q50 90 59.2 69 Q55 75.5 50 75.5 Q45 75.5 40.8 69Z" fill="#8B6A44" ${SW} stroke-width=".6"/>
    <path d="M45.5 73.2 Q50 71.2 54.5 73.2" fill="none" stroke="#5C4429" stroke-width="1.2" stroke-linecap="round"/>
    ${occhi(50, 66)}
    <path d="M40 60 L40 48 L45 54 L50 44 L55 54 L60 48 L60 60Z" fill="${Y}" ${SW} stroke-width="1"/>
    <circle cx="50" cy="55" r="1.7" fill="${R}"/><path d="M40 60 h20" stroke="${R}" stroke-width="1.8"/>
    <path d="M62 88 Q69 95 69 104 L64.5 105 Q64 98 59 93Z" fill="${R}" ${SW} stroke-width="1"/>
    ${tiene(68, LONG[s] ? 86 : 92, LONG[s] ? .88 : .86, 6)}
    <circle cx="66.5" cy="105" r="3" fill="${F}" ${SW} stroke-width=".8"/>`;
}

const BORDO = `<rect x=".75" y=".75" width="98.5" height="170.5" rx="5" fill="${W}" stroke="${K}" stroke-opacity=".3" stroke-width="1.5"/>
  <rect x="5" y="5" width="90" height="162" rx="1.5" fill="none" stroke="${K}" stroke-width=".9"/>`;

export function cardSvg(k, mini) {
  const c = MAZZO[k];
  if (mini) {
    // Versione piccola per le cartelle: numero grande e un solo seme, così si legge da lontano.
    const S = SEMI.find((x) => x.id === c.s);
    const sym = LONG[c.s] ? g(c.s, 70, 98, 1.25, 25) : g(c.s, 66, 104, 1.85);
    return `<svg xmlns="${NS}" viewBox="0 0 100 150" aria-hidden="true" focusable="false">
      <rect x=".75" y=".75" width="98.5" height="148.5" rx="7" fill="${W}" stroke="${K}" stroke-opacity=".3" stroke-width="1.5"/>
      <rect x="5" y="5" width="90" height="140" rx="2" fill="none" stroke="${K}" stroke-width=".9"/>
      <text x="12" y="50" font-size="42" font-weight="800" fill="${S.ink}" font-family="inherit">${c.v}</text>${sym}
    </svg>`;
  }
  const body = c.v === 1 ? asso(c.s) : c.v <= 7 ? pips(c) : figura(c.v, c.s);
  return `<svg xmlns="${NS}" viewBox="0 0 100 172" aria-hidden="true" focusable="false">${BORDO}${body}</svg>`;
}

export function suit(id) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', LONG[id] ? '-15 -30 30 60' : '-13 -14 26 28');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'suit');
  svg.innerHTML = LONG[id] ? `<g transform="rotate(25)">${GLYPH[id]}</g>` : GLYPH[id];
  return svg;
}

// Animazioni una volta sola: ogni carta nuova ha una chiave (mano, giocatore, posizione).
// La prima volta che compare entra con l'animazione, ai ridisegni successivi sta ferma.
const giaViste = new Set();
function anima(el, opts) {
  if (!opts.anim || !opts.akey || giaViste.has(opts.akey)) return;
  giaViste.add(opts.akey);
  if (giaViste.size > 600) giaViste.delete(giaViste.values().next().value);
  el.classList.add('carta--' + opts.anim);
  if (opts.delay) el.style.setProperty('--d', opts.delay + 'ms');
}

// Una carta. opts: big, mini (numero grande e un solo seme, per le carte piccole), on, last, cls,
// anim ('deal' arriva dal mazzo, 'flip' si gira), akey (chiave unica), delay (ms).
export function carta(k, opts = {}) {
  const c = MAZZO[k];
  const S = SEMI.find((x) => x.id === c.s);
  const el = h(opts.tag || 'span', {
    class: 'carta' + (opts.on ? ' is-on' : '') + (opts.last ? ' is-last' : '') + (opts.big ? ' carta--big' : '') + (opts.mini ? ' carta--mini' : '') + (opts.cls ? ' ' + opts.cls : ''),
    style: { '--seme': S.color },
    role: 'img',
    'aria-label': cardName(c) + (opts.on ? ', uscita' : ''),
    'data-k': String(k),
  });
  el.innerHTML = cardSvg(k, opts.mini);
  anima(el, opts);
  return el;
}

// Dorso: fitto motivo rosso a rombi su fondo crema, con un ovale al centro.
let dorsoN = 0;
export const dorsoSvg = () => { const id = 'dorso-p' + (++dorsoN); return DORSO.split('dorso-p').join(id); };
export const DORSO = `<svg xmlns="${NS}" viewBox="0 0 100 172" aria-hidden="true" focusable="false">
  <defs><pattern id="dorso-p" width="8" height="8" patternUnits="userSpaceOnUse">
    <rect width="8" height="8" fill="#F6E9D2"/><path d="M4 0 L8 4 L4 8 L0 4Z" fill="#A61E1E"/><circle cx="4" cy="4" r="1" fill="#F0B21C"/></pattern></defs>
  <rect x=".75" y=".75" width="98.5" height="170.5" rx="5" fill="${W}" stroke="${K}" stroke-opacity=".3" stroke-width="1.5"/>
  <rect x="6" y="6" width="88" height="160" rx="1.5" fill="url(#dorso-p)" stroke="${K}" stroke-width=".9"/>
  <ellipse cx="50" cy="86" rx="17" ry="24" fill="#A61E1E" stroke="#F0B21C" stroke-width="2.2"/>
  <ellipse cx="50" cy="86" rx="12" ry="18.5" fill="none" stroke="#F6E9D2" stroke-width="1"/>
  <path d="M50 72 L55 86 L50 100 L45 86Z" fill="#F0B21C"/>
</svg>`;
export function dorso(opts = {}) {
  const el = h('span', { class: 'carta carta--dorso' + (opts.big ? ' carta--big' : '') + (opts.cls ? ' ' + opts.cls : ''), role: 'img', 'aria-label': opts.label || 'carta coperta', 'data-dorso': '1' });
  el.innerHTML = dorsoSvg();
  anima(el, opts);
  return el;
}
