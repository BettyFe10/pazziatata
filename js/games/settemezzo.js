import { h, button, token, playerChip, shuffle, waitFor, perRivincita } from '../ui.js';
import { MAZZO, cardName, carta, dorso, valore } from '../carte.js';

// Sette e mezzo con il mazzo napoletano. Le puntate sono fagioli, mai soldi.
const MATTA = MAZZO.findIndex((c) => c.s === 'denari' && c.v === 10); // re di denari
const base = (k) => (valore(k) >= 8 ? 0.5 : valore(k));

// Punteggio migliore: la matta vale quello che conviene (mezzo punto o da 1 a 7).
export function punti(cards) {
  const others = cards.filter((k) => k !== MATTA).reduce((s, k) => s + base(k), 0);
  if (!cards.includes(MATTA)) return others;
  const options = [0.5, 1, 2, 3, 4, 5, 6, 7].map((m) => others + m).filter((t) => t <= 7.5);
  return options.length ? Math.max(...options) : others + 0.5;
}
const fmt = (n) => (n % 1 ? `${Math.floor(n) || ''}${Math.floor(n) ? ' e mezzo' : 'mezzo'}` : String(n));
const reale = (cards) => cards.length === 2 && punti(cards) === 7.5;

function newHand(gs) {
  gs.deck = shuffle(MAZZO.map((x, i) => i));
  gs.hn = (gs.hn || 0) + 1;
  gs.players = gs.order.filter((id) => id !== gs.bank && gs.beans[id] > 0);
  gs.cards = {};
  for (const id of [...gs.players, gs.bank]) gs.cards[id] = [gs.deck.pop()];
  gs.bet = {};
  gs.state = {}; // 'gioca' | 'sto' | 'sballa'
  gs.pos = 0;
  gs.phase = 'puntate';
  gs.result = null;
  gs.lastDraw = null;
  if (!gs.players.length) gs.phase = 'fine';
}

function nextPlayer(gs) {
  while (gs.pos < gs.players.length && gs.state[gs.players[gs.pos]] !== 'gioca') gs.pos += 1;
  if (gs.pos >= gs.players.length) {
    // tutti sballati: il banco non deve nemmeno giocare
    if (gs.players.every((id) => gs.state[id] === 'sballa')) settle(gs);
    else gs.phase = 'banco';
  }
}

function settle(gs) {
  const b = punti(gs.cards[gs.bank]);
  const bBust = b > 7.5;
  const res = {};
  for (const id of gs.players) {
    const p = punti(gs.cards[id]);
    const bet = gs.bet[id] || 1;
    let d;
    if (p > 7.5) d = -bet; // sballato: paga anche se poi sballa il banco
    else if (bBust || p > b) d = reale(gs.cards[id]) && !reale(gs.cards[gs.bank]) ? bet * 2 : bet;
    else d = -bet; // a pari punti vince il banco
    res[id] = d;
  }
  // prima il banco incassa, poi paga a partire da chi gli sta dopo, finché ha fagioli: non va mai sotto zero
  let salta = false;
  const da = gs.order.indexOf(gs.bank);
  const giro = [...gs.order.slice(da + 1), ...gs.order.slice(0, da)].filter((id) => gs.players.includes(id));
  for (const id of giro.filter((x) => res[x] < 0)) { gs.beans[id] += res[id]; gs.beans[gs.bank] -= res[id]; }
  for (const id of giro.filter((x) => res[x] > 0)) {
    const d = Math.min(res[id], gs.beans[gs.bank]);
    if (d < res[id]) salta = true;
    res[id] = d;
    gs.beans[id] += d;
    gs.beans[gs.bank] -= d;
  }
  gs.result = { res, bank: b, bBust, salta };
  gs.phase = 'conti';
}

