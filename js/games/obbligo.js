import { h, button, token, shuffle, waitFor } from '../ui.js';
import { CARTE } from '../content/obbligo.js';

function deckFor(lvl, kind) {
  if (lvl === 'mix') return [...CARTE.tranquillo[kind], ...CARTE.audace[kind]];
  return CARTE[lvl === 'audace' ? 'audace' : 'tranquillo'][kind];
}

function draw(gs, kind) {
  if (!gs.decks[kind] || !gs.decks[kind].length) gs.decks[kind] = shuffle([...deckFor(gs.s.lvl, kind), ...((gs.mine && gs.mine[kind]) || [])]);
  gs.text = gs.decks[kind].pop();
}

function nextTurn(gs) {
  gs.turn = gs.order[gs.i % gs.order.length];
  gs.kind = null;
  gs.text = null;
  gs.swapped = false;
  gs.phase = 'scelta';
}

export default {
  id: 'obbligo',
  name: 'Obbligo o verità',
  blurb: 'Il classico, con le carte che arrivano sul telefono di chi tocca.',
  min: 2,
  duo: true,
  max: 16,
  rules: [
    'A turno, chi tocca sceglie dal telefono: obbligo o verità.',
    'La carta compare sullo schermo per tutti. Si può cambiare carta una sola volta per turno.',
    'Il gruppo decide se è fatto bene. Fatto: +1. Ti rifiuti: -1, e lo sanno tutti.',
    'Se un obbligo coinvolge un altro giocatore e lui dice no, non è un rifiuto: cambi carta e basta.',
  ],
  settings: [
    { key: 'lvl', label: 'Carte', def: 'tranquillo', adult: ['audace', 'mix'], options: [['tranquillo', 'Tranquille, per tutti'], ['audace', 'Audaci, 18+'], ['mix', 'Mescolate, 18+']] },
  ],

  setup(ids, s, ctx) {
    const mine = ctx && ctx.mine ? ctx.mine('obbligo') : {};
    const gs = { ids, s, order: shuffle(ids), i: 0, decks: {}, mine: { verita: mine.verita || [], obbligo: mine.obbligo || [] }, score: Object.fromEntries(ids.map((id) => [id, 0])) };
    nextTurn(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (pid !== gs.turn) return;
    if (a.type === 'pick' && gs.phase === 'scelta' && (a.kind === 'verita' || a.kind === 'obbligo')) {
      gs.kind = a.kind;
      draw(gs, a.kind);
      gs.phase = 'carta';
    }
    if (a.type === 'swap' && gs.phase === 'carta' && !gs.swapped) { draw(gs, gs.kind); gs.swapped = true; }
  },

  host(gs, a, ctx) {
    const add = (n) => { gs.score[gs.turn] = (gs.score[gs.turn] || 0) + n; };
    if (a.type === 'nope' && gs.phase === 'carta' && gs.kind === 'obbligo' && a.text === gs.text) { draw(gs, 'obbligo'); return; }
    if ((a.type === 'done' || a.type === 'refuse') && gs.phase === 'carta') {
      add(a.type === 'done' ? 1 : -1);
      gs.last = { who: gs.turn, ok: a.type === 'done' };
      gs.i += 1;
      // chi è arrivato dopo entra nel giro
      for (const id of ctx.activeIds()) if (!gs.order.includes(id)) { gs.order.push(id); gs.score[id] = gs.score[id] || 0; }
      gs.order = gs.order.filter((id) => ctx.activeIds().includes(id));
      if (gs.order.length) nextTurn(gs);
    }
    if (a.type === 'skip' && gs.phase === 'scelta') { gs.i += 1; nextTurn(gs); }
  },

  stuck(gs) { return gs.turn; },
  skipTurn(gs) { gs.i += 1; nextTurn(gs); },

  view(gs, pid) {
    if (!gs.order.includes(pid)) return null;
    return { phase: gs.phase, mine: pid === gs.turn, turn: gs.turn, kind: gs.kind, text: gs.text, swapped: gs.swapped, score: gs.score[pid] || 0 };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const who = P[gs.turn];
    if (gs.phase === 'scelta') {
      return h('section', { class: 'stage' },
        gs.last ? h('p', { class: 'kicker' }, `${P[gs.last.who].name}: ${gs.last.ok ? 'fatto, +1' : 'si è rifiutato, -1'}`) : null,
        h('div', { class: 'spot' }, token(who, { size: 'xl' })),
        h('h1', { class: 'display' }, `${who.name}, obbligo o verità?`),
        h('p', { class: 'lead' }, 'Scegli dal tuo telefono.'),
        h('div', { class: 'actions' }, button('Salta il turno', () => ctx.act({ type: 'skip' }), { kind: 'ghost' })));
    }
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, `${who.name} ha scelto ${gs.kind === 'verita' ? 'verità' : 'obbligo'}`),
      h('div', { class: 'bigcard bigcard--' + gs.kind }, h('span', { class: 'bigcard__kind' }, gs.kind === 'verita' ? 'Verità' : 'Obbligo'), h('p', { class: 'bigcard__text' }, gs.text)),
      h('div', { class: 'actions' },
        button('Fatto, +1', () => ctx.act({ type: 'done' }), { kind: 'primary' }),
        button('Si rifiuta, -1', () => ctx.act({ type: 'refuse' }), { kind: 'ghost' }),
        gs.kind === 'obbligo' ? button('L\'altro ha detto no: nuova carta', () => ctx.act({ type: 'nope', text: gs.text }), { kind: 'ghost' }) : null));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'scelta') {
      if (v.mine) {
        return h('div', { class: 'phone-stage' },
          h('h2', { class: 'phone-title' }, 'Tocca a te'),
          h('div', { class: 'choice phone-actions' },
            button('Verità', () => send({ type: 'pick', kind: 'verita' }), { kind: 'option', class: 'choice__btn' }),
            button('Obbligo', () => send({ type: 'pick', kind: 'obbligo' }), { kind: 'option', class: 'choice__btn' })),
          h('p', { class: 'hint' }, `I tuoi punti: ${v.score}`));
      }
      return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(P[v.turn], `Tocca a ${P[v.turn].name}`, 'Sta scegliendo tra verità e obbligo.'), h('p', { class: 'hint wait__foot' }, `I tuoi punti: ${v.score}`));
    }
    if (v.mine) {
      return h('div', { class: 'phone-stage' },
        h('div', { class: 'bigcard bigcard--' + v.kind }, h('span', { class: 'bigcard__kind' }, v.kind === 'verita' ? 'Verità' : 'Obbligo'), h('p', { class: 'bigcard__text' }, v.text)),
        v.swapped ? h('p', { class: 'hint' }, 'Hai già cambiato carta in questo turno.') : button('Cambia carta (una volta)', () => send({ type: 'swap' }), { kind: 'ghost' }),
        h('p', { class: 'hint' }, 'Il gruppo decide dallo schermo principale se l\'hai fatto bene.'));
    }
    return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(P[v.turn], `${P[v.turn].name} ha pescato`, null, h('div', { class: 'bigcard bigcard--small bigcard--' + v.kind }, h('span', { class: 'bigcard__kind' }, v.kind === 'verita' ? 'Verità' : 'Obbligo'), h('p', { class: 'bigcard__text' }, v.text))));
  },
};
