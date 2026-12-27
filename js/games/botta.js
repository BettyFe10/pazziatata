import { h, button, token, playerChip, shuffle, countdown, perRivincita } from '../ui.js';
import { SFIDE } from '../content/botta.js';

// Botta e risposta: il giudice legge una carta sfida, chi gli sta dopo risponde a voce entro pochi secondi.
// Se il giudice dice che vale, un punto. Poi tocca al prossimo. Vince chi arriva per primo al traguardo.

function deckFor(lvl) {
  if (lvl === 'audaci') return SFIDE.audaci;
  if (lvl === 'mix') return [...SFIDE.tranquille, ...SFIDE.audaci];
  return SFIDE.tranquille;
}

function draw(gs) {
  if (!gs.deck.length) gs.deck = shuffle(deckFor(gs.s.lvl).map((_, i) => i));
  gs.card = gs.deck.pop();
}

function setRoles(gs) {
  const n = gs.order.length;
  gs.judge = gs.order[gs.i % n];
  gs.target = gs.order[(gs.i + 1) % n];
}

function newRound(gs) {
  gs.r += 1;
  setRoles(gs);
  draw(gs);
  gs.endsAt = null;
  gs.phase = 'carta';
}

function verdict(gs, ok) {
  gs.last = { target: gs.target, judge: gs.judge, ok, card: gs.card, r: gs.r };
  if (ok) gs.pts[gs.target] += 1;
  if (gs.pts[gs.target] >= gs.goal) {
    gs.phase = 'fine';
    gs.winner = gs.target;
    gs.podio = podio(gs);
    return;
  }
  gs.i += 1;
  newRound(gs);
}


// Classifica finale per la serata: gruppi di giocatori dal primo in giù, a pari punti insieme.
function podio(gs) {
  const vals = [...new Set(gs.ids.map((id) => gs.pts[id]))].sort((a, b) => b - a);
  return vals.map((v) => gs.ids.filter((id) => gs.pts[id] === v));
}

const text = (gs) => deckFor(gs.s.lvl)[gs.card];

