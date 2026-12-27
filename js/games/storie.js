import { h, button, token, playerChip, shuffle, perRivincita } from '../ui.js';
import { STORIE } from '../content/storie.js';

const COST_AIUTO = 3; // un aiuto vale come tre domande

function deckFor(s) {
  return shuffle(STORIE.map((x, i) => i).filter((i) => {
    const st = STORIE[i];
    if (s.morti === 'no' && st.morte) return false;
    if (s.lv && s.lv !== 'tutte' && st.lv !== s.lv) return false;
    return true;
  }));
}

function newStory(gs) {
  if (!gs.deck.length) gs.deck = deckFor(gs.s);
  gs.story = gs.deck.pop();
  gs.keeper = gs.order[gs.round % gs.order.length];
  gs.asked = 0;
  gs.si = 0; gs.no = 0; gs.nc = 0;
  gs.lastAns = null;
  gs.hints = 0;
  gs.phase = 'domande';
  gs.solver = null;
}

export default {
  id: 'storie',
  name: 'Storie al buio',
  blurb: 'Una scena strana, domande da sì o no, e la verità da ricostruire.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'A turno uno di voi fa il custode: sul suo telefono c\'è la verità dietro la scena che vedete sulla TV.',
    'Gli altri fanno domande a voce, a cui si risponde solo sì o no. Il custode tocca Sì, No o Non c\'entra, e la TV conta le domande.',
    'Se siete bloccati il custode può dare un aiuto, che vale come tre domande.',
    'Quando qualcuno racconta la storia giusta, il custode tocca il suo nome: punto a lui. Meno domande servono, più siete bravi.',
  ],
  settings: [
    { key: 'lv', label: 'Storie', def: 'tutte', options: [['facile', 'Facili'], ['difficile', 'Difficili'], ['tutte', 'Tutte']] },
    { key: 'morti', label: 'Storie con morti', def: 'si', options: [['si', 'Sì'], ['no', 'No, ci sono bambini']] },
    { key: 'rounds', label: 'Storie da giocare', def: '5', options: [['3', '3'], ['5', '5'], ['8', '8']] },
  ],

  setup(ids, s) {
    const gs = { ids, s, order: shuffle(ids), round: 0, rounds: Number(s.rounds) || 5, deck: deckFor(s), score: Object.fromEntries(ids.map((id) => [id, 0])), log: [] };
    newStory(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (pid !== gs.keeper || a.r !== gs.round) return;
    if (gs.phase === 'domande') {
      if (a.type === 'ans' && ['si', 'no', 'nc'].includes(a.v) && a.n === gs.asked) {
        gs.asked += 1;
        gs[a.v] += 1;
        gs.lastAns = { v: a.v, n: gs.asked };
      }
      if (a.type === 'hint' && gs.hints < STORIE[gs.story].aiuti.length && a.h === gs.hints) gs.hints += 1;
      if (a.type === 'solved' && gs.ids.includes(a.who) && a.who !== gs.keeper) {
        gs.solver = a.who;
        gs.score[a.who] = (gs.score[a.who] || 0) + 1;
        gs.phase = 'verita';
        gs.log.push({ story: gs.story, solver: a.who, cost: gs.asked + gs.hints * COST_AIUTO });
      }
      if (a.type === 'giveup') {
        gs.phase = 'verita';
        gs.log.push({ story: gs.story, solver: null, cost: gs.asked + gs.hints * COST_AIUTO });
      }
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'next' && gs.phase === 'verita' && a.r === gs.round) {
      gs.round += 1;
      if (gs.round >= gs.rounds) { gs.phase = 'fine'; return; }
      newStory(gs);
    }
    if (a.type === 'skip' && gs.phase === 'domande' && a.r === gs.round) {
      // storia già sentita: se ne pesca un'altra, stesso custode
      if (!gs.deck.length) gs.deck = deckFor(gs.s);
      gs.story = gs.deck.pop();
      gs.asked = 0; gs.si = 0; gs.no = 0; gs.nc = 0; gs.hints = 0; gs.lastAns = null;
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  stuck(gs) { return gs.phase === 'domande' ? gs.keeper : null; },
  skipTurn(gs, ctx) {
    const on = (ctx.onlineIds || ctx.activeIds)().filter((id) => id !== gs.keeper && gs.ids.includes(id));
    if (on.length) gs.keeper = on[0];
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const st = STORIE[gs.story];
    const keeper = pid === gs.keeper;
    return {
      phase: gs.phase, round: gs.round, rounds: gs.rounds, keeper, keeperId: gs.keeper,
      t: st.t, scena: st.scena,
      sol: keeper || gs.phase !== 'domande' ? st.sol : null,
      aiuti: keeper ? st.aiuti : st.aiuti.slice(0, gs.hints),
      hints: gs.hints, asked: gs.asked, lastAns: gs.lastAns,
      others: gs.ids.filter((id) => id !== gs.keeper),
      score: gs.score[pid] || 0,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const st = STORIE[gs.story];
    if (gs.phase === 'fine') {
      const top = Object.entries(gs.score).filter(([id]) => P[id]).sort((a, b) => b[1] - a[1]);
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, 'Fine delle storie'),
        h('ol', { class: 'order' }, top.map(([id, pts]) => h('li', null, playerChip(P[id], { after: `${pts} risolt${pts === 1 ? 'a' : 'e'}` })))),
        h('ul', { class: 'recap' }, gs.log.map((l) => h('li', { class: 'recap__item' }, h('strong', null, STORIE[l.story].t), h('span', null, l.solver ? `${P[l.solver] ? P[l.solver].name : '?'}, con ${l.cost} domande` : 'nessuno')))),
        h('div', { class: 'actions' }, button('Altre storie', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    const ansLabel = { si: 'Sì', no: 'No', nc: 'Non c\'entra' };
    const card = h('div', { class: 'storia' },
      h('p', { class: 'storia__k' }, `Storia ${gs.round + 1} di ${gs.rounds}${st.lv === 'difficile' ? ', difficile' : ''}`),
      h('h1', { class: 'storia__t' }, st.t),
      h('p', { class: 'storia__scena' }, st.scena));
    if (gs.phase === 'verita') {
      return h('section', { class: 'stage' }, card,
        h('div', { class: 'storia__sol' }, h('p', { class: 'kicker' }, gs.solver ? `L'ha risolta ${P[gs.solver].name}` : 'Nessuno ci è arrivato. Ecco com\'è andata:'), h('p', { class: 'lead' }, st.sol)),
        h('div', { class: 'actions' }, button(gs.round + 1 >= gs.rounds ? 'Classifica' : 'Prossima storia', () => ctx.act({ type: 'next', r: gs.round }), { kind: 'primary' })));
    }
    return h('section', { class: 'stage' }, card,
      h('div', { class: 'ask' },
        h('div', { class: 'ask__ans is-' + (gs.lastAns ? gs.lastAns.v : 'none'), 'aria-live': 'polite'}, gs.lastAns ? ansLabel[gs.lastAns.v] : 'Fate la prima domanda'),
        h('div', { class: 'ask__count' }, h('strong', null, String(gs.asked + gs.hints * COST_AIUTO)), h('span', null, 'domande'))),
      gs.hints ? h('ol', { class: 'aiuti' }, st.aiuti.slice(0, gs.hints).map((x) => h('li', null, x))) : null,
      h('div', { class: 'duo' }, playerChip(P[gs.keeper], { after: 'custode della verità' })),
      h('div', { class: 'actions' }, gs.asked === 0 ? button('L\'abbiamo già sentita', () => ctx.act({ type: 'skip', r: gs.round }), { kind: 'ghost' }) : null));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, 'Fine delle storie'), h('p', { class: 'hint hint--big' }, `Ne hai risolte ${v.score}.`));
    if (v.phase === 'verita') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, v.t), h('p', { class: 'hint' }, v.sol), h('p', { class: 'hint' }, 'La prossima storia parte dalla TV.'));
    }
    if (!v.keeper) {
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.t),
        h('p', { class: 'hint hint--big' }, v.scena),
        v.aiuti.length ? h('ol', { class: 'aiuti aiuti--phone' }, v.aiuti.map((x) => h('li', null, x))) : null,
        h('p', { class: 'hint' }, `Fate le domande a voce a ${P[v.keeperId].name}. Solo domande da sì o no.`));
    }
    const ans = (val) => send({ type: 'ans', v: val, n: v.asked, r: v.round });
    return h('div', { class: 'phone-stage' },
      h('p', { class: 'kicker' }, 'Sei il custode: solo tu sai com\'è andata'),
      h('h2', { class: 'phone-title' }, v.t),
      h('details', { class: 'rules secret', open: true }, h('summary', null, 'La verità (non farla vedere)'), h('p', null, v.sol)),
      h('div', { class: 'answers answers--storie' },
        button('Sì', () => ans('si'), { kind: 'primary', class: 'ans ans--si' }),
        button('No', () => ans('no'), { kind: 'dark', class: 'ans ans--no' }),
        button('Non c\'entra', () => ans('nc'), { kind: 'option', class: 'ans ans--nc' })),
      h('p', { class: 'hint' }, `Domande: ${v.asked}${v.hints ? `, aiuti dati: ${v.hints}` : ''}`),
      v.hints < v.aiuti.length ? button(`Dai un aiuto: "${v.aiuti[v.hints]}"`, () => send({ type: 'hint', h: v.hints, r: v.round }), { kind: 'ghost', class: 'btn--wrap' }) : null,
      h('p', { class: 'small-title' }, 'Chi l\'ha risolta?'),
      h('div', { class: 'tokens tokens--pick' }, v.others.map((id) => h('button', { type: 'button', class: 'pickp', onClick: () => send({ type: 'solved', who: id, r: v.round }) }, token(P[id], { size: 'sm' }), h('span', null, P[id].name)))),
      button('Ci arrendiamo: mostra la verità', () => send({ type: 'giveup', r: v.round }), { kind: 'ghost' }));
  },
};
