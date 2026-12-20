import { h, button, playerChip, token, shuffle, norm } from '../ui.js';
import { FATTI } from '../content/fatti.js';

function isTrue(fact, text) {
  const t = norm(text);
  return [fact.a, ...fact.alt].some((x) => norm(x) === t);
}

function startRound(gs) {
  gs.phase = 'scrivi';
  gs.lies = {};
  gs.votes = {};
  gs.options = [];
  gs.delta = {};
}

function buildOptions(gs) {
  const fact = FATTI[gs.facts[gs.round]];
  const groups = new Map();
  for (const [pid, text] of Object.entries(gs.lies)) {
    const k = norm(text);
    if (!groups.has(k)) groups.set(k, { text, authors: [] });
    groups.get(k).authors.push(pid);
  }
  const opts = [...groups.values()].map((g, i) => ({ id: 'L' + i, text: g.text, authors: g.authors }));
  opts.push({ id: 'T', text: fact.a, authors: [], truth: true });
  gs.options = shuffle(opts);
  gs.phase = 'vota';
}

function score(gs) {
  gs.delta = {};
  const add = (id, n) => { gs.delta[id] = (gs.delta[id] || 0) + n; gs.score[id] = (gs.score[id] || 0) + n; };
  for (const [voter, optId] of Object.entries(gs.votes)) {
    const o = gs.options.find((x) => x.id === optId);
    if (!o) continue;
    if (o.truth) add(voter, 2);
    else o.authors.filter((a) => a !== voter).forEach((a) => add(a, 1));
  }
  gs.phase = 'risultato';
}