export default {
  id: 'botta',
  name: 'Botta e risposta',
  blurb: 'Una carta sfida, pochi secondi per rispondere a voce. Il giudice decide se vale.',
  min: 2,
  max: 20,
  coppia: true,
  rules: [
    'A ogni giro c\'è un giudice: legge la carta sfida ad alta voce e preme Via.',
    'Chi gli sta dopo ha pochi secondi per rispondere a voce. Esitare, ripetersi o ridere troppo non vale.',
    'Il giudice decide: Vale e prendi un punto, Non vale e niente. Poi il giudice diventa chi ha appena risposto.',
    'Vince chi arriva per primo ai punti scelti. Le carte audaci sono per adulti: niente contatti senza un sì.',
  ],
  settings: [
    { key: 'lvl', label: 'Carte', def: 'mix', adult: ['audaci', 'mix'], options: [['tranquille', 'Tranquille, per tutti'], ['audaci', 'Audaci, 18+'], ['mix', 'Mescolate, 18+']] },
    { key: 'secs', label: 'Tempo per rispondere', def: '8', options: [['8', '8 secondi'], ['12', '12 secondi'], ['20', '20 secondi']] },
    { key: 'goal', label: 'Punti per vincere', def: '7', options: [['5', '5 punti'], ['7', '7 punti'], ['10', '10 punti']] },
  ],

  setup(ids, s) {
    const gs = {
      ids, s, order: shuffle(ids), i: 0, r: 0, deck: [], last: null,
      goal: Number(s.goal) || 7,
      pts: Object.fromEntries(ids.map((id) => [id, 0])),
    };
    newRound(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || a.r !== gs.r) return;
    if (pid !== gs.judge) return;
    if (a.type === 'go' && gs.phase === 'carta') { gs.endsAt = Date.now() + (Number(gs.s.secs) || 8) * 1000; gs.phase = 'tempo'; }
    if (a.type === 'swap' && gs.phase === 'carta') draw(gs);
    if ((a.type === 'yes' || a.type === 'no') && (gs.phase === 'tempo' || gs.phase === 'verdetto')) verdict(gs, a.type === 'yes');
  },

  host(gs, a, ctx) {
    // Chi tiene il tavolo può fare le veci del giudice, se il suo telefono non risponde.
    if (a.r !== undefined && a.r !== gs.r && a.type !== 'again') return;
    if (a.type === 'go' && gs.phase === 'carta') { gs.endsAt = Date.now() + (Number(gs.s.secs) || 8) * 1000; gs.phase = 'tempo'; }
    if ((a.type === 'yes' || a.type === 'no') && (gs.phase === 'tempo' || gs.phase === 'verdetto')) verdict(gs, a.type === 'yes');
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(perRivincita(gs, ctx, this.min), gs.s);
      Object.keys(gs).forEach((k) => delete gs[k]);
      Object.assign(gs, fresh);
    }
  },

  tick(gs, now) {
    if (gs.phase === 'tempo' && now >= gs.endsAt) { gs.phase = 'verdetto'; return true; }
    return false;
  },

  stuck(gs) { return gs.phase === 'carta' || gs.phase === 'verdetto' ? gs.judge : null; },
  skipTurn(gs) {
    // Il giudice è uscito: tocca al prossimo fare da giudice.
    if (gs.phase !== 'fine') { gs.i += 1; newRound(gs); }
  },

  boardFlash(gs, ctx) {
    const L = gs.last;
    if (!L || !ctx.P[L.target]) return null;
    return { k: 'b' + L.r, text: L.ok ? 'Vale!' : 'Non vale', sub: `${ctx.P[L.target].name} ${L.ok ? '+1' : 'resta a ' + gs.pts[L.target]}`, tone: L.ok ? 'big' : 'bad' };
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    return {
      phase: gs.phase, r: gs.r, myTurn: pid === gs.target && gs.phase !== 'fine', card: gs.phase === 'fine' ? null : text(gs),
      role: pid === gs.judge ? 'judge' : pid === gs.target ? 'target' : 'pubblico',
      judge: gs.judge, target: gs.target, left: gs.endsAt ? gs.endsAt - Date.now() : 0,
      pts: gs.pts[pid], goal: gs.goal, winner: gs.winner || null,
    };
  },

  board(gs, ctx) {
    const { P } = ctx;
    const table = h('ol', { class: 'pzboard' }, [...gs.ids].filter((id) => P[id]).sort((a, b) => gs.pts[b] - gs.pts[a]).map((id) =>
      h('li', { class: 'pzboard__row' + (id === gs.target && gs.phase !== 'fine' ? ' is-done' : '') }, playerChip(P[id]), h('strong', { class: 'pzboard__pts' }, `${gs.pts[id]} / ${gs.goal}`))));
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, 'Fine partita'),
        h('h1', { class: 'display' }, P[gs.winner] ? `Vince ${P[gs.winner].name}` : 'Fine'),
        P[gs.winner] ? token(P[gs.winner], { size: 'xl' }) : null,
        table,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    const J = P[gs.judge];
    const T = P[gs.target];
    const tempo = gs.phase === 'tempo';
    return h('section', { class: 'stage stage--botta' },
      h('div', { class: 'botta__who' },
        J ? h('span', { class: 'botta__role' }, token(J, { size: 'sm' }), `Giudice: ${J.name}`) : null,
        T ? h('span', { class: 'botta__role botta__role--t' }, token(T, { size: 'sm' }), `Risponde: ${T.name}`) : null),
      h('div', { class: 'botta__card' + (tempo ? ' is-live' : '') },
        h('p', { class: 'botta__text' }, text(gs))),
      h('div', { class: 'botta__clock' },
        tempo ? countdown(gs.endsAt - Date.now(), 'countdown--botta')
          : gs.phase === 'verdetto' ? h('strong', { class: 'botta__stop' }, 'Tempo! Il giudice decide')
            : h('span', { class: 'lead' }, `${J ? J.name : 'Il giudice'} legge la carta e preme Via`)),
      table,
      h('div', { class: 'actions' },
        gs.phase === 'carta' ? button('Via', () => ctx.act({ type: 'go', r: gs.r }), { kind: 'primary' }) : null,
        gs.phase !== 'carta' ? button('Vale', () => ctx.act({ type: 'yes', r: gs.r }), { kind: 'primary' }) : null,
        gs.phase !== 'carta' ? button('Non vale', () => ctx.act({ type: 'no', r: gs.r }), { kind: 'ghost' }) : null));
  },

  phone(v, send, ctx) {
    const { P } = ctx;
    if (v.phase === 'fine') {
      const me = v.winner === ctx.me;
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('h1', { class: 'display' }, me ? 'Hai vinto!' : P[v.winner] ? `Vince ${P[v.winner].name}` : 'Fine'),
        h('p', { class: 'lead' }, `Hai fatto ${v.pts} punti.`));
    }
    const card = h('div', { class: 'botta__card botta__card--phone' + (v.phase === 'tempo' ? ' is-live' : '') }, h('p', { class: 'botta__text' }, v.card));
    const clock = v.phase === 'tempo' ? countdown(v.left, 'countdown--botta') : null;
    if (v.role === 'judge') {
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'kicker' }, `Sei il giudice. Risponde ${P[v.target] ? P[v.target].name : ''}`),
        card, clock,
        v.phase === 'carta'
          ? h('div', { class: 'phone-actions' },
            button('Via', () => send({ type: 'go', r: v.r }), { kind: 'primary', class: 'btn--huge' }),
            button('Cambia carta', () => send({ type: 'swap', r: v.r }), { kind: 'ghost' }))
          : h('div', { class: 'phone-actions phone-actions--two' },
            button('Vale', () => send({ type: 'yes', r: v.r }), { kind: 'primary', class: 'btn--huge' }),
            button('Non vale', () => send({ type: 'no', r: v.r }), { kind: 'dark', class: 'btn--huge' })));
    }
    if (v.role === 'target') {
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'kicker' }, v.phase === 'carta' ? 'Tocca a te: preparati' : v.phase === 'tempo' ? 'Rispondi ad alta voce!' : 'Il giudice decide...'),
        card, clock,
        h('p', { class: 'hint' }, `Hai ${v.pts} punti su ${v.goal}.`));
    }
    return h('div', { class: 'phone-stage' },
      h('p', { class: 'kicker' }, `${P[v.target] ? P[v.target].name : ''} risponde, ${P[v.judge] ? P[v.judge].name : ''} giudica`),
      card, clock,
      h('div', { class: 'wait' }, h('p', { class: 'hint' }, `Hai ${v.pts} punti su ${v.goal}.`)));
  },
};
