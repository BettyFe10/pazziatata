// Maledizione: a turno si tirano i dadi degli ingredienti e si lanciano maledizioni agli altri
// (parla in falsetto, non dire sì...). Chi le lancia fa punti; chi becca qualcuno che sgarra
// ne fa uno e glielo toglie. Primo ai punti scelti vince.
import { h, button, holdButton, token, playerChip, shuffle, waitFor } from '../ui.js';
import { MALEDIZIONI, TESCHIO, INGREDIENTI, FACCE, JOLLY, DURATE, puntiDi } from '../content/maledizioni.js';

const DADI = 5;
const MANO = 3;
const CONFERMA_MS = 20000; // tempo per ammettere o negare
const VOTO_MS = 25000; // tempo per votare
const PAUSA_BECCATO = 8000; // tra un "Beccato!" e l'altro della stessa persona
const BY_ID = Object.fromEntries([...MALEDIZIONI, ...TESCHIO].map((m) => [m.id, m]));
const ING = Object.fromEntries(INGREDIENTI.map((x) => [x.k, x]));

const roll = () => FACCE[Math.floor(Math.random() * FACCE.length)];

// Disegni degli ingredienti: tratto spesso e arrotondato come le icone dei giochi.
const ICONE = {
  P: '<path d="M19 4C11 5 7 10 6.5 17"/><path d="M6.5 17L4.5 20"/><path d="M19 4c-1 6-5 11-12.5 13"/><path d="M10 13.5l4-1M8.5 10.5l3.5-.5"/>',
  C: '<rect x="8.5" y="10" width="7" height="10" rx="1.5"/><path d="M12 10V8"/><path d="M12 2.8c1.8 2 2.2 3.4 0 5.2-2.2-1.8-1.8-3.2 0-5.2z" fill="currentColor"/>',
  S: '<path d="M5 19L15 9"/><circle cx="17" cy="7" r="3" fill="currentColor"/>',
  O: '<path d="M8 8l8 8"/><circle cx="6" cy="9" r="2.2"/><circle cx="9" cy="6" r="2.2"/><circle cx="15" cy="18" r="2.2"/><circle cx="18" cy="15" r="2.2"/>',
  E: '<path d="M5 19c0-8 6-13 14-14-.5 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
  T: '<path d="M12 3.5a7 7 0 0 0-7 7c0 2.4 1.2 4 3 5v3.5h8V15.5c1.8-1 3-2.6 3-5a7 7 0 0 0-7-7z"/><circle cx="9.3" cy="11" r="1.7" fill="currentColor"/><circle cx="14.7" cy="11" r="1.7" fill="currentColor"/><path d="M11 19v-2M13 19v-2"/>',
};
const NOME_FACCIA = (f) => (f === JOLLY ? 'teschio (vale tutto)' : ING[f].nome);

