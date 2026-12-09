import { h } from './ui.js';

// Mazzo napoletano da 40 carte: quattro semi, dall'asso al re.
// Disegni nostri: semi, disposizione dei simboli e figure sono fatti da zero in SVG.
export const SEMI = [
  { id: 'denari', name: 'denari', color: '#B7791F', ink: '#7A4E0B', tint: '#FBF1D9' },
  { id: 'coppe', name: 'coppe', color: '#C8352B', ink: '#7A1C14', tint: '#FBE6E3' },
  { id: 'spade', name: 'spade', color: '#2B5FA8', ink: '#173A6B', tint: '#E4ECF8' },
  { id: 'bastoni', name: 'bastoni', color: '#2F7A3E', ink: '#1C4A26', tint: '#E3F2E6' },
];
export const FIGURE = { 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
export const MAZZO = SEMI.flatMap((s) => Array.from({ length: 10 }, (_, i) => ({ v: i + 1, s: s.id })));
export const cardName = (c) => `${FIGURE[c.v] || c.v} di ${c.s}`;
export const valore = (k) => MAZZO[k].v;

const NS = 'http://www.w3.org/2000/svg';

// I quattro semi, disegnati in un quadrato di 24 unità centrato in 0,0.
const GLYPH = {
  denari: `<circle r="11" fill="#E3A92B" stroke="#7A4E0B" stroke-width="1.4"/>
    <circle r="7.4" fill="#F5CF5C" stroke="#7A4E0B" stroke-width="1"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse rx="1.3" ry="3" transform="rotate(${a}) translate(0 -3.6)" fill="#B8321F"/>`).join('')}
    <circle r="1.8" fill="#2F7A3E"/>`,
  coppe: `<path d="M-9.5 -9.5h19c0 8.6-4.4 12.6-9.5 12.6S-9.5-.9-9.5-9.5z" fill="#C8352B" stroke="#7A1C14" stroke-width="1.2"/>
    <ellipse cy="-9.5" rx="9.5" ry="2.2" fill="#F2C14E" stroke="#7A1C14" stroke-width="1"/>
    <path d="M-4.6-4.5h9.2" stroke="#F2C14E" stroke-width="1.4"/>
    <rect x="-1.6" y="3" width="3.2" height="5.4" fill="#E3A92B" stroke="#7A1C14" stroke-width=".8"/>
    <ellipse cy="9.6" rx="7" ry="2.2" fill="#C8352B" stroke="#7A1C14" stroke-width="1"/>`,
  spade: `<path d="M0-12.4l2.6 4V5.4h-5.2V-8.4z" fill="#C9D8EC" stroke="#173A6B" stroke-width="1.1"/>
    <path d="M0-9v14" stroke="#173A6B" stroke-width=".7" opacity=".6"/>
    <rect x="-7.4" y="5.2" width="14.8" height="2.6" rx="1.2" fill="#E3A92B" stroke="#7A4E0B" stroke-width=".8"/>
    <rect x="-1.4" y="7.8" width="2.8" height="3.2" fill="#2B5FA8"/>
    <circle cy="12" r="1.8" fill="#E3A92B" stroke="#7A4E0B" stroke-width=".7"/>`,
  bastoni: `<path d="M-1.9 12.2L-3.1-3.2C-5.4-6.6-4.6-12.2 0-12.4C4.6-12.2 5.4-6.6 3.1-3.2L1.9 12.2z" fill="#3E8E4E" stroke="#1C4A26" stroke-width="1.1"/>
    <path d="M-.6-10.6C-2.4-8-2.2-3 -1.2 1" fill="none" stroke="#9FD3A9" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    <ellipse cx="1.6" cy="-6.4" rx="1.1" ry="1.6" fill="#1C4A26"/><ellipse cx="-1.4" cy="-2.6" rx="1" ry="1.4" fill="#1C4A26"/><ellipse cx=".9" cy="3.4" rx=".9" ry="1.3" fill="#1C4A26"/>
    <path d="M-2.6 8.2h5.2" stroke="#C8352B" stroke-width="1.8"/>`,
};
const g = (suitId, x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${GLYPH[suitId]}</g>`;

