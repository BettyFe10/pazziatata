import { h, button, token, playerChip, shuffle, waitFor, perRivincita } from '../../ui.js';
import { SCALE } from '../../content/scale.js';
import { dialSVG } from './squadre.js';

const points = (target, dial) => {
  const d = Math.abs(target - dial);
  return d <= 4 ? 4 : d <= 11 ? 3 : d <= 18 ? 2 : 0;
};

function ends(spec) {
  const [l, r] = SCALE[spec];
  return h('div', { class: 'ends' }, h('span', { class: 'ends__l' }, l), h('span', { class: 'ends__r' }, r));
}

function newRound(gs) {
  gs.spec = gs.deck[gs.round];
  gs.target = 6 + Math.round(Math.random() * 88);
  gs.dial = 50;
  gs.clue = '';
  gs.got = null;
  gs.psychic = gs.order[gs.round % gs.order.length];
  gs.phase = 'indizio';
}

const recordKey = (gs) => `sgx-record-telepatia-${gs.rounds}`;

export default {
  id: 'telepatia',
  name: 'Telepatia',
  blurb: 'Onda in coppia: indizio, lancetta e un record da battere insieme.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'A turno uno di voi vede sul telefono dove sta il bersaglio tra due estremi, come "freddo" e "caldo", e dà un indizio.',
    'Gli altri muovono la lancetta dal telefono e confermano.',
    'Centro pieno 4 punti, vicino 3, abbastanza vicino 2. Si gioca insieme contro il vostro record.',
  ],
  settings: [
    { key: 'rounds', label: 'Round', def: '8', options: [['6', '6'], ['8', '8'], ['12', '12']] },
  ],

  setup(ids, s) {
    const rounds = Number(s.rounds) || 8;
    const gs = { ids, rounds, order: shuffle(ids), deck: shuffle(SCALE.map((x, i) => i)).slice(0, rounds), round: 0, total: 0, history: [] };
    newRound(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || a.round !== gs.round) return;
    if (a.type === 'clue' && gs.phase === 'indizio' && pid === gs.psychic) {
      gs.clue = String(a.text || '').trim().slice(0, 60);
      gs.phase = 'gira';
    }
    if (a.type === 'dial' && gs.phase === 'gira' && pid !== gs.psychic) {
      const v = Number(a.v);
      if (Number.isFinite(v)) gs.dial = Math.max(0, Math.min(100, v));
    }
    if (a.type === 'lock' && gs.phase === 'gira' && pid !== gs.psychic) {
      gs.got = points(gs.target, gs.dial);
      gs.total += gs.got;
      gs.history.push({ spec: gs.spec, clue: gs.clue, got: gs.got });
      gs.phase = 'rivela';
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'skip' && gs.phase === 'indizio' && a.round === gs.round) {
      // estremi nuovi, scelti tra quelli non ancora usati
      const used = new Set(gs.deck);
      const free = SCALE.map((x, i) => i).filter((i) => !used.has(i));
      if (free.length) { gs.deck[gs.round] = free[Math.floor(Math.random() * free.length)]; newRound(gs); }
    }
    if (a.type === 'next' && gs.phase === 'rivela' && a.round === gs.round) {
      if (gs.round + 1 >= gs.rounds) {
        gs.phase = 'fine';
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem(recordKey(gs)) || 'null'); } catch (e) { prev = null; }
        gs.record = prev;
        gs.newRecord = prev === null || gs.total > prev;
        try { if (gs.newRecord) localStorage.setItem(recordKey(gs), JSON.stringify(gs.total)); } catch (e) { /* */ }
        return;
      }
      gs.round += 1;
      newRound(gs);
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), { rounds: String(gs.rounds) }));
  },

  stuck(gs) { return gs.phase === 'indizio' ? gs.psychic : null; },
  skipTurn(gs, ctx) {
    const on = (ctx.onlineIds || ctx.activeIds)().filter((id) => id !== gs.psychic && gs.ids.includes(id));
    if (on.length) gs.psychic = on[0];
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const role = pid === gs.psychic ? 'psychic' : 'guesser';
    return {
      phase: gs.phase, role, round: gs.round, rounds: gs.rounds,
      spec: gs.spec, dial: gs.dial, clue: gs.clue, psychic: gs.psychic,
      target: role === 'psychic' || gs.phase === 'rivela' ? gs.target : null,
      got: gs.got, total: gs.total, max: gs.rounds * 4, newRecord: gs.newRecord, record: gs.record,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const head = h('p', { class: 'kicker' }, `Round ${gs.round + 1} di ${gs.rounds}. Punti: ${gs.total} su ${gs.rounds * 4}`);
    if (gs.phase === 'fine') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, gs.newRecord ? (gs.record === null ? 'Primo record' : `Nuovo record! Prima era ${gs.record}`) : `Record da battere: ${gs.record}`),
        h('h1', { class: 'display display--huge' }, `${gs.total} punti`),
        h('p', { class: 'lead' }, `Su ${gs.rounds * 4} possibili.`),
        h('ol', { class: 'order' }, gs.history.map((x) => h('li', null, h('span', null, `${SCALE[x.spec][0]} / ${SCALE[x.spec][1]}${x.clue ? `: «${x.clue}»` : ''}, ${x.got} punti`)))),
        h('div', { class: 'actions' }, button('Rigioca', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    const psy = P[gs.psychic];
    const lead = gs.phase === 'indizio' ? `${psy.name} sta cercando l'indizio.` : gs.phase === 'gira' ? `Muovete la lancetta dai telefoni. ${psy.name} non può aiutare.` : `+${gs.got} punti.`;
    return h('section', { class: 'stage stage--onda' }, head,
      h('div', { class: 'duo' }, playerChip(psy, { after: 'dà l\'indizio' })),
      h('div', { class: 'dialbox' },
        gs.clue && gs.phase !== 'indizio' ? h('p', { class: 'clue' }, `“${gs.clue}”`) : null,
        dialSVG({ dial: gs.dial, target: gs.target, showTarget: gs.phase === 'rivela' }),
        ends(gs.spec)),
      h('p', { class: 'lead' }, lead),
      h('div', { class: 'actions' },
        gs.phase === 'indizio' ? button('Cambia estremi', () => ctx.act({ type: 'skip', round: gs.round }), { kind: 'ghost' }) : null,
        gs.phase === 'rivela' ? button(gs.round + 1 >= gs.rounds ? 'Risultato finale' : 'Prossimo round', () => ctx.act({ type: 'next', round: gs.round }), { kind: 'primary' }) : null));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, `${v.total} punti`), h('p', { class: 'hint' }, v.newRecord ? 'Nuovo record!' : 'Il risultato è sullo schermo.'));
    if (v.role === 'psychic') {
      if (v.phase === 'indizio') {
        const input = h('input', { class: 'field', 'data-keep': 'tel-clue-' + v.round, maxlength: '60', placeholder: 'Il tuo indizio', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Il tuo indizio' });
        const go = (e) => { e.preventDefault(); send({ type: 'clue', text: input.value, round: v.round }); };
        return h('form', { class: 'phone-stage', onSubmit: go },
          h('h2', { class: 'phone-title' }, 'Tu dai l\'indizio'),
          dialSVG({ dial: v.target, target: v.target, showTarget: true, small: true }), ends(v.spec),
          h('p', { class: 'hint' }, 'Trova una parola o un nome che stia lì. Scrivilo, oppure dillo a voce e premi Fatto.'),
          input, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Fatto'));
      }
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.phase === 'rivela' ? `+${v.got} punti` : 'Zitto e muto'),
        dialSVG({ dial: v.dial, target: v.target, showTarget: true, small: true }), ends(v.spec));
    }
    if (v.phase === 'indizio') return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(P[v.psychic], `Indizio in arrivo`, `${P[v.psychic].name} sta pensando a una parola tra ${SCALE[v.spec][0]} e ${SCALE[v.spec][1]}.`));
    if (v.phase === 'rivela') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, `+${v.got} punti`), dialSVG({ dial: v.dial, target: v.target, showTarget: true, small: true }), ends(v.spec));
    }
    const range = h('input', { class: 'range', type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(v.dial)), 'aria-label': 'Posizione della lancetta', 'data-onda': 'range' });
    let last = 0;
    let timer = null;
    const push = () => { last = Date.now(); send({ type: 'dial', v: Number(range.value), round: v.round }); };
    range.addEventListener('input', () => {
      range.dataset.dragging = '1';
      clearTimeout(timer);
      if (Date.now() - last > 60) push(); else timer = setTimeout(push, 60);
    });
    range.addEventListener('change', () => { push(); delete range.dataset.dragging; });
    return h('div', { class: 'phone-stage' },
      h('p', { class: 'kicker' }, 'Sposta la lancetta dove pensi che stia l\'indizio'),
      v.clue ? h('div', { class: 'qcard qcard--small' }, `“${v.clue}”`) : h('p', { class: 'hint' }, 'Indizio detto a voce.'),
      dialSVG({ dial: v.dial, small: true }), ends(v.spec),
      h('div', { class: 'phone-actions' }, range, button('Confermo qui', () => send({ type: 'lock', round: v.round }), { kind: 'primary' })));
  },

  // come in Onda: mentre la lancetta si muove non si ridisegna tutto
  patchPhone(root, v, prev) {
    if (!prev || prev.phase !== v.phase || prev.round !== v.round || prev.role !== v.role || v.phase !== 'gira') return false;
    const old = root.querySelector('svg.dial');
    if (old) old.replaceWith(dialSVG({ dial: v.dial, target: v.target, showTarget: v.role === 'psychic', small: true }));
    const range = root.querySelector('[data-onda="range"]');
    if (range && !range.dataset.dragging) range.value = String(Math.round(v.dial));
    return true;
  },
};
