import { h, button, token, voteList, playerChip, shuffle, tally, once } from '../ui.js';
import { DOMANDE } from '../content/chidinoi.js';

function draw(gs) {
  const pool = gs.s.lvl === 'audace' ? DOMANDE.audace
    : gs.s.lvl === 'cattiva' ? [...DOMANDE.cattiva, ...DOMANDE.audace]
    : gs.s.lvl === 'mix' ? [...DOMANDE.tranquilla, ...DOMANDE.audace, ...DOMANDE.cattiva]
    : DOMANDE.tranquilla;
  if (!gs.deck.length || gs.pool !== gs.s.lvl) { gs.deck = shuffle([...pool, ...(gs.mine || [])]); gs.pool = gs.s.lvl; }
  gs.q = gs.deck.pop();
  gs.votes = {};
  gs.phase = 'voto';
}

export default {
  id: 'chidinoi',
  name: 'Chi di noi',
  blurb: 'Chi è il più probabile che...? Si vota in segreto, si ride in pubblico.',
  min: 3,
  max: 16,
  rules: [
    'Sullo schermo compare una frase: "Chi di noi è più probabile che...".',
    'Ognuno vota in segreto dal telefono. Puoi votare anche te stesso.',
    'Si scoprono i risultati. Con i voti segreti si vede solo il conteggio, con i voti palesi anche chi ha votato chi.',
    'Chi vuole può scrivere una domanda sua dallo schermo principale.',
  ],
  settings: [
    { key: 'lvl', label: 'Domande', def: 'mix', adult: ['audace', 'cattiva', 'mix'], options: [['tranquilla', 'Tranquille, per tutti'], ['audace', 'Audaci, 18+'], ['cattiva', 'Cattive e audaci, 18+'], ['mix', 'Mescolate, 18+']] },
    { key: 'open', label: 'Voti', def: 'segreti', options: [['segreti', 'Segreti'], ['palesi', 'Palesi']] },
  ],

  setup(ids, s, ctx) {
    const mine = ctx && ctx.mine ? ctx.mine('chidinoi') : {};
    const gs = { ids, s, deck: [], pool: null, round: 1, mine: mine.domande || [] };
    draw(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (a.type === 'vote' && gs.phase === 'voto' && gs.ids.includes(a.target)) {
      gs.votes[pid] = a.target;
      if (gs.ids.every((id) => gs.votes[id])) gs.phase = 'risultato';
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'reveal' && gs.phase === 'voto' && Object.keys(gs.votes).length) gs.phase = 'risultato';
    if (a.type === 'next') { gs.ids = ctx.activeIds(); gs.round += 1; draw(gs); }
    if (a.type === 'custom') {
      const q = String(a.text || '').trim().replace(/^chi di noi( è)?( più probabile che)?\s*/i, '').slice(0, 120);
      if (!q) return;
      gs.ids = ctx.activeIds();
      gs.q = q;
      gs.votes = {};
      gs.round += 1;
      gs.phase = 'voto';
    }
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const res = gs.phase === 'risultato' ? tally(gs.votes) : null;
    return {
      phase: gs.phase, q: gs.q, round: gs.round,
      options: gs.ids,
      myVote: gs.votes[pid] || null,
      mine: res ? res.count[pid] || 0 : 0,
      top: res ? res.top : [],
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const title = h('h1', { class: 'display display--fact' }, h('span', { class: 'display__pre' }, 'Chi di noi è più probabile che '), gs.q + '?');
    if (gs.phase === 'voto') {
      const n = Object.keys(gs.votes).length;
      return h('section', { class: 'stage' }, title,
        h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: gs.votes[id] ? '✓' : null }))),
        h('div', { class: 'actions' }, button(`Mostra i risultati (${n}/${gs.ids.length})`, () => ctx.act({ type: 'reveal' }), { kind: 'ghost', disabled: !n })));
    }
    const { count, max } = tally(gs.votes);
    const rows = Object.keys(count).sort((a, b) => count[b] - count[a]);
    const open = gs.s.open === 'palesi';
    const custom = h('input', { class: 'field', 'data-keep': 'cdn-custom', maxlength: '120', placeholder: 'Scrivi una domanda vostra: ...si dimentichi le chiavi', 'aria-label': 'Domanda personalizzata' });
    const sendCustom = (e) => { e.preventDefault(); ctx.act({ type: 'custom', text: custom.value }); };
    return h('section', { class: 'stage' }, title,
      once(h('ol', { class: 'vbars' }, rows.map((id, ri) => {
        const voters = Object.entries(gs.votes).filter(([, v]) => v === id).map(([k]) => k);
        return h('li', { class: 'vbar' + (count[id] === max ? ' is-top' : ''), style: { '--i': String(rows.length - 1 - ri) } },
          playerChip(P[id]),
          h('span', { class: 'vbar__track', 'aria-hidden': 'true' }, h('span', { class: 'vbar__fill', style: { width: (count[id] / gs.ids.length * 100).toFixed(0) + '%' } })),
          h('strong', { class: 'vbar__n' }, `${count[id]} vot${count[id] === 1 ? 'o' : 'i'}`),
          open ? h('span', { class: 'vbar__voters' }, voters.map((v) => token(P[v], { size: 'sm' }))) : null);
      })), 'cdn-' + gs.round + ':' + JSON.stringify(gs.votes).length + (gs.q || ''), 'vbars--reveal'),
      h('div', { class: 'actions' }, button('Prossima domanda', () => ctx.act({ type: 'next' }), { kind: 'primary' })),
      h('form', { class: 'inline inline--custom', onSubmit: sendCustom }, custom, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Usa questa')));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'voto') {
      return h('div', { class: 'phone-stage' },
        h('div', { class: 'qcard qcard--small' }, `Chi di noi è più probabile che ${v.q}?`),
        voteList(v.options, v.myVote, (id) => send({ type: 'vote', target: id }), P),
        h('p', { class: 'hint' }, 'Puoi votare anche te. Puoi cambiare idea finché non votano tutti.'));
    }
    const isTop = v.top.includes(ctx.me);
    return h('div', { class: 'phone-stage' },
      h('h2', { class: 'phone-title' }, isTop ? 'Sei tu, a quanto pare' : v.mine ? `Hai preso ${v.mine} vot${v.mine === 1 ? 'o' : 'i'}` : 'Nessun voto per te'),
      h('p', { class: 'hint' }, 'I risultati sono sullo schermo.'));
  },
};