function icona(f, cls) {
  return h('span', { class: 'mal-ico mal-ico--' + f + (cls ? ' ' + cls : ''), role: 'img', 'aria-label': NOME_FACCIA(f),
    html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE[f]}</svg>` });
}
function dado(f, opts = {}) {
  return h('span', { class: 'mal-die mal-die--' + f + (opts.used ? ' is-used' : '') + (opts.small ? ' mal-die--small' : '') }, icona(f));
}
function costoEl(costo) {
  return h('span', { class: 'mal-cost', 'aria-label': 'Costa: ' + [...costo].map((k) => ING[k].nome).join(', ') }, [...costo].map((k) => icona(k, 'mal-ico--cost')));
}
// la bambola: disegnata a mano, con le crocette sugli occhi e due spilli
const BAMBOLA = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="12" r="7"/><path d="M20.5 10.5l2 2M22.5 10.5l-2 2M25.5 10.5l2 2M27.5 10.5l-2 2"/><path d="M18 21h12l3 10-5 1v9h-3.5l-.5-6-.5 6H20v-9l-5-1z"/><path d="M14 22l-6-3M34 22l6-3"/><path d="M29 26l9-6"/><circle cx="39" cy="19.3" r="1.6" fill="currentColor"/><path d="M19 30l-8 4"/><circle cx="10" cy="34.6" r="1.6" fill="currentColor"/></svg>';
const bambola = (cls) => h('span', { class: 'mal-doll' + (cls ? ' ' + cls : ''), html: BAMBOLA, 'aria-hidden': 'true' });

// Con questi dadi si paga questo costo? Prima gli ingredienti esatti, poi i teschi.
export function paga(dice, used, costo) {
  const free = dice.map((f, i) => (used[i] ? null : f));
  const take = [];
  const need = [...costo];
  for (let k = need.length - 1; k >= 0; k--) {
    const i = free.findIndex((f, j) => f === need[k] && !take.includes(j));
    if (i >= 0) { take.push(i); need.splice(k, 1); }
  }
  for (const _ of need) {
    const i = free.findIndex((f, j) => f === JOLLY && !take.includes(j));
    if (i < 0) return null;
    take.push(i);
  }
  return take;
}

function draw(gs) {
  if (!gs.deck.length) { gs.deck = shuffle(gs.discard); gs.discard = []; }
  return gs.deck.pop() || null;
}

function evento(gs, pid, kind, msg) {
  const e = gs.ev[pid] || { n: 0 };
  gs.ev[pid] = { n: e.n + 1, kind, msg };
}

function logga(gs, x) { gs.log.push(x); if (gs.log.length > 6) gs.log.shift(); }

function startTurn(gs, pid) {
  gs.tn += 1;
  gs.turn = pid;
  gs.dice = Array.from({ length: DADI }, roll);
  gs.used = Array(DADI).fill(false);
  gs.rerolled = false;
  // finiscono: le prove "subito", le "turno" di chi ora gioca, le "giro" lanciate da chi ora gioca
  gs.curses = gs.curses.filter((c) => !(c.dura === 'subito' || (c.dura === 'turno' && c.target === pid) || (c.dura === 'giro' && c.by === pid)));
}

function nextOf(gs, pid) {
  const i = gs.order.indexOf(pid);
  return gs.order[(i + 1) % gs.order.length];
}

function punti(gs, pid, d) {
  gs.pts[pid] = Math.max(0, (gs.pts[pid] || 0) + d);
}

// dopo ogni cambio di punti: il teschio a chi passa la metà, e la vittoria
function controlla(gs) {
  const meta = Math.ceil(gs.goal / 2);
  for (const id of gs.order) {
    if (gs.pts[id] >= meta && !gs.teschio[id] && gs.phase === 'gioco') {
      gs.teschio[id] = true;
      const giaUsati = gs.curses.filter((c) => c.by === 'teschio').map((c) => c.id);
      const pool = TESCHIO.filter((t) => !giaUsati.includes(t.id));
      const t = (pool.length ? pool : TESCHIO)[Math.floor(Math.random() * (pool.length || TESCHIO.length))];
      gs.curses.push({ u: gs.nextU++, id: t.id, target: id, by: 'teschio', dura: 'sempre' });
      logga(gs, { k: 'teschio', target: id, id: t.id });
      evento(gs, id, 'ko', `Il teschio ti ha maledetto: ${t.t}`);
    }
  }
  const top = gs.order.filter((id) => gs.pts[id] >= gs.goal);
  if (top.length && gs.phase === 'gioco') {
    gs.phase = 'fine';
    const best = Math.max(...top.map((id) => gs.pts[id]));
    gs.winner = top.find((id) => gs.pts[id] === best);
    gs.accusa = null;
    const vals = [...new Set(gs.order.map((id) => gs.pts[id]))].sort((a, b) => b - a);
    gs.podio = vals.map((v) => gs.order.filter((id) => gs.pts[id] === v));
  }
}

function chiudiAccusa(gs, rotta) {
  const a = gs.accusa;
  if (!a) return;
  const c = gs.curses.find((x) => x.u === a.u);
  const m = c ? BY_ID[c.id] : null;
  if (rotta && c) {
    gs.curses = gs.curses.filter((x) => x.u !== a.u);
    punti(gs, a.target, -1);
    punti(gs, a.by, 1);
    logga(gs, { k: 'beccato', by: a.by, target: a.target, id: c.id });
    evento(gs, a.target, 'ko', `Beccato: ${m.t}`);
    evento(gs, a.by, 'ok', 'Beccato! Un punto per te');
  } else {
    logga(gs, { k: 'salvo', by: a.by, target: a.target, id: c ? c.id : null });
    evento(gs, a.by, 'ko', 'Il gruppo dice di no');
  }
  gs.accusa = null;
  controlla(gs);
}

export default {
  id: 'maledizione',
  name: 'Maledizione',
  blurb: 'Dadi di piume, candele e ossa: lancia maledizioni agli amici e beccali quando sgarrano.',
  min: 3,
  max: 20,
  rules: [
    'Chi ha la bambola tira 5 dadi: piume, candele, spilli, ossa, erbe. Il teschio vale qualsiasi ingrediente. Si può rilanciare una volta i dadi che non piacciono.',
    'Sul telefono hai 3 maledizioni. Ognuna costa degli ingredienti: se li hai nei dadi, la lanci a chi vuoi e prendi i punti scritti sulla carta. Con i dadi che restano puoi lanciarne altre.',
    'Chi viene maledetto deve rispettarla: alcune si fanno subito, altre durano fino al suo turno, un giro intero o tutta la partita. Le sue maledizioni gliele ricorda il telefono.',
    'Se vedi qualcuno che sgarra, premi "Beccato!". Se ammette, o se il gruppo vota che ha sgarrato, la maledizione finisce: lui perde un punto, tu ne prendi uno.',
    'Ognuno ha un amuleto: una volta a partita toglie una maledizione da sé.',
    'Chi arriva a metà dei punti si prende la maledizione del teschio, che dura fino alla fine. Vince chi arriva per primo ai punti scelti.',
  ],
  settings: [
    { key: 'punti', label: 'Si vince a', def: '11', options: [['7', '7 punti (veloce)'], ['11', '11 punti'], ['15', '15 punti (lunga)']] },
    { key: 'mazzo', label: 'Maledizioni', def: 'tutte', adult: ['tutte'], options: [['tranquille', 'Tranquille, per tutti'], ['tutte', 'Anche quelle 18+']] },
  ],

  setup(ids, s) {
    const goal = [7, 11, 15].includes(Number(s.punti)) ? Number(s.punti) : 11;
    const pool = MALEDIZIONI.filter((m) => s.mazzo === 'tutte' || !m.adult).map((m) => m.id);
    // con tanti giocatori il mazzo si raddoppia: ognuno ha 3 carte in mano e ne servono altre da pescare
    const copie = Math.max(1, Math.ceil((ids.length * MANO + 15) / pool.length));
    const gs = {
      ids, s, goal,
      order: shuffle(ids),
      deck: shuffle(Array.from({ length: copie }, () => pool).flat()),
      discard: [],
      hands: {}, pts: {}, amuleti: {}, teschio: {}, ev: {}, lastAcc: {},
      curses: [], nextU: 1,
      accusa: null, accN: 0,
      log: [], tn: 0, phase: 'gioco', winner: null,
    };
    for (const id of ids) {
      gs.hands[id] = Array.from({ length: MANO }, () => draw(gs)).filter(Boolean);
      gs.pts[id] = 0;
      gs.amuleti[id] = true;
    }
    startTurn(gs, gs.order[0]);
    return gs;
  },

  action(gs, pid, a) {
    if (gs.phase !== 'gioco' || !gs.ids.includes(pid) || !a || typeof a.type !== 'string') return;
    const now = Date.now();
    const mio = pid === gs.turn && a.tn === gs.tn;

    if (a.type === 'reroll' && mio) {
      if (gs.rerolled) return { error: 'Hai già rilanciato in questo turno.' };
      if (gs.used.some(Boolean)) return { error: 'Hai già usato dei dadi: niente più rilancio.' };
      const keep = Array.isArray(a.keep) ? a.keep : [];
      gs.dice = gs.dice.map((f, i) => (keep[i] === true ? f : roll()));
      gs.rerolled = true;
      return;
    }
    if (a.type === 'cast' && mio) {
      if (gs.accusa) return { error: 'Aspetta: si sta decidendo un "Beccato!".' };
      const hand = gs.hands[pid];
      const i = Number(a.card);
      if (!Number.isInteger(i) || i < 0 || i >= hand.length) return;
      const m = BY_ID[hand[i]];
      const target = String(a.target || '');
      if (!m || target === pid || !gs.ids.includes(target)) return { error: 'Scegli a chi lanciarla.' };
      if (gs.curses.some((c) => c.target === target && c.id === m.id)) return { error: 'Ha già questa maledizione addosso.' };
      const take = paga(gs.dice, gs.used, m.costo);
      if (!take) return { error: 'Non hai gli ingredienti per questa.' };
      take.forEach((j) => { gs.used[j] = true; });
      gs.curses.push({ u: gs.nextU++, id: m.id, target, by: pid, dura: m.dura });
      gs.discard.push(hand[i]);
      const nuova = draw(gs);
      if (nuova) hand[i] = nuova; else hand.splice(i, 1);
      punti(gs, pid, puntiDi(m));
      logga(gs, { k: 'lancio', by: pid, target, id: m.id });
      evento(gs, target, 'ko', `Maledizione: ${m.t}`);
      controlla(gs);
      return;
    }
    if (a.type === 'swap' && mio) {
      // cambiare una carta costa un dado qualsiasi (prima uno che non è un teschio)
      const hand = gs.hands[pid];
      const i = Number(a.card);
      if (!Number.isInteger(i) || i < 0 || i >= hand.length) return;
      let j = gs.dice.findIndex((f, k) => !gs.used[k] && f !== JOLLY);
      if (j < 0) j = gs.used.findIndex((u) => !u);
      if (j < 0) return { error: 'Non hai più dadi da spendere.' };
      gs.used[j] = true;
      gs.discard.push(hand[i]);
      const nuova = draw(gs);
      if (nuova) hand[i] = nuova;
      return;
    }
    if (a.type === 'pass' && mio) {
      if (gs.accusa) return { error: 'Aspetta: si sta decidendo un "Beccato!".' };
      startTurn(gs, nextOf(gs, pid));
      return;
    }
    if (a.type === 'amuleto') {
      if (!gs.amuleti[pid]) return { error: 'L\'amuleto l\'hai già usato.' };
      const c = gs.curses.find((x) => x.u === Number(a.u) && x.target === pid);
      if (!c) return;
      if (c.by === 'teschio') return { error: 'Contro il teschio l\'amuleto non può niente.' };
      if (gs.accusa && gs.accusa.u === c.u) return { error: 'Troppo tardi: ti stanno già beccando.' };
      gs.amuleti[pid] = false;
      gs.curses = gs.curses.filter((x) => x.u !== c.u);
      logga(gs, { k: 'amuleto', by: pid, id: c.id });
      return;
    }
    if (a.type === 'beccato') {
      if (gs.accusa) return { error: 'Un "Beccato!" alla volta: c\'è già un voto in corso.' };
      const c = gs.curses.find((x) => x.u === Number(a.u));
      if (!c || c.target === pid) return;
      if (now - (gs.lastAcc[pid] || 0) < PAUSA_BECCATO) return { error: 'Aspetta qualche secondo prima di beccare ancora.' };
      gs.lastAcc[pid] = now;
      gs.accN += 1;
      gs.accusa = { n: gs.accN, by: pid, target: c.target, u: c.u, stage: 'conferma', votes: {}, until: now + CONFERMA_MS };
      return;
    }
    const A = gs.accusa;
    if (!A || a.n !== A.n) return;
    if (a.type === 'ammetto' && pid === A.target && A.stage === 'conferma') { chiudiAccusa(gs, true); return; }
    if (a.type === 'nego' && pid === A.target && A.stage === 'conferma') { A.stage = 'voto'; A.until = now + VOTO_MS; return; }
    if (a.type === 'voto' && A.stage === 'voto' && pid !== A.target) {
      A.votes[pid] = a.si === true;
      const voters = gs.ids.filter((id) => id !== A.target);
      if (voters.every((id) => id in A.votes)) {
        const si = Object.values(A.votes).filter(Boolean).length;
        chiudiAccusa(gs, si > Object.keys(A.votes).length - si);
      }
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') { Object.assign(gs, this.setup(gs.ids, gs.s)); return; }
    // il tavolo chiude il voto se qualcuno non risponde (gli assenti non contano)
    if (a.type === 'chiudi' && gs.accusa && a.n === gs.accusa.n) {
      const A = gs.accusa;
      if (A.stage === 'conferma') { A.stage = 'voto'; A.until = Date.now() + VOTO_MS; return; }
      const si = Object.values(A.votes).filter(Boolean).length;
      chiudiAccusa(gs, si > Object.keys(A.votes).length - si);
    }
  },

  tick(gs, now) {
    const A = gs.accusa;
    if (!A || gs.phase !== 'gioco' || now < A.until) return false;
    if (A.stage === 'conferma') { A.stage = 'voto'; A.until = now + VOTO_MS; return true; }
    const si = Object.values(A.votes).filter(Boolean).length;
    chiudiAccusa(gs, si > Object.keys(A.votes).length - si);
    return true;
  },

  stuck(gs) { return gs.phase === 'gioco' && !gs.accusa ? gs.turn : null; },
  skipTurn(gs) { if (gs.phase === 'gioco' && !gs.accusa) startTurn(gs, nextOf(gs, gs.turn)); },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const myTurn = gs.phase === 'gioco' && gs.turn === pid;
    const curseV = (c) => { const m = BY_ID[c.id]; return { u: c.u, id: c.id, t: m.t, d: m.d, dura: c.dura, by: c.by, target: c.target }; };
    const A = gs.accusa;
    let acc = null;
    if (A) {
      const c = gs.curses.find((x) => x.u === A.u);
      acc = { n: A.n, by: A.by, target: A.target, stage: A.stage, until: A.until, curse: c ? curseV(c) : null,
        role: pid === A.target ? 'target' : 'voter', voted: pid in A.votes ? A.votes[pid] : null };
    }
    const e = gs.ev[pid];
    return {
      phase: gs.phase, tn: gs.tn, turn: gs.turn, myTurn, goal: gs.goal,
      dice: gs.dice, used: gs.used, rerolled: gs.rerolled,
      hand: myTurn || gs.phase === 'gioco' ? (gs.hands[pid] || []).map((id) => {
        const m = BY_ID[id];
        return { id, t: m.t, d: m.d, costo: m.costo, dura: m.dura, pts: puntiDi(m), ok: myTurn && !!paga(gs.dice, gs.used, m.costo) };
      }) : [],
      freeDice: gs.used.filter((u) => !u).length,
      mine: gs.curses.filter((c) => c.target === pid).map(curseV),
      others: gs.curses.filter((c) => c.target !== pid).map(curseV),
      amuleto: !!gs.amuleti[pid],
      pts: gs.pts[pid] || 0,
      table: gs.order.map((id) => ({ id, pts: gs.pts[id] })),
      accusa: acc,
      winner: gs.winner,
      fx: e ? { k: e.n, kind: e.kind, msg: e.msg } : null,
    };
  },

  boardFlash(gs) {
    const L = gs.log[gs.log.length - 1];
    if (!L || L.k !== 'beccato') return null;
    return { k: 'b' + gs.log.length + ':' + L.target + ':' + L.id, text: 'Beccato!', sub: BY_ID[L.id] ? BY_ID[L.id].t : '', tone: 'hit' };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const nm = (id) => (id === 'teschio' ? 'Il teschio' : (P[id] || {}).name || '?');
    const durShort = { subito: 'adesso', turno: 'fino al suo turno', giro: 'un giro', sempre: 'tutta la partita' };
    const rows = h('ul', { class: 'mal-table' }, gs.order.map((id) => {
      const cs = gs.curses.filter((c) => c.target === id);
      return h('li', { class: 'mal-seat' + (gs.turn === id && gs.phase === 'gioco' ? ' is-turn' : '') + (cs.length ? ' is-cursed' : '') },
        h('div', { class: 'mal-seat__head' }, token(P[id]), h('span', { class: 'mal-seat__name' }, P[id].name),
          gs.turn === id && gs.phase === 'gioco' ? bambola('mal-doll--seat') : null,
          h('strong', { class: 'mal-seat__pts', 'aria-label': `${gs.pts[id]} punti` }, String(gs.pts[id]))),
        cs.length ? h('ul', { class: 'mal-seat__curses' }, cs.map((c) => h('li', { class: 'mal-tag mal-tag--' + c.dura + (c.by === 'teschio' ? ' mal-tag--teschio' : '') },
          h('strong', null, BY_ID[c.id].t), h('span', null, durShort[c.dura])))) : null);
    }));

    if (gs.phase === 'fine') {
      return h('section', { class: 'stage mal-stage' },
        h('div', { class: 'spot' }, token(P[gs.winner], { size: 'xl' })),
        h('h1', { class: 'display' }, `Vince ${P[gs.winner].name}`),
        h('p', { class: 'lead' }, `Arrivato a ${gs.pts[gs.winner]} punti. Le maledizioni sono sciolte, per stasera.`),
        rows,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }

    const A = gs.accusa;
    const L = gs.log[gs.log.length - 1];
    const say = (x) => {
      const m = x.id ? BY_ID[x.id] : null;
      if (x.k === 'lancio') return `${nm(x.by)} ha maledetto ${nm(x.target)}: «${m.t}»`;
      if (x.k === 'beccato') return `${nm(x.by)} ha beccato ${nm(x.target)}: «${m.t}» è rotta`;
      if (x.k === 'salvo') return `${nm(x.target)} si è salvato: per il gruppo non ha sgarrato`;
      if (x.k === 'amuleto') return `${nm(x.by)} ha usato l'amuleto contro «${m.t}»`;
      if (x.k === 'teschio') return `Il teschio ha maledetto ${nm(x.target)}: «${m.t}»`;
      return '';
    };
    let banner = null;
    if (A) {
      const c = gs.curses.find((x) => x.u === A.u);
      const m = c ? BY_ID[c.id] : null;
      const voters = gs.ids.filter((id) => id !== A.target);
      banner = h('div', { class: 'mal-accusa', role: 'status' },
        h('p', { class: 'kicker' }, 'Beccato?'),
        h('p', { class: 'mal-accusa__line' }, playerChip(P[A.by]), ' dice che ', playerChip(P[A.target]), ' ha sgarrato'),
        m ? h('p', { class: 'mal-accusa__curse' }, h('strong', null, `«${m.t}»`), ' ', m.d) : null,
        h('p', { class: 'note' }, A.stage === 'conferma'
          ? `${P[A.target].name} deve ammettere o negare dal telefono.`
          : `Si vota dal telefono: ${Object.keys(A.votes).length} su ${voters.length}.`),
        h('span', { class: 'countdown', 'data-deadline': String(A.until) }),
        button(A.stage === 'conferma' ? 'Non risponde: si vota' : 'Chiudi il voto', () => ctx.act({ type: 'chiudi', n: A.n }), { kind: 'ghost' }));
    }
    const m0 = (gs.hands[gs.turn] || []).length;
    return h('section', { class: 'stage mal-stage' },
      h('div', { class: 'mal-top' },
        h('div', { class: 'mal-top__turn' },
          bambola('mal-doll--big'),
          h('div', null,
            h('p', { class: 'kicker' }, `Primo a ${gs.goal} punti`),
            h('h1', { class: 'display mal-title' }, `Ha la bambola ${P[gs.turn].name}`),
            h('p', { class: 'lead' }, gs.rerolled || gs.used.some(Boolean) ? 'Sceglie chi maledire.' : `Tira i dadi${m0 ? ' e sceglie chi maledire' : ''}.`))),
        h('div', { class: 'mal-dice', 'aria-label': 'Dadi di ' + P[gs.turn].name }, gs.dice.map((f, i) => dado(f, { used: gs.used[i] })))),
      banner,
      L ? h('p', { class: 'mal-last' }, say(L)) : null,
      rows);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const nm = (id) => (id === 'teschio' ? 'il teschio' : (P[id] || {}).name || '?');
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage phone-stage--mid' },
        h('h2', { class: 'phone-title' }, v.winner === ctx.me ? 'Hai vinto!' : `Vince ${P[v.winner].name}`),
        h('p', { class: 'hint' }, `Hai fatto ${v.pts} punti.`));
    }

    // le mie maledizioni, sempre in alto: bisogna ricordarsele
    const mine = v.mine.length
      ? h('section', { class: 'mal-mine', 'aria-label': 'Le tue maledizioni' },
        h('p', { class: 'kicker' }, v.mine.length === 1 ? 'Sei sotto una maledizione' : `Sei sotto ${v.mine.length} maledizioni`),
        v.mine.map((c) => h('article', { class: 'mal-curse mal-curse--' + c.dura },
          h('h3', { class: 'mal-curse__t' }, c.t),
          h('p', { class: 'mal-curse__d' }, c.d),
          h('p', { class: 'mal-curse__meta' }, `${DURATE[c.dura]}. Da ${nm(c.by)}.`),
          v.amuleto && c.by !== 'teschio' ? holdButton('Usa l\'amuleto', () => send({ type: 'amuleto', u: c.u }), { kind: 'ghost', class: 'mal-amuleto' }) : null)))
      : h('p', { class: 'hint mal-free' }, 'Nessuna maledizione addosso. Per ora.');

    const head = h('div', { class: 'mal-phead' },
      h('span', { class: 'mal-phead__pts' }, h('strong', null, String(v.pts)), ` su ${v.goal} punti`),
      h('span', { class: 'mal-phead__am' + (v.amuleto ? '' : ' is-gone') }, v.amuleto ? 'Amuleto pronto' : 'Amuleto usato'));

    // un "Beccato!" in corso blocca tutto il resto
    const A = v.accusa;
    if (A) {
      const curse = A.curse ? h('div', { class: 'mal-curse mal-curse--' + A.curse.dura }, h('h3', { class: 'mal-curse__t' }, A.curse.t), h('p', { class: 'mal-curse__d' }, A.curse.d)) : null;
      if (A.role === 'target' && A.stage === 'conferma') {
        return h('div', { class: 'phone-stage' }, head,
          h('h2', { class: 'phone-title' }, `${nm(A.by)} dice che hai sgarrato`), curse,
          h('p', { class: 'hint' }, 'Se è vero, ammettilo: perdi un punto. Se neghi, decide il gruppo.'),
          h('div', { class: 'phone-actions' },
            button('Sì, ho sgarrato', () => send({ type: 'ammetto', n: A.n }), { kind: 'primary' }),
            button('No, non è vero', () => send({ type: 'nego', n: A.n }), { kind: 'ghost' })));
      }
      if (A.role === 'voter' && A.stage === 'voto') {
        if (A.voted !== null) {
          return h('div', { class: 'phone-stage phone-stage--mid' }, head, h('p', { class: 'hint hint--big' }, `Hai votato ${A.voted ? 'sì' : 'no'}. Aspettiamo gli altri.`));
        }
        return h('div', { class: 'phone-stage' }, head,
          h('h2', { class: 'phone-title' }, `${nm(A.target)} ha sgarrato?`),
          h('p', { class: 'hint' }, `Lo dice ${nm(A.by)}. ${nm(A.target)} nega.`), curse,
          h('div', { class: 'phone-actions' },
            button('Sì, ha sgarrato', () => send({ type: 'voto', n: A.n, si: true }), { kind: 'primary' }),
            button('No, era a posto', () => send({ type: 'voto', n: A.n, si: false }), { kind: 'ghost' })));
      }
      return h('div', { class: 'phone-stage phone-stage--mid' }, head,
        h('p', { class: 'hint hint--big' }, A.stage === 'conferma' ? `${nm(A.target)} deve ammettere o negare...` : 'Il gruppo sta votando...'), curse);
    }

    if (v.myTurn) return turno(v, send, ctx, head, mine);
    return attesa(v, send, ctx, head, mine);
  },
};

