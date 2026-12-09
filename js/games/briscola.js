import { h, button, token, playerChip, shuffle, splitTeams, TEAM_NAMES, waitFor } from '../ui.js';
import { MAZZO, SEMI, cardName, carta, dorso, valore } from '../carte.js';

// Briscola in due, oppure in quattro a coppie (i compagni siedono di fronte).
const FORZA = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
const PUNTI = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2 };
export const pts = (k) => PUNTI[valore(k)] || 0;
const suitOf = (k) => MAZZO[k].s;

// chi prende: la briscola più alta, altrimenti la più alta del seme di chi ha aperto
export function winner(trick, trump) {
  let best = trick[0];
  for (const t of trick.slice(1)) {
    const a = best.k;
    const b = t.k;
    const bt = suitOf(b) === trump;
    const at = suitOf(a) === trump;
    if (bt && !at) best = t;
    else if (bt === at && suitOf(b) === suitOf(a) && FORZA[valore(b)] > FORZA[valore(a)]) best = t;
  }
  return best.who;
}

function deal(gs) {
  gs.deck = shuffle(MAZZO.map((x, i) => i));
  gs.trumpCard = gs.deck[0]; // l'ultima del mazzo, scoperta sotto
  gs.trump = suitOf(gs.trumpCard);
  gs.hands = Object.fromEntries(gs.seat.map((id) => [id, []]));
  for (let r = 0; r < 3; r++) for (const id of gs.seat) gs.hands[id].push(gs.deck.pop());
  gs.trick = [];
  gs.leader = gs.seat[0];
  gs.turn = gs.leader;
  gs.taken = { A: [], B: [] };
  gs.lastTrick = null;
  gs.phase = 'gioco';
  gs.tn = 0;
}

