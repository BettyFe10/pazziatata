import { h, button, token, playerChip, shuffle, waitFor, perRivincita } from '../ui.js';

// Cose da dire prima di passare la patata: una risposta a testa, senza ripetere quelle già dette.
export const DI = [
  'un frutto', 'una verdura', 'un animale', 'un colore', 'una città italiana', 'una nazione', 'un nome di donna', 'un nome di uomo',
  'un mestiere', 'uno sport', 'una marca di macchine', 'un piatto napoletano', 'un dolce di Natale', 'una cosa che si trova in cucina',
  'una cosa che si trova in bagno', 'un oggetto da scuola', 'un capo di vestiario', 'uno strumento musicale', 'una parte del corpo',
  'un mezzo di trasporto', 'un film', 'un cartone animato', 'un cantante italiano', 'un personaggio delle favole', 'un gioco da tavolo',
  'un tipo di pasta', 'un formaggio', 'una bevanda', 'un fiore', 'un albero', 'un pesce', 'un uccello', 'un insetto', 'una regione italiana',
  'un fiume', 'un mare', 'una capitale europea', 'un regalo di Natale', 'una cosa rossa', 'una cosa che punge', 'una cosa che vola',
  'una cosa che si mette in valigia', 'un modo di dire', 'un santo', 'una squadra di calcio', 'un supereroe', 'un ingrediente della pizza',
  'una cosa che fa rumore', 'una cosa fredda', 'una cosa che si trova al mare', 'una parola che inizia con la P', 'una parola che finisce in -one',
  'un verbo', 'una cosa morbida', 'un mobile di casa', 'un attrezzo da lavoro', 'una cosa che si regala alla nonna', 'un segno zodiacale',
  'un mese o un giorno della settimana', 'una cosa che si trova in macchina',
];

function newRound(gs, starter) {
  gs.holder = starter && gs.ids.includes(starter) ? starter : gs.order[gs.round % gs.order.length];
  gs.prev = null;
  gs.passes = 0;
  gs.di = gs.deck.length ? gs.deck.pop() : (gs.deck = shuffle(DI.map((x, i) => i)), gs.deck.pop());
  gs.phase = 'pronti';
  gs.startAt = null;
  gs.boomAt = null;
}

