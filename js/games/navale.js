import { h, button, token, splitTeams, TEAM_NAMES, toast } from '../ui.js';

const N = 8;
const SHIPS = [4, 3, 3, 2, 2];
const ROWS = 'ABCDEFGH';
const other = (t) => (t === 'A' ? 'B' : 'A');
const coord = (c) => `${ROWS[Math.floor(c / N)]}${(c % N) + 1}`;

// Flotta a caso: navi dritte, senza sovrapporsi e senza toccarsi (neanche in diagonale).
export function randomFleet(rand = Math.random) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const used = new Set();
    const ships = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const horiz = rand() < 0.5;
        const r = Math.floor(rand() * (horiz ? N : N - len + 1));
        const c = Math.floor(rand() * (horiz ? N - len + 1 : N));
        const cells = Array.from({ length: len }, (_, i) => (horiz ? r * N + c + i : (r + i) * N + c));
        const blocked = cells.some((x) => {
          const xr = Math.floor(x / N);
          const xc = x % N;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const yr = xr + dr;
            const yc = xc + dc;
            if (yr >= 0 && yr < N && yc >= 0 && yc < N && used.has(yr * N + yc)) return true;
          }
          return false;
        });
        if (!blocked) { cells.forEach((x) => used.add(x)); ships.push({ cells, len }); placed = true; }
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
  throw new Error('flotta impossibile');
}

// Le caselle di una nave lunga len che comincia in c; null se esce dal mare.
export function caselle(c, len, vert) {
  if (!Number.isInteger(c) || c < 0 || c >= N * N) return null;
  const r = Math.floor(c / N);
  const k = c % N;
  if ((vert ? r : k) + len > N) return null;
  return Array.from({ length: len }, (_, i) => c + (vert ? i * N : i));
}
// La nave i può stare in quelle caselle? Non deve toccare le altre, neanche in diagonale.
export function libera(navi, i, cells) {
  return navi.every((s, j) => j === i || s.every((a) => cells.every((b) => Math.abs(Math.floor(a / N) - Math.floor(b / N)) > 1 || Math.abs((a % N) - (b % N)) > 1)));
}
const inPiedi = (cells) => cells.length > 1 && cells[1] - cells[0] === N;
// Girare una nave intorno alla casella toccata; se lì non ci sta, si prova a farla scorrere quel tanto che basta.
export function gira(navi, i, perno) {
  const s = navi[i];
  const vert = !inPiedi(s);
  const p = s.includes(perno) ? perno : s[0];
  const k = s.indexOf(p);
  const passo = vert ? N : 1;
  const ordine = [k, ...Array.from({ length: s.length }, (_, x) => x).filter((x) => x !== k).sort((a, b) => Math.abs(a - k) - Math.abs(b - k))];
  for (const x of ordine) {
    const c = p - x * passo;
    if (c < 0 || (!vert && Math.floor(c / N) !== Math.floor(p / N))) continue;
    const cells = caselle(c, s.length, vert);
    if (cells && libera(navi, i, cells)) return cells;
  }
  return null;
}

function shipAt(fleet, cell) { return fleet.find((s) => s.cells.includes(cell)); }