// Scelte che restano mentre arrivano schermate nuove (stesso turno): dadi da rilanciare, carta scelta.
const sel = { tn: -1, keep: [true, true, true, true, true], card: null, accusa: null };
function selFor(tn) {
  if (sel.tn !== tn) { sel.tn = tn; sel.keep = Array(DADI).fill(true); sel.card = null; sel.accusa = null; }
  return sel;
}

function turno(v, send, ctx, head, mine) {
  const P = ctx.P;
  const s = selFor(v.tn);
  const canReroll = !v.rerolled && !v.used.some(Boolean);
  const diceRow = h('div', { class: 'mal-dice mal-dice--phone', role: canReroll ? 'group' : null, 'aria-label': canReroll ? 'Tocca i dadi da rilanciare' : 'I tuoi dadi' },
    v.dice.map((f, i) => {
      const d = dado(f, { used: v.used[i] });
      if (!canReroll) return d;
      return h('button', { type: 'button', class: 'mal-die-b' + (s.keep[i] ? '' : ' is-reroll'), 'aria-pressed': s.keep[i] ? 'false' : 'true',
        'aria-label': `${NOME_FACCIA(f)}${s.keep[i] ? '' : ', da rilanciare'}`,
        onClick: (e) => { s.keep[i] = !s.keep[i]; const b = e.currentTarget; b.classList.toggle('is-reroll', !s.keep[i]); b.setAttribute('aria-pressed', s.keep[i] ? 'false' : 'true'); refreshReroll(); } }, d);
    }));
  const rerollBtn = canReroll ? button('', () => send({ type: 'reroll', tn: v.tn, keep: s.keep }), { kind: 'option' }) : null;
  function refreshReroll() {
    if (!rerollBtn) return;
    const n = s.keep.filter((k) => !k).length;
    rerollBtn.disabled = n === 0;
    rerollBtn.textContent = n ? `Rilancia ${n === 1 ? '1 dado' : n + ' dadi'}` : 'Tocca i dadi da rilanciare';
  }
  refreshReroll();

  const others = Object.keys(P).filter((id) => id !== ctx.me && v.table.some((x) => x.id === id));
  const cards = h('div', { class: 'mal-hand' }, v.hand.map((c, i) => {
    const open = s.card === i;
    const card = h('article', { class: 'mal-card mal-card--' + c.dura + (c.ok ? ' is-ok' : ' is-no') + (open ? ' is-open' : '') },
      h('header', { class: 'mal-card__top' }, h('h3', { class: 'mal-card__t' }, c.t), h('span', { class: 'mal-card__pts' }, `+${c.pts}`)),
      h('p', { class: 'mal-card__d' }, c.d),
      h('p', { class: 'mal-card__dura' }, DURATE[c.dura]),
      h('div', { class: 'mal-card__foot' }, costoEl(c.costo),
        c.ok
          ? button(open ? 'Annulla' : 'Lancia', () => { s.card = open ? null : i; rerender(); }, { kind: open ? 'ghost' : 'primary', class: 'mal-card__go' })
          : h('span', { class: 'mal-card__miss' }, 'Mancano ingredienti')));
    if (open) {
      card.append(h('div', { class: 'mal-targets', role: 'group', 'aria-label': 'A chi la lanci?' },
        h('p', { class: 'kicker' }, 'A chi la lanci?'),
        others.map((id) => {
          const has = v.others.some((x) => x.target === id && x.id === c.id);
          return h('button', { type: 'button', class: 'mal-target', disabled: has ? true : null, onClick: () => { s.card = null; send({ type: 'cast', tn: v.tn, card: i, target: id }); } },
            token(P[id], { size: 'sm' }), h('span', null, P[id].name), has ? h('small', null, 'ce l\'ha già') : null);
        })));
    }
    return card;
  }));
  let root;
  function rerender() { const fresh = turno(v, send, ctx, head, mine); root.replaceWith(fresh); root = fresh; }
  const swap = v.freeDice > 0 && v.hand.length
    ? h('details', { class: 'mal-swap' }, h('summary', null, 'Cambia una carta (costa un dado)'),
      h('div', { class: 'mal-swap__list' }, v.hand.map((c, i) => button(c.t, () => send({ type: 'swap', tn: v.tn, card: i }), { kind: 'option' }))))
    : null;
  root = h('div', { class: 'phone-stage mal-turn' }, head,
    h('h2', { class: 'phone-title' }, 'Hai la bambola'),
    diceRow,
    canReroll ? h('div', { class: 'phone-actions' }, rerollBtn, h('p', { class: 'hint' }, 'Puoi rilanciare una volta sola, prima di lanciare maledizioni.')) : h('p', { class: 'hint' }, `Ti restano ${v.freeDice} ${v.freeDice === 1 ? 'dado' : 'dadi'}. Il teschio vale qualsiasi ingrediente.`),
    h('p', { class: 'kicker' }, 'Le tue maledizioni da lanciare'),
    cards,
    swap,
    h('div', { class: 'phone-actions' }, holdButton('Passa la bambola', () => send({ type: 'pass', tn: v.tn }), { kind: 'option' })),
    mine,
    (() => { const b = beccaEl(v, send, ctx, s, rerender); return b ? h('section', { class: 'mal-watch' }, b) : null; })());
  return root;
}