export default {
  id: 'settemezzo',
  name: 'Sette e mezzo',
  blurb: 'Il classico delle feste: carte coperte sul telefono, il banco sulla TV, si punta a fagioli.',
  min: 2,
  max: 12,
  duo: true,
  rules: [
    'Le carte dall\'asso al 7 valgono il loro numero, le figure mezzo punto. Il re di denari è la matta: vale quello che ti conviene.',
    'Ognuno riceve una carta coperta, che vede solo sul suo telefono, e punta dei fagioli contro il banco.',
    'A turno si chiede carta (le carte nuove si vedono sulla TV) o si sta. Chi supera sette e mezzo sballa e paga subito.',
    'Gioca per ultimo il banco. Chi ha più punti del banco vince la puntata; a pari punti vince il banco. Sette e mezzo con due carte paga doppio. Il banco passa a turno, e paga finché ha fagioli.',
  ],
  settings: [
    { key: 'fagioli', label: 'Fagioli a testa', def: '20', options: [['10', '10'], ['20', '20'], ['40', '40']] },
    { key: 'giri', label: 'Giri del banco', def: '1', options: [['1', 'Ognuno fa il banco una volta'], ['2', 'Due volte']] },
  ],

  setup(ids, s) {
    const n = Number(s.fagioli) || 20;
    const order = shuffle(ids);
    const gs = { ids, s, order, beans: Object.fromEntries(ids.map((id) => [id, n])), start: n, bankN: 0, totalHands: order.length * (Number(s.giri) || 1), bank: order[0] };
    newHand(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || a.hn !== gs.hn) return;
    if (gs.phase === 'puntate' && a.type === 'bet' && gs.players.includes(pid) && gs.bet[pid] === undefined) {
      const b = Math.floor(Number(a.n));
      if (!(b >= 1 && b <= Math.min(5, gs.beans[pid]))) return { error: 'Puntata non valida.' };
      gs.bet[pid] = b;
      gs.state[pid] = 'gioca';
      if (gs.players.every((id) => gs.bet[id] !== undefined)) { gs.phase = 'gioco'; gs.pos = 0; nextPlayer(gs); }
      return;
    }
    if (gs.phase === 'gioco' && gs.players[gs.pos] === pid && a.n === gs.cards[pid].length) {
      if (a.type === 'card' && !gs.deck.length) { gs.state[pid] = 'sto'; gs.pos += 1; nextPlayer(gs); return { error: 'Il mazzo è finito: si sta.' }; }
      if (a.type === 'card') {
        gs.cards[pid].push(gs.deck.pop());
        gs.lastDraw = pid;
        if (punti(gs.cards[pid]) > 7.5) { gs.state[pid] = 'sballa'; gs.pos += 1; nextPlayer(gs); }
        else if (punti(gs.cards[pid]) === 7.5) { gs.state[pid] = 'sto'; gs.pos += 1; nextPlayer(gs); }
      }
      if (a.type === 'stay') { gs.state[pid] = 'sto'; gs.pos += 1; nextPlayer(gs); }
      return;
    }
    if (gs.phase === 'banco' && pid === gs.bank && a.n === gs.cards[pid].length) {
      if (a.type === 'card' && !gs.deck.length) { settle(gs); return { error: 'Il mazzo è finito: si sta.' }; }
      if (a.type === 'card') {
        gs.cards[pid].push(gs.deck.pop());
        gs.lastDraw = pid;
        if (punti(gs.cards[pid]) >= 7.5) settle(gs);
      }
      if (a.type === 'stay') settle(gs);
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'next' && gs.phase === 'conti' && a.hn === gs.hn) {
      gs.bankN += 1;
      const broke = gs.order.filter((id) => gs.beans[id] > 0);
      if (gs.bankN >= gs.totalHands || broke.length < 2) { gs.phase = 'fine'; return; }
      // il banco passa al prossimo che ha ancora fagioli
      let i = gs.order.indexOf(gs.bank);
      for (let k = 0; k < gs.order.length; k++) { i = (i + 1) % gs.order.length; if (gs.beans[gs.order[i]] > 0) break; }
      gs.bank = gs.order[i];
      newHand(gs);
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  stuck(gs) {
    if (gs.phase === 'puntate') return gs.players.find((id) => gs.bet[id] === undefined) || null;
    if (gs.phase === 'gioco') return gs.players[gs.pos];
    if (gs.phase === 'banco') return gs.bank;
    return null;
  },
  skipTurn(gs) {
    if (gs.phase === 'puntate') {
      const id = gs.players.find((x) => gs.bet[x] === undefined);
      if (id) { gs.bet[id] = 1; gs.state[id] = 'gioca'; }
      if (gs.players.every((x) => gs.bet[x] !== undefined)) { gs.phase = 'gioco'; gs.pos = 0; nextPlayer(gs); }
    } else if (gs.phase === 'gioco') { gs.state[gs.players[gs.pos]] = 'sto'; gs.pos += 1; nextPlayer(gs); }
    else if (gs.phase === 'banco') settle(gs);
  },

  boardFlash(gs, ctx) {
    const id = gs.lastDraw;
    if (!id || !gs.cards[id] || !ctx.P[id] || punti(gs.cards[id]) <= 7.5) return null;
    return { k: gs.hn + ':' + id, text: 'Sballato!', sub: ctx.P[id].name, tone: 'hit' };
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const mine = gs.cards[pid] || null;
    const turn = gs.phase === 'gioco' ? gs.players[gs.pos] : gs.phase === 'banco' ? gs.bank : null;
    const myRes = gs.result && gs.result.res[pid] !== undefined ? gs.result.res[pid] : null;
    return {
      phase: gs.phase, hn: gs.hn, bank: gs.bank, isBank: gs.bank === pid,
      playing: gs.players.includes(pid) || gs.bank === pid,
      cards: mine, pts: mine ? punti(mine) : 0,
      bet: gs.bet[pid], beans: gs.beans[pid], maxBet: Math.min(5, gs.beans[pid]),
      myTurn: turn === pid, turn, state: gs.state[pid],
      res: myRes, bankRes: gs.result && gs.bank === pid ? Object.values(gs.result.res).reduce((s, d) => s - d, 0) : null,
      beansAll: gs.phase === 'fine' ? gs.beans : null,
      flash: myRes !== null ? { k: 'r' + gs.hn, text: myRes > 0 ? `+${myRes} fagioli` : `${myRes} fagioli`, tone: myRes > 0 ? 'big' : 'bad' } : null,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const showAll = gs.phase === 'conti' || gs.phase === 'fine';
    const hand = (id) => {
      const cs = gs.cards[id] || [];
      const open = showAll;
      return h('div', { class: 'hand' }, cs.map((k, i) => (i === 0 && !open ? dorso({ label: `carta coperta di ${P[id].name}`, anim: 'deal', akey: `sm${gs.hn}:${id}:0` }) : carta(k, i === 0 ? { anim: 'flip', akey: `smo${gs.hn}:${id}` } : { anim: 'deal', akey: `sm${gs.hn}:${id}:${i}` }))));
    };
    const visible = (id) => {
      const cs = gs.cards[id] || [];
      return showAll ? punti(cs) : cs.slice(1).reduce((s, k) => s + (k === MATTA ? 0.5 : base(k)), 0);
    };
    const row = (id) => {
      const st = gs.state[id];
      const r = gs.result && gs.result.res[id];
      return h('li', { class: 'smrow' + ((gs.phase === 'gioco' && gs.players[gs.pos] === id) || (gs.phase === 'banco' && gs.bank === id) ? ' is-turn' : '') + (st === 'sballa' ? ' is-bust' : '') },
        h('div', { class: 'smrow__who' }, token(P[id], { size: 'sm' }), h('strong', null, P[id].name), id === gs.bank ? h('span', { class: 'seat__tag' }, 'banco') : null,
          h('span', { class: 'smrow__beans' }, `${gs.beans[id]} fagioli`)),
        hand(id),
        h('div', { class: 'smrow__info' },
          gs.bet[id] ? h('span', null, `punta ${gs.bet[id]}`) : null,
          st === 'sballa' ? h('strong', null, 'sballato') : showAll ? h('strong', null, fmt(punti(gs.cards[id]))) : (gs.cards[id] || []).length > 1 ? h('span', null, `si vedono ${fmt(visible(id))}`) : null,
          r !== undefined && r !== null ? h('strong', { class: r > 0 ? 'is-plus' : 'is-minus' }, r > 0 ? `+${r}` : String(r)) : null));
    };
    if (gs.phase === 'fine') {
      const top = gs.order.filter((id) => P[id]).sort((a, b) => gs.beans[b] - gs.beans[a]);
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, `Vince ${P[top[0]].name}`),
        h('ol', { class: 'order' }, top.map((id) => h('li', null, playerChip(P[id], { after: `${gs.beans[id]} fagioli (${gs.beans[id] - gs.start >= 0 ? '+' : ''}${gs.beans[id] - gs.start})` })))),
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    const turn = gs.phase === 'gioco' ? gs.players[gs.pos] : gs.phase === 'banco' ? gs.bank : null;
    const title = gs.phase === 'puntate' ? 'Fate le vostre puntate'
      : gs.phase === 'conti' ? (gs.result.bBust ? `Il banco sballa con ${fmt(gs.result.bank)}` : `Il banco fa ${fmt(gs.result.bank)}`)
        : turn === gs.bank ? `Gioca il banco, ${P[gs.bank].name}` : `Tocca a ${P[turn].name}`;
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, `Mano ${gs.bankN + 1} di ${gs.totalHands}. Banco: ${P[gs.bank] ? P[gs.bank].name : '?'}`),
      h('h1', { class: 'display' }, title),
      gs.phase === 'conti' && gs.result.salta ? h('p', { class: 'lead' }, 'Il banco è saltato: ha pagato finché aveva fagioli.') : null,
      h('ol', { class: 'smrows' }, [...gs.players, gs.bank].filter((id) => P[id]).map(row)),
      gs.phase === 'conti' ? h('div', { class: 'actions' }, button(gs.bankN + 1 >= gs.totalHands ? 'Classifica' : 'Prossima mano', () => ctx.act({ type: 'next', hn: gs.hn }), { kind: 'primary' })) : null);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, `${v.beans} fagioli`), h('p', { class: 'hint' }, 'La classifica è sulla TV.'));
    const head = h('p', { class: 'hint' }, `I tuoi fagioli: ${v.beans}${v.bet ? `. Puntata: ${v.bet}` : ''}${v.isBank ? '. Fai il banco.' : ''}`);
    if (!v.playing) return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(null, 'Questa mano la guardi', 'Hai finito i fagioli: fai il tifo.'));
    const hand = v.cards ? h('div', { class: 'myhand' }, v.cards.map((k, i) => carta(k, { big: i === 0, cls: i === 0 ? 'carta--coperta' : '', anim: 'deal', akey: `smp${v.hn}:${i}` })), h('p', { class: 'myhand__pts' }, v.pts > 7.5 ? 'Sballato' : `Fai ${fmt(v.pts)}`)) : null;
    if (v.phase === 'conti') {
      const r = v.isBank ? v.bankRes : v.res;
      return h('div', { class: 'phone-stage phone-stage--mid' }, hand,
        h('h2', { class: 'phone-title' }, r === null ? 'Mano finita' : r > 0 ? `Vinci ${r} fagioli` : r < 0 ? `Perdi ${-r} fagioli` : 'Pari'), head);
    }
    if (v.phase === 'puntate') {
      if (v.isBank) return h('div', { class: 'phone-stage' }, hand, head, waitFor(null, 'Gli altri puntano', 'Tu fai il banco: giochi per ultimo, contro tutti.'));
      if (v.bet) return h('div', { class: 'phone-stage' }, hand, head, waitFor(null, 'Puntata fatta', 'Si aspettano gli altri.'));
      return h('div', { class: 'phone-stage' }, hand, head,
        h('h2', { class: 'phone-title' }, 'Quanti fagioli punti?'),
        h('div', { class: 'phone-actions betrow' }, Array.from({ length: v.maxBet }, (_, i) => button(String(i + 1), () => send({ type: 'bet', n: i + 1, hn: v.hn }), { kind: i === 0 ? 'primary' : 'option' }))));
    }
    if (!v.myTurn) {
      const msg = v.state === 'sballa' ? 'Hai sballato: paghi la puntata.' : v.state === 'sto' ? 'Stai. Si aspetta il banco.' : 'Aspetta il tuo turno.';
      return h('div', { class: 'phone-stage' }, hand, head, waitFor(P[v.turn], v.turn === v.bank ? `Gioca il banco` : `Tocca a ${P[v.turn].name}`, msg));
    }
    const n = v.cards.length;
    return h('div', { class: 'phone-stage' }, hand, head,
      h('h2', { class: 'phone-title' }, v.isBank ? 'Tocca al banco' : 'Tocca a te'),
      h('div', { class: 'phone-actions' },
        button('Carta', () => send({ type: 'card', n, hn: v.hn }), { kind: 'primary' }),
        button(`Sto con ${fmt(v.pts)}`, () => send({ type: 'stay', n, hn: v.hn }), { kind: 'option' })));
  },
};