export default {
  id: 'navale',
  name: 'Battaglia navale',
  blurb: 'Il classico, ma le flotte stanno nascoste sui telefoni: niente fogli da coprire.',
  min: 2,
  max: 20,
  duo: true,
  coppia: true,
  rules: [
    'Due giocatori, oppure due squadre. Ognuno ha una flotta nascosta su una griglia 8 per 8: una nave da 4, due da 3 e due da 2.',
    'Le navi le mettete voi: trascinate per spostarle, toccatele per girarle. Oppure "Rimescola" e fa il caso. Non possono toccarsi, neanche in diagonale.',
    'A turno si spara toccando una casella della griglia avversaria sul telefono: acqua, colpito o affondato.',
    'Vince chi affonda per primo tutta la flotta avversaria.',
  ],
  settings: [
    { key: 'ritiro', label: 'Chi colpisce spara ancora', def: 'no', options: [['no', 'No'], ['si', 'Sì']] },
  ],

  setup(ids, s) {
    return {
      ids, s,
      again: s.ritiro === 'si',
      teams: splitTeams(ids),
      fleets: { A: randomFleet(), B: randomFleet() },
      ready: { A: false, B: false },
      shots: { A: {}, B: {} }, // colpi sparati DA quella squadra
      turn: Math.random() < 0.5 ? 'A' : 'B',
      phase: 'flotta',
      last: null,
      winner: null,
    };
  },

  teamOf(gs, pid) { return gs.teams.A.includes(pid) ? 'A' : gs.teams.B.includes(pid) ? 'B' : null; },

  action(gs, pid, a) {
    const t = this.teamOf(gs, pid);
    if (!t) return;
    if (gs.phase === 'flotta') {
      if (a.type === 'shuffle' && !gs.ready[t]) gs.fleets[t] = randomFleet();
      if (a.type === 'sposta' && !gs.ready[t]) {
        const navi = gs.fleets[t].map((s) => s.cells);
        if (!Number.isInteger(a.i) || !navi[a.i]) return;
        const cells = caselle(a.c, navi[a.i].length, a.v === true);
        if (!cells || !libera(navi, a.i, cells)) return { error: 'Lì non ci sta: le navi non possono toccarsi.' };
        gs.fleets[t][a.i].cells = cells;
      }
      if (a.type === 'cambia') gs.ready[t] = false;
      if (a.type === 'ready') {
        gs.ready[t] = true;
        if (gs.ready.A && gs.ready.B) gs.phase = 'gioco';
      }
      return;
    }
    if (a.type !== 'fire' || gs.phase !== 'gioco' || t !== gs.turn) return;
    const cell = Number(a.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell >= N * N || gs.shots[t][cell]) return;
    if (a.n !== Object.keys(gs.shots[t]).length) return; // doppio tocco: il secondo colpo viene ignorato
    const fleet = gs.fleets[other(t)];
    const ship = shipAt(fleet, cell);
    let res = 'acqua';
    if (ship) {
      gs.shots[t][cell] = 'colpito';
      res = 'colpito';
      if (ship.cells.every((c) => gs.shots[t][c])) {
        ship.cells.forEach((c) => { gs.shots[t][c] = 'affondato'; });
        res = 'affondato';
      }
    } else {
      gs.shots[t][cell] = 'acqua';
    }
    gs.last = { by: t, cell, res, len: ship ? ship.len : 0 };
    if (fleet.every((s) => s.cells.every((c) => gs.shots[t][c]))) { gs.phase = 'fine'; gs.winner = t; return; }
    if (!(gs.again && res !== 'acqua')) gs.turn = other(t);
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  boardFlash(gs, ctx) {
    const L = gs.last;
    if (!L) return null;
    const n = Object.keys(gs.shots.A).length + Object.keys(gs.shots.B).length;
    const text = L.res === 'acqua' ? 'Acqua' : L.res === 'colpito' ? 'Colpito!' : `Affondata la nave da ${L.len}!`;
    return { k: n, text, sub: coord(L.cell), tone: L.res === 'acqua' ? 'calm' : L.res === 'colpito' ? 'hit' : 'big', side: true };
  },

  view(gs, pid) {
    const t = this.teamOf(gs, pid);
    if (!t) return null;
    return {
      phase: gs.phase, team: t,
      fleet: gs.fleets[t].map((s) => s.cells),
      ready: gs.ready[t],
      otherReady: gs.ready[other(t)],
      incoming: gs.shots[other(t)],
      outgoing: gs.shots[t],
      myTurn: gs.phase === 'gioco' && gs.turn === t,
      last: gs.last,
      winner: gs.winner,
      flash: gs.last ? (() => {
        const L = gs.last;
        const mine = L.by === t;
        const n = Object.keys(gs.shots.A).length + Object.keys(gs.shots.B).length;
        const text = L.res === 'acqua' ? (mine ? 'Acqua' : 'Ti hanno mancato') : L.res === 'colpito' ? (mine ? 'Colpito!' : 'Ti hanno colpito') : (mine ? 'Affondata!' : 'Ti hanno affondato una nave');
        return { k: n, text, sub: coord(L.cell), tone: L.res === 'acqua' ? 'calm' : mine ? (L.res === 'colpito' ? 'hit' : 'big') : 'bad' };
      })() : null,
      left: gs.fleets[other(t)].filter((s) => !s.cells.every((c) => gs.shots[t][c])).map((s) => s.len),
      two: gs.teams.A.length + gs.teams.B.length > 2,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const label = (t) => (gs.teams[t].length === 1 ? P[gs.teams[t][0]].name : TEAM_NAMES[t]);
    if (gs.phase === 'flotta') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Disponete le flotte'),
        h('p', { class: 'lead' }, 'Sul telefono: trascinate le navi dove volete, toccatele per girarle, poi "Pronti".'),
        h('div', { class: 'teams' }, ['A', 'B'].map((t) => h('div', { class: 'team' + (gs.ready[t] ? ' is-active' : '') },
          h('div', { class: 'team__head' }, h('span', { class: 'team__name' }, label(t)), h('strong', null, gs.ready[t] ? 'Pronti' : 'In preparazione')),
          h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' })))))));
    }
    const L = gs.last;
    const msg = L ? `${label(L.by)} spara in ${coord(L.cell)}: ${L.res === 'acqua' ? 'acqua.' : L.res === 'colpito' ? 'colpito!' : `affondata la nave da ${L.len}!`}` : 'Primo colpo.';
    return h('section', { class: 'stage' },
      h('h1', { class: 'display' }, gs.phase === 'fine' ? `Vince ${label(gs.winner)}` : `Spara ${label(gs.turn)}`),
      h('p', { class: 'lead' }, msg),
      h('div', { class: 'seas' }, ['A', 'B'].map((t) => h('div', { class: 'sea-box' + (gs.turn === t && gs.phase === 'gioco' ? ' is-turn' : '') },
        h('p', { class: 'small-title' }, `Colpi di ${label(t)}`),
        seaGrid({ shots: gs.shots[t], fleet: gs.phase === 'fine' ? gs.fleets[other(t)].map((s) => s.cells) : null, last: L && L.by === t ? L.cell : null })))),
      gs.phase === 'fine' ? h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })) : null);
  },

  phone(v, send) {
    if (v.phase === 'flotta') {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.two ? 'La flotta della squadra' : 'La tua flotta'),
        v.ready ? null : h('p', { class: 'hint' }, 'Trascinale per spostarle, toccale per girarle.'),
        v.ready ? seaGrid({ fleet: v.fleet, shots: {}, small: true }) : cantiere(v.fleet, send),
        v.ready
          ? h('div', null, h('p', { class: 'hint hint--big' }, 'Pronti. Aspettate l\'altro.'), button('Cambio ancora le navi', () => send({ type: 'cambia' }), { kind: 'option' }))
          : h('div', { class: 'split phone-actions' }, button('Rimescola', () => send({ type: 'shuffle' }), { kind: 'option' }), button('Pronti', () => send({ type: 'ready' }), { kind: 'primary' })));
    }
    const L = v.last;
    const news = L ? (L.by === v.team
      ? `Hai sparato in ${coord(L.cell)}: ${L.res === 'acqua' ? 'acqua' : L.res === 'colpito' ? 'colpito!' : 'affondata!'}`
      : `Ti hanno sparato in ${coord(L.cell)}: ${L.res === 'acqua' ? 'acqua' : L.res === 'colpito' ? 'colpito' : 'nave affondata'}`) : null;
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, v.winner === v.team ? 'Hai vinto!' : 'Flotta affondata'), seaGrid({ fleet: v.fleet, shots: v.incoming, small: true }));
    }
    const n = Object.keys(v.outgoing).length;
    return h('div', { class: 'phone-stage' },
      news ? h('p', { class: 'esc-ok', role: 'status' }, news) : null,
      h('h2', { class: 'phone-title' }, v.myTurn ? 'Spara: tocca una casella' : 'Tocca all\'altro'),
      h('p', { class: 'hint' }, `Navi nemiche ancora a galla: ${v.left.join(', ')}.`),
      seaGrid({ shots: v.outgoing, target: true, onFire: v.myTurn ? (cell) => send({ type: 'fire', cell, n }) : null }),
      h('details', { class: 'rules', open: !v.myTurn ? true : null }, h('summary', null, 'La tua flotta'), seaGrid({ fleet: v.fleet, shots: v.incoming, small: true })));
  },
};

