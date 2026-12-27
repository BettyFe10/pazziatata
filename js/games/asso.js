import { h, button, token, playerChip, shuffle, waitFor, perRivincita } from '../ui.js';
import { MAZZO, cardName, carta, dorso, valore } from '../carte.js';

// Asso che fugge (Saltacavallo, Cucù): una carta a testa, si passa a destra,
// chi resta con la più bassa perde una vita. Regole della versione più diffusa a Napoli.

const alive = (gs) => gs.order.filter((id) => gs.lives[id] > 0);
// Il Re blocca lo scambio. Il Cavallo fa saltare: lo scambio passa a chi sta dopo di lui.
const isRe = (k) => valore(k) === 10;
const isCavallo = (k) => valore(k) === 9;
const figura = () => 'il Re';

function newHand(gs) {
  const players = alive(gs);
  gs.deck = shuffle(MAZZO.map((x, i) => i));
  gs.hand = {};
  for (const id of players) gs.hand[id] = gs.deck.pop();
  // il giro parte da chi sta dopo il mazziere e finisce con il mazziere
  const d = players.indexOf(gs.dealer);
  gs.seq = [...players.slice(d + 1), ...players.slice(0, d + 1)];
  gs.pos = 0;
  gs.shown = {}; // carte già scoperte (chi ha bloccato)
  gs.log = [];
  gs.phase = 'giro';
  gs.losers = null;
  gs.hn = (gs.hn || 0) + 1;
  skipBlocked(gs);
}

// chi ha il Re o il Cavallo non deve scegliere: tiene la figura, la mostra e si va avanti
function skipBlocked(gs) {
  while (gs.pos < gs.seq.length) {
    const id = gs.seq[gs.pos];
    if (id !== gs.dealer && (isRe(gs.hand[id]) || isCavallo(gs.hand[id]))) {
      if (!gs.shown[id]) { gs.shown[id] = true; gs.log.push({ who: id, what: 'tiene', k: gs.hand[id] }); }
      gs.pos += 1;
      continue;
    }
    break;
  }
  if (gs.pos >= gs.seq.length) reveal(gs);
}

function reveal(gs) {
  const players = gs.seq;
  const low = Math.min(...players.map((id) => valore(gs.hand[id])));
  gs.losers = players.filter((id) => valore(gs.hand[id]) === low);
  // gli ultimi rimasti perderebbero insieme l'ultima vita: nessuno la perde e si rigioca la mano
  gs.spareggio = gs.losers.length === players.length && gs.losers.every((id) => gs.lives[id] === 1);
  if (gs.spareggio) gs.losers = [];
  gs.losers.forEach((id) => { gs.lives[id] -= 1; });
  gs.phase = alive(gs).length <= 1 ? 'fine' : 'scopri';
  if (gs.phase === 'fine') gs.winner = alive(gs)[0] || null;
}

