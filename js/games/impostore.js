import { h, button, holdCard, voteList, playerChip, token, shuffle, pick, tally, voteBars } from '../ui.js';
import { PAROLE, CATEGORIE } from '../content/parole.js';
import INDIZI from '../content/indizi.js';

function newRound(ids, s, prevScore) {
  const cat = s.cat === 'tutte' ? pick(CATEGORIE) : s.cat;
  const word = pick(PAROLE[cat]);
  const n = ids.length >= 7 && s.imp === '2' ? 2 : 1;
  const imps = shuffle(ids).slice(0, n);
  const others = shuffle(PAROLE[cat].filter((w) => w !== word)).slice(0, 7);
  return {
    ids, cat, word, clue: INDIZI[cat][PAROLE[cat].indexOf(word)], imps, s, uid: Math.random().toString(36).slice(2, 8),
    order: shuffle(ids),
    guessOptions: shuffle([word, ...others]),
    phase: 'carte',
    seen: {}, votes: {},
    caught: null, guess: null, outcome: null, delta: {},
    score: prevScore || Object.fromEntries(ids.map((id) => [id, 0])),
  };
}

function resolveVote(gs) {
  const { top } = tally(gs.votes);
  if (top.length === 1 && gs.imps.includes(top[0])) {
    gs.caught = top[0];
    gs.phase = 'ultima';
  } else {
    gs.caught = top.length === 1 ? top[0] : null;
    finish(gs, gs.caught ? 'innocente' : 'pari');
  }
}

function finish(gs, outcome) {
  gs.outcome = outcome;
  gs.delta = {};
  const add = (id, n) => { gs.delta[id] = (gs.delta[id] || 0) + n; gs.score[id] = (gs.score[id] || 0) + n; };
  if (outcome === 'innocente' || outcome === 'pari') gs.imps.forEach((id) => add(id, 2));
  if (outcome === 'indovinata') add(gs.caught, 1);
  if (outcome === 'scoperto') {
    for (const [voter, target] of Object.entries(gs.votes)) if (gs.imps.includes(target) && !gs.imps.includes(voter)) add(voter, 1);
  }
  gs.phase = 'fine';
}

const OUTCOME = {
  innocente: 'Avete votato un innocente. Vince l\'impostore.',
  pari: 'Voto in parità: nessuno esce. Vince l\'impostore.',
  indovinata: 'Scoperto, ma ha indovinato la parola. Si salva.',
  scoperto: 'Scoperto e senza parola. Vincono gli altri.',
};

// la categoria la sanno tutti, impostore compreso ('si' e 'no' sono le partite iniziate con la versione vecchia)
const catNota = (gs) => gs.s.hint !== 'niente' && gs.s.hint !== 'no';