// Griglia del mare: mostra navi (se note), colpi e, sul bersaglio, caselle toccabili.
function seaGrid({ shots, fleet, target, onFire, small, last }) {
  const ship = new Set((fleet || []).flat());
  const rows = [];
  rows.push(h('tr', null, h('th', null, h('span', { class: 'sr-only' }, 'Riga')), Array.from({ length: N }, (_, c) => h('th', { scope: 'col' }, String(c + 1)))));
  for (let r = 0; r < N; r++) {
    const cells = [];
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const s = shots[i];
      const cls = 'sea__c' + (ship.has(i) ? ' has-ship' : '') + (s ? ' is-' + s : '') + (last === i ? ' is-last' : '');
      const mark = s === 'acqua' ? '•' : s ? '✕' : '';
      const label = `${coord(i)}${s ? ', ' + s : ship.has(i) ? ', nave' : ''}`;
      if (onFire && !s) cells.push(h('td', null, h('button', { type: 'button', class: cls + ' sea__fire', 'aria-label': `Spara in ${coord(i)}`, onClick: () => onFire(i) })));
      else cells.push(h('td', null, h('span', { class: cls, role: 'img', 'aria-label': label }, mark)));
    }
    rows.push(h('tr', null, h('th', { scope: 'row' }, ROWS[r]), cells));
  }
  return h('table', { class: 'sea' + (small ? ' sea--small' : '') + (target ? ' sea--target' : '') }, h('tbody', null, rows));
}

