import { h, button, voteList, playerChip, token, shuffle, pick, tally } from '../ui.js';
import { COPPIE } from '../content/domande.js';

function newRound(ids, prevScore, used = []) {
  const pool = COPPIE.map((c, i) => i).filter((i) => !used.includes(i));
  const idx = pick(pool.length ? pool : COPPIE.map((c, i) => i));
  return {
    ids,
    pair: idx,
    used: [...used, idx],
    imp: pick(ids),
    phase: 'risposte',
    answers: {}, votes: {},
    outcome: null, delta: {},
    score: prevScore || Object.fromEntries(ids.map((id) => [id, 0])),
  };
}

function resolve(gs) {
  const { top } = tally(gs.votes);
  const caught = top.length === 1 && top[0] === gs.imp;
  gs.outcome = caught ? 'scoperto' : 'salvo';
  gs.delta = {};
  const add = (id, n) => { gs.delta[id] = (gs.delta[id] || 0) + n; gs.score[id] = (gs.score[id] || 0) + n; };
  if (caught) { for (const [voter, t] of Object.entries(gs.votes)) if (t === gs.imp) add(voter, 1); }
  else add(gs.imp, 2);
  gs.phase = 'fine';
}

export default {
  id: 'doppia',
  name: 'Doppia Domanda',
  blurb: 'Uno di voi ha risposto a un\'altra domanda. E non lo sa.',
  min: 3,
  max: 16,
  rules: [
    'Ognuno risponde in segreto alla domanda sul suo telefono.',
    'Uno di voi ha ricevuto una domanda diversa, e non lo sa finché non vede quella vera sullo schermo.',
    'Le risposte compaiono tutte insieme. Discutete: chi ha risposto a un\'altra cosa? Chi è stato beccato deve bluffare.',
    'Punti: impostore salvo +2, chi vota l\'impostore +1.',
  ],
  settings: [],

  setup(ids) { return newRound(ids); },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (a.type === 'answer' && gs.phase === 'risposte') {
      const t = String(a.text || '').trim().slice(0, 40);
      if (!t) return;
      gs.answers[pid] = t;
      if (gs.ids.every((id) => gs.answers[id])) gs.phase = 'discussione';
    }
    if (a.type === 'vote' && gs.phase === 'voto' && a.target !== pid && gs.ids.includes(a.target)) {
      gs.votes[pid] = a.target;
      if (gs.ids.every((id) => gs.votes[id])) resolve(gs);
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'show' && gs.phase === 'risposte') {
      // chi non ha risposto resta fuori dal round
      gs.ids = gs.ids.filter((id) => gs.answers[id]);
      if (!gs.ids.includes(gs.imp) || gs.ids.length < 3) return;
      gs.phase = 'discussione';
    }
    if (a.type === 'start-vote') gs.phase = 'voto';
    if (a.type === 'close-vote' && Object.keys(gs.votes).length) resolve(gs);
    if (a.type === 'next') Object.assign(gs, newRound(ctx.activeIds(), gs.score, gs.used));
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const [main, odd] = COPPIE[gs.pair];
    return {
      phase: gs.phase,
      q: pid === gs.imp ? odd : main,
      main: gs.phase === 'risposte' ? null : main,
      answered: gs.answers[pid] || null,
      options: gs.ids.filter((i) => i !== pid),
      myVote: gs.votes[pid] || null,
      imp: gs.phase === 'fine' ? gs.imp : null,
      odd: gs.phase === 'fine' ? odd : null,
      outcome: gs.outcome,
      delta: gs.delta[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const [main, odd] = COPPIE[gs.pair];
    if (gs.phase === 'risposte') {
      const n = Object.keys(gs.answers).length;
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Rispondete in segreto'),
        h('p', { class: 'lead' }, 'La domanda è sul vostro telefono. Rispondete d\'istinto, in poche parole.'),
        h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: gs.answers[id] ? '✓' : null }))),
        h('div', { class: 'actions' }, button(`Mostra le risposte (${n}/${gs.ids.length})`, () => ctx.act({ type: 'show' }), { kind: 'ghost', disabled: n < 3 })),
      );
    }
    const answers = h('div', { class: 'answers' }, gs.ids.map((id) => h('div', { class: 'answer' + (gs.phase === 'fine' && id === gs.imp ? ' is-odd' : '') },
      token(P[id]), h('span', { class: 'answer__name' }, P[id].name), h('strong', { class: 'answer__text' }, gs.answers[id]))));
    if (gs.phase === 'discussione' || gs.phase === 'voto') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, 'La domanda era'),
        h('h1', { class: 'display' }, main),
        answers,
        gs.phase === 'discussione'
          ? h('div', { class: 'actions' }, button('Si vota', () => ctx.act({ type: 'start-vote' }), { kind: 'primary' }))
          : h('div', { class: 'actions' },
            h('p', { class: 'note' }, `${Object.keys(gs.votes).length} su ${gs.ids.length} hanno votato.`),
            button('Chiudi il voto adesso', () => ctx.act({ type: 'close-vote' }), { kind: 'ghost', disabled: !Object.keys(gs.votes).length })),
      );
    }
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, `${P[gs.imp].name} aveva un'altra domanda`),
      h('h1', { class: 'display' }, odd),
      h('p', { class: 'lead' }, gs.outcome === 'scoperto' ? 'Scoperto. Un punto a chi l\'ha votato.' : 'Non l\'avete beccato: due punti all\'impostore.'),
      answers,
      h('div', { class: 'actions' }, button('Nuovo round', () => ctx.act({ type: 'next' }), { kind: 'primary' })),
    );
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'risposte') {
      if (v.answered) {
        return h('div', { class: 'phone-stage' },
          h('p', { class: 'kicker' }, 'Hai risposto'),
          h('h2', { class: 'phone-title' }, v.answered),
          h('p', { class: 'hint' }, 'Aspettate gli altri.'));
      }
      const input = h('input', { class: 'field', 'data-keep': 'dd-answer', maxlength: '40', placeholder: 'La tua risposta', autocomplete: 'off', enterkeyhint: 'send' });
      const submit = () => { if (input.value.trim()) send({ type: 'answer', text: input.value }); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'kicker' }, 'Rispondi alla domanda'),
        h('div', { class: 'qcard' }, v.q),
        input,
        button('Invia', submit, { kind: 'primary' }),
      );
    }
    if (v.phase === 'discussione') {
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'kicker' }, 'La tua domanda era'),
        h('div', { class: 'qcard qcard--small' }, v.q),
        h('p', { class: 'hint' }, v.q === v.main ? 'Guardate le risposte sullo schermo. Chi stona?' : 'La domanda sullo schermo non è la tua. Sei tu l\'impostore: bluffa.'),
      );
    }
    if (v.phase === 'voto') {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, 'Chi aveva un\'altra domanda?'),
        voteList(v.options, v.myVote, (id) => send({ type: 'vote', target: id }), P),
      );
    }
    return h('div', { class: 'phone-stage' },
      h('h2', { class: 'phone-title' }, v.delta ? `+${v.delta} punt${v.delta === 1 ? 'o' : 'i'}` : 'Niente punti stavolta'),
      h('p', { class: 'hint' }, `L'impostore era ${v.imp === ctx.me ? 'tu' : P[v.imp].name}.`),
    );
  },
};
