import { h, button, holdButton, token, playerChip, shuffle, waitFor } from '../ui.js';

const NOMI = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei'];
const PLURALI = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei'];

// Disegno di un dado con i pallini, leggibile anche da un lettore di schermo.
const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]] };
export function die(n, opts = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'die' + (opts.hot ? ' is-hot' : '') + (opts.small ? ' die--small' : ''));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `dado: ${n}`);
  const rect = document.createElementNS(NS, 'rect');
  Object.entries({ x: 4, y: 4, width: 92, height: 92, rx: 20, class: 'die__face' }).forEach(([k, v]) => rect.setAttribute(k, v));
  svg.append(rect);
  for (const [cx, cy] of PIPS[n] || []) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', 9); c.setAttribute('class', 'die__pip');
    svg.append(c);
  }
  return svg;
}

const roll = () => 1 + Math.floor(Math.random() * 6);
const alive = (gs) => gs.order.filter((id) => gs.count[id] > 0);
const totalDice = (gs) => alive(gs).reduce((s, id) => s + gs.count[id], 0);
const bidText = (b) => `${b.q} ${b.q === 1 ? NOMI[b.f] : PLURALI[b.f]}`;

function nextAlive(gs, from) {
  const n = gs.order.length;
  let i = gs.order.indexOf(from);
  for (let k = 0; k < n; k++) {
    i = (i + 1) % n;
    if (gs.count[gs.order[i]] > 0) return gs.order[i];
  }
  return from;
}

function newRound(gs, starter) {
  gs.round += 1;
  gs.dice = {};
  for (const id of alive(gs)) gs.dice[id] = Array.from({ length: gs.count[id] }, roll).sort((a, b) => a - b);
  gs.bid = null;
  gs.history = [];
  gs.turn = gs.count[starter] > 0 ? starter : nextAlive(gs, starter);
  gs.phase = 'puntata';
  gs.last = null;
}

export function validRaise(bid, q, f, total, jolly) {
  if (!Number.isInteger(q) || !Number.isInteger(f) || f < 1 || f > 6 || q < 1 || q > total) return false;
  if (jolly && f === 1) return false; // con i jolly non si punta sugli uno
  if (!bid) return true;
  return q > bid.q || (q === bid.q && f > bid.f);
}

