import { h, button, token, playerChip, shuffle } from '../ui.js';

const LETTERS = ['A', 'B', 'C'];

function startTurns(gs) {
  gs.ids = gs.ids.filter((id) => gs.sets[id]);
  gs.queue = shuffle(gs.ids);
  gs.qi = 0;
  openTurn(gs);
}

function openTurn(gs) {
  gs.author = gs.queue[gs.qi];
  const set = gs.sets[gs.author];
  gs.shown = shuffle([0, 1, 2]).map((i) => ({ text: set.lines[i], lie: i === set.lie }));
  gs.votes = {};
  gs.delta = {};
  gs.phase = 'indovina';
}

function reveal(gs) {
  const lieIdx = gs.shown.findIndex((s) => s.lie);
  const add = (id, n) => { gs.delta[id] = (gs.delta[id] || 0) + n; gs.score[id] = (gs.score[id] || 0) + n; };
  for (const [voter, idx] of Object.entries(gs.votes)) {
    if (idx === lieIdx) add(voter, 1);
    else add(gs.author, 1);
  }
  gs.phase = 'svela';
}

export default {
  id: 'dueverita',
  name: 'Due verità e una bugia',
  blurb: 'Tre frasi su di te, una è falsa. Quanto ti conoscono davvero?',
  min: 3,
  max: 20,
  rules: [
    'Ognuno scrive tre frasi su di sé: due vere e una bugia. Segna qual è la bugia.',
    'A turno le tre frasi di qualcuno compaiono sullo schermo, mescolate. Chi le ha scritte può raccontare, ma non svelare.',
    'Gli altri votano dal telefono qual è la bugia.',
    'Punti: +1 se trovi la bugia, +1 a chi l\'ha scritta per ogni persona che ci casca.',
  ],
  settings: [],

  setup(ids) {
    return { ids, phase: 'scrivi', sets: {}, score: Object.fromEntries(ids.map((id) => [id, 0])) };
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (a.type === 'set' && gs.phase === 'scrivi') {
      const lines = (Array.isArray(a.lines) ? a.lines.slice(0, 3) : []).map((l) => (typeof l === 'string' ? l : '').trim().slice(0, 90));
      const lie = Number(a.lie);
      if (lines.length !== 3 || lines.some((l) => !l)) return { error: 'Scrivi tutte e tre le frasi.' };
      if (![0, 1, 2].includes(lie)) return { error: 'Scegli quale delle tre è la bugia.' };
      gs.sets[pid] = { lines, lie };
      if (gs.ids.every((id) => gs.sets[id])) startTurns(gs);
    }
    if (a.type === 'vote' && gs.phase === 'indovina' && pid !== gs.author && [0, 1, 2].includes(a.idx)) {
      gs.votes[pid] = a.idx;
      if (gs.ids.filter((id) => id !== gs.author).every((id) => gs.votes[id] !== undefined)) reveal(gs);
    }
  },

  host(gs, a) {
    if (a.type === 'start' && gs.phase === 'scrivi' && Object.keys(gs.sets).length >= 2) startTurns(gs);
    if (a.type === 'reveal' && gs.phase === 'indovina' && Object.keys(gs.votes).length) reveal(gs);
    if (a.type === 'next' && gs.phase === 'svela') {
      gs.qi += 1;
      if (gs.qi >= gs.queue.length) gs.phase = 'classifica';
      else openTurn(gs);
    }
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    return {
      phase: gs.phase,
      sent: !!gs.sets[pid],
      author: gs.author || null,
      isAuthor: gs.author === pid,
      shown: gs.phase === 'indovina' || gs.phase === 'svela' ? gs.shown.map((s) => ({ text: s.text, lie: gs.phase === 'svela' ? s.lie : null })) : [],
      myVote: gs.votes ? gs.votes[pid] : undefined,
      delta: gs.delta ? gs.delta[pid] || 0 : 0,
      total: gs.score[pid] || 0,
      fx: gs.phase === 'svela' && gs.votes && Number.isInteger(gs.votes[pid])
        ? (() => { const hit = !!(gs.shown[gs.votes[pid]] || {}).lie; return { k: 'v' + gs.author, kind: hit ? 'ok' : 'ko', msg: hit ? 'Hai scovato la bugia' : 'Non era la bugia' }; })()
        : null,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    if (gs.phase === 'scrivi') {
      const n = Object.keys(gs.sets).length;
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Due verità e una bugia'),
        h('p', { class: 'lead' }, 'Ognuno scrive le sue tre frasi dal telefono. Le bugie migliori sono quelle piccole.'),
        h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: gs.sets[id] ? '✓' : null }))),
        h('div', { class: 'actions' }, button(`Si comincia (${n}/${gs.ids.length})`, () => ctx.act({ type: 'start' }), { kind: 'ghost', disabled: n < 2 })));
    }
    if (gs.phase === 'classifica') {
      const ranking = [...gs.ids].sort((a, b) => (gs.score[b] || 0) - (gs.score[a] || 0));
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, 'Il miglior bugiardo e il miglior detective'),
        h('div', { class: 'spot' }, token(P[ranking[0]], { size: 'xl' })),
        h('h1', { class: 'display' }, P[ranking[0]].name),
        h('ol', { class: 'order' }, ranking.map((id) => h('li', null, playerChip(P[id], { after: String(gs.score[id] || 0) })))),
        h('div', { class: 'actions' }, button('Torna alla sala', () => ctx.toLobby(), { kind: 'primary' })));
    }
    const a = P[gs.author];
    const reveal = gs.phase === 'svela';
    const others = gs.ids.filter((id) => id !== gs.author);
    return h('section', { class: 'stage' },
      h('div', { class: 'who' }, token(a, { size: 'lg' }), h('div', null, h('p', { class: 'kicker' }, `Turno ${gs.qi + 1} di ${gs.queue.length}`), h('h1', { class: 'display' }, `Le frasi di ${a.name}`))),
      h('ol', { class: 'claims' }, gs.shown.map((s, i) => {
        const voters = Object.entries(gs.votes).filter(([, v]) => v === i).map(([k]) => k);
        return h('li', { class: 'claim' + (reveal ? (s.lie ? ' is-lie' : ' is-true') : '') },
          h('span', { class: 'claim__letter', 'aria-hidden': 'true' }, LETTERS[i]),
          h('span', { class: 'claim__text' }, s.text),
          reveal ? h('span', { class: 'claim__tag' }, s.lie ? 'Bugia' : 'Vero') : null,
          reveal ? h('span', { class: 'claim__voters' }, voters.map((v) => token(P[v], { size: 'sm' }))) : null);
      })),
      reveal
        ? h('div', { class: 'actions' }, button(gs.qi + 1 >= gs.queue.length ? 'Classifica' : 'Prossimo turno', () => ctx.act({ type: 'next' }), { kind: 'primary' }))
        : h('div', { class: 'actions' },
          h('p', { class: 'note' }, `${Object.keys(gs.votes).length} su ${others.length} hanno votato.`),
          button('Svela adesso', () => ctx.act({ type: 'reveal' }), { kind: 'ghost', disabled: !Object.keys(gs.votes).length })));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'scrivi') {
      if (v.sent) return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, 'Frasi inviate'), h('p', { class: 'hint' }, 'Aspettate gli altri.'));
      const inputs = [0, 1, 2].map((i) => h('input', { class: 'field', 'data-keep': 'dv-' + i, maxlength: '90', id: 'dv-' + i, autocomplete: 'off', placeholder: ['Una cosa vera su di te', 'Un\'altra cosa vera', 'Una bugia credibile'][i] }));
      const radios = h('fieldset', { class: 'lie-pick' },
        h('legend', null, 'Qual è la bugia?'),
        [0, 1, 2].map((i) => h('label', { class: 'lie-pick__opt' },
          h('input', { type: 'radio', name: 'dv-lie', value: String(i), checked: i === 2 ? true : null }),
          h('span', null, `Frase ${LETTERS[i]}`))));
      const submit = (e) => {
        e.preventDefault();
        const picked = radios.querySelector('input:checked');
        send({ type: 'set', lines: inputs.map((x) => x.value), lie: picked ? Number(picked.value) : -1 });
      };
      return h('form', { class: 'phone-stage', onSubmit: submit },
        h('h2', { class: 'phone-title' }, 'Tre frasi su di te'),
        inputs.map((inp, i) => h('label', { class: 'labeled', for: 'dv-' + i }, h('span', null, `Frase ${LETTERS[i]}`), inp)),
        radios,
        h('button', { class: 'btn btn--primary', type: 'submit' }, 'Invia le frasi'));
    }
    if (v.phase === 'indovina') {
      if (v.isAuthor) return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, 'Tocca a te'), h('p', { class: 'hint hint--big' }, 'Le tue frasi sono sullo schermo. Racconta, depista, ma non svelare.'));
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, `Qual è la bugia di ${P[v.author].name}?`),
        h('div', { class: 'options' }, v.shown.map((s, i) => button(`${LETTERS[i]}. ${s.text}`, () => send({ type: 'vote', idx: i }), { kind: 'option', class: v.myVote === i ? 'is-picked' : '' }))),
        h('p', { class: 'hint' }, 'Puoi cambiare voto finché non votano tutti.'));
    }
    if (v.phase === 'svela') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, v.delta ? `+${v.delta} punt${v.delta === 1 ? 'o' : 'i'}` : 'Zero punti'), h('p', { class: 'hint' }, `Totale: ${v.total}`));
    }
    return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, `${v.total} punti`), h('p', { class: 'hint' }, 'Classifica sullo schermo.'));
  },
};
