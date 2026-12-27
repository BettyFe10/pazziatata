import { h, button, holdButton, token, playerChip, shuffle, perRivincita } from '../ui.js';
import { CARTE, CARTA, cartaSvg, dorsoMercante } from '../content/mercante-carte.js';

// Mercante in fiera. Uno di voi fa il Mercante: parla, scherza e conduce l'asta a voce,
// il suo telefono gli dà le battute e i tasti. Gli altri comprano le carte con le fiches, rilanciando dal telefono.
// Poi tre carte uguali a tre di quelle vendute finiscono coperte come premi, e il Mercante gira le altre una alla volta:
// chi ha la carta uguale a quella girata la perde. Nel frattempo si può vendere e comprare tra giocatori.
// Alla fine si scoprono i premi: chi ha le carte rimaste si divide il piatto. Vince chi ha più fiches.
// Le fiches sono finte: niente soldi veri.

const QUOTE = [0.5, 0.3, 0.2];
const SALVA_ASTA_MS = 45000; // se il Mercante si distrae, l'asta si chiude da sola
const PREZZI_VENDITA = [5, 10, 20, 40];
const BATTUTE = [
  'Chi offre di più? Uno... due...',
  'Signori, a questo prezzo è un regalo!',
  'Nessuno? Guardate che poi piangete!',
  'Tre... aggiudicato!',
  'Facciamo un affare, su!',
  'Questa porta fortuna, ve lo giuro su mia suocera.',
];

const players = (gs) => gs.ids.filter((id) => id !== gs.merchant);
const name = (ctx, id) => (ctx.P[id] ? ctx.P[id].name : '...');
const owned = (gs, pid) => Object.keys(gs.owner).filter((c) => gs.owner[c] === pid && !gs.burned[c]);

function quote(n) {
  const q = QUOTE.slice(0, n);
  const t = q.reduce((a, b) => a + b, 0);
  return q.map((x) => x / t);
}

function startAuction(gs, now) {
  gs.auction = null;
  if (gs.soldN >= gs.toSell || !gs.deckA.length) { toPrizes(gs); return; }
  gs.aid += 1;
  gs.auction = { id: gs.aid, card: gs.deckA.pop(), best: gs.s.base, bidder: null, at: now };
}

function hammer(gs) {
  const a = gs.auction;
  if (!a || !a.bidder) return;
  gs.beans[a.bidder] -= a.best;
  gs.pot += a.best;
  gs.owner[a.card] = a.bidder;
  gs.soldN += 1;
  gs.last = { k: 'a' + gs.aid, kind: 'venduta', card: a.card, who: a.bidder, price: a.best };
  gs.auction = null;
  if (gs.soldN >= gs.toSell || !gs.deckA.length) toPrizes(gs);
}

function passAuction(gs) {
  const a = gs.auction;
  if (!a || a.bidder) return;
  gs.unsold.push(a.card);
  gs.last = { k: 'n' + gs.aid, kind: 'invenduta', card: a.card };
  gs.auction = null;
  if (!gs.deckA.length) toPrizes(gs);
}

// I premi: tre carte uguali a tre di quelle vendute, così ogni premio ha un padrone.
function toPrizes(gs) {
  gs.auction = null;
  const sold = Object.keys(gs.owner);
  if (!sold.length) { finish(gs); return; }
  const nPrizes = Math.min(3, sold.length);
  gs.prizes = shuffle(sold).slice(0, nPrizes);
  gs.share = quote(nPrizes);
  gs.deckB = shuffle(sold.filter((c) => !gs.prizes.includes(c)));
  gs.drawn = [];
  gs.phase = gs.deckB.length ? 'gira' : 'svela';
  gs.revealed = 0;
}

function drawCard(gs) {
  if (gs.phase !== 'gira' || !gs.deckB.length) return;
  const c = gs.deckB.pop();
  gs.drawn.push(c);
  gs.burned[c] = gs.owner[c] || true;
  delete gs.offers[c];
  gs.last = { k: 'b' + gs.drawn.length, kind: 'bruciata', card: c, who: gs.owner[c] || null };
  if (!gs.deckB.length) gs.phase = 'svela';
}