export default {
  id: 'dadi',
  name: 'Dadi bugiardi',
  blurb: 'Dadi segreti sul telefono, puntate sempre più alte, e qualcuno bluffa.',
  min: 2,
  max: 8,
  duo: true,
  rules: [
    'Ognuno ha 5 dadi che vede solo lui sul telefono.',
    'A turno si punta su quanti dadi di un certo numero ci sono in tutto sul tavolo, contando anche quelli degli altri: "ci sono almeno quattro 3".',
    'Chi viene dopo deve alzare (più dadi, o stessi dadi con un numero più alto) oppure dire "Bugiardo!".',
    'Si scoprono i dadi: se la puntata era vera perde un dado chi ha detto bugiardo, altrimenti chi ha puntato. Chi resta senza dadi è fuori.',
    'Con i jolly attivi, gli uno contano come qualsiasi numero (e non si può puntare sugli uno).',
  ],
  settings: [
    { key: 'jolly', label: 'Gli uno sono jolly', def: 'si', options: [['si', 'Sì'], ['no', 'No']] },
    { key: 'dadi', label: 'Dadi a testa', def: '5', options: [['3', '3 (partita veloce)'], ['5', '5']] },
  ],

  setup(ids, s) {
    const n = [3, 4, 5, 6].includes(Number(s.dadi)) ? Number(s.dadi) : 5;
    const gs = {
      ids, s, jolly: s.jolly !== 'no',
      order: shuffle(ids),
      count: Object.fromEntries(ids.map((id) => [id, n])),
      round: 0,
    };
    newRound(gs, gs.order[0]);
    return gs;
  },

  action(gs, pid, a) {
    if (gs.phase !== 'puntata' || pid !== gs.turn || a.round !== gs.round) return;
    if (a.type === 'bid') {
      const q = Number(a.q);
      const f = Number(a.f);
      if (!validRaise(gs.bid, q, f, totalDice(gs), gs.jolly)) return { error: 'Questa puntata non è più alta della precedente.' };
      gs.bid = { q, f, by: pid };
      gs.history.push({ ...gs.bid });
      gs.turn = nextAlive(gs, pid);
    }
    if (a.type === 'call' && gs.bid) {
      const all = alive(gs).flatMap((id) => gs.dice[id]);
      const actual = all.filter((d) => d === gs.bid.f || (gs.jolly && d === 1)).length;
      const loser = actual >= gs.bid.q ? pid : gs.bid.by;
      gs.count[loser] -= 1;
      gs.last = { caller: pid, bidder: gs.bid.by, actual, bid: gs.bid, loser };
      gs.phase = alive(gs).length <= 1 ? 'fine' : 'rivela';
      gs.winner = gs.phase === 'fine' ? alive(gs)[0] : null;
    }
  },

  host(gs, a) {
    if (a.type === 'next' && gs.phase === 'rivela' && a.round === gs.round) newRound(gs, gs.last.loser);
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(gs.ids, gs.s));
  },

  // chi blocca la partita, se si è scollegato: il tavolo può saltarlo
  stuck(gs) { return gs.phase === 'puntata' ? gs.turn : null; },
  skipTurn(gs) { if (gs.phase === 'puntata') gs.turn = nextAlive(gs, gs.turn); },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    return {
      phase: gs.phase, round: gs.round, jolly: gs.jolly,
      mine: gs.dice[pid] || [],
      count: gs.count[pid],
      myTurn: gs.turn === pid && gs.phase === 'puntata',
      turn: gs.turn,
      bid: gs.bid,
      total: totalDice(gs),
      last: gs.last,
      winner: gs.winner || null,
      table: gs.order.map((id) => ({ id, n: gs.count[id] })),
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const table = h('ul', { class: 'cups' }, gs.order.map((id) => h('li', { class: 'cup' + (gs.turn === id && gs.phase === 'puntata' ? ' is-turn' : '') + (gs.count[id] <= 0 ? ' is-out' : '') },
      token(P[id]), h('span', { class: 'cup__name' }, P[id].name), h('strong', { class: 'cup__n' }, gs.count[id] > 0 ? `${gs.count[id]} dad${gs.count[id] === 1 ? 'o' : 'i'}` : 'fuori'))));
    if (gs.phase === 'puntata') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `Round ${gs.round}. In tutto ci sono ${totalDice(gs)} dadi sul tavolo${gs.jolly ? ', gli uno sono jolly' : ''}.`),
        gs.bid
          ? h('div', { class: 'bid' }, h('span', { class: 'bid__who' }, `${P[gs.bid.by].name} dice che ci sono almeno`), h('strong', { class: 'bid__q' }, String(gs.bid.q)), die(gs.bid.f))
          : h('h1', { class: 'display' }, 'Prima puntata'),
        h('p', { class: 'lead' }, `Tocca a ${P[gs.turn].name}: alza la puntata o dice "Bugiardo!".`),
        table,
        gs.history.length > 1 ? h('p', { class: 'note' }, 'Puntate: ' + gs.history.map(bidText).join(', ')) : null);
    }
    const L = gs.last;
    const revealed = h('ul', { class: 'reveal-dice' }, gs.order.filter((id) => gs.dice[id]).map((id) => h('li', null,
      playerChip(P[id]),
      h('span', { class: 'dice-row' }, gs.dice[id].map((d) => die(d, { small: true, hot: d === L.bid.f || (gs.jolly && d === 1) }))))));
    const verdict = L.actual >= L.bid.q
      ? `Ce n'erano ${L.actual}: la puntata era vera. ${P[L.caller].name} perde un dado.`
      : `Ce n'erano solo ${L.actual}: ${P[L.bidder].name} bluffava e perde un dado.`;
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, verdict),
        h('div', { class: 'spot' }, token(P[gs.winner], { size: 'xl' })),
        h('h1', { class: 'display' }, `Vince ${P[gs.winner].name}`),
        revealed,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, `${P[L.caller].name} ha detto "Bugiardo!" a ${P[L.bidder].name}`),
      h('h1', { class: 'display' }, `Almeno ${bidText(L.bid)}?`),
      h('p', { class: 'lead' }, verdict),
      revealed,
      table,
      h('div', { class: 'actions' }, button('Nuovo round', () => ctx.act({ type: 'next', round: gs.round }), { kind: 'primary' })));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const mine = h('div', { class: 'dice-row dice-row--big', 'aria-label': 'I tuoi dadi' }, v.mine.map((d) => die(d)));
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, v.winner === ctx.me ? 'Hai vinto!' : `Vince ${P[v.winner].name}`));
    }
    if (v.phase === 'rivela') {
      return h('div', { class: 'phone-stage phone-stage--mid' },
        h('h2', { class: 'phone-title' }, v.last.loser === ctx.me ? 'Perdi un dado' : 'Ti è andata bene'),
        h('p', { class: 'hint' }, v.count > 0 ? `Ti restano ${v.count} dad${v.count === 1 ? 'o' : 'i'}.` : 'Sei fuori. Guarda come va a finire.'));
    }
    if (v.count <= 0) return h('div', { class: 'phone-stage phone-stage--mid' }, h('p', { class: 'hint hint--big' }, 'Sei fuori. Fai il tifo.'));
    const head = h('div', null, h('p', { class: 'kicker' }, 'I tuoi dadi (solo tu li vedi)'), mine);
    if (!v.myTurn) {
      return h('div', { class: 'phone-stage' }, head,
        waitFor(P[v.turn], `Tocca a ${P[v.turn].name}`, v.bid ? `Puntata da battere: almeno ${bidText(v.bid)}` : 'Deve fare la prima puntata',
          v.bid ? h('div', { class: 'bid bid--phone' }, h('strong', { class: 'bid__q' }, String(v.bid.q)), die(v.bid.f)) : null),
        v.table ? h('ul', { class: 'cups cups--phone' }, v.table.map((x) => h('li', { class: 'cup' + (x.id === v.turn ? ' is-turn' : '') + (x.n <= 0 ? ' is-out' : '') }, token(P[x.id], { size: 'sm' }), h('span', { class: 'cup__name' }, P[x.id].name), h('strong', { class: 'cup__n' }, x.n > 0 ? String(x.n) : 'fuori')))) : null,
        h('p', { class: 'hint wait__foot' }, `In tutto ci sono ${v.total} dadi${v.jolly ? ', gli uno sono jolly' : ''}.`));
    }
    // scelta della puntata: si parte dalla più bassa valida
    const minF = v.jolly ? 2 : 1;
    let q = v.bid ? v.bid.q : 1;
    let f = v.bid ? v.bid.f : minF;
    if (v.bid) { if (f < 6) f += 1; else { q += 1; f = minF; } }
    const qOut = h('strong', { class: 'stepper__n', 'aria-live': 'polite' }, String(q));
    const faces = h('div', { class: 'faces', role: 'radiogroup', 'aria-label': 'Numero del dado' });
    const bidBtn = button('', () => send({ type: 'bid', q, f, round: v.round }), { kind: 'primary' });
    const refresh = () => {
      qOut.textContent = String(q);
      faces.querySelectorAll('button').forEach((b) => {
        const on = Number(b.dataset.f) === f;
        b.classList.toggle('is-picked', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      const ok = validRaise(v.bid, q, f, v.total, v.jolly);
      bidBtn.disabled = !ok;
      bidBtn.textContent = ok ? `Punta: almeno ${bidText({ q, f })}` : 'Serve una puntata più alta';
    };
    for (let k = minF; k <= 6; k++) {
      const b = h('button', { type: 'button', class: 'face', role: 'radio', 'data-f': String(k), onClick: () => { f = k; refresh(); } }, die(k, { small: true }));
      faces.append(b);
    }
    const stepper = h('div', { class: 'stepper' },
      button('−', () => { if (q > 1) { q -= 1; refresh(); } }, { kind: 'option', class: 'stepper__b' }),
      h('span', { class: 'stepper__label' }, 'Quanti dadi', qOut),
      button('+', () => { if (q < v.total) { q += 1; refresh(); } }, { kind: 'option', class: 'stepper__b' }));
    stepper.querySelector('.stepper__b').setAttribute('aria-label', 'Uno in meno');
    stepper.querySelectorAll('.stepper__b')[1].setAttribute('aria-label', 'Uno in più');
    refresh();
    return h('div', { class: 'phone-stage' }, head,
      h('h2', { class: 'phone-title' }, 'Tocca a te'),
      v.bid ? h('p', { class: 'hint' }, `Puntata da battere: almeno ${bidText(v.bid)}. In tutto ci sono ${v.total} dadi.`) : h('p', { class: 'hint' }, `Prima puntata. In tutto ci sono ${v.total} dadi.`),
      h('div', { class: 'phone-actions' }, stepper, faces, bidBtn,
        v.bid ? holdButton('Bugiardo!', () => send({ type: 'call', round: v.round }), { kind: 'danger' }) : null));
  },
};
