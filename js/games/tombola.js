import { h, button, playerChip, shuffle } from '../ui.js';
import { SMORFIA } from '../content/smorfia.js';

export const PREMI = [
  { k: 2, name: 'Ambo', pts: 1 },
  { k: 3, name: 'Terno', pts: 2 },
  { k: 4, name: 'Quaterna', pts: 3 },
  { k: 5, name: 'Cinquina', pts: 4 },
  { k: 15, name: 'Tombola', pts: 6 },
];

// Cartella classica: 3 righe e 9 colonne, 5 numeri per riga; la colonna dice la decina
// (1-9, 10-19, ... 80-90).
export function cartella(rand = Math.random) {
  for (;;) {
    const rows = [0, 1, 2].map(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5).sort((a, b) => a - b));
    const grid = [[], [], []].map(() => Array(9).fill(0));
    let ok = true;
    for (let c = 0; c < 9 && ok; c++) {
      const lo = c === 0 ? 1 : c * 10;
      const hi = c === 8 ? 90 : c * 10 + 9;
      const who = [0, 1, 2].filter((r) => rows[r].includes(c));
      if (!who.length) continue;
      const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, who.length).sort((a, b) => a - b);
      who.forEach((r, i) => { grid[r][c] = pool[i]; });
    }
    if (ok) return grid;
  }
}

const values = (grid) => grid.flat().filter(Boolean);

// quanti numeri usciti ha la riga migliore, e quanti in tutto
function count(gs, grid) {
  let best = 0;
  for (const row of grid) best = Math.max(best, row.filter((n) => n && gs.drawn.includes(n)).length);
  const all = values(grid).filter((n) => gs.drawn.includes(n)).length;
  return { best, all };
}

function nextPrize(gs) { return PREMI.find((p) => !gs.won[p.name]); }

function draw(gs) {
  if (gs.phase !== 'gioco' || !gs.bag.length) return;
  const n = gs.bag.pop();
  gs.drawn.push(n);
  gs.last = n;
  gs.news = [];
  // un premio va a tutti quelli che lo fanno con lo stesso numero; poi si passa al successivo
  for (;;) {
    const p = nextPrize(gs);
    if (!p) break;
    const winners = [];
    for (const id of gs.ids) {
      for (let c = 0; c < gs.cards[id].length; c++) {
        const { best, all } = count(gs, gs.cards[id][c]);
        if ((p.k === 15 ? all : best) >= p.k && !winners.includes(id)) winners.push(id);
      }
    }
    if (!winners.length) break;
    gs.won[p.name] = { who: winners, n };
    winners.forEach((id) => { gs.score[id] = (gs.score[id] || 0) + p.pts; });
    gs.news.push({ name: p.name, who: winners });
    if (p.k === 15) { gs.phase = 'fine'; break; }
  }
}

const voce = (gs, n) => {
  const v = SMORFIA[n];
  if (!v || (gs.famiglie && v.adulti)) return null;
  return v;
};

