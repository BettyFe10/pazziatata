import { h, button, playerChip, shuffle, token } from '../ui.js';
import { SMORFIA } from '../content/smorfia.js';

export const PREMI = [
  { k: 2, name: 'Ambo', pts: 1 },
  { k: 3, name: 'Terno', pts: 2 },
  { k: 4, name: 'Quaterna', pts: 3 },
  { k: 5, name: 'Cinquina', pts: 4 },
  { k: 15, name: 'Tombola', pts: 6 },
];

// Segnalini per coprire i numeri, come sul tavolo di casa.
export const SEGNI = [
  { id: 'nocciolina', name: 'Nocciolina' },
  { id: 'mandarino', name: 'Scorza di mandarino' },
  { id: 'fagiolo', name: 'Fagiolo' },
];
const OFFERTE = 6; // cartelle tra cui scegliere

// Cartella classica: 3 righe e 9 colonne, 5 numeri per riga; la colonna dice la decina
// (1-9, 10-19, ... 80-90).
export function cartella() {
  const rows = [0, 1, 2].map(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5).sort((a, b) => a - b));
  const grid = [[], [], []].map(() => Array(9).fill(0));
  for (let c = 0; c < 9; c++) {
    const lo = c === 0 ? 1 : c * 10;
    const hi = c === 8 ? 90 : c * 10 + 9;
    const who = [0, 1, 2].filter((r) => rows[r].includes(c));
    if (!who.length) continue;
    const pool = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, who.length).sort((a, b) => a - b);
    who.forEach((r, i) => { grid[r][c] = pool[i]; });
  }
  return grid;
}

const values = (grid) => grid.flat().filter(Boolean);

// numeri coperti su una cartella: segnati a mano, oppure tutti quelli usciti se si gioca in automatico
function covered(gs, id, ci) {
  if (gs.auto) return new Set(gs.drawn);
  return new Set((gs.marks[id] && gs.marks[id][ci]) || []);
}
function count(gs, id, ci) {
  const grid = gs.cards[id][ci];
  const on = covered(gs, id, ci);
  let best = 0;
  for (const row of grid) best = Math.max(best, row.filter((n) => n && on.has(n)).length);
  return { best, all: values(grid).filter((n) => on.has(n)).length };
}

function nextPrize(gs) { return PREMI.find((p) => !gs.won[p.name]); }

// Assegna i premi maturati. In manuale vince chi segna per primo: chi si distrae, perde il turno.
function checkPrizes(gs) {
  const news = [];
  for (;;) {
    const p = nextPrize(gs);
    if (!p) break;
    const winners = gs.ids.filter((id) => gs.cards[id] && gs.cards[id].some((g, ci) => {
      const { best, all } = count(gs, id, ci);
      return (p.k === 15 ? all : best) >= p.k;
    }));
    if (!winners.length) break;
    gs.won[p.name] = { who: winners, n: gs.last };
    winners.forEach((id) => { gs.score[id] = (gs.score[id] || 0) + p.pts; });
    news.push({ name: p.name, who: winners });
    gs.prizeN = (gs.prizeN || 0) + 1;
    if (p.k === 15) { gs.phase = 'fine'; break; }
  }
  if (news.length) gs.news = news;
  return news.length > 0;
}

// Prima di estrarre il numero nuovo, il tavolo copre quelli che qualcuno si è dimenticato.
// I premi che ne escono valgono, ma solo se nessuno li ha fatti prima.
function catchUp(gs) {
  let any = false;
  for (const id of gs.ids) {
    (gs.cards[id] || []).forEach((g, ci) => {
      const m = gs.marks[id][ci];
      for (const n of values(g)) {
        if (gs.drawn.includes(n) && !m.includes(n)) {
          m.push(n);
          (gs.helped[id] || (gs.helped[id] = {}))[ci + ':' + n] = true;
          any = true;
        }
      }
    });
  }
  if (any) checkPrizes(gs);
}