export default {
  id: 'briscola',
  name: 'Briscola',
  blurb: 'In due o in quattro a coppie: le carte in mano sul telefono, il tavolo sulla TV.',
  min: 2,
  max: 4,
  duo: true,
  coppia: true,
  rules: [
    'Tre carte in mano, sul telefono. L\'ultima carta del mazzo resta scoperta sulla TV: il suo seme è la briscola, e batte tutti gli altri.',
    'A turno si gioca una carta. Prende la briscola più alta; se non ce ne sono, la carta più alta del seme di chi ha aperto. Dopo ogni presa si pesca.',
    'Forza delle carte: asso, tre, re, cavallo, fante, poi 7, 6, 5, 4, 2. Punti: asso 11, tre 10, re 4, cavallo 3, fante 2.',
    'Alla fine si contano i punti delle prese: su 120, vince chi ne fa più di 60. In quattro si gioca a coppie, con il compagno di fronte. In tre, giocano due estratti a sorte.',
  ],
  settings: [],

  setup(ids) {
    const n = ids.length >= 4 ? 4 : 2;
    const play = shuffle(ids).slice(0, n);
    let seat;
    let teams;
    if (n === 4) { seat = play; teams = { A: [play[0], play[2]], B: [play[1], play[3]] }; }
    else { seat = play; teams = { A: [play[0]], B: [play[1]] }; }
    const gs = { ids: play, all: ids, seat, teams, score: { A: 0, B: 0 }, games: 0 };
    deal(gs);
    return gs;
  },

  teamOf(gs, id) { return gs.teams.A.includes(id) ? 'A' : gs.teams.B.includes(id) ? 'B' : null; },

  action(gs, pid, a) {
    if (gs.phase !== 'gioco' || pid !== gs.turn || a.type !== 'play' || a.tn !== gs.tn) return;
    const k = a.k;
    if (!gs.hands[pid].includes(k)) return;
    gs.hands[pid] = gs.hands[pid].filter((x) => x !== k);
    gs.trick.push({ who: pid, k });
    if (gs.trick.length < gs.seat.length) {
      gs.turn = gs.seat[(gs.seat.indexOf(pid) + 1) % gs.seat.length];
      return;
    }
    // presa completa
    const w = winner(gs.trick, gs.trump);
    const t = this.teamOf(gs, w);
    gs.taken[t].push(...gs.trick.map((x) => x.k));
    gs.lastTrick = { cards: gs.trick, who: w, pts: gs.trick.reduce((s, x) => s + pts(x.k), 0) };
    gs.trick = [];
    gs.tn += 1;
    // si pesca: prima chi ha preso, poi gli altri in ordine
    const i = gs.seat.indexOf(w);
    const order = [...gs.seat.slice(i), ...gs.seat.slice(0, i)];
    for (const id of order) if (gs.deck.length) gs.hands[id].push(gs.deck.pop());
    gs.leader = w;
    gs.turn = w;
    if (gs.seat.every((id) => !gs.hands[id].length)) {
      const A = gs.taken.A.reduce((s, x) => s + pts(x), 0);
      gs.final = { A, B: 120 - A };
      gs.result = A > 60 ? 'A' : A < 60 ? 'B' : 'pari';
      if (gs.result !== 'pari') gs.score[gs.result] += 1;
      gs.phase = 'fine';
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') {
      // rivincita con le stesse coppie: si gira il mazziere
      gs.seat = [...gs.seat.slice(1), gs.seat[0]];
      gs.games += 1;
      deal(gs);
    }
  },

  stuck(gs) { return gs.phase === 'gioco' ? gs.turn : null; },

  boardFlash(gs, ctx) {
    const L = gs.lastTrick;
    if (!L || !ctx.P[L.who] || gs.phase === 'fine') return null;
    return { k: gs.games + ':' + gs.tn, text: `Prende ${ctx.P[L.who].name}`, sub: L.pts ? `${L.pts} punti` : 'nessun punto', tone: L.pts >= 10 ? 'big' : 'calm' };
  },

  view(gs, pid) {
    const t = this.teamOf(gs, pid);
    if (!t) return null;
    const mate = gs.teams[t].find((x) => x !== pid) || null;
    return {
      phase: gs.phase, tn: gs.tn, games: gs.games, team: t, mate,
      hand: gs.hands[pid], myTurn: gs.phase === 'gioco' && gs.turn === pid, turn: gs.turn,
      trick: gs.trick, trump: gs.trump, trumpCard: gs.trumpCard, deckLeft: gs.deck.length,
      final: gs.phase === 'fine' ? gs.final : null, result: gs.result || null,
      four: gs.seat.length === 4,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const label = (t) => gs.teams[t].map((id) => (P[id] ? P[id].name : '?')).join(' e ');
    const S = SEMI.find((x) => x.id === gs.trump);
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `${label('A')} ${gs.final.A}, ${label('B')} ${gs.final.B}`),
        h('h1', { class: 'display display--huge' }, gs.result === 'pari' ? 'Pareggio, 60 a 60' : `${gs.teams[gs.result].length > 1 ? 'Vincono' : 'Vince'} ${label(gs.result)}`),
        h('p', { class: 'lead' }, `Partite vinte: ${label('A')} ${gs.score.A}, ${label('B')} ${gs.score.B}.`),
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    const shown = gs.trick.length ? gs.trick : (gs.lastTrick ? gs.lastTrick.cards : []);
    const seats = h('ul', { class: 'bseats' }, gs.seat.filter((id) => P[id]).map((id) => h('li', { class: 'bseat' + (gs.turn === id ? ' is-turn' : '') },
      token(P[id], { size: 'sm' }), h('strong', null, P[id].name), h('span', { class: 'bseat__team' }, gs.seat.length === 4 ? (this.teamOf(gs, id) === 'A' ? 'coppia 1' : 'coppia 2') : ''),
      h('span', { class: 'bseat__hand' }, gs.hands[id].map(() => dorso({ cls: 'carta--tiny' }))))));
    const head = gs.trick.length ? `Tocca a ${P[gs.turn].name}` : `Apre ${P[gs.turn].name}`;
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, gs.lastTrick && P[gs.lastTrick.who] ? `Ultima presa: ${P[gs.lastTrick.who].name}, ${gs.lastTrick.pts} punti` : 'Prima mano'),
      h('h1', { class: 'display' }, head),
      h('div', { class: 'btable' },
        h('div', { class: 'btable__deck' },
          gs.deck.length ? h('div', { class: 'bdeck' }, carta(gs.trumpCard, { big: true, cls: 'bdeck__trump' }), gs.deck.length > 1 ? dorso({ big: true, cls: 'bdeck__pile' }) : null) : h('div', { class: 'bdeck bdeck--empty' }),
          h('p', { class: 'bdeck__info' }, h('strong', null, `Briscola: ${S.name}`), h('br'), `${gs.deck.length} nel mazzo`)),
        h('div', { class: 'btable__trick' },
          h('div', { class: 'trick' + (!gs.trick.length && gs.lastTrick ? ' is-old' : '') }, shown.map((x) => h('div', { class: 'trick__c' }, carta(x.k, { big: true, anim: 'deal', akey: `bt${gs.games}:${x.k}` }), h('span', null, P[x.who] ? P[x.who].name : '?')))))),
      seats);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') {
      const mine = v.final[v.team];
      return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, v.result === 'pari' ? 'Pareggio' : v.result === v.team ? 'Avete vinto!' : 'Persa'), h('p', { class: 'hint hint--big' }, `${mine} punti su 120.`));
    }
    const trumpName = SEMI.find((x) => x.id === v.trump).name;
    const info = h('p', { class: 'hint' }, `Briscola: ${trumpName}. Nel mazzo: ${v.deckLeft}.${v.mate ? ` Il tuo compagno è ${P[v.mate].name}.` : ''}`);
    const table = v.trick.length ? h('div', { class: 'trick trick--phone' }, v.trick.map((x) => h('div', { class: 'trick__c' }, carta(x.k, { anim: 'deal', akey: `bpt${v.games}:${x.k}` }), h('span', null, P[x.who] ? P[x.who].name : '?')))) : null;
    const hand = h('div', { class: 'bhand' + (v.myTurn ? ' is-mine' : '') }, v.hand.map((k) => (v.myTurn
      ? h('button', { type: 'button', class: 'bhand__c', 'aria-label': `Gioca ${cardName(MAZZO[k])}`, onClick: () => send({ type: 'play', k, tn: v.tn }) }, carta(k, { big: true, anim: 'deal', akey: `bh${v.games}:${k}` }))
      : h('div', { class: 'bhand__c' }, carta(k, { big: true, anim: 'deal', akey: `bh${v.games}:${k}` })))));
    return h('div', { class: 'phone-stage' },
      v.myTurn ? h('h2', { class: 'phone-title' }, v.trick.length ? 'Tocca a te: rispondi' : 'Tocca a te: apri') : waitFor(P[v.turn], `Tocca a ${P[v.turn].name}`, null),
      table, info,
      h('div', { class: 'phone-actions' }, v.myTurn ? h('p', { class: 'hint' }, 'Tocca la carta da giocare.') : null, hand));
  },
};