export default {
  id: 'bugiardi',
  name: 'Bugiardi',
  blurb: 'Un fatto vero e assurdo. Inventate risposte false più credibili di quella vera.',
  min: 3,
  max: 12,
  rules: [
    'Sullo schermo c\'è un fatto vero con un buco. Ognuno scrive in segreto una risposta falsa ma credibile.',
    'Poi tutte le risposte, più quella vera, finiscono in una lista. Votate quella che pensate sia vera.',
    'Punti: +2 se trovi la verità, +1 per ogni persona che ci casca con la tua bugia.',
  ],
  settings: [
    { key: 'rounds', label: 'Round', def: '5', options: [['3', '3'], ['5', '5'], ['8', '8']] },
  ],

  setup(ids, s) {
    const gs = {
      ids,
      facts: shuffle(FATTI.map((f, i) => i)).slice(0, Number(s.rounds) || 5),
      round: 0,
      score: Object.fromEntries(ids.map((id) => [id, 0])),
    };
    startRound(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return { error: null };
    const fact = FATTI[gs.facts[gs.round]];
    if (a.type === 'lie' && gs.phase === 'scrivi') {
      const t = String(a.text || '').trim().slice(0, 40);
      if (!t) return;
      if (isTrue(fact, t)) return { error: 'Questa è la risposta vera. Scrivine una falsa.' };
      gs.lies[pid] = t;
      if (gs.ids.every((id) => gs.lies[id])) buildOptions(gs);
    }
    if (a.type === 'vote' && gs.phase === 'vota') {
      const o = gs.options.find((x) => x.id === a.opt);
      if (!o || o.authors.includes(pid)) return;
      gs.votes[pid] = a.opt;
      if (gs.ids.every((id) => gs.votes[id])) score(gs);
    }
  },

  host(gs, a) {
    if (a.type === 'force-options' && gs.phase === 'scrivi' && Object.keys(gs.lies).length >= 2) {
      gs.ids = gs.ids.filter((id) => gs.lies[id]);
      buildOptions(gs);
    }
    if (a.type === 'force-score' && gs.phase === 'vota' && Object.keys(gs.votes).length) score(gs);
    if (a.type === 'next' && gs.phase === 'risultato') {
      if (gs.round + 1 >= gs.facts.length) gs.phase = 'classifica';
      else { gs.round += 1; startRound(gs); }
    }
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const fact = FATTI[gs.facts[gs.round]];
    return {
      phase: gs.phase,
      round: gs.round + 1,
      rounds: gs.facts.length,
      q: fact.q,
      myLie: gs.lies[pid] || null,
      options: gs.phase === 'vota' ? gs.options.filter((o) => !o.authors.includes(pid)).map((o) => ({ id: o.id, text: o.text })) : [],
      myVote: gs.votes[pid] || null,
      truth: gs.phase === 'risultato' ? fact.a : null,
      fx: gs.phase === 'risultato' && gs.votes[pid]
        ? (() => { const o = gs.options.find((x) => x.id === gs.votes[pid]); const hit = !!(o && o.truth); return { k: 'r' + gs.round, kind: hit ? 'ok' : 'ko', msg: hit ? 'Hai trovato la verità' : 'Ci sei cascato' }; })()
        : null,
      delta: gs.delta[pid] || 0,
      total: gs.score[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const fact = FATTI[gs.facts[gs.round]];
    const q = (txt) => h('h1', { class: 'display display--fact' }, ...txt.split('___').flatMap((part, i, arr) => i < arr.length - 1 ? [part, h('span', { class: 'blank' }, ' ')] : [part]));
    const counter = h('p', { class: 'kicker' }, `Round ${gs.round + 1} di ${gs.facts.length}`);
    if (gs.phase === 'scrivi') {
      const n = Object.keys(gs.lies).length;
      return h('section', { class: 'stage' }, counter, q(fact.q),
        h('p', { class: 'lead' }, 'Scrivete una risposta falsa ma credibile.'),
        h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: gs.lies[id] ? '✓' : null }))),
        h('div', { class: 'actions' }, button(`Vai al voto (${n}/${gs.ids.length})`, () => ctx.act({ type: 'force-options' }), { kind: 'ghost', disabled: n < 2 })),
      );
    }
    if (gs.phase === 'vota') {
      return h('section', { class: 'stage' }, counter, q(fact.q),
        h('ul', { class: 'lies' }, gs.options.map((o) => h('li', { class: 'lie' }, o.text))),
        h('div', { class: 'actions' },
          h('p', { class: 'note' }, `${Object.keys(gs.votes).length} su ${gs.ids.length} hanno votato.`),
          button('Chiudi il voto adesso', () => ctx.act({ type: 'force-score' }), { kind: 'ghost', disabled: !Object.keys(gs.votes).length })),
      );
    }
    if (gs.phase === 'risultato') {
      const votersOf = (oid) => Object.entries(gs.votes).filter(([, v]) => v === oid).map(([k]) => k);
      return h('section', { class: 'stage' }, counter, q(fact.q),
        h('ul', { class: 'lies lies--reveal' }, gs.options.map((o) => h('li', { class: 'lie' + (o.truth ? ' is-truth' : '') },
          h('strong', { class: 'lie__text' }, o.text),
          h('span', { class: 'lie__by' }, o.truth ? 'Verità' : 'Bugia di ' + o.authors.map((a) => P[a].name).join(' e ')),
          h('span', { class: 'lie__voters' }, votersOf(o.id).map((v) => token(P[v], { size: 'sm' })))))),
        h('div', { class: 'actions' }, button(gs.round + 1 >= gs.facts.length ? 'Classifica finale' : 'Prossimo fatto', () => ctx.act({ type: 'next' }), { kind: 'primary' })),
      );
    }
    const ranking = [...gs.ids].sort((a, b) => (gs.score[b] || 0) - (gs.score[a] || 0));
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, 'Il più bugiardo di tutti'),
      h('div', { class: 'spot' }, token(P[ranking[0]], { size: 'xl' })),
      h('h1', { class: 'display' }, P[ranking[0]].name),
      h('ol', { class: 'order' }, ranking.map((id) => h('li', null, playerChip(P[id], { after: String(gs.score[id] || 0) })))),
      h('div', { class: 'actions' }, button('Torna alla sala', () => ctx.toLobby(), { kind: 'primary' })),
    );
  },

  phone(v, send, ctx) {
    if (v.phase === 'scrivi') {
      if (v.myLie) {
        return h('div', { class: 'phone-stage' }, h('p', { class: 'kicker' }, 'La tua bugia'), h('h2', { class: 'phone-title' }, v.myLie), h('p', { class: 'hint' }, 'Aspettate gli altri.'));
      }
      const input = h('input', { class: 'field', 'data-keep': 'bg-lie', maxlength: '40', placeholder: 'Una risposta falsa credibile', autocomplete: 'off', enterkeyhint: 'send' });
      const submit = () => { if (input.value.trim()) send({ type: 'lie', text: input.value }); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'kicker' }, `Round ${v.round} di ${v.rounds}`),
        h('div', { class: 'qcard qcard--small' }, v.q.replace('___', '…')),
        input,
        button('Invia la bugia', submit, { kind: 'primary' }),
      );
    }
    if (v.phase === 'vota') {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, 'Qual è quella vera?'),
        h('div', { class: 'options' }, v.options.map((o) => button(o.text, () => send({ type: 'vote', opt: o.id }), { kind: 'option', class: v.myVote === o.id ? 'is-picked' : '' }))),
        h('p', { class: 'hint' }, 'La tua bugia non c\'è: non puoi votarti da solo.'),
      );
    }
    if (v.phase === 'risultato') {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.delta ? `+${v.delta} punt${v.delta === 1 ? 'o' : 'i'}` : 'Zero punti'),
        h('p', { class: 'hint' }, `La verità: ${v.truth}. Totale: ${v.total}.`));
    }
    return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, `${v.total} punti`), h('p', { class: 'hint' }, 'Classifica sullo schermo.'));
  },
};