// "Beccato!": si può premere sempre, anche quando si ha la bambola
function beccaEl(v, send, ctx, s, rerender) {
  const P = ctx.P;
  const nm = (id) => (id === 'teschio' ? 'il teschio' : (P[id] || {}).name || '?');
  const byTarget = {};
  for (const c of v.others) (byTarget[c.target] = byTarget[c.target] || []).push(c);
  const victims = Object.keys(byTarget);
  if (!victims.length) return v.myTurn ? null : h('p', { class: 'hint' }, 'Quando qualcuno sarà maledetto, da qui potrai beccarlo se sgarra.');
  if (s.accusa === null) return button('Beccato!', () => { s.accusa = victims.length === 1 ? victims[0] : ''; rerender(); }, { kind: 'danger', class: 'mal-becca' });
  if (s.accusa === '') {
    return h('div', { class: 'mal-targets', role: 'group', 'aria-label': 'Chi hai beccato?' },
      h('p', { class: 'kicker' }, 'Chi hai beccato?'),
      victims.map((id) => h('button', { type: 'button', class: 'mal-target', onClick: () => { s.accusa = id; rerender(); } }, token(P[id], { size: 'sm' }), h('span', null, P[id].name))),
      button('Lascia stare', () => { s.accusa = null; rerender(); }, { kind: 'ghost' }));
  }
  const list = byTarget[s.accusa] || [];
  return h('div', { class: 'mal-targets', role: 'group', 'aria-label': 'Quale maledizione ha rotto?' },
    h('p', { class: 'kicker' }, `Cosa ha rotto ${nm(s.accusa)}?`),
    list.map((c) => h('button', { type: 'button', class: 'mal-target mal-target--curse', onClick: () => { s.accusa = null; send({ type: 'beccato', u: c.u }); } },
      h('strong', null, c.t), h('span', null, c.d))),
    button('Lascia stare', () => { s.accusa = null; rerender(); }, { kind: 'ghost' }));
}

