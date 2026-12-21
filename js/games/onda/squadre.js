import { h, button, playerChip, token, shuffle, pick } from '../../ui.js';
import { SCALE } from '../../content/scale.js';

const WIN = 10;
const TEAM = { A: 'Squadra Sole', B: 'Squadra Luna' };
const other = (t) => (t === 'A' ? 'B' : 'A');

function points(target, dial) {
  const d = Math.abs(target - dial);
  return d <= 4 ? 4 : d <= 11 ? 3 : d <= 18 ? 2 : 0;
}

function newRound(gs) {
  const pool = SCALE.map((s, i) => i).filter((i) => !gs.used.includes(i));
  gs.spec = pick(pool.length ? pool : SCALE.map((s, i) => i));
  gs.used.push(gs.spec);
  gs.target = 6 + Math.round(Math.random() * 88);
  gs.dial = 50;
  gs.clue = '';
  gs.side = null;
  gs.got = null;
  const team = gs.teams[gs.active];
  gs.psychic = team[gs.psy[gs.active] % team.length];
  gs.phase = 'indizio';
}

// Quadrante a semicerchio. pos 0 = estremo sinistro, 100 = estremo destro.
export function dialSVG({ dial, target, showTarget, small }) {
  const cx = 160, cy = 160, r = 140;
  const pt = (pos, rad = r) => {
    const a = Math.PI * (1 - pos / 100);
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };
  const wedge = (a, b) => {
    const [x1, y1] = pt(Math.max(0, a));
    const [x2, y2] = pt(Math.min(100, b));
    return `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
  };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 320 176');
  svg.setAttribute('class', 'dial' + (small ? ' dial--small' : ''));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Lancetta a ${Math.round(dial)} su 100`);
  const add = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); svg.append(el); return el; };
  add('path', { d: wedge(0, 100), class: 'dial__face' });
  if (showTarget) {
    add('path', { d: wedge(target - 18, target + 18), class: 'dial__z2' });
    add('path', { d: wedge(target - 11, target + 11), class: 'dial__z3' });
    add('path', { d: wedge(target - 4, target + 4), class: 'dial__z4' });
    const [lx, ly] = pt(target, r - 16);
    const lbl = add('text', { x: lx, y: ly + 5, class: 'dial__num' }); lbl.textContent = '4';
  }
  for (let i = 0; i <= 20; i++) {
    const [x1, y1] = pt(i * 5, r);
    const [x2, y2] = pt(i * 5, r - (i % 5 ? 6 : 12));
    add('line', { x1, y1, x2, y2, class: 'dial__tick' });
  }
  const [nx, ny] = pt(dial, r - 8);
  add('line', { x1: cx, y1: cy, x2: nx, y2: ny, class: 'dial__needle' });
  add('circle', { cx, cy, r: 12, class: 'dial__hub' });
  return svg;
}

function ends(spec) {
  const [l, r] = SCALE[spec];
  return h('div', { class: 'ends' }, h('span', { class: 'ends__l' }, l), h('span', { class: 'ends__r' }, r));
}