export default {
  id: 'impostore',
  name: 'Impostore',
  blurb: 'Tutti conoscono la parola segreta, tranne uno.',
  min: 3,
  max: 20,
  rules: [
    'Ognuno guarda la sua carta: c\'è la parola segreta. L\'impostore invece trova solo un piccolo indizio per far finta di saperla.',
    'A turno dite un indizio sulla parola. Abbastanza chiaro per farvi riconoscere, abbastanza vago per non regalarla all\'impostore.',
    'Si vota chi è l\'impostore. Se lo scoprite ha un\'ultima possibilità: indovinare la parola.',
    'Punti: impostore salvo +2, impostore che indovina +1, chi vota giusto +1.',
  ],
  settings: [
    { key: 'cat', label: 'Categoria', def: 'tutte', options: [['tutte', 'A sorpresa'], ...CATEGORIE.map((c) => [c, c])] },
    { key: 'imp', label: 'Impostori', def: '1', options: [['1', 'Uno'], ['2', 'Due (da 7 giocatori)']] },
    { key: 'hint', label: 'Cosa sa l\'impostore', def: 'indizio', options: [['indizio', 'Categoria e un indizio'], ['categoria', 'Solo la categoria'], ['niente', 'Niente, per i più bravi']] },
  ],

  setup(ids, s) { return newRound(ids, s); },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (a.type === 'seen' && gs.phase === 'carte') gs.seen[pid] = true;
    if (a.type === 'vote' && gs.phase === 'voto' && a.target !== pid && gs.ids.includes(a.target)) {
      gs.votes[pid] = a.target;
      if (gs.ids.every((id) => gs.votes[id])) resolveVote(gs);
    }
    if (a.type === 'guess' && gs.phase === 'ultima' && pid === gs.caught) {
      gs.guess = a.word;
      finish(gs, a.word === gs.word ? 'indovinata' : 'scoperto');
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'start-clues') gs.phase = 'indizi';
    if (a.type === 'start-vote') gs.phase = 'voto';
    if (a.type === 'close-vote' && Object.keys(gs.votes).length) resolveVote(gs);
    if (a.type === 'next') Object.assign(gs, newRound(ctx.activeIds(), gs.s, gs.score));
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const imp = gs.imps.includes(pid);
    return {
      phase: gs.phase,
      imp,
      word: imp ? null : gs.word,
      cat: !imp || catNota(gs) ? gs.cat : null,
      clue: imp && gs.s.hint === 'indizio' ? gs.clue || null : null,
      partners: imp ? gs.imps.filter((i) => i !== pid) : [],
      seen: !!gs.seen[pid],
      first: gs.order[0],
      options: gs.ids.filter((i) => i !== pid),
      myVote: gs.votes[pid] || null,
      voted: Object.keys(gs.votes).length,
      total: gs.ids.length,
      caught: gs.caught,
      iAmCaught: gs.caught === pid && gs.phase === 'ultima',
      guessOptions: gs.caught === pid ? gs.guessOptions : null,
      outcome: gs.outcome,
      reveal: gs.phase === 'fine' ? { clue: gs.s.hint === 'indizio' ? gs.clue || null : null, word: gs.word, imps: gs.imps, guess: gs.guess } : null,
      delta: gs.delta[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const tokens = (marked) => h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: marked(id) ? '✓' : null })));
    if (gs.phase === 'carte') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Guardate la vostra carta'),
        h('p', { class: 'lead' }, catNota(gs) ? `Tenete premuto sul telefono. Categoria di oggi: ${gs.cat}.` : 'Tenete premuto sul telefono. La categoria è segreta: non ditela a voce.'),
        tokens((id) => gs.seen[id]),
        h('div', { class: 'actions' }, button(`Iniziamo (${Object.keys(gs.seen).length}/${gs.ids.length} pronti)`, () => ctx.act({ type: 'start-clues' }), { kind: 'primary' })),
      );
    }
    if (gs.phase === 'indizi') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Un indizio a testa'),
        h('p', { class: 'lead' }, 'In quest\'ordine. Una parola o una frase breve, poi discutete.'),
        h('ol', { class: 'order' }, gs.order.map((id) => h('li', null, playerChip(P[id])))),
        h('div', { class: 'actions' }, button('Si vota', () => ctx.act({ type: 'start-vote' }), { kind: 'primary' })),
      );
    }
    if (gs.phase === 'voto') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Chi è l\'impostore?'),
        h('p', { class: 'lead' }, `Votate dal telefono. ${Object.keys(gs.votes).length} su ${gs.ids.length} hanno votato.`),
        tokens((id) => gs.votes[id]),
        h('div', { class: 'actions' }, button('Chiudi il voto adesso', () => ctx.act({ type: 'close-vote' }), { kind: 'ghost', disabled: !Object.keys(gs.votes).length })),
      );
    }
    if (gs.phase === 'ultima') {
      return h('section', { class: 'stage' },
        h('div', { class: 'spot' }, token(P[gs.caught], { size: 'xl' })),
        h('h1', { class: 'display' }, `${P[gs.caught].name} era l'impostore`),
        h('p', { class: 'lead' }, 'Ultima possibilità: indovinare la parola dal suo telefono.'),
      );
    }
    // fine
    const { count } = tally(gs.votes);
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, 'La parola era'),
      h('h1', { class: 'display display--huge' }, gs.word),
      h('p', { class: 'lead' }, OUTCOME[gs.outcome]),
      gs.s.hint === 'indizio' && gs.clue ? h('p', { class: 'note' }, `L'impostore aveva solo questo indizio: ${gs.clue}`) : null,
      gs.guess ? h('p', { class: 'note' }, `Ha provato: ${gs.guess}`) : null,
      h('div', { class: 'reveal-row' },
        h('div', null, h('h2', { class: 'small-title' }, gs.imps.length > 1 ? 'Impostori' : 'Impostore'), h('div', { class: 'tokens' }, gs.imps.map((id) => playerChip(P[id])))),
        h('div', null, h('h2', { class: 'small-title' }, 'Voti ricevuti'),
          voteBars(Object.entries(count).filter(([id]) => P[id]).sort((a, b) => b[1] - a[1]), P, { total: gs.ids.length, key: 'imp-' + gs.uid })),
      ),
      h('div', { class: 'actions' }, button('Nuovo round', () => ctx.act({ type: 'next' }), { kind: 'primary' })),
    );
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const secret = v.imp
      ? h('span', { class: 'secret' }, h('span', { class: 'secret__kicker' }, 'Sei'), h('strong', { class: 'secret__big' }, 'l\'impostore'),
        v.clue ? h('span', { class: 'secret__clue' }, h('span', null, 'Il tuo indizio'), h('strong', null, v.clue)) : null,
        v.cat ? h('span', { class: 'secret__sub' }, `Categoria: ${v.cat}`) : h('span', { class: 'secret__sub' }, 'Nessun aiuto: ascolta bene.'),
        v.clue ? h('span', { class: 'secret__sub' }, 'Non ripeterlo uguale: ti scoprono.') : null,
        v.partners.length ? h('span', { class: 'secret__sub' }, `Con te: ${v.partners.map((i) => P[i].name).join(', ')}`) : null)
      : h('span', { class: 'secret' }, h('span', { class: 'secret__kicker' }, v.cat), h('strong', { class: 'secret__big' }, v.word));
    const card = () => holdCard({ back: secret, tone: 'impostore' });

    if (v.phase === 'carte') {
      return h('div', { class: 'phone-stage' },
        card(),
        v.seen ? h('p', { class: 'hint' }, 'Fatto. Aspettate gli altri.') : button('Ho visto', () => send({ type: 'seen' }), { kind: 'primary' }),
      );
    }
    if (v.phase === 'indizi') {
      return h('div', { class: 'phone-stage' },
        h('p', { class: 'hint' }, v.first === ctx.me ? 'Inizi tu con il primo indizio.' : `Inizia ${P[v.first].name}. Segui l'ordine sullo schermo.`),
        card(),
      );
    }
    if (v.phase === 'voto') {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, 'Chi è l\'impostore?'),
        h('p', { class: 'hint' }, 'Puoi cambiare voto finché non hanno votato tutti.'),
        voteList(v.options, v.myVote, (id) => send({ type: 'vote', target: id }), P),
      );
    }
    if (v.phase === 'ultima') {
      if (v.iAmCaught) {
        return h('div', { class: 'phone-stage' },
          h('h2', { class: 'phone-title' }, 'Ti hanno scoperto'),
          h('p', { class: 'hint' }, 'Indovina la parola e ti salvi. Hai un solo tentativo.'),
          h('div', { class: 'options' }, v.guessOptions.map((w) => button(w, () => send({ type: 'guess', word: w }), { kind: 'option' }))),
        );
      }
      return h('div', { class: 'phone-stage' }, h('p', { class: 'hint hint--big' }, `${P[v.caught].name} sta provando a indovinare la parola.`));
    }
    // fine
    const won = v.delta > 0;
    return h('div', { class: 'phone-stage' },
      h('h2', { class: 'phone-title' }, won ? `+${v.delta} punt${v.delta === 1 ? 'o' : 'i'}` : 'Niente punti stavolta'),
      h('p', { class: 'hint' }, OUTCOME[v.outcome]),
      h('p', { class: 'hint' }, `La parola era ${v.reveal.word}.`),
    );
  },
};