export default {
  id: 'tombola',
  name: 'Tombola',
  blurb: 'Quella di Natale, con le cartelle sul telefono e la smorfia sulla TV.',
  min: 2,
  max: 16,
  duo: true,
  rules: [
    'Ognuno ha le sue cartelle sul telefono. I numeri usciti si segnano da soli.',
    'Chi tiene il tavolo estrae i numeri. Sulla TV compare anche la smorfia napoletana.',
    'Premi in ordine: ambo, terno, quaterna e cinquina sulla stessa riga, poi tombola con tutta la cartella.',
    'Li controlla il tavolo: niente discussioni. Se due fanno lo stesso premio con lo stesso numero, vincono tutti e due.',
  ],
  settings: [
    { key: 'cart', label: 'Cartelle a testa', def: '2', options: [['1', '1'], ['2', '2'], ['3', '3']] },
    { key: 'smorfia', label: 'Smorfia', def: 'tutta', options: [['tutta', 'Tutta, come a casa'], ['famiglie', 'Per famiglie, senza doppi sensi'], ['no', 'Senza smorfia']] },
  ],

  setup(ids, s) {
    const nc = Math.max(1, Math.min(3, Number(s.cart) || 2));
    return {
      ids, s,
      famiglie: s.smorfia === 'famiglie',
      smorfia: s.smorfia !== 'no',
      cards: Object.fromEntries(ids.map((id) => [id, Array.from({ length: nc }, () => cartella())])),
      bag: shuffle(Array.from({ length: 90 }, (_, i) => i + 1)),
      drawn: [],
      last: null,
      news: [],
      won: {},
      score: Object.fromEntries(ids.map((id) => [id, 0])),
      phase: 'gioco',
    };
  },

  action() { /* i giocatori guardano e basta: estrae il tavolo */ },

  host(gs, a, ctx) {
    if (a.type === 'draw' && a.n === gs.drawn.length) draw(gs);
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  boardFlash(gs, ctx) {
    if (!gs.news || !gs.news.length) return null;
    const names = (ids) => ids.map((id) => (ctx.P[id] ? ctx.P[id].name : '?')).join(' e ');
    const x = gs.news[gs.news.length - 1];
    return { k: gs.drawn.length, text: `${x.name}!`, sub: names(x.who), tone: 'big' };
  },

  view(gs, pid) {
    if (!gs.cards[pid]) return null;
    const next = nextPrize(gs);
    const mine = gs.cards[pid].map((g) => count(gs, g));
    const nw = gs.news.length ? gs.news[gs.news.length - 1] : null;
    return {
      flash: nw ? { k: gs.drawn.length, text: nw.who.includes(pid) ? `${nw.name}! Tuo` : nw.name, sub: nw.who.includes(pid) ? '' : 'per un altro', tone: nw.who.includes(pid) ? 'big' : 'calm' } : null,
      phase: gs.phase,
      cards: gs.cards[pid],
      drawn: gs.drawn,
      last: gs.last,
      voce: gs.smorfia && gs.last ? voce(gs, gs.last) : null,
      next: next ? next.name : null,
      news: gs.news,
      won: gs.won,
      best: mine.reduce((m, x) => Math.max(m, x.best), 0),
      all: mine.reduce((m, x) => Math.max(m, x.all), 0),
      score: gs.score[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const v = gs.smorfia && gs.last ? voce(gs, gs.last) : null;
    const names = (ids) => ids.map((id) => (P[id] ? P[id].name : '?')).join(' e ');
    const prizes = h('ol', { class: 'prizes' }, PREMI.map((p) => {
      const w = gs.won[p.name];
      return h('li', { class: 'prize' + (w ? ' is-won' : '') + (!w && nextPrize(gs) === p ? ' is-next' : '') },
        h('strong', null, p.name), h('span', null, w ? names(w.who) : (nextPrize(gs) === p ? 'si gioca per questo' : '')));
    }));
    const tab = h('div', { class: 'tabellone', role: 'img', 'aria-label': `Numeri usciti: ${gs.drawn.length} su 90` },
      Array.from({ length: 90 }, (_, i) => i + 1).map((n) => h('span', { class: 'tab__n' + (gs.drawn.includes(n) ? ' is-out' : '') + (n === gs.last ? ' is-last' : '') }, String(n))));
    const news = gs.news.length ? h('p', { class: 'tnews', role: 'status' }, gs.news.map((x) => `${x.name} per ${names(x.who)}!`).join(' ')) : null;

    const ball = gs.last
      ? h('div', { class: 'tball' },
        h('div', { class: 'tball__n', 'aria-live': 'polite' }, String(gs.last)),
        v ? h('div', { class: 'tball__voce' }, h('strong', null, v.n), h('span', null, v.it)) : null)
      : h('div', { class: 'tball tball--empty' }, h('p', { class: 'lead' }, 'Mescolate il panariello: il primo numero lo estrae chi tiene il tavolo.'));

    if (gs.phase === 'fine') {
      const top = Object.entries(gs.score).filter(([id]) => P[id]).sort((a, b) => b[1] - a[1]);
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `Tombola con il ${gs.won.Tombola.n}, dopo ${gs.drawn.length} numeri`),
        h('h1', { class: 'display display--huge' }, `Tombola! ${names(gs.won.Tombola.who)}`),
        prizes,
        h('ol', { class: 'order' }, top.map(([id, pts]) => h('li', null, playerChip(P[id], { after: `${pts} punti` })))),
        h('div', { class: 'actions' }, button('Nuova tombola', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    return h('section', { class: 'stage stage--tombola' },
      h('div', { class: 'tgrid' },
        h('div', { class: 'tgrid__main' }, ball, news,
          h('div', { class: 'actions' },
            button(gs.drawn.length ? 'Estrai il prossimo' : 'Estrai il primo numero', () => ctx.act({ type: 'draw', n: gs.drawn.length }), { kind: 'primary', class: 'btn--huge' }),
            h('p', { class: 'note' }, `Usciti ${gs.drawn.length} su 90`))),
        h('div', { class: 'tgrid__side' }, prizes, tab)));
  },

  phone(v) {
    const lastSet = new Set(v.drawn);
    const cards = v.cards.map((g, ci) => h('table', { class: 'cartella', 'aria-label': `Cartella ${ci + 1}` },
      h('tbody', null, g.map((row) => h('tr', null, row.map((n) => {
        if (!n) return h('td', { class: 'c__empty', 'aria-hidden': 'true' });
        const on = lastSet.has(n);
        return h('td', { class: 'c__n' + (on ? ' is-on' : '') + (n === v.last ? ' is-last' : ''), 'aria-label': on ? `${n}, uscito` : String(n) }, String(n));
      }))))));
    const yay = v.news.length ? h('p', { class: 'tnews tnews--phone', role: 'status' }, v.news.map((x) => x.name).join(', ') + '!') : null;
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, 'Tombola!'), h('p', { class: 'hint hint--big' }, `Hai fatto ${v.score} punti.`), cards);
    }
    return h('div', { class: 'phone-stage' },
      v.last
        ? h('div', { class: 'tlast' }, h('strong', { class: 'tlast__n' }, String(v.last)), v.voce ? h('span', null, v.voce.n, h('br'), h('small', null, v.voce.it)) : null)
        : h('p', { class: 'hint hint--big' }, 'Si aspetta il primo numero.'),
      yay,
      h('p', { class: 'hint' }, v.next ? `Si gioca per: ${v.next}. La tua riga migliore ne ha ${v.best}.` : ''),
      cards);
  },
};