// Si scoprono dal premio più piccolo al più grande.
function reveal(gs) {
  if (gs.phase !== 'svela' || gs.revealed >= gs.prizes.length) return;
  const i = gs.prizes.length - 1 - gs.revealed;
  const card = gs.prizes[i];
  const who = gs.owner[card];
  const amount = i === 0 ? gs.pot - gs.results.reduce((a, r) => a + r.amount, 0) : Math.floor(gs.pot * gs.share[i]);
  gs.results.push({ place: i + 1, card, who, amount });
  if (who) gs.beans[who] += amount;
  gs.revealed += 1;
  gs.offers = {};
  gs.last = { k: 'p' + gs.revealed, kind: 'premio', card, who, place: i + 1, amount };
  if (gs.revealed >= gs.prizes.length) finish(gs);
}

function finish(gs) {
  gs.phase = 'fine';
  const ps = players(gs);
  const vals = [...new Set(ps.map((id) => gs.beans[id]))].sort((a, b) => b - a);
  gs.podio = vals.map((v) => ps.filter((id) => gs.beans[id] === v));
}

function chooseMerchant(gs, pid) {
  if (gs.phase !== 'mercante' || !gs.ids.includes(pid)) return;
  gs.merchant = pid;
  const ps = players(gs);
  gs.beans = Object.fromEntries(ps.map((id) => [id, gs.s.fiches]));
  gs.toSell = Math.min(CARTE.length, ps.length * gs.s.carte);
  gs.phase = 'asta';
}

// Le mosse del Mercante: le fa dal suo telefono, oppure il tavolo al posto suo se il Mercante sparisce.
function merchantMove(gs, a, now) {
  if (a.type === 'open' && gs.phase === 'asta' && !gs.auction) startAuction(gs, now);
  else if (a.type === 'hammer' && gs.phase === 'asta' && gs.auction && a.aid === gs.auction.id) hammer(gs);
  else if (a.type === 'pass' && gs.phase === 'asta' && gs.auction && a.aid === gs.auction.id) passAuction(gs);
  else if (a.type === 'stopAsta' && gs.phase === 'asta') { if (gs.auction && gs.auction.bidder) hammer(gs); if (gs.phase === 'asta') toPrizes(gs); }
  else if (a.type === 'draw' && gs.phase === 'gira' && a.n === gs.drawn.length) drawCard(gs);
  else if (a.type === 'reveal' && gs.phase === 'svela' && a.n === gs.revealed) reveal(gs);
}

// Il prossimo passo naturale del Mercante: per il tasto "salta" quando lui non c'è.
function autoStep(gs, now) {
  if (gs.phase === 'asta') {
    if (!gs.auction) startAuction(gs, now);
    else if (gs.auction.bidder) hammer(gs);
    else passAuction(gs);
  } else if (gs.phase === 'gira') drawCard(gs);
  else if (gs.phase === 'svela') reveal(gs);
}

// "Vendi" apre i prezzi sotto la carta. Il telefono si ridisegna spesso: si ricorda quale carta era aperta.
let sellOpen = null;
function sellBox(c, send) {
  const prices = h('div', { class: 'mf-sell__p', hidden: sellOpen === c ? null : true },
    PREZZI_VENDITA.map((p) => h('button', { type: 'button', class: 'btn btn--ghost', onClick: () => { sellOpen = null; send({ type: 'sell', card: c, price: p }); } }, `a ${p}`)));
  const toggle = h('button', { type: 'button', class: 'btn btn--ghost mf-sell__b', 'aria-expanded': sellOpen === c ? 'true' : 'false', onClick: () => {
    const open = prices.hidden;
    sellOpen = open ? c : null;
    prices.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  } }, 'Vendi');
  return h('div', { class: 'mf-sell' }, toggle, prices);
}