export default {
  id: 'asso',
  name: 'Asso che fugge',
  blurb: 'Una carta a testa: chi resta con la più bassa perde una vita. Il Re blocca, il Cavallo fa saltare.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'Ognuno riceve una carta coperta, che vede solo sul suo telefono. L\'asso è la più bassa, il re la più alta.',
    'A turno si decide: tenere la carta, o cambiarla a scatola chiusa con chi sta dopo. Chi la riceve non può rifiutare.',
    'Il Re blocca: se chiedi di cambiare con chi ha il Re, lui lo mostra e tu tieni la tua carta. Cucù!',
    'Il Cavallo fa saltare: chi ce l\'ha lo mostra e lo scambio passa a chi sta dopo di lui.',
    'Il mazziere è l\'ultimo: può tenere la sua carta o cambiarla con quella in cima al mazzo. Poi si scopre tutto: chi ha la carta più bassa perde una vita.',
    'Vince l\'ultimo che resta. Se gli ultimi perdono l\'ultima vita insieme, la mano si rigioca.',
  ],
  settings: [
    { key: 'vite', label: 'Vite a testa', def: '3', options: [['2', '2'], ['3', '3'], ['5', '5']] },
  ],

  setup(ids, s) {
    const lv = Number(s.vite) || 3;
    const gs = { ids, s, order: shuffle(ids), lives: Object.fromEntries(ids.map((id) => [id, lv])), maxLives: lv };
    gs.dealer = gs.order[gs.order.length - 1];
    newHand(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (gs.phase !== 'giro' || a.hn !== gs.hn || gs.seq[gs.pos] !== pid) return;
    if (pid === gs.dealer) {
      if (a.type === 'keep') gs.log.push({ who: pid, what: 'tiene' });
      else if (a.type === 'deck') {
        const k = gs.deck.pop();
        gs.log.push({ who: pid, what: 'mazzo', k });
        gs.hand[pid] = k;
      } else return;
      gs.pos += 1;
      reveal(gs);
      return;
    }
    if (a.type === 'keep') gs.log.push({ who: pid, what: 'tiene' });
    else if (a.type === 'swap') {
      // si cerca con chi cambiare: chi ha il Cavallo fa saltare, si passa a quello dopo
      let j = gs.pos + 1;
      const saltati = [];
      while (j < gs.seq.length && isCavallo(gs.hand[gs.seq[j]])) { saltati.push(gs.seq[j]); gs.shown[gs.seq[j]] = true; j += 1; }
      const target = gs.seq[j];
      if (!target || isRe(gs.hand[target])) {
        // il Re blocca (o non c'è più nessuno dopo i cavalli): si tiene la propria carta
        if (target) gs.shown[target] = true;
        gs.log.push({ who: pid, what: 'bloccato', by: target || saltati[saltati.length - 1], k: target ? gs.hand[target] : gs.hand[saltati[saltati.length - 1]], saltati });
      } else {
        [gs.hand[pid], gs.hand[target]] = [gs.hand[target], gs.hand[pid]];
        gs.log.push({ who: pid, what: 'cambia', with: target, saltati });
      }
    } else return;
    gs.pos += 1;
    skipBlocked(gs);
  },

  host(gs, a, ctx) {
    if (a.type === 'next' && gs.phase === 'scopri' && a.hn === gs.hn) {
      // il mazzo passa al giocatore successivo ancora in gioco
      const order = gs.order;
      let i = order.indexOf(gs.dealer);
      for (let k = 0; k < order.length; k++) { i = (i + 1) % order.length; if (gs.lives[order[i]] > 0) break; }
      gs.dealer = order[i];
      newHand(gs);
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  stuck(gs) { return gs.phase === 'giro' ? gs.seq[gs.pos] : null; },
  skipTurn(gs) {
    if (gs.phase !== 'giro') return;
    const id = gs.seq[gs.pos];
    gs.log.push({ who: id, what: 'tiene' });
    gs.pos += 1;
    if (id === gs.dealer) reveal(gs); else skipBlocked(gs);
  },

  boardFlash(gs, ctx) {
    const last = gs.log && gs.log[gs.log.length - 1];
    if (gs.phase !== 'giro' && gs.losers && gs.losers.length) {
      const names = gs.losers.map((id) => (ctx.P[id] ? ctx.P[id].name : '?')).join(' e ');
      return { k: 'p' + gs.hn, text: `${names} ${gs.losers.length > 1 ? 'perdono' : 'perde'} una vita`, tone: 'hit' };
    }
    if (last && last.what === 'bloccato' && ctx.P[last.by] && valore(last.k) === 10) return { k: gs.hn + ':' + gs.log.length, text: 'Cucù!', sub: `${ctx.P[last.by].name} ha il Re`, tone: 'big' };
    if (last && last.saltati && last.saltati.length) return { k: gs.hn + ':' + gs.log.length, text: 'Salta!', sub: `${last.saltati.map((id) => (ctx.P[id] ? ctx.P[id].name : '?')).join(' e ')} ha il Cavallo`, tone: 'calm' };
    return null;
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const inHand = gs.hand[pid] !== undefined;
    const turn = gs.phase === 'giro' ? gs.seq[gs.pos] : null;
    const last = gs.log[gs.log.length - 1];
    let flash = null;
    if (last && last.what === 'cambia' && last.with === pid) flash = { k: gs.hn + ':' + gs.log.length, text: 'Ti hanno passato la carta', tone: 'bad' };
    if (last && last.what === 'bloccato' && last.who === pid) flash = { k: gs.hn + ':' + gs.log.length, text: valore(last.k) === 10 ? 'Cucù! Bloccato' : 'Nessuno con cui cambiare', tone: 'calm' };
    if (gs.phase !== 'giro' && gs.losers && gs.losers.includes(pid)) flash = { k: 'p' + gs.hn, text: 'Perdi una vita', tone: 'bad' };
    return {
      phase: gs.phase, hn: gs.hn, inHand,
      card: inHand ? gs.hand[pid] : null,
      myTurn: turn === pid, turn, dealer: gs.dealer, isDealer: gs.dealer === pid,
      next: turn === pid && pid !== gs.dealer ? gs.seq[gs.pos + 1] : null,
      lives: gs.lives[pid], maxLives: gs.maxLives,
      all: gs.phase !== 'giro' ? gs.hand : null,
      losers: gs.losers, winner: gs.winner || null,
      flash,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const turn = gs.phase === 'giro' ? gs.seq[gs.pos] : null;
    const hearts = (id) => h('span', { class: 'lives', 'aria-label': `${gs.lives[id]} vite` }, Array.from({ length: gs.maxLives }, (_, i) => h('span', { class: 'life' + (i < gs.lives[id] ? ' is-on' : ''), 'aria-hidden': 'true' })));
    const seats = h('ol', { class: 'seats-row' }, gs.order.filter((id) => P[id]).map((id) => {
      const out = gs.lives[id] <= 0 && !(gs.losers && gs.losers.includes(id));
      const open = gs.phase !== 'giro' || gs.shown[id];
      const has = gs.hand[id] !== undefined;
      return h('li', { class: 'seat' + (turn === id ? ' is-turn' : '') + (gs.losers && gs.losers.includes(id) ? ' is-lose' : '') + (gs.lives[id] <= 0 ? ' is-out' : '') },
        has ? (open ? carta(gs.hand[id], { big: true, anim: 'flip', akey: `as${gs.hn}:${id}`, delay: gs.order.indexOf(id) * 90 }) : dorso({ big: true, label: `carta di ${P[id].name}`, anim: 'deal', akey: `ad${gs.hn}:${id}`, delay: gs.order.indexOf(id) * 90 })) : h('span', { class: 'carta carta--big carta--vuota', 'aria-hidden': 'true' }),
        h('span', { class: 'seat__name' }, token(P[id], { size: 'sm' }), P[id].name, id === gs.dealer ? h('span', { class: 'seat__tag' }, 'mazziere') : null),
        out ? h('span', { class: 'seat__out' }, 'fuori') : hearts(id));
    }));
    const L = gs.log[gs.log.length - 1];
    const say = (x) => {
      const n = P[x.who] ? P[x.who].name : '?';
      const salto = x.saltati && x.saltati.length ? `${x.saltati.map((id) => (P[id] ? P[id].name : '?')).join(' e ')} ha il Cavallo e fa saltare. ` : '';
      if (x.what === 'cambia') return `${salto}${n} ha cambiato con ${P[x.with] ? P[x.with].name : '?'}.`;
      if (x.what === 'bloccato') return valore(x.k) === 10 ? `${salto}${n} voleva cambiare, ma ${P[x.by] ? P[x.by].name : '?'} ha il Re: Cucù!` : `${salto}Dopo non c'è nessuno: ${n} tiene la sua carta.`;
      if (x.what === 'mazzo') return `${n} ha cambiato con il mazzo.`;
      return x.k !== undefined ? `${n} ha ${valore(x.k) === 10 ? 'il Re' : 'il Cavallo'} e lo mostra.` : `${n} tiene la sua carta.`;
    };
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, gs.winner ? `Vince ${P[gs.winner].name}` : 'Tutti fuori!'),
        seats,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'scopri') {
      const names = gs.losers.map((id) => P[id].name).join(' e ');
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, 'Si scopre tutto'),
        h('h1', { class: 'display' }, gs.spareggio ? 'Carte pari: si rigioca' : `${names} ${gs.losers.length > 1 ? 'perdono' : 'perde'} una vita`),
        seats,
        h('div', { class: 'actions' }, button('Nuova mano', () => ctx.act({ type: 'next', hn: gs.hn }), { kind: 'primary' })));
    }
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, `Mano ${gs.hn}. Mazziere: ${P[gs.dealer] ? P[gs.dealer].name : '?'}`),
      h('h1', { class: 'display' }, turn === gs.dealer ? `Tocca al mazziere, ${P[turn].name}` : `Tocca a ${P[turn].name}`),
      h('p', { class: 'lead' }, L ? say(L) : 'Tieni o cambi con chi sta dopo? Il Re blocca, il Cavallo fa saltare.'),
      seats);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const hearts = h('p', { class: 'hint' }, `Vite: ${v.lives} di ${v.maxLives}${v.isDealer ? '. Sei il mazziere: scegli per ultimo.' : ''}`);
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, v.winner === ctx.me ? 'Hai vinto!' : v.winner ? `Vince ${P[v.winner].name}` : 'Tutti fuori!'));
    if (!v.inHand) return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(null, 'Sei fuori', 'Guarda come va a finire.'));
    const mine = h('div', { class: 'mycard' }, carta(v.card, { big: true, cls: 'carta--xl', anim: 'flip', akey: `ap${v.hn}:${v.card}` }), h('p', { class: 'mycard__name' }, cardName(MAZZO[v.card])));
    if (v.phase === 'scopri') {
      const lost = v.losers.includes(ctx.me);
      return h('div', { class: 'phone-stage phone-stage--mid' }, mine, h('h2', { class: 'phone-title' }, lost ? 'Perdi una vita' : 'Salvo!'), hearts);
    }
    if (!v.myTurn) {
      return h('div', { class: 'phone-stage' }, mine, hearts, waitFor(P[v.turn], `Tocca a ${P[v.turn].name}`, v.turn === v.dealer ? 'Il mazziere sceglie per ultimo.' : 'Sta decidendo se tenere o cambiare.'));
    }
    if (v.isDealer) {
      return h('div', { class: 'phone-stage' }, mine, hearts,
        h('h2', { class: 'phone-title' }, 'Tocca a te, mazziere'),
        h('div', { class: 'phone-actions' },
          button('Cambio con il mazzo', () => send({ type: 'deck', hn: v.hn }), { kind: 'primary' }),
          button('Tengo la mia', () => send({ type: 'keep', hn: v.hn }), { kind: 'option' })));
    }
    return h('div', { class: 'phone-stage' }, mine, hearts,
      h('h2', { class: 'phone-title' }, 'Tocca a te'),
      h('div', { class: 'phone-actions' },
        button(`Cambio con ${P[v.next] ? P[v.next].name : 'il prossimo'}`, () => send({ type: 'swap', hn: v.hn }), { kind: 'primary' }),
        button('Tengo la mia', () => send({ type: 'keep', hn: v.hn }), { kind: 'option' })));
  },
};