function draw(gs) {
  if (gs.phase !== 'gioco' || !gs.bag.length) return;
  let caught = [];
  if (!gs.auto && gs.aiuto) { gs.news = []; catchUp(gs); caught = gs.news; if (gs.phase !== 'gioco') return; }
  const n = gs.bag.pop();
  gs.drawn.push(n);
  gs.last = n;
  gs.lastAt = Date.now();
  gs.news = caught;
  if (gs.auto) checkPrizes(gs);
  if (gs.every) {
    // se è appena uscito un premio si lascia il tempo di festeggiarlo
    const extra = gs.news && gs.news.length ? 4500 : 0;
    gs.waitFrom = Date.now();
    gs.nextAt = gs.waitFrom + gs.every * 1000 + extra;
  }
}

// Estrazione da sola, come al bingo: un numero ogni tot secondi, con la pausa sul tavolo.
const RITMI = { lenta: 12, normale: 8, veloce: 5 };
function setAuto(gs, on) {
  if (gs.phase !== 'gioco') return;
  if (on) {
    gs.every = gs.every || RITMI[gs.ritmo] || 8;
    gs.paused = false;
    gs.waitFrom = Date.now();
    gs.nextAt = gs.waitFrom + (gs.drawn.length ? gs.every * 1000 : 1200);
  } else {
    gs.paused = true;
    gs.nextAt = 0;
  }
}