// Il mare dove si mettono le navi: si trascinano col dito, un tocco le gira.
// Mentre si trascina, verde vuol dire che lì ci sta e rosso che non ci sta. Con la tastiera: frecce e Invio.
function cantiere(navi, send) {
  const mare = h('div', { class: 'cant', role: 'group', 'aria-label': 'Il tuo mare, 8 per 8' });
  const ombra = h('span', { class: 'cant__o', hidden: true, 'aria-hidden': 'true' });
  const metti = (el, cells) => {
    const vert = inPiedi(cells);
    el.style.gridRow = `${Math.floor(cells[0] / N) + 1} / span ${vert ? cells.length : 1}`;
    el.style.gridColumn = `${(cells[0] % N) + 1} / span ${vert ? 1 : cells.length}`;
  };
  const no = () => { if (navigator.vibrate) navigator.vibrate([30, 40, 30]); toast('Lì non ci sta: le navi non possono toccarsi.'); };
  const manda = (i, cells) => send({ type: 'sposta', i, c: cells[0], v: inPiedi(cells) });
  for (let c = 0; c < N * N; c++) mare.append(h('span', { class: 'cant__c', 'aria-hidden': 'true', style: { gridRow: String(Math.floor(c / N) + 1), gridColumn: String((c % N) + 1) } }));
  mare.append(ombra);
  navi.forEach((cells, i) => {
    const vert = inPiedi(cells);
    const el = h('button', { type: 'button', class: 'cant__n' + (vert ? ' is-vert' : ''), 'data-i': String(i), 'aria-label': `Nave da ${cells.length} in ${coord(cells[0])}, ${vert ? 'in verticale' : 'in orizzontale'}. Invio la gira, le frecce la spostano.` },
      cells.map(() => h('i', { 'aria-hidden': 'true' })));
    metti(el, cells);
    let d = null;
    const casella = (e) => {
      const b = mare.getBoundingClientRect();
      return { r: Math.floor((e.clientY - b.top) / (b.height / N)), k: Math.floor((e.clientX - b.left) / (b.width / N)) };
    };
    const giraLa = (perno) => { const g = gira(navi, i, perno); if (g) manda(i, g); else no(); };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* niente */ }
      const p = casella(e);
      d = { id: e.pointerId, x: e.clientX, y: e.clientY, p, r0: Math.floor(cells[0] / N), k0: cells[0] % N, mosso: false, a: cells };
      el.classList.add('is-presa');
    });
    el.addEventListener('pointermove', (e) => {
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x; const dy = e.clientY - d.y;
      if (!d.mosso && Math.hypot(dx, dy) < 9) return;
      d.mosso = true;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      const q = casella(e);
      // la nave resta dentro il mare anche se il dito esce
      const r = Math.max(0, Math.min(N - (vert ? cells.length : 1), d.r0 + q.r - d.p.r));
      const k = Math.max(0, Math.min(N - (vert ? 1 : cells.length), d.k0 + q.k - d.p.k));
      d.a = caselle(r * N + k, cells.length, vert);
      d.ok = libera(navi, i, d.a);
      metti(ombra, d.a);
      ombra.hidden = false;
      ombra.classList.toggle('is-no', !d.ok);
    });
    const fine = (e) => {
      if (!d || e.pointerId !== d.id) return;
      const f = d; d = null;
      el.classList.remove('is-presa');
      el.style.transform = '';
      ombra.hidden = true;
      if (e.type === 'pointercancel') return;
      if (!f.mosso) { giraLa(Math.max(0, f.p.r) * N + Math.max(0, f.p.k)); return; }
      if (f.a[0] === cells[0]) return;
      if (f.ok) { metti(el, f.a); manda(i, f.a); } else no();
    };
    el.addEventListener('pointerup', fine);
    el.addEventListener('pointercancel', fine);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // tastiera e lettori di schermo: qui il clic arriva senza dito
    el.addEventListener('click', (e) => { if (e.detail === 0) giraLa(cells[0]); });
    el.addEventListener('keydown', (e) => {
      const s = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (!s) return;
      e.preventDefault();
      const r = Math.floor(cells[0] / N) + s[0]; const k = (cells[0] % N) + s[1];
      const g = r < 0 || k < 0 || r >= N || k >= N ? null : caselle(r * N + k, cells.length, vert);
      if (g && libera(navi, i, g)) manda(i, g); else no();
    });
    mare.append(el);
  });
  return mare;
}
