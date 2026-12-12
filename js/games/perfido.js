import { h, button, token, playerChip, shuffle } from '../ui.js';
import { DOMANDE, RISPOSTE } from '../content/perfido.js';

// Perfido: chi legge gira una carta domanda, gli altri rispondono con la carta migliore della loro mano.
// Chi legge sceglie la risposta che lo fa ridere di più senza sapere di chi è: un punto, e chi vince legge il prossimo giro.

const HAND = 7;
let jollyOpen = false; // il riquadro "Scrivila tu" resta aperto anche quando arrivano aggiornamenti
const MAX_MIA = 80;

function pool(lvl, which) {
  const src = which === 'q' ? DOMANDE : RISPOSTE;
  return lvl === 'spinte' ? [...src.pepate, ...src.spinte] : src.pepate;
}

function drawQ(gs) {
  if (!gs.qdeck.length) gs.qdeck = shuffle(pool(gs.s.lvl, 'q').map((_, i) => i));
  gs.q = gs.qdeck.pop();
}

function drawA(gs) {
  if (!gs.adeck.length) {
    // si rimescolano solo le carte che non sono in mano a nessuno
    const inHand = new Set(Object.values(gs.hands).flat());
    gs.adeck = shuffle(pool(gs.s.lvl, 'a').map((_, i) => i).filter((i) => !inHand.has(i)));
  }
  return gs.adeck.pop();
}

function fill(gs) {
  for (const id of gs.ids) {
    while (gs.hands[id].length < HAND) {
      const k = drawA(gs);
      if (k === undefined) break;
      gs.hands[id].push(k);
    }
  }
}

function newRound(gs) {
  gs.r += 1;
  drawQ(gs);
  gs.played = {};
  gs.reveal = [];
  gs.pick = null;
  gs.phase = 'gioca';
}

const players = (gs) => gs.ids.filter((id) => id !== gs.reader);

function openPicks(gs) {
  // le risposte arrivano a chi legge in ordine casuale e senza nome
  gs.reveal = shuffle(Object.keys(gs.played));
  gs.phase = 'scegli';
}


// Classifica finale per la serata: gruppi di giocatori dal primo in giù, a pari punti insieme.
function podio(gs) {
  const vals = [...new Set(gs.ids.map((id) => gs.pts[id]))].sort((a, b) => b - a);
  return vals.map((v) => gs.ids.filter((id) => gs.pts[id] === v));
}

const qText = (gs) => pool(gs.s.lvl, 'q')[gs.q];
const aText = (gs, x) => (typeof x === 'string' ? x : pool(gs.s.lvl, 'a')[x]);

