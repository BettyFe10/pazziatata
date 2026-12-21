import { h, button, token, playerChip, shuffle, countdown, splitTeams, TEAM_NAMES } from '../ui.js';
import { MIMI } from '../content/mimo.js';

const other = (t) => (t === 'A' ? 'B' : 'A');

const pool = (lv) => (lv === 'tutti' ? [...MIMI.facile, ...MIMI.medio, ...MIMI.difficile] : MIMI[lv] || MIMI.facile);
function nextCard(gs) {
  if (!gs.deck.length) gs.deck = shuffle(pool(gs.s.lv));
  gs.card = gs.deck.pop();
}

function prepareTurn(gs) {
  const team = gs.teams[gs.active];
  const rivals = gs.teams[other(gs.active)];
  gs.giver = team[gs.rot[gs.active] % team.length];
  gs.log = [];
  gs.endsAt = null;
  gs.phase = 'pronti';
}

function record(gs, kind) {
  gs.log.push({ card: gs.card, kind });
  if (kind === 'ok') gs.pts[gs.active] += 1;
  nextCard(gs);
}

export default {
  id: 'mimo',
  name: 'Mimo',
  blurb: 'Solo chi mima vede cosa mimare. Niente parole, solo gesti.',
  min: 4,
  max: 20,
  rules: [
    'Due squadre. A turno uno di voi vede sul telefono cosa mimare e lo fa indovinare alla sua squadra.',
    'Niente parole e niente suoni: solo gesti. Si può indicare la gente e le cose nella stanza.',
    'Indovinata: +1 alla squadra. Se è troppo difficile si passa, senza penalità.',
    'Allo scadere del tempo tocca all\'altra squadra.',
  ],
  settings: [
    { key: 'lv', label: 'Cosa si mima', def: 'tutti', options: [['facile', 'Facile: azioni e animali'], ['medio', 'Medio: scene e personaggi'], ['difficile', 'Difficile: situazioni'], ['tutti', 'Un po\' di tutto']] },
    { key: 'secs', label: 'Durata del turno', def: '60', options: [['45', '45 secondi'], ['60', '1 minuto'], ['90', '1 minuto e mezzo']] },
    { key: 'turns', label: 'Turni per squadra', def: '3', options: [['2', '2'], ['3', '3'], ['4', '4']] },
  ],

  setup(ids, s) {
    const gs = {
      ids, s,
      teams: splitTeams(ids),
      rot: { A: 0, B: 0 },
      pts: { A: 0, B: 0 },
      done: { A: 0, B: 0 },
      active: Math.random() < 0.5 ? 'A' : 'B',
      deck: shuffle(pool(s.lv)),
    };
    nextCard(gs);
    prepareTurn(gs);
    return gs;
  },

  teamOf(gs, pid) { return gs.teams.A.includes(pid) ? 'A' : gs.teams.B.includes(pid) ? 'B' : null; },

  action(gs, pid, a) {
    if (!this.teamOf(gs, pid)) return;
    if (a.type === 'go' && gs.phase === 'pronti' && pid === gs.giver) {
      gs.endsAt = Date.now() + Number(gs.s.secs || 60) * 1000;
      gs.phase = 'turno';
    }
    if (gs.phase !== 'turno') return;
    // "n" è il numero della carta vista dal telefono: un doppio tocco sulla stessa carta conta una volta sola
    if (a.n !== gs.log.length) return;
    if (a.type === 'ok' && pid === gs.giver) record(gs, 'ok');
    if (a.type === 'pass' && pid === gs.giver) record(gs, 'pass');
  },

  tick(gs, now) {
    if (gs.phase === 'turno' && gs.endsAt && now >= gs.endsAt) {
      gs.phase = 'riepilogo';
      gs.done[gs.active] += 1;
      return true;
    }
    return false;
  },

  host(gs, a, ctx) {
    if (a.type === 'next' && gs.phase === 'riepilogo') {
      const turns = Number(gs.s.turns || 3);
      if (gs.done.A >= turns && gs.done.B >= turns) { gs.phase = 'vittoria'; return; }
      gs.rot[gs.active] += 1;
      gs.rot[other(gs.active)] += 1;
      gs.active = other(gs.active);
      prepareTurn(gs);
    }
    if (a.type === 'stop' && gs.phase === 'turno') { gs.endsAt = Date.now(); this.tick(gs, Date.now()); }
    if (a.type === 'reshuffle') Object.assign(gs, this.setup(ctx.activeIds(), gs.s));
  },

  stuck(gs) { return gs.phase === 'pronti' ? gs.giver : null; },
  skipTurn(gs) { if (gs.phase === 'pronti') { gs.rot[gs.active] += 1; prepareTurn(gs); } },

  view(gs, pid) {
    const t = this.teamOf(gs, pid);
    if (!t) return null;
    const role = pid === gs.giver ? 'giver' : t === gs.active ? 'guesser' : 'rival';
    const seeCard = role === 'giver' && gs.phase === 'turno';
    return {
      phase: gs.phase, role, team: t, active: gs.active,
      giver: gs.giver,
      card: seeCard ? gs.card : null,
      left: gs.endsAt ? gs.endsAt - Date.now() : 0,
      count: gs.log.filter((l) => l.kind === 'ok').length,
      n: gs.log.length,
      pts: gs.pts,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const score = h('div', { class: 'teams' }, ['A', 'B'].map((t) => h('div', { class: 'team' + (gs.active === t && gs.phase !== 'vittoria' ? ' is-active' : '') },
      h('div', { class: 'team__head' }, h('span', { class: 'team__name' }, TEAM_NAMES[t]), h('strong', { class: 'team__pts' }, String(gs.pts[t]))),
      h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' }))))));

    if (gs.phase === 'vittoria') {
      const w = gs.pts.A === gs.pts.B ? null : gs.pts.A > gs.pts.B ? 'A' : 'B';
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, w ? `Vince la ${TEAM_NAMES[w]}` : 'Pareggio'), score,
        h('div', { class: 'actions' }, button('Rivincita con squadre nuove', () => ctx.act({ type: 'reshuffle' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'pronti') {
      return h('section', { class: 'stage' }, score,
        h('p', { class: 'kicker' }, `Tocca alla ${TEAM_NAMES[gs.active]}`),
        h('h1', { class: 'display' }, `Mima ${P[gs.giver].name}`),
        h('p', { class: 'lead' }, `Il tempo parte quando ${P[gs.giver].name} preme Via sul telefono. Muti come pesci!`),
        h('div', { class: 'duo' }, playerChip(P[gs.giver], { after: 'mima' })));
    }
    if (gs.phase === 'turno') {
      return h('section', { class: 'stage stage--center' }, score,
        countdown(gs.endsAt - Date.now(), 'countdown--board'),
        h('p', { class: 'lead lead--center' }, `${P[gs.giver].name} mima. Indovinate: ${gs.log.filter((l) => l.kind === 'ok').length}`),
        h('div', { class: 'actions actions--center' }, button('Ferma il turno', () => ctx.act({ type: 'stop' }), { kind: 'ghost' })));
    }
    // riepilogo
    const label = { ok: 'Indovinata', pass: 'Passata' };
    return h('section', { class: 'stage' }, score,
      h('h1', { class: 'display' }, 'Tempo scaduto'),
      gs.log.length
        ? h('ul', { class: 'recap' }, gs.log.map((l) => h('li', { class: 'recap__item is-' + l.kind }, h('strong', null, l.card), h('span', null, label[l.kind]))))
        : h('p', { class: 'lead' }, 'Nessuna carta giocata in questo turno.'),
      h('div', { class: 'actions' }, button('Prossimo turno', () => ctx.act({ type: 'next' }), { kind: 'primary' })));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const head = h('p', { class: 'kicker' }, `${TEAM_NAMES[v.team]}${v.active === v.team ? ', tocca a voi' : ''}`);
    if (v.phase === 'vittoria') {
      const w = v.pts.A === v.pts.B ? null : v.pts.A > v.pts.B ? 'A' : 'B';
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, w ? (w === v.team ? 'Avete vinto' : 'Avete perso') : 'Pareggio'), h('p', { class: 'hint' }, `${v.pts.A} a ${v.pts.B}`));
    }
    if (v.phase === 'pronti') {
      if (v.role === 'giver') {
        return h('div', { class: 'phone-stage' }, head,
          h('h2', { class: 'phone-title' }, 'Mimi tu'),
          h('p', { class: 'hint' }, 'Quando premi Via parte il tempo e compare la prima carta. Tieni il telefono girato verso di te.'),
          button('Via', () => send({ type: 'go' }), { kind: 'primary', class: 'btn--huge' }));
      }
      return h('div', { class: 'phone-stage' }, head,
        h('p', { class: 'hint hint--big' }, `Mima ${P[v.giver].name}. Si parte tra poco.`));
    }
    if (v.phase === 'turno') {
      const timer = countdown(v.left, 'countdown--phone');
      if (v.role === 'giver') {
        const card = h('div', { class: 'taboo taboo--mimo' }, h('p', { class: 'taboo__label' }, 'Mima'), h('strong', { class: 'taboo__word' }, v.card));
        if (v.role === 'giver') {
          return h('div', { class: 'phone-stage' }, timer, card,
            h('p', { class: 'hint' }, 'Senza parlare e senza indicare cose. Quando la indovinano premi Indovinata.'),
            h('div', { class: 'split phone-actions' }, button('Passo', () => send({ type: 'pass', n: v.n }), { kind: 'option' }), button('Indovinata', () => send({ type: 'ok', n: v.n }), { kind: 'primary' })));
        }
      }
      return h('div', { class: 'phone-stage phone-stage--mid' }, timer,
        h('p', { class: 'hint hint--big' }, v.role === 'guesser' ? `Guarda ${P[v.giver].name} e grida la risposta.` : 'Turno degli avversari: godetevi lo spettacolo.'),
        h('p', { class: 'hint' }, `Indovinate finora: ${v.count}`));
    }
    return h('div', { class: 'phone-stage' }, head, h('h2', { class: 'phone-title' }, 'Tempo scaduto'), h('p', { class: 'hint' }, `Sole ${v.pts.A}, Luna ${v.pts.B}.`));
  },
};