function attesa(v, send, ctx, head, mine) {
  const P = ctx.P;
  const s = selFor(v.tn);
  let root;
  const rerender = () => { const fresh = attesa(v, send, ctx, head, mine); root.replaceWith(fresh); root = fresh; };
  const becca = beccaEl(v, send, ctx, s, rerender);
  // le proprie carte si possono guardare anche mentre si aspetta, per prepararsi
  const hand = v.hand.length ? h('details', { class: 'mal-swap' }, h('summary', null, `Le tue carte (${v.hand.length})`),
    h('div', { class: 'mal-hand mal-hand--peek' }, v.hand.map((c) => h('article', { class: 'mal-card mal-card--' + c.dura },
      h('header', { class: 'mal-card__top' }, h('h3', { class: 'mal-card__t' }, c.t), h('span', { class: 'mal-card__pts' }, `+${c.pts}`)),
      h('p', { class: 'mal-card__d' }, c.d),
      h('div', { class: 'mal-card__foot' }, costoEl(c.costo)))))) : null;
  root = h('div', { class: 'phone-stage' }, head,
    mine,
    h('section', { class: 'mal-watch' }, becca),
    waitFor(P[v.turn], `Ha la bambola ${P[v.turn].name}`, 'Sta scegliendo chi maledire.'),
    hand);
  return root;
}
