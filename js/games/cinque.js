import { h, button, playerChip, shuffle } from '../ui.js';

// Mazzo napoletano da 40 carte: quattro semi, dall'asso al re.
export const SEMI = [
  { id: 'denari', name: 'denari', color: '#B7791F' },
  { id: 'coppe', name: 'coppe', color: '#C53030' },
  { id: 'spade', name: 'spade', color: '#2B6CB0' },
  { id: 'bastoni', name: 'bastoni', color: '#2F855A' },
];
const FIGURE = { 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
export const MAZZO = SEMI.flatMap((s) => Array.from({ length: 10 }, (_, i) => ({ v: i + 1, s: s.id })));
const cardName = (c) => `${FIGURE[c.v] || c.v} di ${c.s}`;

// Combinazioni sulla cartella 5x5 (indici da 0 a 24, il centro è 12).
export const COMBO = [
  { id: 'centro', name: 'Centro', pts: 1, desc: 'la carta in mezzo' },
  { id: 'tris', name: 'Tris', pts: 1, desc: 'tre carte dello stesso numero' },
  { id: 'angoli', name: 'Angoli', pts: 2, desc: 'le quattro carte agli angoli' },
  { id: 'croce', name: 'Croce', pts: 2, desc: 'le quattro carte intorno al centro' },
  { id: 'cinquina', name: 'Cinquina', pts: 3, desc: 'una fila intera: riga, colonna o diagonale' },
  { id: 'poker', name: 'Poker', pts: 4, desc: 'tutte e quattro le carte di uno stesso numero' },
  { id: 'cinque', name: 'Cinque', pts: 6, desc: 'due file intere' },
];
const LINES = [
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  [0, 6, 12, 18, 24], [4, 8, 12, 16, 20],
];
export function made(id, covered, cart) {
  const on = (i) => covered.has(cart[i]);
  if (id === 'centro') return on(12);
  if (id === 'angoli') return [0, 4, 20, 24].every(on);
  if (id === 'croce') return [7, 11, 13, 17].every(on);
  if (id === 'poker' || id === 'tris') {
    const byV = {};
    cart.forEach((k, i) => { if (on(i)) byV[MAZZO[k].v] = (byV[MAZZO[k].v] || 0) + 1; });
    return Object.values(byV).some((n) => n >= (id === 'poker' ? 4 : 3));
  }
  const lines = LINES.filter((l) => l.every(on)).length;
  return id === 'cinque' ? lines >= 2 : lines >= 1;
}

// Carta disegnata: numero grande, seme come simbolo, nome per chi usa il lettore di schermo.
const NS = 'http://www.w3.org/2000/svg';
const SUIT_PATH = {
  denari: '<circle cx="12" cy="12" r="9" fill="currentColor"/><circle cx="12" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="12" r="1.6" fill="#fff"/>',
  coppe: '<path d="M5 4h14c0 5-2.6 8-6 8.6V17h3.5v3h-9v-3H11v-4.4C7.6 12 5 9 5 4z" fill="currentColor"/>',
  spade: '<path d="M12 2l2.2 3v9.5h-4.4V5z" fill="currentColor"/><rect x="6.5" y="14.5" width="11" height="2.4" rx="1" fill="currentColor"/><rect x="10.9" y="16.9" width="2.2" height="5" rx="1" fill="currentColor"/>',
  bastoni: '<path d="M9 21.5l2-15.5c-1.4-.6-2-1.8-1.6-3.1C9.9 1.6 11.5 1 12.9 1.6c1.5.6 2 2.3 1.2 3.6-.3.5-.8.8-1.3 1L14.8 21.5z" fill="currentColor"/><circle cx="10" cy="11" r="1.2" fill="#fff"/><circle cx="13.4" cy="15" r="1.2" fill="#fff"/>',
};
export function suit(id) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'suit');
  svg.innerHTML = SUIT_PATH[id];
  return svg;
}
export function carta(k, opts = {}) {
  const c = MAZZO[k];
  const s = SEMI.find((x) => x.id === c.s);
  return h(opts.tag || 'span', { class: 'carta' + (opts.on ? ' is-on' : '') + (opts.last ? ' is-last' : '') + (opts.big ? ' carta--big' : ''), style: { '--seme': s.color }, role: 'img', 'aria-label': cardName(c) + (opts.on ? ', uscita' : '') },
    h('span', { class: 'carta__v' }, String(c.v)),
    suit(c.s),
    opts.big && FIGURE[c.v] ? h('span', { class: 'carta__f' }, FIGURE[c.v]) : null);
}

function nextCombo(gs) { return COMBO.find((x) => !gs.won[x.id]); }

function turn(gs) {
  if (gs.phase !== 'gioco' || !gs.deck.length) return;
  const k = gs.deck.pop();
  gs.out.push(k);
  gs.last = k;
  gs.news = [];
  const covered = new Set(gs.out);
  // ogni combinazione si vince una volta sola, in qualunque ordine; a pari carta si divide
  for (const cb of COMBO) {
    if (gs.won[cb.id]) continue;
    const who = gs.ids.filter((id) => made(cb.id, covered, gs.carts[id]));
    if (!who.length) continue;
    gs.won[cb.id] = { who, k };
    who.forEach((id) => { gs.score[id] = (gs.score[id] || 0) + cb.pts; });
    gs.news.push({ name: cb.name, who });
    if (cb.id === 'cinque') gs.phase = 'fine';
  }
  if (!gs.deck.length && gs.phase !== 'fine') gs.phase = 'fine';
}

