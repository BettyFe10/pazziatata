// Modalità a distanza: una copia del tavolo arriva su ogni telefono.
import { CARTA, cartaSvg, dorsoMercante } from './content/mercante-carte.js';
// Il tavolo manda solo ciò che già mostra a tutti sulla TV, mai le viste private.
// Il telefono non si fida di quello che riceve: tiene solo elementi e attributi di una lista fissa,
// niente script, link, immagini esterne o gestori di eventi. Le carte si ridisegnano in locale.
import { cardSvg, dorsoSvg } from './carte.js';
import { fmtLeft } from './ui.js';
import { TERRE, CONTORNI } from './content/conquista-mappa.js';

export const MAX = 42000; // sotto il limite di 50.000 caratteri per messaggio delle regole Firebase

// I conti alla rovescia viaggiano come ora di fine, arrotondata: il gioco la ricalcola a ogni mossa e balla
// di qualche millesimo, e senza questo ogni mossa sembrerebbe un tavolo nuovo.
let fini = [];
function fine(ms) {
  const nota = fini.find((x) => Math.abs(x - ms) < 400);
  if (nota !== undefined) return nota;
  const r = Math.round(ms / 100) * 100;
  fini = [...fini.slice(-11), r];
  return r;
}

// Lato tavolo: fotografa il palco del gioco senza tasti e senza i disegni delle carte (li rifà il telefono).
export function snapshot(root) {
  const stage = root && root.querySelector('.board__main > .fit > .stage');
  if (!stage) return null;
  const c = stage.cloneNode(true);
  c.querySelectorAll('.actions, button, input, select, textarea, details, .seatclaims, .roster__x, .flash').forEach((el) => el.remove());
  c.querySelectorAll('.carta').forEach((el) => { el.innerHTML = ''; });
  c.querySelectorAll('svg.mcard').forEach((el) => { el.innerHTML = ''; }); // si ridisegnano sul telefono dal data-k
  // la mappa di Conquista: viaggiano solo colori e numeri, i disegni li ha già il telefono
  c.querySelectorAll('.cq-t, .cq-z').forEach((el) => el.removeAttribute('d'));
  c.querySelectorAll('.countdown[data-deadline]').forEach((el) => {
    el.setAttribute('data-deadline', String(fine(Number(el.getAttribute('data-deadline')) || 0)));
    el.textContent = '';
    el.classList.remove('is-low');
  });
  const html = c.outerHTML.replace(/\s{2,}/g, ' ');
  return html.length > MAX ? null : html;
}

const TAGS = new Set(['div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'strong', 'em', 'b', 'i', 'small', 'br', 'ul', 'ol', 'li', 'section', 'header', 'footer', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'abbr', 'time', 'mark',
  'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text', 'tspan']);
const ATTRS = new Set(['class', 'style', 'role', 'aria-label', 'aria-hidden', 'aria-current', 'data-k', 'data-z', 'data-dorso', 'data-deadline', 'title', 'colspan', 'rowspan',
  'viewbox', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'fill', 'stroke', 'stroke-width', 'transform',
  'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'xmlns']);

function clean(node) {
  for (const el of [...node.children]) {
    const tag = el.localName;
    if (!TAGS.has(tag)) { el.remove(); continue; }
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      const v = a.value;
      if (!ATTRS.has(n) || /url\s*\(|expression|javascript:|@import/i.test(v)) el.removeAttribute(a.name);
    }
    clean(el);
  }
}

// Lato telefono: dal testo ricevuto a un elemento pulito, con le carte ridisegnate.
// scartoOra: di quanto l'orologio di questo telefono è avanti rispetto a quello del tavolo.
export function rebuild(html, scartoOra = 0) {
  if (typeof html !== 'string' || html.length > MAX) return null;
  const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
  const body = doc.body;
  clean(body);
  const stage = body.firstElementChild;
  if (!stage) return null;
  stage.querySelectorAll('[data-deadline]').forEach((el) => {
    const t = Number(el.getAttribute('data-deadline'));
    if (!el.classList.contains('countdown') || !Number.isFinite(t)) { el.removeAttribute('data-deadline'); return; }
    const qui = t + scartoOra;
    el.setAttribute('data-deadline', String(qui));
    el.textContent = fmtLeft(qui - Date.now());
    el.classList.toggle('is-low', qui - Date.now() < 10500);
  });
  stage.querySelectorAll('.carta[data-k]').forEach((el) => {
    const k = Number(el.getAttribute('data-k'));
    if (Number.isInteger(k) && k >= 0 && k < 40) el.innerHTML = cardSvg(k, el.classList.contains('carta--mini'));
  });
  stage.querySelectorAll('.carta[data-dorso]').forEach((el) => { el.innerHTML = dorsoSvg(); });
  stage.querySelectorAll('.cq-t').forEach((el) => { const t = TERRE[Number(el.getAttribute('data-k'))]; if (t) el.setAttribute('d', t.d); });
  stage.querySelectorAll('.cq-z').forEach((el) => { const d = CONTORNI[Number(el.getAttribute('data-z'))]; if (d) el.setAttribute('d', d); });
  // le carte del Mercante: ridisegnate qui dal loro nome, con i dettagli che la pulizia toglie (ritagli, motivi)
  let n = 0;
  stage.querySelectorAll('svg.mcard').forEach((el) => {
    const k = el.getAttribute('data-k');
    const extra = [...el.classList].filter((c) => c !== 'mcard' && /^[\w-]+$/.test(c)).join(' ');
    const fresh = el.classList.contains('mcard--dorso') ? dorsoMercante('t' + (n++)) : (k && CARTA[k] ? cartaSvg(CARTA[k], { uid: 't' + (n++), cls: extra }) : '');
    if (fresh) el.outerHTML = fresh; else el.remove();
  });
  return document.importNode(stage, true);
}