export default {
  id: 'perfido',
  name: 'Perfido',
  blurb: 'Una frase da completare, sette risposte in mano: vince la più divertente. O la più cattiva.',
  min: 3,
  max: 12,
  rules: [
    'Chi legge gira una carta domanda e la legge ad alta voce.',
    'Gli altri scelgono dal telefono la carta risposta più divertente, cattiva o spinta della loro mano.',
    'Chi legge vede le risposte senza sapere di chi sono e sceglie la migliore: un punto a chi l\'ha giocata.',
    'Chi vince il giro legge il prossimo. Una volta a partita puoi scrivere una risposta tua, e una volta puoi cambiare la mano.',
  ],
  settings: [
    { key: 'lvl', label: 'Carte', def: 'pepate', adult: ['spinte'], options: [['pepate', 'Pepate, divertenti e cattivelle'], ['spinte', 'Con le spinte, 18+']] },
    { key: 'goal', label: 'Punti per vincere', def: '7', options: [['5', '5 punti'], ['7', '7 punti'], ['10', '10 punti']] },
  ],

  setup(ids, s) {
    const gs = {
      ids, s, r: 0, qdeck: [], adeck: [], goal: Number(s.goal) || 7,
      reader: ids[Math.floor(Math.random() * ids.length)],
      hands: Object.fromEntries(ids.map((id) => [id, []])),
      pts: Object.fromEntries(ids.map((id) => [id, 0])),
      jolly: Object.fromEntries(ids.map((id) => [id, true])),
      cambio: Object.fromEntries(ids.map((id) => [id, true])),
    };
    fill(gs);
    newRound(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || a.r !== gs.r) return;
    if (gs.phase === 'gioca' && pid !== gs.reader && !gs.played[pid]) {
      if (a.type === 'play' && gs.hands[pid].includes(a.k)) {
        gs.played[pid] = a.k;
        gs.hands[pid] = gs.hands[pid].filter((k) => k !== a.k);
      }
      if (a.type === 'write' && gs.jolly[pid] && typeof a.text === 'string') {
        const t = a.text.replace(/\s+/g, ' ').trim().slice(0, MAX_MIA);
        if (t.length >= 2) { gs.played[pid] = t; gs.jolly[pid] = false; }
      }
      if (a.type === 'redraw' && gs.cambio[pid]) {
        gs.cambio[pid] = false;
        gs.hands[pid] = [];
        fill(gs);
      }
      if (players(gs).every((id) => gs.played[id] !== undefined)) openPicks(gs);
    }
    if (gs.phase === 'scegli' && pid === gs.reader && a.type === 'pick' && Number.isInteger(a.i) && a.i >= 0 && a.i < gs.reveal.length) {
      const winner = gs.reveal[a.i];
      gs.pick = winner;
      gs.pts[winner] += 1;
      gs.phase = gs.pts[winner] >= gs.goal ? 'fine' : 'esito';
      if (gs.phase === 'fine') gs.podio = podio(gs);
    }
    if (gs.phase === 'esito' && pid === gs.reader && a.type === 'next') {
      gs.reader = gs.pick;
      fill(gs);
      newRound(gs);
    }
  },

  host(gs, a) {
    if (a.type === 'open' && gs.phase === 'gioca' && a.r === gs.r && Object.keys(gs.played).length) openPicks(gs);
    if (a.type === 'next' && gs.phase === 'esito' && a.r === gs.r) { gs.reader = gs.pick; fill(gs); newRound(gs); }
    if (a.type === 'skipq' && gs.phase === 'gioca' && a.r === gs.r && !Object.keys(gs.played).length) { gs.r -= 1; newRound(gs); }
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(gs.ids, gs.s);
      Object.keys(gs).forEach((k) => delete gs[k]);
      Object.assign(gs, fresh);
    }
  },

  stuck(gs) {
    if (gs.phase === 'scegli' || gs.phase === 'esito') return gs.reader;
    return null;
  },
  skipTurn(gs, ctx) {
    // Chi legge è uscito: legge il prossimo della lista e il giro riparte.
    const i = gs.ids.indexOf(gs.reader);
    gs.reader = gs.ids[(i + 1) % gs.ids.length];
    for (const [id, k] of Object.entries(gs.played)) if (typeof k === 'number') gs.hands[id].push(k);
    fill(gs);
    newRound(gs);
  },

  boardFlash(gs, ctx) {
    if ((gs.phase === 'esito' || gs.phase === 'fine') && gs.pick && ctx.P[gs.pick]) {
      return { k: 'p' + gs.r, text: `Punto a ${ctx.P[gs.pick].name}`, sub: aText(gs, gs.played[gs.pick]), tone: 'big' };
    }
    return null;
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const reader = pid === gs.reader;
    const v = {
      phase: gs.phase, r: gs.r, q: qText(gs), reader: gs.reader, isReader: reader,
      myTurn: reader && gs.phase === 'scegli',
      pts: gs.pts[pid], goal: gs.goal, jolly: gs.jolly[pid], cambio: gs.cambio[pid],
      played: gs.played[pid] !== undefined ? aText(gs, gs.played[pid]) : null,
      waiting: players(gs).filter((id) => gs.played[id] === undefined),
    };
    if (!reader && gs.phase === 'gioca' && gs.played[pid] === undefined) v.hand = gs.hands[pid].map((k) => ({ k, t: aText(gs, k) }));
    if (gs.phase !== 'gioca') v.answers = gs.reveal.map((id) => aText(gs, gs.played[id]));
    if (gs.phase === 'esito' || gs.phase === 'fine') {
      v.authors = gs.reveal.slice();
      v.pick = gs.pick;
    }
    return v;
  },

  board(gs, ctx) {
    const { P } = ctx;
    const R = P[gs.reader];
    const table = h('ol', { class: 'pzboard' }, [...gs.ids].filter((id) => P[id]).sort((a, b) => gs.pts[b] - gs.pts[a]).map((id) =>
      h('li', { class: 'pzboard__row' + (gs.phase === 'gioca' && gs.played[id] !== undefined ? ' is-done' : '') }, playerChip(P[id]), h('strong', { class: 'pzboard__pts' }, `${gs.pts[id]} / ${gs.goal}`))));
    const qcard = h('div', { class: 'pf-q' }, h('p', null, qText(gs)));
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage stage--perfido' },
        h('p', { class: 'kicker' }, 'Fine partita'),
        h('h1', { class: 'display' }, P[gs.pick] ? `Vince ${P[gs.pick].name}` : 'Fine'),
        h('div', { class: 'pf-pair' }, qcard, h('div', { class: 'pf-a is-win' }, h('p', null, aText(gs, gs.played[gs.pick])))),
        table,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'gioca') {
      const missing = players(gs).filter((id) => gs.played[id] === undefined && P[id]);
      return h('section', { class: 'stage stage--perfido' },
        h('p', { class: 'kicker' }, R ? `Legge ${R.name}` : ''),
        qcard,
        h('div', { class: 'pf-backs' }, Object.keys(gs.played).map(() => h('span', { class: 'pf-back', 'aria-hidden': 'true' }))),
        h('p', { class: 'lead' }, missing.length ? `Mancano: ${missing.map((id) => P[id].name).join(', ')}` : 'Tutti hanno risposto'),
        table,
        h('div', { class: 'actions' },
          Object.keys(gs.played).length ? button('Scopri le risposte adesso', () => ctx.act({ type: 'open', r: gs.r }), { kind: 'ghost' }) : button('Cambia domanda', () => ctx.act({ type: 'skipq', r: gs.r }), { kind: 'ghost' })));
    }
    const esito = gs.phase === 'esito';
    return h('section', { class: 'stage stage--perfido' },
      h('p', { class: 'kicker' }, esito ? 'Ecco chi le ha scritte' : `${R ? R.name : 'Chi legge'} sceglie la migliore`),
      qcard,
      h('ol', { class: 'pf-answers' }, gs.reveal.map((id, i) => h('li', { class: 'pf-a' + (esito && id === gs.pick ? ' is-win' : '') + (esito && id !== gs.pick ? ' is-off' : '') },
        h('p', null, aText(gs, gs.played[id])),
        esito && P[id] ? h('span', { class: 'pf-a__who' }, token(P[id], { size: 'sm' }), P[id].name) : null))),
      table,
      esito ? h('div', { class: 'actions' }, button('Prossimo giro', () => ctx.act({ type: 'next', r: gs.r }), { kind: 'primary' })) : null);
  },

  phone(v, send, ctx) {
    const { P } = ctx;
    const q = h('div', { class: 'pf-q pf-q--phone' }, h('p', null, v.q));
    if (v.phase === 'fine') {
      const me = v.pick === ctx.me;
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('h1', { class: 'display' }, me ? 'Hai vinto, perfido!' : P[v.pick] ? `Vince ${P[v.pick].name}` : 'Fine'),
        h('p', { class: 'lead' }, `Hai fatto ${v.pts} punti.`));
    }
    if (v.phase === 'gioca') {
      if (v.isReader) {
        return h('div', { class: 'phone-stage' },
          h('p', { class: 'kicker' }, 'Leggi tu: ad alta voce!'), q,
          h('div', { class: 'wait' }, h('p', { class: 'hint' }, v.waiting.length ? `Aspetti ${v.waiting.length} rispost${v.waiting.length === 1 ? 'a' : 'e'}...` : 'Ci siamo.')));
      }
      if (v.played) {
        return h('div', { class: 'phone-stage' },
          q, h('p', { class: 'kicker' }, 'Hai giocato'), h('div', { class: 'pf-a pf-a--phone is-mine' }, h('p', null, v.played)),
          h('div', { class: 'wait' }, h('p', { class: 'hint' }, 'Aspettiamo gli altri.')));
      }
      const input = h('input', { class: 'field', maxlength: '80', placeholder: 'Scrivi la tua risposta', 'aria-label': 'La tua risposta', 'data-keep': 'pf-' + v.r });
      return h('div', { class: 'phone-stage' },
        q,
        h('p', { class: 'kicker' }, 'Scegli la tua carta'),
        h('div', { class: 'pf-hand' }, (v.hand || []).map((c) => h('button', { type: 'button', class: 'pf-a pf-a--btn', onClick: () => send({ type: 'play', k: c.k, r: v.r }) }, h('span', null, c.t)))),
        v.jolly ? (() => { const d = h('details', { class: 'opts pf-jolly', open: jollyOpen ? true : null }, h('summary', { class: 'opts__sum' }, h('span', { class: 'opts__t' }, 'Scrivila tu'), h('span', { class: 'opts__now' }, 'una volta a partita')),
          h('form', { class: 'cv__form pf-jolly__form', onSubmit: (e) => { e.preventDefault(); if (input.value.trim().length >= 2) send({ type: 'write', text: input.value, r: v.r }); } }, input, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Gioca'))); d.addEventListener('toggle', () => { jollyOpen = d.open; }); return d; })() : null,
        v.cambio ? button('Cambia tutte le carte (una volta)', () => send({ type: 'redraw', r: v.r }), { kind: 'ghost' }) : null);
    }
    if (v.phase === 'scegli') {
      if (v.isReader) {
        return h('div', { class: 'phone-stage' },
          q, h('p', { class: 'kicker' }, 'Tocca la migliore'),
          h('div', { class: 'pf-hand' }, v.answers.map((t, i) => h('button', { type: 'button', class: 'pf-a pf-a--btn', onClick: () => send({ type: 'pick', i, r: v.r }) }, h('span', null, t)))));
      }
      return h('div', { class: 'phone-stage' },
        q, h('p', { class: 'kicker' }, `${P[v.reader] ? P[v.reader].name : 'Chi legge'} sta scegliendo...`),
        h('div', { class: 'pf-list' }, v.answers.map((t) => h('div', { class: 'pf-a pf-a--phone' + (t === v.played ? ' is-mine' : '') }, h('p', null, t)))));
    }
    const won = v.pick === ctx.me;
    return h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, won ? 'Punto tuo!' : P[v.pick] ? `Punto a ${P[v.pick].name}` : ''),
      h('p', { class: 'lead' }, `Hai ${v.pts} punti su ${v.goal}.`),
      v.isReader ? h('div', { class: 'phone-actions' }, button('Prossimo giro', () => send({ type: 'next', r: v.r }), { kind: 'primary' })) : null);
  },
};