export default {
  id: 'onda',
  name: 'Onda',
  blurb: 'A squadre. Un indizio, una lancetta, la stessa lunghezza d\'onda.',
  min: 4,
  max: 20,
  teams: true,
  rules: [
    'Due squadre. A turno uno di voi vede sul telefono dove sta il bersaglio, tra due estremi come "freddo" e "caldo".',
    'Dà un indizio che stia in quel punto: per esempio "il tè" a tre quarti verso caldo.',
    'La sua squadra muove la lancetta dai telefoni. Gli avversari scommettono se il bersaglio è più a sinistra o più a destra.',
    'Centro pieno 4 punti, vicino 3, abbastanza vicino 2. Scommessa giusta degli avversari: +1. Vince chi arriva a 10.',
  ],
  settings: [],

  setup(ids) {
    const mixed = shuffle(ids);
    const half = Math.ceil(mixed.length / 2);
    const gs = {
      ids,
      teams: { A: mixed.slice(0, half), B: mixed.slice(half) },
      psy: { A: 0, B: 0 },
      pts: { A: 0, B: 0 },
      active: Math.random() < 0.5 ? 'A' : 'B',
      used: [],
      round: 1,
    };
    newRound(gs);
    return gs;
  },

  teamOf(gs, pid) { return gs.teams.A.includes(pid) ? 'A' : gs.teams.B.includes(pid) ? 'B' : null; },

  action(gs, pid, a) {
    const t = this.teamOf(gs, pid);
    if (!t) return;
    if (a.type === 'clue' && gs.phase === 'indizio' && pid === gs.psychic) {
      gs.clue = String(a.text || '').trim().slice(0, 60);
      gs.phase = 'gira';
    }
    if (a.type === 'dial' && gs.phase === 'gira' && t === gs.active && pid !== gs.psychic) {
      gs.dial = Math.max(0, Math.min(100, Number(a.v) || 0));
    }
    if (a.type === 'lock' && gs.phase === 'gira' && t === gs.active && pid !== gs.psychic) gs.phase = 'lato';
    if (a.type === 'side' && gs.phase === 'lato' && t !== gs.active && (a.s === 'sx' || a.s === 'dx')) {
      gs.side = a.s;
      const p = points(gs.target, gs.dial);
      const right = (gs.target < gs.dial && a.s === 'sx') || (gs.target > gs.dial && a.s === 'dx');
      const bonus = p < 4 && right ? 1 : 0;
      gs.got = { active: p, other: bonus };
      gs.pts[gs.active] += p;
      gs.pts[other(gs.active)] += bonus;
      gs.phase = 'rivela';
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'skip' && gs.phase === 'indizio') newRound(gs);
    if (a.type === 'skip-side' && gs.phase === 'lato') {
      const p = points(gs.target, gs.dial);
      gs.got = { active: p, other: 0 };
      gs.pts[gs.active] += p;
      gs.phase = 'rivela';
    }
    if (a.type === 'next' && gs.phase === 'rivela') {
      if (gs.pts.A >= WIN || gs.pts.B >= WIN) { gs.phase = 'vittoria'; return; }
      gs.psy[gs.active] += 1;
      gs.active = other(gs.active);
      gs.round += 1;
      newRound(gs);
    }
    if (a.type === 'reshuffle') Object.assign(gs, this.setup(ctx.activeIds()));
  },

  view(gs, pid) {
    const t = this.teamOf(gs, pid);
    if (!t) return null;
    const role = pid === gs.psychic ? 'psychic' : t === gs.active ? 'guesser' : 'rival';
    return {
      phase: gs.phase, role, team: t, active: gs.active,
      spec: gs.spec, dial: gs.dial, clue: gs.clue, round: gs.round,
      psychic: gs.psychic,
      target: role === 'psychic' || gs.phase === 'rivela' ? gs.target : null,
      side: gs.side, got: gs.got, pts: gs.pts,
      winner: gs.phase === 'vittoria' ? (gs.pts.A === gs.pts.B ? null : gs.pts.A > gs.pts.B ? 'A' : 'B') : null,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const score = h('div', { class: 'teams' }, ['A', 'B'].map((t) => h('div', { class: 'team team--' + t + (gs.active === t && gs.phase !== 'vittoria' ? ' is-active' : '') },
      h('div', { class: 'team__head' }, h('span', { class: 'team__name' }, TEAM[t]), h('strong', { class: 'team__pts' }, String(gs.pts[t]))),
      h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm', mark: id === gs.psychic && gs.phase !== 'vittoria' ? '◉' : null })))))
    );
    if (gs.phase === 'vittoria') {
      const w = gs.pts.A === gs.pts.B ? null : gs.pts.A > gs.pts.B ? 'A' : 'B';
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, w ? `Vince la ${TEAM[w]}` : 'Pareggio'),
        score,
        h('div', { class: 'actions' },
          button('Rivincita con squadre nuove', () => ctx.act({ type: 'reshuffle' }), { kind: 'primary' }),
          button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })),
      );
    }
    const psy = P[gs.psychic];
    const showTarget = gs.phase === 'rivela';
    let lead, actions;
    if (gs.phase === 'indizio') {
      lead = `${psy.name} sta cercando l'indizio giusto.`;
      actions = button('Cambia estremi', () => ctx.act({ type: 'skip' }), { kind: 'ghost' });
    } else if (gs.phase === 'gira') {
      lead = `La ${TEAM[gs.active]} muove la lancetta dai telefoni. ${psy.name} non può aiutare.`;
    } else if (gs.phase === 'lato') {
      lead = `La ${TEAM[other(gs.active)]} scommette: il bersaglio è più a sinistra o più a destra?`;
      actions = button('Salta la scommessa', () => ctx.act({ type: 'skip-side' }), { kind: 'ghost' });
    } else {
      const g = gs.got;
      lead = `${TEAM[gs.active]} +${g.active}` + (g.other ? `, ${TEAM[other(gs.active)]} +1 per la scommessa giusta.` : '.');
      actions = button('Prossimo round', () => ctx.act({ type: 'next' }), { kind: 'primary' });
    }
    return h('section', { class: 'stage stage--onda' },
      score,
      h('div', { class: 'dialbox' },
        gs.clue && gs.phase !== 'indizio' ? h('p', { class: 'clue' }, `“${gs.clue}”`) : null,
        dialSVG({ dial: gs.dial, target: gs.target, showTarget }),
        ends(gs.spec)),
      h('p', { class: 'lead' }, lead),
      actions ? h('div', { class: 'actions' }, actions) : null,
    );
  },

  phone(v, send) {
    const head = h('p', { class: 'kicker' }, `${TEAM[v.team]}${v.active === v.team ? ', tocca a voi' : ''}`);
    if (v.phase === 'vittoria') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, v.winner ? (v.winner === v.team ? 'Avete vinto' : 'Avete perso') : 'Pareggio'), h('p', { class: 'hint' }, `${v.pts.A} a ${v.pts.B}`));
    }
    if (v.role === 'psychic') {
      if (v.phase === 'indizio') {
        const input = h('input', { class: 'field', 'data-keep': 'onda-clue', maxlength: '60', placeholder: 'Il tuo indizio', autocomplete: 'off', enterkeyhint: 'send' });
        const go = () => send({ type: 'clue', text: input.value });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        return h('div', { class: 'phone-stage' }, head,
          h('h2', { class: 'phone-title' }, 'Tu dai l\'indizio'),
          dialSVG({ dial: v.target, target: v.target, showTarget: true, small: true }), ends(v.spec),
          h('p', { class: 'hint' }, 'Trova una parola o un nome che stia lì, tra i due estremi. Scrivilo, oppure dillo a voce e premi Fatto.'),
          input, button('Fatto', go, { kind: 'primary' }));
      }
      return h('div', { class: 'phone-stage' }, head,
        h('h2', { class: 'phone-title' }, v.phase === 'rivela' ? 'Ecco com\'è andata' : 'Zitto e muto'),
        dialSVG({ dial: v.dial, target: v.target, showTarget: true, small: true }), ends(v.spec),
        h('p', { class: 'hint' }, 'Il bersaglio lo vedi solo tu. Niente facce, niente gesti.'));
    }
    if (v.phase === 'indizio') {
      return h('div', { class: 'phone-stage' }, head, h('p', { class: 'hint hint--big' }, 'Aspettate l\'indizio.'));
    }
    if (v.phase === 'gira' && v.role === 'guesser') {
      const range = h('input', { class: 'range', type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(v.dial)), 'aria-label': 'Posizione della lancetta', 'data-onda': 'range' });
      let last = 0;
      let timer = null;
      const push = () => { last = Date.now(); send({ type: 'dial', v: Number(range.value) }); };
      range.addEventListener('input', () => {
        range.dataset.dragging = '1';
        clearTimeout(timer);
        if (Date.now() - last > 60) push(); else timer = setTimeout(push, 60);
      });
      range.addEventListener('change', () => { push(); delete range.dataset.dragging; });
      return h('div', { class: 'phone-stage' }, head,
        h('p', { class: 'kicker' }, 'Dove sta l\'indizio?'),
        v.clue ? h('div', { class: 'qcard qcard--small' }, `“${v.clue}”`) : h('p', { class: 'hint' }, 'Indizio detto a voce.'),
        dialSVG({ dial: v.dial, small: true }), ends(v.spec), range,
        h('p', { class: 'hint' }, 'Discutete e muovete la lancetta. Si muove su tutti i telefoni della squadra.'),
        button('Confermiamo qui', () => send({ type: 'lock' }), { kind: 'primary' }));
    }
    if (v.phase === 'lato' && v.role === 'rival') {
      return h('div', { class: 'phone-stage' }, head,
        h('h2', { class: 'phone-title' }, 'Dov\'è il bersaglio, rispetto alla lancetta?'),
        dialSVG({ dial: v.dial, small: true }), ends(v.spec),
        h('div', { class: 'split' },
          button('Più a sinistra', () => send({ type: 'side', s: 'sx' }), { kind: 'option' }),
          button('Più a destra', () => send({ type: 'side', s: 'dx' }), { kind: 'option' })),
        h('p', { class: 'hint' }, 'Mettetevi d\'accordo: vale il primo tocco della squadra.'));
    }
    if (v.phase === 'rivela') {
      const mine = v.team === v.active ? v.got.active : v.got.other;
      return h('div', { class: 'phone-stage' }, head, h('h2', { class: 'phone-title' }, `+${mine} alla tua squadra`),
        dialSVG({ dial: v.dial, target: v.target, showTarget: true, small: true }), ends(v.spec));
    }
    return h('div', { class: 'phone-stage' }, head,
      v.clue ? h('div', { class: 'qcard qcard--small' }, `“${v.clue}”`) : null,
      dialSVG({ dial: v.dial, small: true }), ends(v.spec),
      h('p', { class: 'hint' }, v.phase === 'gira' ? 'L\'altra squadra sta decidendo. Godetevi lo spettacolo.' : 'Gli avversari stanno scommettendo.'));
  },

  // Aggiornamento leggero mentre la lancetta si muove: non ridisegna e non interrompe il trascinamento.
  patchPhone(root, v, prev) {
    if (!prev || prev.phase !== v.phase || prev.round !== v.round || prev.role !== v.role || v.phase !== 'gira') return false;
    const old = root.querySelector('svg.dial');
    if (old) old.replaceWith(dialSVG({ dial: v.dial, target: v.target, showTarget: v.role === 'psychic', small: true }));
    const range = root.querySelector('[data-onda="range"]');
    if (range && !range.dataset.dragging) range.value = String(Math.round(v.dial));
    return true;
  },
};