// Il panariello di vimini con i numeretti di legno che spuntano.
export function panariello(cls = '') {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, kids = []) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); kids.forEach((c) => e.append(c)); return e; };
  const pezzi = [[52, 30, -14, 27], [76, 24, 8, 61], [100, 27, -4, 90], [124, 23, 12, 18], [146, 31, -10, 44], [88, 36, 20, 7], [114, 37, -18, 77]].map(([x, y, r, n]) =>
    el('g', { class: 'pan__pezzo', transform: `translate(${x} ${y}) rotate(${r})` }, [
      el('rect', { x: -11, y: -9, width: 22, height: 18, rx: 4, fill: '#E9C48F', stroke: '#8A5A2B', 'stroke-width': 2 }),
      (() => { const t = el('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#5A3515' }); t.textContent = String(n); return t; })(),
    ]));
  const trama = [];
  for (let y = 56; y < 120; y += 12) trama.push(el('path', { d: `M${30 + (y - 56) * .3} ${y} Q100 ${y + 10} ${170 - (y - 56) * .3} ${y}`, fill: 'none', stroke: '#8A5A2B', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .55 }));
  for (let x = 44; x <= 156; x += 14) trama.push(el('path', { d: `M${x} 48 L${100 + (x - 100) * .72} 128`, fill: 'none', stroke: '#7A4C22', 'stroke-width': 2, opacity: .35 }));
  return el('svg', { class: 'pan ' + cls, viewBox: '0 0 200 140', 'aria-hidden': 'true' }, [
    el('ellipse', { cx: 100, cy: 132, rx: 66, ry: 7, fill: 'rgba(0,0,0,.22)', class: 'pan__ombra' }),
    el('g', { class: 'pan__cesto' }, [
      el('ellipse', { cx: 100, cy: 46, rx: 76, ry: 16, fill: '#6E431D' }),
      ...pezzi,
      el('path', { d: 'M24 46 Q28 126 100 130 Q172 126 176 46 Q100 70 24 46 Z', fill: '#C68B4E' }),
      ...trama,
      el('path', { d: 'M24 46 Q100 70 176 46', fill: 'none', stroke: '#A8703A', 'stroke-width': 9, 'stroke-linecap': 'round' }),
      el('path', { d: 'M24 46 Q100 70 176 46', fill: 'none', stroke: '#E0A867', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': '6 7' }),
    ]),
  ]);
}

const voce = (gs, n) => {
  const v = SMORFIA[n];
  if (!v || (gs.famiglie && v.adulti)) return null;
  return v;
};

function begin(gs) {
  for (const id of gs.ids) {
    if (!gs.cards[id]) gs.cards[id] = [gs.offers[id][0]];
    gs.marks[id] = gs.cards[id].map(() => []);
  }
  gs.phase = 'gioco';
  if (gs.every) setAuto(gs, true);
}

/* ---------- disegni ---------- */
// Il segnalino sopra al numero: un po' storto, ogni volta in modo diverso ma sempre uguale per lo stesso numero.
function segno(kind, n, fresh, helped) {
  const rot = ((n * 47) % 70) - 35;
  return h('span', { class: `segno segno--${kind}${fresh ? ' is-fresh' : ''}${helped ? ' is-helped' : ''}`, style: { '--rot': rot + 'deg' }, 'aria-hidden': 'true' });
}
let lastSeenN = null; // ultimo numero già visto sul telefono
const seen = new Set(); // segni già visti sul telefono: l'animazione parte solo per quelli nuovi

function cartellaEl(grid, opts = {}) {
  const { on = new Set(), drawn = new Set(), last, kind, onTap, label, small, key = '', helped = () => false } = opts;
  return h('table', { class: 'cartella' + (small ? ' cartella--small' : ''), 'aria-label': label },
    h('tbody', null, grid.map((row) => h('tr', null, row.map((n) => {
      if (!n) return h('td', { class: 'c__empty', 'aria-hidden': 'true' });
      const isOn = on.has(n);
      const cls = 'c__n' + (isOn ? ' is-on' : '') + (n === last ? ' is-last' : '');
      const sk = key + ':' + n;
      const fresh = isOn && !seen.has(sk);
      if (isOn) seen.add(sk);
      const inner = [h('span', { class: 'c__num' }, String(n)), isOn && kind ? segno(kind, n, fresh, helped(n)) : null];
      if (onTap && !isOn) {
        return h('td', { class: cls }, h('button', { type: 'button', class: 'c__tap', 'aria-label': drawn.has(n) ? `Segna il ${n}` : `${n}, non è ancora uscito`, onClick: (e) => onTap(n, e.currentTarget) }, inner));
      }
      return h('td', { class: cls, 'aria-label': isOn ? `${n}, segnato` : String(n) }, inner);
    })))));
}

export default {
  id: 'tombola',
  name: 'Tombola',
  blurb: 'Quella di Natale: ti scegli le cartelle, ti segni i numeri con la nocciolina, e la smorfia esce sulla TV.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'Prima si scelgono le cartelle sul telefono, e il segnalino: nocciolina, scorza di mandarino o fagiolo.',
    'Chi tiene il tavolo estrae i numeri, oppure li fa uscire da soli ogni tot secondi, come al bingo, con la pausa quando serve. Sulla TV compare anche la smorfia napoletana.',
    'Ognuno si segna da solo i numeri usciti, toccandoli sulla cartella. Chi si distrae rischia che un altro faccia il premio prima di lui: i numeri dimenticati li copre il tavolo solo quando esce quello dopo.',
    'Premi in ordine: ambo, terno, quaterna e cinquina sulla stessa riga, poi tombola con tutta la cartella. Li controlla il tavolo: si può segnare solo un numero uscito.',
  ],
  settings: [
    { key: 'cart', label: 'Cartelle al massimo', def: '3', options: [['1', '1'], ['2', '2'], ['3', '3'], ['6', '6']] },
    { key: 'segna', label: 'Numeri', def: 'mano', options: [['mano', 'Ognuno se li segna; quelli dimenticati li copre il tavolo al numero dopo'], ['severa', 'Ognuno se li segna, e chi si dimentica peggio per lui'], ['auto', 'Si segnano da soli']] },
    { key: 'estrai', label: 'Estrazione', def: 'mano', options: [['mano', 'A mano, la fa chi tiene il tavolo'], ['lenta', 'Da sola, un numero ogni 12 secondi'], ['normale', 'Da sola, un numero ogni 8 secondi'], ['veloce', 'Da sola, un numero ogni 5 secondi']] },
    { key: 'smorfia', label: 'Smorfia', def: 'tutta', options: [['tutta', 'Tutta, come a casa'], ['famiglie', 'Per famiglie, senza doppi sensi'], ['no', 'Senza smorfia']] },
  ],

  setup(ids, s) {
    return {
      ids, s,
      max: Math.max(1, Math.min(6, Number(s.cart) || 3)),
      auto: s.segna === 'auto',
      aiuto: s.segna !== 'severa' && s.segna !== 'auto',
      helped: {},
      famiglie: s.smorfia === 'famiglie',
      smorfia: s.smorfia !== 'no',
      ritmo: RITMI[s.estrai] ? s.estrai : 'normale',
      every: RITMI[s.estrai] || 0, paused: true, nextAt: 0,
      offers: Object.fromEntries(ids.map((id) => [id, Array.from({ length: OFFERTE }, cartella)])),
      picked: Object.fromEntries(ids.map((id) => [id, [0]])),
      seg: Object.fromEntries(ids.map((id, i) => [id, SEGNI[i % SEGNI.length].id])),
      cards: Object.fromEntries(ids.map((id) => [id, null])),
      marks: {},
      ready: {},
      bag: shuffle(Array.from({ length: 90 }, (_, i) => i + 1)),
      drawn: [], last: null, lastAt: 0, news: [], won: {}, prizeN: 0,
      score: Object.fromEntries(ids.map((id) => [id, 0])),
      phase: 'scelta',
    };
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (gs.phase === 'scelta' && !gs.ready[pid]) {
      if (a.type === 'pick' && Number.isInteger(a.i) && a.i >= 0 && a.i < OFFERTE) {
        const p = gs.picked[pid];
        const k = p.indexOf(a.i);
        if (k >= 0) { if (p.length > 1) p.splice(k, 1); } else if (p.length < gs.max) p.push(a.i);
        else return { error: `Al massimo ${gs.max} cartell${gs.max === 1 ? 'a' : 'e'}.` };
      }
      if (a.type === 'reroll') { gs.offers[pid] = Array.from({ length: OFFERTE }, cartella); gs.picked[pid] = [0]; }
      if (a.type === 'seg' && SEGNI.some((x) => x.id === a.seg)) gs.seg[pid] = a.seg;
      if (a.type === 'ready') {
        gs.cards[pid] = gs.picked[pid].slice().sort((x, y) => x - y).map((i) => gs.offers[pid][i]);
        gs.ready[pid] = true;
        if (gs.ids.every((id) => gs.ready[id])) begin(gs);
      }
      return;
    }
    if (a.type === 'seg' && SEGNI.some((x) => x.id === a.seg)) { gs.seg[pid] = a.seg; return; }
    if (a.type === 'mark' && gs.phase === 'gioco' && !gs.auto) {
      const ci = a.c;
      const n = a.n;
      if (!Number.isInteger(ci) || !gs.cards[pid] || !gs.cards[pid][ci] || !Number.isInteger(n)) return;
      if (!values(gs.cards[pid][ci]).includes(n)) return;
      if (!gs.drawn.includes(n)) return { error: `Il ${n} non è ancora uscito.` };
      const m = gs.marks[pid][ci];
      if (m.includes(n)) return;
      m.push(n);
      gs.news = [];
      checkPrizes(gs);
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'begin' && gs.phase === 'scelta') begin(gs);
    if (a.type === 'draw' && a.n === gs.drawn.length) draw(gs);
    if (a.type === 'auto') setAuto(gs, !!a.on);
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  tick(gs, now) {
    if (gs.phase !== 'gioco' || !gs.every || gs.paused || !gs.nextAt || now < gs.nextAt) return false;
    if (!gs.bag.length) { gs.paused = true; return true; }
    draw(gs);
    return true;
  },

  boardFlash(gs, ctx) {
    if (!gs.news || !gs.news.length || !gs.prizeN) return null;
    const names = (ids) => ids.map((id) => (ctx.P[id] ? ctx.P[id].name : '?')).join(' e ');
    const x = gs.news[gs.news.length - 1];
    return { k: gs.prizeN, text: `${x.name}!`, sub: names(x.who), tone: 'big' };
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    if (gs.phase === 'scelta') {
      return { phase: 'scelta', offers: gs.offers[pid], picked: gs.picked[pid], max: gs.max, ready: !!gs.ready[pid], seg: gs.seg[pid], auto: gs.auto, waiting: gs.ids.filter((id) => !gs.ready[id]) };
    }
    const nx = nextPrize(gs);
    const mine = (gs.cards[pid] || []).map((g, ci) => count(gs, pid, ci));
    const nw = gs.news.length ? gs.news[gs.news.length - 1] : null;
    return {
      flash: nw && gs.prizeN ? { k: gs.prizeN, text: nw.who.includes(pid) ? `${nw.name}! Tuo` : nw.name, sub: nw.who.includes(pid) ? '' : 'per un altro', tone: nw.who.includes(pid) ? 'big' : 'calm' } : null,
      phase: gs.phase, auto: gs.auto, seg: gs.seg[pid],
      cards: gs.cards[pid] || [],
      marks: gs.auto ? null : gs.marks[pid],
      helped: gs.helped ? gs.helped[pid] || {} : {},
      aiuto: !!gs.aiuto,
      drawn: gs.drawn,
      last: gs.last,
      voce: gs.smorfia && gs.last ? voce(gs, gs.last) : null,
      next: nx ? nx.name : null,
      best: mine.reduce((m, x) => Math.max(m, x.best), 0),
      score: gs.score[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const names = (ids) => ids.map((id) => (P[id] ? P[id].name : '?')).join(' e ');
    if (gs.phase === 'scelta') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Sceglietevi le cartelle'),
        h('p', { class: 'lead' }, `Dal telefono: fino a ${gs.max} cartell${gs.max === 1 ? 'a' : 'e'} a testa${gs.auto ? '' : ', e il segnalino per coprire i numeri'}.`),
        h('ul', { class: 'cups' }, gs.ids.filter((id) => P[id]).map((id) => h('li', { class: 'cup' + (gs.ready[id] ? ' is-turn' : '') },
          token(P[id]), h('span', { class: 'cup__name' }, P[id].name), h('strong', { class: 'cup__n' }, gs.ready[id] ? `pronto, ${gs.cards[id].length} cartell${gs.cards[id].length === 1 ? 'a' : 'e'}` : 'sceglie')))),
        h('div', { class: 'actions' }, button('Si parte', () => ctx.act({ type: 'begin' }), { kind: 'primary' }),
          h('p', { class: 'note' }, 'Chi non ha ancora scelto gioca con una cartella a caso.')));
    }
    const v = gs.smorfia && gs.last ? voce(gs, gs.last) : null;
    const isNew = gs.last && Date.now() - gs.lastAt < 1500;
    const prizes = h('ol', { class: 'prizes' }, PREMI.map((p) => {
      const w = gs.won[p.name];
      return h('li', { class: 'prize' + (w ? ' is-won' : '') + (!w && nextPrize(gs) === p ? ' is-next' : '') },
        h('strong', null, p.name), h('span', null, w ? names(w.who) : (nextPrize(gs) === p ? 'si gioca per questo' : '')));
    }));
    const tab = h('div', { class: 'tabellone', role: 'img', 'aria-label': `Numeri usciti: ${gs.drawn.length} su 90` },
      Array.from({ length: 90 }, (_, i) => i + 1).map((n) => h('span', { class: 'tab__n' + (gs.drawn.includes(n) ? ' is-out' : '') + (n === gs.last ? ' is-last' : '') }, String(n))));

    const going = gs.every && !gs.paused && gs.nextAt;
    const shown = gs.drawn.length; // il tasto estrae solo se nel frattempo non è uscito altro: un doppio tocco vale uno
    const wait = going ? h('div', { class: 'twait', role: 'timer', 'aria-label': 'Prossimo numero tra poco' },
      h('span', { class: 'twait__bar', style: { animationDuration: Math.max(1, gs.nextAt - (gs.waitFrom || Date.now())) + 'ms', animationDelay: -Math.max(0, Date.now() - (gs.waitFrom || Date.now())) + 'ms' } })) : null;
    const ball = gs.last
      ? h('div', { class: 'tball' + (isNew ? ' is-new' : '') },
        h('div', { class: 'tball__pan' }, panariello(isNew ? 'is-shaking' : '')),
        h('div', { class: 'tball__n', 'aria-live': 'polite' }, String(gs.last)),
        v ? h('div', { class: 'tball__voce' }, h('strong', null, v.n), h('span', null, v.it)) : null)
      : h('div', { class: 'tball tball--empty' }, h('div', { class: 'tball__pan tball__pan--big' }, panariello(going ? 'is-shaking is-long' : 'is-idle')), h('p', { class: 'lead' }, going ? 'Si mischia: il primo numero esce da solo.' : 'Il panariello è pronto: il primo numero lo estrae chi tiene il tavolo.'));

    if (gs.phase === 'fine') {
      const top = Object.entries(gs.score).filter(([id]) => P[id]).sort((a, b) => b[1] - a[1]);
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `Tombola dopo ${gs.drawn.length} numeri`),
        h('h1', { class: 'display display--huge' }, `Tombola! ${names(gs.won.Tombola.who)}`),
        prizes,
        h('ol', { class: 'order' }, top.map(([id, pts]) => h('li', null, playerChip(P[id], { after: `${pts} punti` })))),
        h('div', { class: 'actions' }, button('Nuova tombola', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    return h('section', { class: 'stage stage--tombola' },
      h('div', { class: 'tgrid' },
        h('div', { class: 'tgrid__main' }, ball,
          wait,
          h('div', { class: 'actions' },
            going
              ? button('Pausa', () => ctx.act({ type: 'auto', on: false }), { kind: 'primary', class: 'btn--huge' })
              : button(gs.drawn.length ? 'Estrai il prossimo' : 'Estrai il primo numero', () => ctx.act({ type: 'draw', n: shown }), { kind: 'primary', class: 'btn--huge' }),
            going
              ? button('Estrai subito', () => ctx.act({ type: 'draw', n: shown }), { kind: 'ghost' })
              : button(gs.every ? 'Riprendi da sola' : 'Fai uscire da sola', () => ctx.act({ type: 'auto', on: true }), { kind: 'ghost' }),
            h('p', { class: 'note' }, `Usciti ${gs.drawn.length} su 90${going ? `, uno ogni ${gs.every} secondi` : gs.every ? ', in pausa' : ''}${gs.auto ? '' : '. Ognuno si segna i numeri dal telefono.'}`))),
        h('div', { class: 'tgrid__side' }, prizes, tab)));
  },

  phone(v, send, ctx) {
    if (v && v.phase === 'gioco') numeroInFaccia(v);
    const segPick = (cur) => h('div', { class: 'segpick', role: 'radiogroup', 'aria-label': 'Segnalino' }, SEGNI.map((x) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': cur === x.id ? 'true' : 'false', class: 'segpick__b' + (cur === x.id ? ' is-on' : ''),
      onClick: () => send({ type: 'seg', seg: x.id }),
    }, h('span', { class: 'segpick__demo' }, segno(x.id, 7, false)), h('span', null, x.name))));

    if (v.phase === 'scelta') {
      if (v.ready) {
        return h('div', { class: 'phone-stage phone-stage--mid' },
          h('h2', { class: 'phone-title' }, 'Cartelle prese'),
          h('p', { class: 'hint hint--big' }, v.waiting.length ? 'Si aspettano gli altri.' : 'Si parte!'));
      }
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, 'Scegliti le cartelle'),
        h('p', { class: 'hint' }, `Toccane fino a ${v.max}. Prese: ${v.picked.length}.`),
        h('div', { class: 'offers' }, v.offers.map((g, i) => {
          const on = v.picked.includes(i);
          return h('button', { type: 'button', class: 'offer' + (on ? ' is-on' : ''), 'aria-pressed': on ? 'true' : 'false', 'aria-label': `Cartella ${i + 1}${on ? ', presa' : ''}`, onClick: () => send({ type: 'pick', i }) },
            cartellaEl(g, { small: true, label: `Cartella ${i + 1}` }), on ? h('span', { class: 'offer__ok', 'aria-hidden': 'true' }, '✓') : null);
        })),
        v.auto ? null : h('p', { class: 'small-title' }, 'Con cosa ti segni i numeri?'),
        v.auto ? null : segPick(v.seg),
        h('div', { class: 'phone-actions' },
          button('Altre cartelle', () => send({ type: 'reroll' }), { kind: 'ghost' }),
          button(`Prendo ${v.picked.length === 1 ? 'questa' : 'queste ' + v.picked.length}`, () => send({ type: 'ready' }), { kind: 'primary' })));
    }

    const drawn = new Set(v.drawn);
    const fresh = v.last !== lastSeenN;
    const tap = (ci) => (n, el) => {
      const td = el.closest('td');
      if (!drawn.has(n)) {
        td.classList.remove('is-no');
        void td.offsetWidth;
        td.classList.add('is-no');
        return;
      }
      // il segnalino compare subito, poi arriva la conferma del tavolo
      td.classList.add('is-on');
      el.append(segno(v.seg, n, true));
      seen.add(ctx.me + ci + ':' + n);
      send({ type: 'mark', c: ci, n });
    };
    const cards = v.cards.map((g, ci) => cartellaEl(g, {
      on: v.auto ? drawn : new Set(v.marks[ci]), drawn, last: v.last, kind: v.auto ? 'auto' : v.seg,
      onTap: v.auto || v.phase === 'fine' ? null : tap(ci), label: `Cartella ${ci + 1}`, key: ctx.me + ci, helped: (n) => !!(v.helped && v.helped[ci + ':' + n]),
    }));
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, 'Tombola!'), h('p', { class: 'hint hint--big' }, `Hai fatto ${v.score} punti.`), cards);
    }
    return h('div', { class: 'phone-stage' },
      v.last
        ? h('div', { class: 'tlast' + (v.last !== lastSeenN ? ' is-new' : '') }, h('strong', { class: 'tlast__n' }, String(v.last)), v.voce ? h('span', null, v.voce.n, h('br'), h('small', null, v.voce.it)) : null)
        : h('p', { class: 'hint hint--big' }, 'Si aspetta il primo numero.'),
      h('p', { class: 'hint' }, v.next ? `Si gioca per: ${v.next}.${v.auto ? '' : v.aiuto ? ' Tocca i numeri usciti: quelli che ti scappano li copre il tavolo al numero dopo.' : ' Tocca i numeri usciti per segnarli.'}` : ''),
      h('div', { class: 'cards' }, cards), (() => { if (fresh) setTimeout(() => { lastSeenN = v.last; }, 0); return null; })());
  },
};

