import { h, button, token, playerChip, shuffle, perRivincita } from '../ui.js';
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

// Le carte con due spazi ("___ ... ___") si rispondono con due carte, nell'ordine in cui vanno lette.
export const blanks = (q) => Math.max(1, (String(q).match(/___/g) || []).length);

function newRound(gs) {
  gs.r += 1;
  drawQ(gs);
  gs.need = Math.min(2, blanks(qText(gs)));
  gs.partial = {};
  gs.played = {};
  gs.reveal = [];
  gs.pick = null;
  gs.phase = 'gioca';
}

const players = (gs) => gs.ids.filter((id) => id !== gs.reader);

// le carte di una risposta a metà tornano in mano
function giveBack(gs) {
  for (const [id, ks] of Object.entries(gs.partial || {})) gs.hands[id].push(...ks);
  gs.partial = {};
}

function openPicks(gs) {
  giveBack(gs);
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
const one = (gs, x) => (typeof x === 'string' ? x : pool(gs.s.lvl, 'a')[x]);
const aText = (gs, x) => (Array.isArray(x) ? x.map((k) => one(gs, k)).join(' + ') : one(gs, x));
const parts = (gs, x) => (Array.isArray(x) ? x : [x]).map((k) => one(gs, k));

// La domanda con le risposte al posto degli spazi: è così che chi legge la legge ad alta voce.
// Torna dei pezzi di testo; quelli con a: true sono le risposte, da mettere in evidenza.
export function filled(q, ans) {
  const segs = String(q).split('___');
  if (segs.length === 1) return [{ t: q + ' ' }, { t: ans.join(' + '), a: true }];
  const out = [];
  segs.forEach((t, i) => {
    if (t) out.push({ t });
    if (i < segs.length - 1) {
      let a = ans[Math.min(i, ans.length - 1)] || '___';
      // a inizio frase la risposta prende la maiuscola
      if (!out.length || /[.!?:"«]\s*$/.test(out[out.length - 1].t)) a = a.charAt(0).toUpperCase() + a.slice(1);
      out.push({ t: a, a: true });
    }
  });
  return out;
}
const said = (segs, cls) => h(cls === 'pf-said' ? 'span' : 'p', { class: cls || null }, segs.map((x) => (x.a ? h('strong', { class: 'pf-fill' }, x.t) : x.t)));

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
    'Se la domanda ha due spazi si giocano due carte, nell\'ordine in cui vanno lette.',
    'Chi vince il giro legge il prossimo. Una volta a partita puoi scrivere una risposta tua, e una volta puoi cambiare la mano.',
  ],
  settings: [
    { key: 'lvl', label: 'Carte', def: 'spinte', adult: ['spinte'], options: [['pepate', 'Pepate, divertenti e cattivelle'], ['spinte', 'Con le spinte, 18+']] },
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
        gs.hands[pid] = gs.hands[pid].filter((k) => k !== a.k);
        if (gs.need === 2) {
          const got = [...(gs.partial[pid] || []), a.k];
          if (got.length >= 2) { gs.played[pid] = got.slice(0, 2); delete gs.partial[pid]; } else gs.partial[pid] = got;
        } else gs.played[pid] = a.k;
      }
      if (a.type === 'undo' && gs.partial[pid]) {
        gs.hands[pid].push(...gs.partial[pid]);
        delete gs.partial[pid];
      }
      if (a.type === 'write' && gs.need !== 2 && gs.jolly[pid] && typeof a.text === 'string') {
        const t = a.text.replace(/\s+/g, ' ').trim().slice(0, MAX_MIA);
        if (t.length >= 2) { gs.played[pid] = t; gs.jolly[pid] = false; }
      }
      if (a.type === 'redraw' && gs.cambio[pid]) {
        gs.cambio[pid] = false;
        delete gs.partial[pid];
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

  host(gs, a, ctx) {
    if (a.type === 'open' && gs.phase === 'gioca' && a.r === gs.r && Object.keys(gs.played).length) openPicks(gs);
    if (a.type === 'next' && gs.phase === 'esito' && a.r === gs.r) { gs.reader = gs.pick; fill(gs); newRound(gs); }
    if (a.type === 'skipq' && gs.phase === 'gioca' && a.r === gs.r && !Object.keys(gs.played).length) { gs.r -= 1; newRound(gs); }
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(perRivincita(gs, ctx, this.min), gs.s);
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
    for (const [id, k] of Object.entries(gs.played)) for (const x of (Array.isArray(k) ? k : [k])) if (typeof x === 'number') gs.hands[id].push(x);
    giveBack(gs);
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
      need: gs.need || 1, partial: (gs.partial && gs.partial[pid] || []).map((k) => one(gs, k)),
      pts: gs.pts[pid], goal: gs.goal, jolly: gs.jolly[pid] && (gs.need || 1) === 1, cambio: gs.cambio[pid],
      played: gs.played[pid] !== undefined ? aText(gs, gs.played[pid]) : null,
      playedParts: gs.played[pid] !== undefined ? parts(gs, gs.played[pid]) : null,
      waiting: players(gs).filter((id) => gs.played[id] === undefined),
    };
    if (!reader && gs.phase === 'gioca' && gs.played[pid] === undefined) v.hand = gs.hands[pid].map((k) => ({ k, t: aText(gs, k) }));
    if (gs.phase !== 'gioca') {
      v.answers = gs.reveal.map((id) => aText(gs, gs.played[id]));
      v.answerParts = gs.reveal.map((id) => parts(gs, gs.played[id]));
    }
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
        h('div', { class: 'pf-pair' }, qcard, h('div', { class: 'pf-a is-win' }, said(filled(qText(gs), parts(gs, gs.played[gs.pick]))))),
        table,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'gioca') {
      const missing = players(gs).filter((id) => gs.played[id] === undefined && P[id]);
      return h('section', { class: 'stage stage--perfido' },
        h('p', { class: 'kicker' }, R ? `Legge ${R.name}` : ''),
        qcard,
        gs.need === 2 ? h('p', { class: 'pf-due' }, 'Due carte, nell\'ordine giusto') : null,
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
        said(filled(qText(gs), parts(gs, gs.played[id]))),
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
          q, h('p', { class: 'kicker' }, 'Hai giocato'), h('div', { class: 'pf-a pf-a--phone is-mine' }, said(filled(v.q, v.playedParts || [v.played]))),
          h('div', { class: 'wait' }, h('p', { class: 'hint' }, 'Aspettiamo gli altri.')));
      }
      const input = h('input', { class: 'field', maxlength: '80', placeholder: 'Scrivi la tua risposta', 'aria-label': 'La tua risposta', 'data-keep': 'pf-' + v.r });
      return h('div', { class: 'phone-stage' },
        q,
        h('p', { class: 'kicker' }, v.need === 2 ? (v.partial.length ? 'Ora la seconda carta' : 'Scegli la prima carta (poi la seconda)') : 'Scegli la tua carta'),
        v.need === 2 && v.partial.length ? h('div', { class: 'pf-a pf-a--phone is-mine pf-partial' }, said(filled(v.q, [v.partial[0], '___'])),
          button('Rimetti in mano', () => send({ type: 'undo', r: v.r }), { kind: 'ghost' })) : null,
        h('div', { class: 'pf-hand' }, (v.hand || []).map((c) => h('button', { type: 'button', class: 'pf-a pf-a--btn', onClick: () => send({ type: 'play', k: c.k, r: v.r }) }, h('span', null, c.t)))),
        v.jolly ? (() => { const d = h('details', { class: 'opts pf-jolly', open: jollyOpen ? true : null }, h('summary', { class: 'opts__sum' }, h('span', { class: 'opts__t' }, 'Scrivila tu'), h('span', { class: 'opts__now' }, 'una volta a partita')),
          h('form', { class: 'cv__form pf-jolly__form', onSubmit: (e) => { e.preventDefault(); if (input.value.trim().length >= 2) send({ type: 'write', text: input.value, r: v.r }); } }, input, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Gioca'))); d.addEventListener('toggle', () => { jollyOpen = d.open; }); return d; })() : null,
        v.cambio ? button('Cambia tutte le carte (una volta)', () => send({ type: 'redraw', r: v.r }), { kind: 'ghost' }) : null);
    }
    if (v.phase === 'scegli') {
      if (v.isReader) {
        return h('div', { class: 'phone-stage' },
          q, h('p', { class: 'kicker' }, 'Tocca la migliore'),
          h('div', { class: 'pf-hand' }, v.answers.map((t, i) => h('button', { type: 'button', class: 'pf-a pf-a--btn', onClick: () => send({ type: 'pick', i, r: v.r }) }, said(filled(v.q, v.answerParts ? v.answerParts[i] : [t]), 'pf-said')))));
      }
      return h('div', { class: 'phone-stage' },
        q, h('p', { class: 'kicker' }, `${P[v.reader] ? P[v.reader].name : 'Chi legge'} sta scegliendo...`),
        h('div', { class: 'pf-list' }, v.answers.map((t, i) => h('div', { class: 'pf-a pf-a--phone' + (t === v.played ? ' is-mine' : '') }, said(filled(v.q, v.answerParts ? v.answerParts[i] : [t]))))));
    }
    const won = v.pick === ctx.me;
    return h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, won ? 'Punto tuo!' : P[v.pick] ? `Punto a ${P[v.pick].name}` : ''),
      h('p', { class: 'lead' }, `Hai ${v.pts} punti su ${v.goal}.`),
      v.isReader ? h('div', { class: 'phone-actions' }, button('Prossimo giro', () => send({ type: 'next', r: v.r }), { kind: 'primary' })) : null);
  },
};