// Disposizione dei simboli per le carte dall'1 al 7.
const PIPS = {
  1: [[50, 75, 2.5]],
  2: [[50, 44, 1.35], [50, 106, 1.35]],
  3: [[50, 38, 1.2], [50, 75, 1.2], [50, 112, 1.2]],
  4: [[33, 44, 1.1], [67, 44, 1.1], [33, 106, 1.1], [67, 106, 1.1]],
  5: [[33, 40, 1.05], [67, 40, 1.05], [50, 75, 1.05], [33, 110, 1.05], [67, 110, 1.05]],
  6: [[33, 38, 1], [67, 38, 1], [33, 75, 1], [67, 75, 1], [33, 112, 1], [67, 112, 1]],
  7: [[33, 36, .95], [67, 36, .95], [50, 56, .95], [33, 76, .95], [67, 76, .95], [33, 114, .95], [67, 114, .95]],
};

// Le figure: fante, cavallo e re, disegnati semplici, con il seme in mano.
function figura(v, s) {
  const S = SEMI.find((x) => x.id === s);
  const skin = '#F2C9A0';
  const frame = `<rect x="13" y="22" width="74" height="106" rx="5" fill="${S.tint}" stroke="${S.color}" stroke-width="1.2"/>`;
  if (v === 8) {
    return `${frame}
      <path d="M36 126 L40 78 Q50 70 60 78 L64 126 Z" fill="${S.color}" stroke="${S.ink}" stroke-width="1.2"/>
      <path d="M40 92h20" stroke="#F2C14E" stroke-width="2"/>
      <circle cx="50" cy="62" r="10" fill="${skin}" stroke="${S.ink}" stroke-width="1"/>
      <path d="M39 58 Q50 44 61 58 Q56 52 50 53 Q44 52 39 58z" fill="${S.ink}"/>
      <path d="M38 55 Q50 40 63 54 L66 50" fill="none" stroke="${S.color}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="46.5" cy="63" r="1" fill="#2A1E12"/><circle cx="53.5" cy="63" r="1" fill="#2A1E12"/>
      ${g(s, 68, 96, .9, s === 'spade' || s === 'bastoni' ? 20 : 0)}`;
  }
  if (v === 9) {
    return `${frame}
      <path d="M30 126 C31 104 36 90 46 80 L43 66 C41 60 44 52 50 49 L55 40 L58 48 C68 50 76 58 76 66 C76 71 72 73 68 71 L62 68 C60 78 62 98 70 126 Z" fill="#8B5A2B" stroke="#4A2C10" stroke-width="1.3"/>
      <path d="M50 49 C44 56 42 66 46 80 C40 74 38 62 44 52 Z" fill="#4A2C10"/>
      <circle cx="61" cy="56" r="1.6" fill="#1E140A"/>
      <path d="M44 84 Q56 88 62 80" fill="none" stroke="${S.color}" stroke-width="4"/>
      <path d="M40 98 h24 v8 h-24z" fill="${S.color}" stroke="${S.ink}" stroke-width="1"/>
      ${g(s, 30, 40, .85)}`;
  }
  return `${frame}
    <path d="M30 126 L36 80 Q50 72 64 80 L70 126 Z" fill="${S.color}" stroke="${S.ink}" stroke-width="1.2"/>
    <path d="M36 80 Q50 90 64 80 L62 88 Q50 96 38 88 Z" fill="#FFFFFF" stroke="${S.ink}" stroke-width=".8"/>
    ${[40, 46, 52, 58].map((x) => `<circle cx="${x + 1}" cy="87" r=".9" fill="#2A1E12"/>`).join('')}
    <circle cx="50" cy="62" r="10.5" fill="${skin}" stroke="${S.ink}" stroke-width="1"/>
    <path d="M41 66 Q50 80 59 66 Q55 72 50 72 Q45 72 41 66z" fill="#8A6A4A"/>
    <path d="M38.5 54 L38.5 43 L43.5 49 L50 40 L56.5 49 L61.5 43 L61.5 54 Z" fill="#E3A92B" stroke="#7A4E0B" stroke-width="1"/>
    <circle cx="50" cy="45" r="1.4" fill="#C8352B"/>
    <circle cx="46.5" cy="61" r="1" fill="#2A1E12"/><circle cx="53.5" cy="61" r="1" fill="#2A1E12"/>
    ${g(s, 67, 104, .95)}`;
}