export default {
  id: 'mercante',
  name: 'Mercante in fiera',
  blurb: 'Uno fa il Mercante e conduce l\'asta a voce. Si comprano carte con le fiches e si spera che non escano.',
  min: 3,
  max: 20,
  rules: [
    'Uno di voi fa il Mercante: parla, scherza e mette all\'asta le carte. Sul suo telefono trova le battute da dire.',
    'Gli altri partono con le stesse fiches e rilanciano dal telefono. Allo scadere il Mercante dice "Aggiudicato!".',
    'Poi tre carte finiscono coperte: sono i premi. Il Mercante gira le altre una alla volta: se esce la tua, la perdi.',
    'Mentre si gira puoi vendere le tue carte agli altri, o comprare le loro. Alla fine chi ha le carte dei premi si divide il piatto.',
    'Vince chi ha più fiches. Le fiches sono finte: niente soldi veri.',
  ],
  settings: [
    { key: 'fiches', label: 'Fiches a testa', def: '100', options: [['20', '20 fiches'], ['50', '50 fiches'], ['100', '100 fiches'], ['200', '200 fiches'], ['500', '500 fiches']] },
    { key: 'carte', label: 'Carte all\'asta', def: '3', options: [['2', '2 a testa'], ['3', '3 a testa'], ['4', '4 a testa']] },
    { key: 'base', label: 'Prezzo di partenza', def: '5', options: [['1', '1 fiche'], ['2', '2 fiches'], ['5', '5 fiches'], ['10', '10 fiches'], ['20', '20 fiches']] },
  ],

  setup(ids, s) {
    return {
      ids, r: 1, phase: 'mercante', merchant: null,
      s: { fiches: Number(s.fiches) || 100, carte: Number(s.carte) || 3, base: Number(s.base) || 5 },
      beans: {}, pot: 0, deckA: shuffle(CARTE.map((c) => c.id)), toSell: 0, soldN: 0, aid: 0, auction: null,
      owner: {}, unsold: [], prizes: [], share: [], deckB: [], drawn: [], burned: {}, offers: {}, revealed: 0, results: [], last: null,
    };
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || !a || typeof a.type !== 'string') return;
    const now = Date.now();
    if (a.type === 'claim') { chooseMerchant(gs, pid); return; }
    if (pid === gs.merchant) { merchantMove(gs, a, now); return; }
    if (gs.merchant === null || !(pid in gs.beans)) return;

    // rilancio: un prezzo preciso, più alto dell'offerta di adesso, che ci si può permettere
    if (a.type === 'bid' && gs.phase === 'asta' && gs.auction && a.aid === gs.auction.id) {
      const p = a.p;
      const au = gs.auction;
      if (!Number.isInteger(p) || p > gs.beans[pid] || au.bidder === pid) return;
      if (au.bidder ? p <= au.best : p < au.best) return;
      if (p > au.best + 50) return;
      au.best = p;
      au.bidder = pid;
      au.at = now;
      au.n = (au.n || 0) + 1;
      return;
    }
    // vendita tra giocatori, solo mentre si girano le carte
    if (a.type === 'sell' && gs.phase === 'gira' && typeof a.card === 'string' && gs.owner[a.card] === pid && !gs.burned[a.card]
      && Number.isInteger(a.price) && a.price >= 1 && a.price <= 999) {
      gs.offers[a.card] = { seller: pid, price: a.price };
      return;
    }
    if (a.type === 'unsell' && typeof a.card === 'string' && gs.offers[a.card] && gs.offers[a.card].seller === pid) {
      delete gs.offers[a.card];
      return;
    }
    if (a.type === 'buy' && gs.phase === 'gira' && typeof a.card === 'string') {
      const o = gs.offers[a.card];
      // il prezzo deve essere quello che il compratore ha visto: se il venditore l'ha cambiato nel frattempo, niente
      if (!o || o.seller === pid || a.price !== o.price || gs.beans[pid] < o.price || gs.owner[a.card] !== o.seller || gs.burned[a.card]) return;
      gs.beans[pid] -= o.price;
      gs.beans[o.seller] += o.price;
      gs.owner[a.card] = pid;
      delete gs.offers[a.card];
      gs.last = { k: 'm' + a.card + now, kind: 'scambio', card: a.card, who: pid, from: o.seller, price: o.price };
    }
  },

  host(gs, a, ctx) {
    const now = Date.now();
    if (a.type === 'random' && gs.phase === 'mercante') {
      const on = ctx && ctx.onlineIds ? ctx.onlineIds().filter((id) => gs.ids.includes(id)) : gs.ids;
      const pool = on.length ? on : gs.ids;
      chooseMerchant(gs, pool[Math.floor(Math.random() * pool.length)]);
      return;
    }
    if (a.type === 'pick' && gs.phase === 'mercante' && gs.ids.includes(a.pid)) { chooseMerchant(gs, a.pid); return; }
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(perRivincita(gs, ctx, this.min), gs.s);
      Object.keys(gs).forEach((k) => delete gs[k]);
      Object.assign(gs, fresh);
      return;
    }
    merchantMove(gs, a, now);
  },

  tick(gs, now) {
    // un'asta ferma da troppo si chiude da sola, così il gioco non resta appeso
    if (gs.phase === 'asta' && gs.auction && gs.auction.bidder && now - gs.auction.at > SALVA_ASTA_MS) { hammer(gs); return true; }
    return false;
  },

  stuck(gs) { return ['asta', 'gira', 'svela'].includes(gs.phase) ? gs.merchant : null; },
  skipTurn(gs) { autoStep(gs, Date.now()); },

  boardFlash(gs, ctx) {
    const l = gs.last;
    if (!l) return null;
    const c = CARTA[l.card];
    if (l.kind === 'venduta') return { k: l.k, text: 'Aggiudicato!', sub: `${c.nome} a ${name(ctx, l.who)} per ${l.price} fiches`, tone: 'big' };
    if (l.kind === 'bruciata') return { k: l.k, text: c.nome, sub: l.who ? `Bruciata: ${name(ctx, l.who)} la perde` : 'Non era di nessuno', tone: l.who ? 'bad' : 'ok' };
    if (l.kind === 'premio') return { k: l.k, text: `${l.place}° premio: ${c.nome}`, sub: l.who ? `${name(ctx, l.who)} vince ${l.amount} fiches` : 'Nessuno la aveva', tone: 'big' };
    return null;
  },

  view(gs, pid, ctx) {
    if (!gs.ids.includes(pid)) return null;
    const P = (ctx && ctx.P) || {};
    const isM = pid === gs.merchant;
    const au = gs.auction;
    const v = {
      phase: gs.phase, r: gs.r, merchant: gs.merchant, isMerchant: isM,
      myTurn: isM && gs.phase === 'asta' && !au && gs.soldN === 0,
      pot: gs.pot, beans: gs.beans[pid], allBeans: gs.beans, toSell: gs.toSell, soldN: gs.soldN,
      mine: owned(gs, pid), burnedMine: Object.keys(gs.burned).filter((c) => gs.burned[c] === pid),
      prizesN: gs.prizes.length, deckLeft: gs.deckB.length, drawnN: gs.drawn.length, revealed: gs.revealed,
      lastDrawn: gs.drawn.length ? gs.drawn[gs.drawn.length - 1] : null,
      offers: Object.entries(gs.offers).map(([card, o]) => ({ card, seller: o.seller, sellerName: P[o.seller] ? P[o.seller].name : '', price: o.price })),
      results: gs.results.map((r) => ({ ...r, name: r.who && P[r.who] ? P[r.who].name : '' })),
      last: gs.last ? { ...gs.last, name: gs.last.who && P[gs.last.who] ? P[gs.last.who].name : '' } : null,
    };
    if (au) v.auction = { id: au.id, card: au.card, best: au.best, bidder: au.bidder, bidderName: au.bidder && P[au.bidder] ? P[au.bidder].name : '', n: au.n || 0 };
    if (isM) {
      // le battute per il Mercante: la frase della carta in gioco
      const c = au ? au.card : gs.phase !== 'asta' && v.lastDrawn ? v.lastDrawn : null;
      v.frase = c ? CARTA[c].frase : null;
      v.battuta = BATTUTE[(gs.aid + gs.drawn.length) % BATTUTE.length];
      v.nextPrize = gs.phase === 'svela' ? gs.prizes.length - gs.revealed : null;
    }
    if (gs.phase === 'fine') v.podio = gs.podio;
    return v;
  },

  board(gs, ctx) {
    const { P } = ctx;
    const M = P[gs.merchant];
    const au = gs.auction;
    const ps = players(gs);
    const head = h('div', { class: 'mf-head' },
      M ? h('span', { class: 'mf-role' }, token(M, { size: 'sm' }), `Mercante: ${M.name}`) : null,
      gs.phase !== 'mercante' ? h('span', { class: 'mf-pot' }, h('strong', null, String(gs.pot)), ' fiches nel piatto') : null);
    const tavolo = h('ol', { class: 'mf-players' }, ps.filter((id) => P[id]).map((id) => h('li', { class: 'mf-pl' + (au && au.bidder === id ? ' is-lead' : '') },
      h('div', { class: 'mf-pl__top' }, playerChip(P[id]), h('strong', { class: 'mf-beans' }, `${gs.beans[id]}`)),
      h('div', { class: 'mf-mini', html: owned(gs, id).map((c, i) => cartaSvg(CARTA[c], { uid: 'b' + id + i, cls: 'mcard--mini' })).join('') }))));

    if (gs.phase === 'mercante') {
      return h('section', { class: 'stage stage--center' },
        h('p', { class: 'kicker' }, 'Mercante in fiera'),
        h('h1', { class: 'display' }, 'Chi fa il Mercante?'),
        h('p', { class: 'lead' }, 'Toccate un nome qui, oppure chi vuole tocca "Faccio io il Mercante" sul telefono. O lo sceglie la sorte.'),
        h('div', { class: 'mf-pick', role: 'group', 'aria-label': 'Chi fa il Mercante' }, gs.ids.filter((id) => P[id]).map((id) =>
          h('button', { type: 'button', class: 'mf-pick__b', onClick: () => ctx.act({ type: 'pick', pid: id }) }, token(P[id], { size: 'sm' }), P[id].name))),
        h('div', { class: 'actions' }, button('A caso', () => ctx.act({ type: 'random' }), { kind: 'primary' })));
    }
    if (gs.phase === 'fine') {
      const win = (gs.podio[0] || []).filter((id) => P[id]);
      return h('section', { class: 'stage' },
        head,
        h('h1', { class: 'display' }, win.length ? `${win.length > 1 ? 'Vincono' : 'Vince'} ${win.map((id) => P[id].name).join(' e ')}` : 'Fine'),
        gs.results.length ? h('div', { class: 'mf-results' }, gs.results.map((r) => h('div', { class: 'mf-res' },
          h('div', { html: cartaSvg(CARTA[r.card], { uid: 'r' + r.place, cls: 'mcard--mid' }) }),
          h('p', null, h('strong', null, `${r.place}° premio`), r.who && P[r.who] ? ` ${P[r.who].name}, +${r.amount}` : ' nessuno')))) : null,
        tavolo,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'asta') {
      return h('section', { class: 'stage stage--mf' },
        head,
        h('div', { class: 'mf-main' },
          h('div', { class: 'mf-center' },
            h('p', { class: 'kicker' }, `All'asta: carta ${Math.min(gs.soldN + 1, gs.toSell)} di ${gs.toSell}`),
            au ? h('div', { class: 'mf-auction' },
              h('div', { class: 'mf-big', html: cartaSvg(CARTA[au.card], { uid: 'au' + au.id, cls: 'mcard--big' }) }),
              h('div', { class: 'mf-bid' },
                h('p', { class: 'mf-bid__k' }, au.bidder ? 'Offerta più alta' : 'Si parte da'),
                h('p', { class: 'mf-bid__n' }, String(au.best)),
                h('p', { class: 'mf-bid__who' }, au.bidder && P[au.bidder] ? [token(P[au.bidder], { size: 'sm' }), ' ', P[au.bidder].name] : 'Nessuna offerta, ancora'))) : h('div', { class: 'mf-wait', html: dorsoMercante('w') }),
            h('div', { class: 'actions' },
              au ? (au.bidder ? button('Aggiudicato!', () => ctx.act({ type: 'hammer', aid: au.id }), { kind: 'ghost' }) : button('Nessuno, avanti', () => ctx.act({ type: 'pass', aid: au.id }), { kind: 'ghost' }))
                : button('Metti all\'asta', () => ctx.act({ type: 'open' }), { kind: 'ghost' }))),
          tavolo));
    }
    // gira e svela
    const prizes = h('div', { class: 'mf-prizes' }, gs.prizes.map((c, i) => {
      const r = gs.results.find((x) => x.place === i + 1);
      return h('div', { class: 'mf-prize' },
        h('div', { html: r ? cartaSvg(CARTA[c], { uid: 'pz' + i, cls: 'mcard--mid' }) : dorsoMercante('p' + i) }),
        h('p', null, h('strong', null, `${i + 1}° premio`), ` ${Math.floor(gs.pot * gs.share[i])}`));
    }));
    const lastC = gs.drawn.length ? gs.drawn[gs.drawn.length - 1] : null;
    const offers = Object.entries(gs.offers).filter(([, o]) => P[o.seller]);
    return h('section', { class: 'stage stage--mf' },
      head,
      h('div', { class: 'mf-main' },
        h('div', { class: 'mf-center' },
          prizes,
          gs.phase === 'gira'
            ? h('div', { class: 'mf-draw' },
              h('div', { class: 'mf-deck' }, h('div', { html: dorsoMercante('d') }), h('p', null, `${gs.deckB.length} da girare`)),
              lastC ? h('div', { class: 'mf-last' }, h('div', { html: cartaSvg(CARTA[lastC], { uid: 'l' + gs.drawn.length, cls: 'mcard--mid is-burned' }) }),
                h('p', null, gs.burned[lastC] && gs.burned[lastC] !== true && P[gs.burned[lastC]] ? `Bruciata a ${P[gs.burned[lastC]].name}` : 'Non era di nessuno')) : null)
            : h('p', { class: 'lead' }, 'Si scoprono i premi.'),
          offers.length ? h('div', { class: 'mf-market' }, h('p', { class: 'kicker' }, 'Al mercato'),
            h('ul', null, offers.map(([c, o]) => h('li', null, h('span', { html: cartaSvg(CARTA[c], { uid: 'o' + c, cls: 'mcard--mini' }) }), `${P[o.seller].name} la vende a ${o.price}`)))) : null,
          h('div', { class: 'actions' },
            gs.phase === 'gira' ? button('Gira una carta', () => ctx.act({ type: 'draw', n: gs.drawn.length }), { kind: 'ghost' })
              : button('Scopri il premio', () => ctx.act({ type: 'reveal', n: gs.revealed }), { kind: 'ghost' }))),
        tavolo));
  },

  phone(v, send, ctx) {
    const { P } = ctx;
    const card = (c, cls, uid) => h('div', { class: 'mf-cardwrap', html: cartaSvg(CARTA[c], { uid, cls }) });
    if (v.phase === 'mercante') {
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('h1', { class: 'display' }, 'Chi fa il Mercante?'),
        h('p', { class: 'lead' }, 'Il Mercante non compra: parla, scherza e conduce l\'asta. Ci vuole parlantina.'),
        button('Faccio io il Mercante', () => send({ type: 'claim' }), { kind: 'primary' }));
    }
    if (v.phase === 'fine') {
      if (v.isMerchant) return h('div', { class: 'phone-stage phone-stage--center' }, h('h1', { class: 'display' }, 'Bel lavoro, Mercante!'), h('p', { class: 'lead' }, 'La partita è finita: guardate la TV.'));
      const place = (v.podio || []).findIndex((g) => g.includes(ctx.me)) + 1;
      return h('div', { class: 'phone-stage phone-stage--center' }, h('h1', { class: 'display' }, place === 1 ? 'Hai vinto!' : `Sei ${place}°`), h('p', { class: 'lead' }, `Hai ${v.beans} fiches.`));
    }

    // ---- il telefono del Mercante: battute grandi da leggere e i tasti
    if (v.isMerchant) {
      const au = v.auction;
      const says = h('div', { class: 'mf-says' },
        h('p', { class: 'kicker' }, 'Leggi ad alta voce'),
        h('p', { class: 'mf-says__t' }, v.frase || (v.phase === 'asta' ? 'Signori e signore, si apre la fiera! Chi compra, chi vende?' : v.phase === 'gira' ? 'E mo\' si gira! Chi tiene paura?' : 'E adesso... i premi!')),
        au || v.phase !== 'asta' ? h('p', { class: 'mf-says__b' }, v.battuta) : null);
      let ctrl;
      if (v.phase === 'asta') {
        ctrl = au
          ? h('div', { class: 'mf-ctrl' },
            card(au.card, 'mcard--mid', 'mm' + au.id),
            h('p', { class: 'mf-ctrl__bid' }, au.bidder ? `${au.bidderName} offre ${au.best}` : `Si parte da ${au.best}. Nessuna offerta.`),
            au.bidder ? button('Aggiudicato!', () => send({ type: 'hammer', aid: au.id }), { kind: 'primary' }) : button('Nessuno la vuole, avanti', () => send({ type: 'pass', aid: au.id }), { kind: 'ghost' }))
          : h('div', { class: 'mf-ctrl' },
            h('p', { class: 'lead' }, `Vendute ${v.soldN} di ${v.toSell}.`),
            button('Metti all\'asta la prossima', () => send({ type: 'open' }), { kind: 'primary' }));
        ctrl.append(holdButton('Basta asta, si gira', () => send({ type: 'stopAsta' }), { class: 'mf-stop' }));
      } else if (v.phase === 'gira') {
        ctrl = h('div', { class: 'mf-ctrl' },
          v.lastDrawn ? card(v.lastDrawn, 'mcard--mid is-burned', 'ml' + v.drawnN) : null,
          h('p', { class: 'lead' }, `${v.deckLeft} carte da girare`),
          button('Gira una carta', () => send({ type: 'draw', n: v.drawnN }), { kind: 'primary' }));
      } else {
        ctrl = h('div', { class: 'mf-ctrl' },
          h('p', { class: 'lead' }, v.nextPrize ? `Scopri il ${v.nextPrize}° premio` : ''),
          button('Scopri il premio', () => send({ type: 'reveal', n: v.revealed }), { kind: 'primary' }));
      }
      return h('div', { class: 'phone-stage mf-phone' },
        h('div', { class: 'mf-top' }, h('span', null, 'Sei il Mercante'), h('strong', null, `${v.pot} nel piatto`)),
        says, ctrl);
    }

    // ---- il telefono di chi compra
    const top = h('div', { class: 'mf-top' }, h('span', null, h('strong', null, String(v.beans)), ' fiches'), h('span', null, `${v.pot} nel piatto`));
    const mineBox = (sellable) => h('div', { class: 'mf-mine' },
      h('p', { class: 'kicker' }, v.mine.length ? 'Le tue carte' : 'Nessuna carta in mano'),
      h('div', { class: 'mf-hand' }, v.mine.map((c, i) => {
        const o = v.offers.find((x) => x.card === c);
        return h('div', { class: 'mf-handcard' },
          card(c, 'mcard--hand', 'h' + i),
          sellable ? (o ? h('div', { class: 'mf-sell' }, h('p', null, `In vendita a ${o.price}`), button('Ritira', () => send({ type: 'unsell', card: c }), { kind: 'ghost' }))
            : sellBox(c, send)) : null);
      })),
      v.burnedMine.length ? h('p', { class: 'hint' }, `Bruciate: ${v.burnedMine.length}`) : null);

    if (v.phase === 'asta') {
      const au = v.auction;
      let bid = h('p', { class: 'hint' }, 'Il Mercante sta per mettere all\'asta la prossima carta.');
      if (au) {
        const mine = au.bidder === ctx.me;
        const steps = au.bidder ? [au.best + 1, au.best + 5, au.best + 10] : [au.best, au.best + 5, au.best + 10];
        bid = h('div', { class: 'mf-bidbox' },
          card(au.card, 'mcard--mid', 'pa' + au.id),
          h('p', { class: 'mf-bidbox__now', role: 'status' }, mine ? `L'offerta più alta è tua: ${au.best}` : au.bidder ? `${au.bidderName} offre ${au.best}` : `Si parte da ${au.best}`),
          h('div', { class: 'mf-bidbtns' }, steps.map((p) => button(`Offro ${p}`, () => send({ type: 'bid', aid: au.id, p }), { kind: p === steps[0] ? 'primary' : 'ghost', disabled: mine || p > v.beans }))),
          !mine && steps[0] > v.beans ? h('p', { class: 'hint' }, 'Non hai abbastanza fiches.') : null);
      }
      return h('div', { class: 'phone-stage mf-phone' }, top, bid, mineBox(false));
    }
    // gira e svela: le tue carte, il mercato
    const market = v.offers.filter((o) => o.seller !== ctx.me);
    return h('div', { class: 'phone-stage mf-phone' },
      top,
      v.last && v.last.kind === 'bruciata' ? h('p', { class: 'mf-news' + (v.last.who === ctx.me ? ' is-bad' : ''), role: 'status' },
        v.last.who === ctx.me ? `Ti hanno bruciato ${CARTA[v.last.card].nome}!` : `È uscita ${CARTA[v.last.card].nome}${v.last.name ? `: la perde ${v.last.name}` : ''}`) : null,
      v.phase === 'gira' ? h('p', { class: 'hint' }, `${v.deckLeft} carte da girare. Più ne restano, più valgono.`) : h('p', { class: 'lead' }, 'Si scoprono i premi: guardate la TV.'),
      mineBox(v.phase === 'gira'),
      v.phase === 'gira' && market.length ? h('div', { class: 'mf-market' },
        h('p', { class: 'kicker' }, 'Al mercato'),
        h('ul', null, market.map((o) => h('li', { class: 'mf-offer' },
          card(o.card, 'mcard--mini', 'mk' + o.card),
          h('span', null, `${o.sellerName} la vende a ${o.price}`),
          button(`Compra a ${o.price}`, () => send({ type: 'buy', card: o.card, price: o.price }), { kind: 'primary', disabled: o.price > v.beans }))))) : null);
  },
};