/* ---------- Il numero in faccia, sul telefono ---------- */

// Quando esce un numero, il telefono lo mostra enorme al centro: la palla arriva rotolando, si ferma, dice la smorfia e va via.
// Non si può toccare: chi vuole segnare intanto segna.
let inFaccia = null; // partita e numero di estrazioni già mostrate
function numeroInFaccia(v) {
  const n = v.drawn.length;
  const prima = inFaccia;
  inFaccia = n;
  // chi entra o ricarica a metà partita non si vede sparare un numero vecchio; se ne sono usciti altri nel frattempo si mostra solo l'ultimo
  if (!n || n === prima || (prima === null && n > 1) || document.querySelector('.board')) return;
  document.querySelectorAll('.tnum').forEach((e) => e.remove());
  const palla = h('div', { class: 'tnum__p' }, h('strong', null, String(v.last)));
  const voce = v.voce ? h('div', { class: 'tnum__v' }, h('strong', null, v.voce.n), h('span', null, v.voce.it)) : null;
  const el = h('div', { class: 'tnum', 'aria-hidden': 'true' }, h('span', { class: 'tnum__o' }), palla, voce);
  document.body.append(el);
  if (navigator.vibrate) navigator.vibrate(25);
  const DURA = 2100;
  setTimeout(() => el.remove(), DURA);
  // animate() e non lo stile: così vale anche sui telefoni in modalità leggera
  if (!el.animate) return;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.animate([{ opacity: 0 }, { opacity: 1, offset: calmo ? .12 : .05 }, { opacity: 1, offset: .86 }, { opacity: 0 }], { duration: DURA, fill: 'both' });
  if (calmo) return;
  palla.animate([
    { transform: 'translate(-75vw, -28vh) rotate(-520deg) scale(.45)', easing: 'cubic-bezier(.2, .75, .35, 1)' },
    { transform: 'translate(0, 0) rotate(0deg) scale(1.16)', offset: .27, easing: 'ease-in-out' },
    { transform: 'scale(.94, 1.03)', offset: .34, easing: 'ease-in-out' },
    { transform: 'scale(1)', offset: .41 },
    { transform: 'scale(1)', offset: .86, easing: 'ease-in' },
    { transform: 'translateY(-38vh) scale(.3)' },
  ], { duration: DURA, fill: 'both' });
  el.firstChild.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(.55)', opacity: .9, offset: .26 }, { transform: 'scale(1.75)', opacity: 0, offset: .55 }, { transform: 'scale(1.75)', opacity: 0 }], { duration: DURA, fill: 'both' });
  if (voce) voce.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 0, transform: 'translateY(26px)', offset: .3, easing: 'cubic-bezier(.2, .9, .3, 1.2)' }, { opacity: 1, transform: 'none', offset: .42 }, { opacity: 1, transform: 'none' }], { duration: DURA, fill: 'both' });
}
