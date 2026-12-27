import { h, button, token, playerChip, shuffle, countdown, splitTeams, TEAM_NAMES } from '../ui.js';
import { CARTE } from '../content/vietato.js';

const other = (t) => (t === 'A' ? 'B' : 'A');

function nextCard(gs) {
  if (!gs.deck.length) gs.deck = shuffle(CARTE.map((c, i) => i));
  gs.card = gs.deck.pop();
}

function prepareTurn(gs) {
  const team = gs.teams[gs.active];
  const rivals = gs.teams[other(gs.active)];
  gs.giver = team[gs.rot[gs.active] % team.length];
  // chi controlla gira per conto suo, partendo da uno dopo: così non è chi descriverà subito dopo
  if (!gs.ctl) gs.ctl = { A: 1, B: 1 };
  gs.judge = rivals[gs.ctl[other(gs.active)] % rivals.length];
  gs.log = [];
  gs.endsAt = null;
  gs.phase = 'pronti';
}

function record(gs, kind) {
  gs.log.push({ card: gs.card, kind });
  if (kind === 'ok') gs.pts[gs.active] += 1;
  if (kind === 'buzz') gs.pts[other(gs.active)] += 1;
  nextCard(gs);
}

export default {
  id: 'vietato',
  name: 'Vietato',
  blurb: 'Fai indovinare la parola senza dire quelle proibite.',
  min: 4,
  max: 20,
  rules: [
    'Due squadre. A turno uno di voi ha la carta sul telefono: deve far indovinare la parola alla sua squadra prima che scada il tempo.',
    'Sulla carta ci sono cinque parole vietate. Niente gesti, niente "fa rima con", niente pezzi della parola.',
    'Un giocatore dell\'altra squadra vede la stessa carta sul suo telefono e preme il buzzer se sente una parola vietata.',
    'Parola indovinata: +1 alla tua squadra. Buzzer: +1 agli avversari. Passare non costa niente.',
  ],
  settings: [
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
      deck: shuffle(CARTE.map((c, i) => i)),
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
    if (a.type === 'buzz' && pid === gs.judge) record(gs, 'buzz');
  },

  tick(gs, now) {
    if (gs.phase === 'turno' && gs.endsAt && now >= gs.endsAt) {
      // la carta su cui è scaduto il tempo si scarta: l'altra squadra ne pesca una nuova
      gs.log.push({ card: gs.card, kind: 'tempo' });
      nextCard(gs);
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
      gs.ctl[other(gs.active)] += 1;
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
    const role = pid === gs.giver ? 'giver' : pid === gs.judge ? 'judge' : t === gs.active ? 'guesser' : 'rival';
    const seeCard = (role === 'giver' || role === 'judge') && gs.phase === 'turno';
    return {
      phase: gs.phase, role, team: t, active: gs.active,
      giver: gs.giver, judge: gs.judge,
      card: seeCard ? CARTE[gs.card] : null,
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
        h('h1', { class: 'display' }, `Descrive ${P[gs.giver].name}`),
        h('p', { class: 'lead' }, `Controlla le parole vietate ${P[gs.judge].name}. Il tempo parte quando ${P[gs.giver].name} preme Via sul telefono.`),
        h('div', { class: 'duo' }, playerChip(P[gs.giver], { after: 'descrive' }), playerChip(P[gs.judge], { after: 'controlla' })));
    }
    if (gs.phase === 'turno') {
      return h('section', { class: 'stage stage--center' }, score,
        countdown(gs.endsAt - Date.now(), 'countdown--board'),
        h('p', { class: 'lead lead--center' }, `${P[gs.giver].name} descrive. Indovinate: ${gs.log.filter((l) => l.kind === 'ok').length}`),
        h('div', { class: 'actions actions--center' }, button('Ferma il turno', () => ctx.act({ type: 'stop' }), { kind: 'ghost' })));
    }
    // riepilogo
    const label = { ok: 'Indovinata', pass: 'Passata', buzz: 'Buzzer' };
    return h('section', { class: 'stage' }, score,
      h('h1', { class: 'display' }, 'Tempo scaduto'),
      gs.log.length
        ? h('ul', { class: 'recap' }, gs.log.map((l) => h('li', { class: 'recap__item is-' + l.kind }, h('strong', null, CARTE[l.card].w), h('span', null, label[l.kind]))))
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
          h('h2', { class: 'phone-title' }, 'Descrivi tu'),
          h('p', { class: 'hint' }, 'Quando premi Via parte il tempo e compare la prima carta. Tieni il telefono girato verso di te.'),
          button('Via', () => send({ type: 'go' }), { kind: 'primary', class: 'btn--huge' }));
      }
      return h('div', { class: 'phone-stage' }, head,
        h('p', { class: 'hint hint--big' }, v.role === 'judge' ? `Controlli tu le parole vietate. Quando ${P[v.giver].name} parte, vedrai la carta.` : `Descrive ${P[v.giver].name}. Si parte tra poco.`));
    }
    if (v.phase === 'turno') {
      const timer = countdown(v.left, 'countdown--phone');
      if (v.role === 'giver' || v.role === 'judge') {
        const card = h('div', { class: 'taboo' },
          h('strong', { class: 'taboo__word' }, v.card.w),
          h('p', { class: 'taboo__label', id: 'vietate' }, 'Non dire'),
          h('ul', { class: 'taboo__list', 'aria-labelledby': 'vietate' }, v.card.no.map((n) => h('li', null, n))));
        if (v.role === 'giver') {
          return h('div', { class: 'phone-stage' }, timer, card,
            h('p', { class: 'hint' }, 'Falla indovinare alla tua squadra senza dire queste parole. Indovinata? Premi il tasto.'),
            h('div', { class: 'split phone-actions' }, button('Passo', () => send({ type: 'pass', n: v.n }), { kind: 'option' }), button('Indovinata', () => send({ type: 'ok', n: v.n }), { kind: 'primary' })));
        }
        return h('div', { class: 'phone-stage' }, timer, card,
          h('p', { class: 'hint' }, 'Controlli tu: se dice una di queste parole, premi il tasto rosso.'),
          button('Parola vietata!', () => send({ type: 'buzz', n: v.n }), { kind: 'danger', class: 'btn--huge' }));
      }
      return h('div', { class: 'phone-stage phone-stage--mid' }, timer,
        h('p', { class: 'hint hint--big' }, v.role === 'guesser' ? `Ascolta ${P[v.giver].name} e grida la risposta.` : `Turno degli avversari. ${P[v.judge].name} controlla per voi.`),
        h('p', { class: 'hint' }, `Indovinate finora: ${v.count}`));
    }
    return h('div', { class: 'phone-stage' }, head, h('h2', { class: 'phone-title' }, 'Tempo scaduto'), h('p', { class: 'hint' }, `Sole ${v.pts.A}, Luna ${v.pts.B}.`));
  },
};