export default {
  id: 'patata',
  name: 'Patata bollente',
  blurb: 'Rispondi e passala, prima che scoppi in mano a te.',
  min: 3,
  max: 20,
  rules: [
    'La patata compare sul telefono di qualcuno, insieme a una richiesta: per esempio "un frutto".',
    'Chi ce l\'ha dice ad alta voce una risposta che nessuno ha ancora detto, poi tocca il nome di chi la riceve.',
    'Nessuno sa quando scoppia: a volte dopo pochi secondi, a volte dopo quasi un minuto. Più scotta, più il telefono diventa rosso. Gli altri giudicano se la risposta vale.',
    'Chi ha in mano la patata quando scoppia si brucia. Vince chi si è bruciato meno volte.',
  ],
  settings: [
    { key: 'rounds', label: 'Scoppi', def: '6', options: [['4', '4'], ['6', '6'], ['10', '10']] },
    { key: 'speed', label: 'Durata della patata', def: 'media', options: [['corta', 'Corta: 10-30 secondi'], ['media', 'Media: 20-50 secondi'], ['lunga', 'Lunga: 30-80 secondi']] },
  ],

  setup(ids, s) {
    const gs = { ids, s, order: shuffle(ids), round: 0, rounds: Number(s.rounds) || 6, deck: shuffle(DI.map((x, i) => i)), burnt: Object.fromEntries(ids.map((id) => [id, 0])), last: null };
    newRound(gs);
    return gs;
  },

  action(gs, pid, a, ctx) {
    if (!gs.ids.includes(pid) || a.r !== gs.round) return;
    if (a.type === 'go' && gs.phase === 'pronti' && pid === gs.holder) {
      const [lo, hi] = { corta: [10, 30], media: [20, 50], lunga: [30, 80] }[gs.s.speed] || [20, 50];
      gs.startAt = Date.now();
      gs.boomAt = gs.startAt + (lo + Math.random() * (hi - lo)) * 1000;
      gs.phase = 'gioco';
      gs.heat = 0;
    }
    if (a.type === 'pass' && gs.phase === 'gioco' && pid === gs.holder && a.n === gs.passes) {
      const alive = ctx && (ctx.onlineIds || ctx.activeIds) ? (ctx.onlineIds || ctx.activeIds)() : gs.ids;
      if (!gs.ids.includes(a.to) || a.to === pid || !alive.includes(a.to)) return;
      gs.prev = pid;
      gs.holder = a.to;
      gs.passes += 1;
    }
  },

  tick(gs, now) {
    if (gs.phase === 'gioco' && gs.boomAt && now < gs.boomAt) {
      const f = (now - gs.startAt) / Math.max(1, gs.boomAt - gs.startAt);
      const b = f > 0.66 ? 2 : f > 0.33 ? 1 : 0;
      if (b !== gs.heat) { gs.heat = b; return true; }
    }
    if (gs.phase === 'gioco' && gs.boomAt && now >= gs.boomAt) {
      gs.burnt[gs.holder] = (gs.burnt[gs.holder] || 0) + 1;
      gs.last = { who: gs.holder, passes: gs.passes, di: gs.di };
      gs.phase = 'boom';
      return true;
    }
    return false;
  },

  host(gs, a, ctx) {
    if (a.type === 'next' && gs.phase === 'boom' && a.r === gs.round) {
      gs.round += 1;
      if (gs.round >= gs.rounds) { gs.phase = 'fine'; return; }
      newRound(gs, gs.last.who); // riparte da chi si è bruciato
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  stuck(gs) { return gs.phase === 'pronti' || gs.phase === 'gioco' ? gs.holder : null; },
  skipTurn(gs, ctx) {
    const on = (ctx.onlineIds || ctx.activeIds)().filter((id) => id !== gs.holder && gs.ids.includes(id));
    if (on.length) { gs.holder = on[Math.floor(Math.random() * on.length)]; gs.passes += 1; }
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    return {
      phase: gs.phase, round: gs.round, rounds: gs.rounds,
      mine: gs.holder === pid, holder: gs.holder, prev: gs.prev, passes: gs.passes,
      di: DI[gs.di], others: gs.ids.filter((id) => id !== pid),
      // il calore è solo un'impressione: dice più o meno a che punto è, mai quanto manca
      hot: gs.phase === 'gioco' ? gs.heat || 0 : 0,
      burnt: gs.burnt[pid] || 0, last: gs.last,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const table = h('ul', { class: 'cups' }, gs.order.filter((id) => P[id]).map((id) => h('li', { class: 'cup' + (gs.holder === id && gs.phase !== 'boom' && gs.phase !== 'fine' ? ' is-turn' : '') },
      token(P[id]), h('span', { class: 'cup__name' }, P[id].name), gs.burnt[id] ? h('strong', { class: 'burn' }, `${gs.burnt[id]} bruciat${gs.burnt[id] === 1 ? 'a' : 'e'}`) : null)));
    if (gs.phase === 'fine') {
      const top = Object.entries(gs.burnt).filter(([id]) => P[id]).sort((a, b) => a[1] - b[1]);
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, `Vince ${P[top[0][0]].name}`),
        h('ol', { class: 'order' }, top.map(([id, n]) => h('li', null, playerChip(P[id], { after: n === 0 ? 'mai bruciato' : `${n} bruciatur${n === 1 ? 'a' : 'e'}` })))),
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'boom') {
      return h('section', { class: 'stage stage--center' },
        h('div', { class: 'potato potato--boom', 'aria-hidden': 'true' }),
        h('h1', { class: 'display display--huge' }, 'BUM!'),
        h('p', { class: 'lead lead--center' }, `Scoppiata in mano a ${P[gs.last.who].name}, dopo ${gs.last.passes} passaggi.`),
        table,
        h('div', { class: 'actions actions--center' }, button(gs.round + 1 >= gs.rounds ? 'Classifica' : 'Nuova patata', () => ctx.act({ type: 'next', r: gs.round }), { kind: 'primary' })));
    }
    const heat = gs.phase === 'gioco' ? gs.heat || 0 : 0;
    return h('section', { class: 'stage stage--center' },
      h('p', { class: 'kicker' }, `Patata ${gs.round + 1} di ${gs.rounds}`),
      h('div', { class: 'potato' + (heat ? ' is-hot' + heat : ''), 'aria-hidden': 'true' }),
      h('p', { class: 'di' }, 'Dite ', h('strong', null, DI[gs.di])),
      h('p', { class: 'lead lead--center' }, gs.phase === 'pronti' ? `${P[gs.holder].name} la accende dal telefono.` : `Ce l'ha ${P[gs.holder].name}.`),
      table);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, v.burnt ? `Ti sei bruciato ${v.burnt} volt${v.burnt === 1 ? 'a' : 'e'}` : 'Mai bruciato!'));
    if (v.phase === 'boom') {
      const me = v.last.who === ctx.me;
      return h('div', { class: 'phone-stage phone-stage--mid' + (me ? ' is-burnt' : '') }, h('h2', { class: 'phone-title' }, me ? 'BUM! Ti sei bruciato' : 'Salvo!'), h('p', { class: 'hint' }, `Bruciature: ${v.burnt}`));
    }
    if (!v.mine) {
      return h('div', { class: 'phone-stage phone-stage--mid' + (v.hot ? ' phone-hot is-hot' + v.hot : '') },
        waitFor(P[v.holder], `Ce l'ha ${P[v.holder].name}`, `Si dice ${v.di}. Tieniti pronto: può arrivare a te.`, h('div', { class: 'potato potato--phone potato--small' + (v.hot ? ' is-hot' + v.hot : ''), 'aria-hidden': 'true' })));
    }
    if (v.phase === 'pronti') {
      return h('div', { class: 'phone-stage' },
        h('div', { class: 'potato potato--phone', 'aria-hidden': 'true' }),
        h('h2', { class: 'phone-title' }, 'Inizi tu'),
        h('p', { class: 'hint' }, `Si dice ${v.di}. Quando premi Accendi parte il tempo, e nessuno sa quanto dura.`),
        button('Accendi la patata', () => send({ type: 'go', r: v.round }), { kind: 'primary', class: 'btn--huge' }));
    }
    return h('div', { class: 'phone-stage phone-hot' + (v.hot ? ' is-hot' + v.hot : '') },
      h('div', { class: 'potato potato--phone', 'aria-hidden': 'true' }),
      h('h2', { class: 'phone-title' }, `Di' ${v.di}!`),
      h('div', { class: 'phone-actions' }, h('p', { class: 'hint' }, 'Poi tocca a chi la passi:'),
      h('div', { class: 'passto' }, v.others.filter((id) => P[id] && !P[id].removed).map((id) => h('button', {
        type: 'button', class: 'pickp pickp--big', onClick: () => send({ type: 'pass', to: id, n: v.passes, r: v.round }),
      }, token(P[id], { size: 'sm' }), h('span', null, P[id].name))))));
  },
};
