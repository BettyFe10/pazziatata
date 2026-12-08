import { h, button, token, splitTeams, TEAM_NAMES } from '../ui.js';

// Colori con un simbolo ciascuno, così si distinguono anche senza vedere bene i colori.
export const PEGS = [
  { name: 'rosso', sym: '●', bg: '#E63946', fg: '#FFFFFF' },
  { name: 'blu', sym: '■', bg: '#1D4ED8', fg: '#FFFFFF' },
  { name: 'giallo', sym: '▲', bg: '#FACC15', fg: '#140F2E' },
  { name: 'verde', sym: '◆', bg: '#15803D', fg: '#FFFFFF' },
  { name: 'viola', sym: '✚', bg: '#7E22CE', fg: '#FFFFFF' },
  { name: 'bianco', sym: '★', bg: '#F8FAFC', fg: '#140F2E' },
];
const LEN = 4;
const other = (t) => (t === 'A' ? 'B' : 'A');

export function feedback(secret, guess) {
  let black = 0;
  const s = [];
  const g = [];
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) black += 1; else { s.push(secret[i]); g.push(guess[i]); }
  }
  let white = 0;
  for (const x of g) { const k = s.indexOf(x); if (k >= 0) { white += 1; s.splice(k, 1); } }
  return { black, white };
}

function validCode(code, repeats) {
  if (!Array.isArray(code) || code.length !== LEN) return false;
  if (!code.every((x) => Number.isInteger(x) && x >= 0 && x < PEGS.length)) return false;
  if (!repeats && new Set(code).size !== LEN) return false;
  return true;
}

function peg(i, small) {
  const p = PEGS[i];
  return h('span', { class: 'peg' + (small ? ' peg--small' : ''), style: { '--pg': p.bg, '--pg-ink': p.fg }, role: 'img', 'aria-label': p.name }, p.sym);
}
function marks(fb) {
  return h('span', { class: 'marks', 'aria-label': `${fb.black} al posto giusto, ${fb.white} giusti ma al posto sbagliato` },
    h('span', { class: 'marks__b' }, `${fb.black} giust${fb.black === 1 ? 'o' : 'i'}`),
    h('span', { class: 'marks__w' }, `${fb.white} spostat${fb.white === 1 ? 'o' : 'i'}`));
}

function ended(gs) {
  const A = gs.guesses.A.length;
  const B = gs.guesses.B.length;
  const sa = gs.solved.A;
  const sb = gs.solved.B;
  const M = gs.max;
  return (sa && sb) || (sa && (B >= A || B >= M)) || (sb && (A >= B || A >= M)) || (A >= M && B >= M);
}
function whoseTurn(gs) {
  const can = (t) => !gs.solved[t] && gs.guesses[t].length < gs.max;
  const A = gs.guesses.A.length;
  const B = gs.guesses.B.length;
  if (can(gs.first) && can(other(gs.first))) {
    const nf = gs.guesses[gs.first].length;
    const no = gs.guesses[other(gs.first)].length;
    return nf <= no ? gs.first : other(gs.first);
  }
  if (can('A') && !can('B')) return 'A';
  if (can('B') && !can('A')) return 'B';
  return A <= B ? 'A' : 'B';
}
function finish(gs) {
  gs.phase = 'fine';
  const sa = gs.solved.A;
  const sb = gs.solved.B;
  if (sa && sb) gs.winner = sa === sb ? 'pari' : sa < sb ? 'A' : 'B';
  else if (sa) gs.winner = 'A';
  else if (sb) gs.winner = 'B';
  else gs.winner = 'nessuno';
}