export default {
  id: 'cinque',
  name: 'Cinque',
  blurb: 'Cartella di carte napoletane: centro, tris, angoli, croce, cinquina, e vince chi fa due file.',
  min: 2,
  max: 16,
  duo: true,
  rules: [
    'Ognuno ha sul telefono una cartella di 25 carte napoletane, tutte diverse.',
    'Il tavolo gira le carte del mazzo una alla volta. Quelle uscite si coprono da sole su tutte le cartelle.',
    'Si vincono, nell\'ordine in cui capitano: Centro (la carta in mezzo), Tris (tre carte dello stesso numero), Angoli, Croce (le quattro intorno al centro), Cinquina (una fila intera) e Poker (tutte e quattro le carte di un numero, raro).',
    'Chi copre per primo due file intere fa Cinque, prende il premio più grosso e la partita finisce. Ogni premio va al primo che lo fa; a pari carta si divide.',
  ],
  settings: [],

  setup(ids, s) {
    return {
      ids, s,
      carts: Object.fromEntries(ids.map((id) => [id, shuffle(MAZZO.map((x, i) => i)).slice(0, 25)])),
      deck: shuffle(MAZZO.map((x, i) => i)),
      out: [], last: null, news: [], won: {},
      score: Object.fromEntries(ids.map((id) => [id, 0])),
      phase: 'gioco',
    };
  },

  action() { /* le carte le gira il tavolo */ },

  host(gs, a, ctx) {
    if (a.type === 'turn' && a.n === gs.out.length) turn(gs);
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  boardFlash(gs, ctx) {
    if (!gs.news || !gs.news.length) return null;
    const names = (ids) => ids.map((id) => (ctx.P[id] ? ctx.P[id].name : '?')).join(' e ');
    const x = gs.news[gs.news.length - 1];
    return { k: gs.out.length, text: `${x.name}!`, sub: names(x.who), tone: 'big' };
  },

  view(gs, pid) {
    if (!gs.carts[pid]) return null;
    const nx = nextCombo(gs);
    const nw = gs.news.length ? gs.news[gs.news.length - 1] : null;
    const fl = nw ? { k: gs.out.length, text: nw.who.includes(pid) ? `${nw.name}! Tuo` : `${nw.name}`, sub: nw.who.includes(pid) ? '' : 'per un altro', tone: nw.who.includes(pid) ? 'big' : 'calm' } : null;
    return { flash: fl, phase: gs.phase, cart: gs.carts[pid], out: gs.out, last: gs.last, news: gs.news, won: gs.won, next: nx ? nx.name : null, score: gs.score[pid] || 0 };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const names = (ids) => ids.map((id) => (P[id] ? P[id].name : '?')).join(' e ');
    const list = h('ol', { class: 'prizes' }, COMBO.map((cb) => {
      const w = gs.won[cb.id];
      return h('li', { class: 'prize' + (w ? ' is-won' : '') }, h('strong', null, cb.name), h('span', null, w ? names(w.who) : cb.desc));
    }));
    const news = gs.news.length ? h('p', { class: 'tnews', role: 'status' }, gs.news.map((x) => `${x.name} per ${names(x.who)}!`).join(' ')) : null;
    const recent = h('div', { class: 'recent', 'aria-label': 'Ultime carte uscite' }, gs.out.slice(-8, -1).reverse().map((k) => carta(k)));
    if (gs.phase === 'fine') {
      const top = Object.entries(gs.score).filter(([id]) => P[id]).sort((a, b) => b[1] - a[1]);
      const sb = gs.won.cinque;
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, sb ? `Due file complete dopo ${gs.out.length} carte` : 'Mazzo finito'),
        h('h1', { class: 'display display--huge' }, sb ? `Cinque! ${names(sb.who)}` : 'Fine'),
        list,
        h('ol', { class: 'order' }, top.map(([id, pts]) => h('li', null, playerChip(P[id], { after: `${pts} punti` })))),
        h('div', { class: 'actions' }, button('Nuova partita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    return h('section', { class: 'stage stage--tombola' },
      h('div', { class: 'tgrid' },
        h('div', { class: 'tgrid__main' },
          gs.last !== null ? h('div', { class: 'tcard' }, carta(gs.last, { big: true }), h('p', { class: 'tcard__name' }, cardName(MAZZO[gs.last]))) : h('p', { class: 'lead' }, 'Mazzo mescolato. La prima carta la gira chi tiene il tavolo.'),
          news,
          gs.out.length > 1 ? recent : null,
          h('div', { class: 'actions' },
            button(gs.out.length ? 'Gira la prossima' : 'Gira la prima carta', () => ctx.act({ type: 'turn', n: gs.out.length }), { kind: 'primary', class: 'btn--huge' }),
            h('p', { class: 'note' }, `Uscite ${gs.out.length} su 40`))),
        h('div', { class: 'tgrid__side' }, list)));
  },

  phone(v) {
    const covered = new Set(v.out);
    const grid = h('div', { class: 'scart', role: 'grid', 'aria-label': 'La tua cartella' },
      v.cart.map((k, i) => carta(k, { on: covered.has(k), last: k === v.last, tag: 'span' })));
    grid.children[12].classList.add('is-center');
    const yay = v.news.length ? h('p', { class: 'tnews tnews--phone', role: 'status' }, v.news.map((x) => x.name).join(', ') + '!') : null;
    return h('div', { class: 'phone-stage' },
      v.phase === 'fine' ? h('h2', { class: 'phone-title' }, `Fine: ${v.score} punti`) : (v.last !== null ? h('div', { class: 'tlast' }, carta(v.last, { big: true }), h('span', null, cardName(MAZZO[v.last]))) : h('p', { class: 'hint hint--big' }, 'Si aspetta la prima carta.')),
      yay,
      v.next && v.phase !== 'fine' ? h('p', { class: 'hint' }, `Ancora in palio: ${COMBO.filter((c) => !v.won[c.id]).map((c) => c.name).join(', ')}.`) : null,
      grid);
  },
};