function cardSvg(k, mini) {
  const c = MAZZO[k];
  const S = SEMI.find((x) => x.id === c.s);
  const idx = String(c.v);
  let body;
  if (mini) {
    body = `<text x="12" y="46" font-size="40" font-weight="800" fill="${S.ink}" font-family="inherit">${idx}</text>${g(c.s, 64, 104, 1.9)}`;
  } else {
    const pips = c.v <= 7 ? PIPS[c.v].map(([x, y, sc]) => g(c.s, x, y, sc)).join('') : figura(c.v, c.s);
    body = `<text x="9" y="19" font-size="15" font-weight="800" fill="${S.ink}" font-family="inherit">${idx}</text>
      <text x="9" y="19" font-size="15" font-weight="800" fill="${S.ink}" font-family="inherit" transform="rotate(180 50 75)">${idx}</text>
      ${pips}`;
  }
  return `<svg xmlns="${NS}" viewBox="0 0 100 150" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="98" height="148" rx="9" fill="#FFFCF5" stroke="#2A1E12" stroke-opacity=".22" stroke-width="1.5"/>
    <rect x="5" y="5" width="90" height="140" rx="6.5" fill="none" stroke="${S.color}" stroke-opacity=".45" stroke-width="1"/>
    ${body}
  </svg>`;
}

export function suit(id) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-13 -13 26 26');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'suit');
  svg.innerHTML = GLYPH[id];
  return svg;
}

// Una carta. opts: big, mini (numero grande e un solo seme, per le carte piccole), on, last, cls.
export function carta(k, opts = {}) {
  const c = MAZZO[k];
  const S = SEMI.find((x) => x.id === c.s);
  const el = h(opts.tag || 'span', {
    class: 'carta' + (opts.on ? ' is-on' : '') + (opts.last ? ' is-last' : '') + (opts.big ? ' carta--big' : '') + (opts.mini ? ' carta--mini' : '') + (opts.cls ? ' ' + opts.cls : ''),
    style: { '--seme': S.color },
    role: 'img',
    'aria-label': cardName(c) + (opts.on ? ', uscita' : ''),
  });
  el.innerHTML = cardSvg(k, opts.mini);
  return el;
}

// Dorso: rosso con un reticolo d'oro, per le carte coperte.
const DORSO = `<svg xmlns="${NS}" viewBox="0 0 100 150" aria-hidden="true" focusable="false">
  <defs><pattern id="dorso-p" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="10" height="10" fill="#9B1C1C"/><path d="M0 0h10M0 0v10" stroke="#E3A92B" stroke-opacity=".55" stroke-width="1.2"/></pattern></defs>
  <rect x="1" y="1" width="98" height="148" rx="9" fill="#FFFCF5" stroke="#2A1E12" stroke-opacity=".22" stroke-width="1.5"/>
  <rect x="6" y="6" width="88" height="138" rx="6" fill="url(#dorso-p)"/>
  <rect x="6" y="6" width="88" height="138" rx="6" fill="none" stroke="#E3A92B" stroke-width="1.5"/>
  <ellipse cx="50" cy="75" rx="18" ry="22" fill="#9B1C1C" stroke="#E3A92B" stroke-width="2"/>
  <path d="M50 60 l4 11 h-8z M50 90 l4 -11 h-8z" fill="#E3A92B"/><circle cx="50" cy="75" r="4" fill="#E3A92B"/>
</svg>`;
export function dorso(opts = {}) {
  const el = h('span', { class: 'carta carta--dorso' + (opts.big ? ' carta--big' : '') + (opts.cls ? ' ' + opts.cls : ''), role: 'img', 'aria-label': opts.label || 'carta coperta' });
  el.innerHTML = DORSO;
  return el;
}