export default {
  id: 'codice',
  name: 'Codice segreto',
  blurb: 'Ognuno nasconde un codice di 4 colori. Chi scopre prima quello dell\'altro?',
  min: 2,
  max: 16,
  duo: true,
  coppia: true,
  rules: [
    'Due giocatori, oppure due squadre. Ognuno sceglie in segreto un codice di 4 colori.',
    'A turno si prova a indovinare il codice dell\'altro. Per ogni tentativo il gioco dice quanti colori sono giusti e al posto giusto, e quanti sono giusti ma al posto sbagliato.',
    'Vince chi lo scopre con meno tentativi. Chi ha iniziato per secondo ha sempre lo stesso numero di tentativi dell\'altro, quindi il pareggio è possibile.',
    'Ogni colore ha anche un simbolo, per chi non distingue bene i colori.',
  ],
  settings: [
    { key: 'rep', label: 'Colori ripetuti nel codice', def: 'no', options: [['no', 'No (più facile)'], ['si', 'Sì (più difficile)']] },
    { key: 'max', label: 'Tentativi massimi', def: '10', options: [['8', '8'], ['10', '10'], ['12', '12']] },
  ],

  setup(ids, s) {
    const teams = splitTeams(ids);
    return {
      ids, s,
      repeats: s.rep === 'si',
      max: Number(s.max) || 10,
      teams,
      codes: { A: null, B: null },
      guesses: { A: [], B: [] },
      solved: { A: null, B: null },
      first: Math.random() < 0.5 ? 'A' : 'B',
      turn: null,
      phase: 'scegli',
      winner: null,
    };
  },

  teamOf(gs, pid) { return gs.teams.A.includes(pid) ? 'A' : gs.teams.B.includes(pid) ? 'B' : null; },

  action(gs, pid, a) {
    const t = this.teamOf(gs, pid);
    if (!t) return;
    if (a.type === 'code' && gs.phase === 'scegli') {
      if (!validCode(a.code, gs.repeats)) return { error: gs.repeats ? 'Servono 4 colori.' : 'Servono 4 colori diversi.' };
      gs.codes[t] = a.code.slice();
      if (gs.codes.A && gs.codes.B) { gs.phase = 'gioco'; gs.turn = gs.first; }
    }
    if (a.type === 'guess' && gs.phase === 'gioco' && t === gs.turn && a.n === gs.guesses[t].length) {
      if (!validCode(a.code, true)) return { error: 'Servono 4 colori.' };
      const fb = feedback(gs.codes[other(t)], a.code);
      gs.guesses[t].push({ code: a.code.slice(), ...fb });
      if (fb.black === LEN) gs.solved[t] = gs.guesses[t].length;
      if (ended(gs)) finish(gs); else gs.turn = whoseTurn(gs);
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  boardFlash(gs) {
    const n = gs.guesses.A.length + gs.guesses.B.length;
    if (!n) return null;
    const t = gs.guesses.A.length > gs.guesses.B.length ? 'A' : gs.guesses.B.length > gs.guesses.A.length ? 'B' : (gs.first === 'A' ? 'B' : 'A');
    const g = gs.guesses[t][gs.guesses[t].length - 1];
    if (!g) return null;
    return { k: n, text: g.black === LEN ? 'Codice trovato!' : `${g.black} giust${g.black === 1 ? 'o' : 'i'}, ${g.white} spostat${g.white === 1 ? 'o' : 'i'}`, tone: g.black === LEN ? 'big' : 'calm' };
  },

  view(gs, pid) {
    const t = this.teamOf(gs, pid);
    if (!t) return null;
    return {
      phase: gs.phase, team: t, repeats: gs.repeats, max: gs.max,
      myCode: gs.codes[t],
      otherReady: !!gs.codes[other(t)],
      myTurn: gs.phase === 'gioco' && gs.turn === t,
      mine: gs.guesses[t],
      theirs: gs.guesses[other(t)].length,
      solved: gs.solved,
      winner: gs.winner,
      reveal: gs.phase === 'fine' ? gs.codes[other(t)] : null,
      flash: gs.guesses[t].length ? (() => { const g = gs.guesses[t][gs.guesses[t].length - 1]; return { k: 'm' + gs.guesses[t].length, text: g.black === LEN ? 'Codice trovato!' : `${g.black} giust${g.black === 1 ? 'o' : 'i'}, ${g.white} spostat${g.white === 1 ? 'o' : 'i'}`, tone: g.black === LEN ? 'big' : 'calm' }; })() : null,
      two: gs.teams.A.length + gs.teams.B.length > 2,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const label = (t) => (gs.teams[t].length === 1 ? P[gs.teams[t][0]].name : TEAM_NAMES[t]);
    const side = (t) => h('div', { class: 'cside' + (gs.turn === t && gs.phase === 'gioco' ? ' is-turn' : '') },
      h('div', { class: 'cside__head' },
        h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' }))),
        h('strong', null, label(t)),
        h('span', null, gs.solved[t] ? `Codice trovato in ${gs.solved[t]}!` : `${gs.guesses[t].length} di ${gs.max} tentativi`)),
      gs.phase === 'fine' ? h('div', { class: 'crow crow--secret' }, h('span', { class: 'crow__n' }, 'Codice'), gs.codes[other(t)].map((x) => peg(x))) : null,
      h('ol', { class: 'crows' }, gs.guesses[t].map((g, i) => h('li', { class: 'crow' }, h('span', { class: 'crow__n' }, String(i + 1)), g.code.map((x) => peg(x)), marks(g)))));
    if (gs.phase === 'scegli') {
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Scegliete il codice segreto'),
        h('p', { class: 'lead' }, `4 colori${gs.repeats ? ', anche ripetuti' : ', tutti diversi'}. Dal telefono, senza farlo vedere.`),
        h('div', { class: 'teams' }, ['A', 'B'].map((t) => h('div', { class: 'team' + (gs.codes[t] ? ' is-active' : '') },
          h('div', { class: 'team__head' }, h('span', { class: 'team__name' }, label(t)), h('strong', null, gs.codes[t] ? 'Pronto' : 'Sta scegliendo')),
          h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' })))))));
    }
    const title = gs.phase === 'fine'
      ? (gs.winner === 'pari' ? 'Pareggio' : gs.winner === 'nessuno' ? 'Nessuno ce l\'ha fatta' : `Vince ${label(gs.winner)}`)
      : `Tocca a ${label(gs.turn)}`;
    return h('section', { class: 'stage' },
      h('h1', { class: 'display' }, title),
      gs.phase === 'gioco' ? h('p', { class: 'lead' }, 'Ogni riga è un tentativo: "giusti" sono al posto giusto, "spostati" sono colori presenti ma nel posto sbagliato.') : null,
      h('div', { class: 'csides' }, ['A', 'B'].map(side)),
      gs.phase === 'fine' ? h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })) : null);
  },

  phone(v, send) {
    // costruttore di codice: si toccano i colori, si toglie toccando la casella
    const builder = (label, onDone, repeats) => {
      const code = [];
      const slots = h('div', { class: 'slots', 'aria-live': 'polite' });
      const done = button(label, () => { if (code.length === LEN) onDone(code.slice()); }, { kind: 'primary', disabled: true });
      const draw = () => {
        slots.replaceChildren(...Array.from({ length: LEN }, (_, i) => (code[i] !== undefined
          ? h('button', { type: 'button', class: 'slot is-full', 'aria-label': `Togli ${PEGS[code[i]].name} dalla casella ${i + 1}`, onClick: () => { code.splice(i, 1); draw(); } }, peg(code[i]))
          : h('span', { class: 'slot', 'aria-label': `Casella ${i + 1} vuota` }))));
        done.disabled = code.length !== LEN;
        palette.querySelectorAll('button').forEach((b) => { b.disabled = code.length >= LEN || (!repeats && code.includes(Number(b.dataset.c))); });
      };
      const palette = h('div', { class: 'palette' }, PEGS.map((p, i) => h('button', { type: 'button', class: 'palette__b', 'data-c': String(i), 'aria-label': `Aggiungi ${p.name}`, onClick: () => { if (code.length < LEN) { code.push(i); draw(); } } }, peg(i))));
      draw();
      return h('div', { class: 'builder' }, slots, palette, done);
    };
    const history = () => h('ol', { class: 'crows crows--phone' }, v.mine.map((g, i) => h('li', { class: 'crow' }, h('span', { class: 'crow__n' }, String(i + 1)), g.code.map((x) => peg(x, true)), marks(g))));
    const secret = v.myCode ? h('div', { class: 'crow crow--secret' }, h('span', { class: 'crow__n' }, 'Il vostro'), v.myCode.map((x) => peg(x, true))) : null;

    if (v.phase === 'scegli') {
      if (v.myCode) return h('div', { class: 'phone-stage phone-stage--mid' }, secret, h('p', { class: 'hint hint--big' }, v.otherReady ? 'Si parte!' : 'Aspettate che l\'altro scelga.'));
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.two ? 'Il codice della squadra' : 'Il tuo codice segreto'),
        h('p', { class: 'hint' }, `Tocca 4 colori${v.repeats ? '' : ' diversi'}. Tocca una casella per toglierlo.`),
        builder('Nascondi questo codice', (code) => send({ type: 'code', code }), v.repeats));
    }
    if (v.phase === 'fine') {
      const won = v.winner === v.team;
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.winner === 'pari' ? 'Pareggio' : v.winner === 'nessuno' ? 'Nessuno ce l\'ha fatta' : won ? 'Hai vinto!' : 'Ha vinto l\'altro'),
        h('div', { class: 'crow crow--secret' }, h('span', { class: 'crow__n' }, 'Il loro'), v.reveal.map((x) => peg(x, true))),
        history());
    }
    return h('div', { class: 'phone-stage' },
      secret,
      h('h2', { class: 'phone-title' }, v.solved[v.team] ? 'Codice trovato!' : v.myTurn ? `Tentativo ${v.mine.length + 1} di ${v.max}` : 'Tocca all\'altro'),
      v.myTurn ? builder('Prova questo codice', (code) => send({ type: 'guess', code, n: v.mine.length }), true) : h('p', { class: 'hint' }, `L'altro ha fatto ${v.theirs} tentativ${v.theirs === 1 ? 'o' : 'i'}.`),
      v.mine.length ? h('p', { class: 'kicker' }, 'I tuoi tentativi') : null,
      history());
  },
};
