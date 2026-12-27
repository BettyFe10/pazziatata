import { h, button, token, playerChip, shuffle, countdown, once, perRivincita } from '../ui.js';
import { CATEGORIE, DOMANDE } from '../content/spicchi.js';

// La laurea: quiz a sei materie, tutti rispondono insieme dal telefono.
// Ogni risposta giusta in una materia ti fa passare quell'esame. Chi li passa tutti e sei si laurea e vince.

const CAT = Object.fromEntries(CATEGORIE.map((c) => [c.id, c]));
const SPIN_MS = 2800;

function pickCat(gs) {
  // La ruota preferisce le materie che mancano a più persone, così qualcuno si laurea prima.
  const weights = CATEGORIE.map((c) => 1 + gs.ids.filter((id) => !gs.slices[id].includes(c.id)).length);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < CATEGORIE.length; i++) { r -= weights[i]; if (r <= 0) return CATEGORIE[i].id; }
  return CATEGORIE[0].id;
}

function nextQuestion(gs, now) {
  const cat = pickCat(gs);
  if (!gs.decks[cat] || !gs.decks[cat].length) gs.decks[cat] = shuffle(DOMANDE[cat].map((_, i) => i));
  const qi = gs.decks[cat].pop();
  const row = DOMANDE[cat][qi];
  const opts = shuffle(row.slice(1));
  gs.n += 1;
  gs.cat = cat;
  gs.q = row[0];
  gs.opts = opts;
  gs.correct = opts.indexOf(row[1]);
  gs.answers = {};
  gs.res = null;
  gs.phase = 'ruota';
  gs.spinUntil = now + SPIN_MS;
  gs.spinTurns = 4 + Math.floor(Math.random() * 2);
}

function close(gs, now) {
  const T = gs.T;
  const res = { right: [], wrong: [], none: [], pts: {}, newSlice: [] };
  for (const id of gs.ids) {
    const a = gs.answers[id];
    if (!a) { res.none.push(id); continue; }
    if (a.i === gs.correct) {
      const p = 100 + Math.round(50 * Math.max(0, 1 - a.t / T));
      gs.punti[id] += p;
      res.pts[id] = p;
      res.right.push(id);
      if (!gs.slices[id].includes(gs.cat)) { gs.slices[id].push(gs.cat); res.newSlice.push(id); }
    } else res.wrong.push(id);
  }
  res.right.sort((a, b) => gs.answers[a].t - gs.answers[b].t);
  gs.res = res;
  gs.phase = 'svela';
  gs.closedAt = now;
}

function rankAll(gs) {
  const key = (id) => gs.slices[id].length * 100000 + gs.punti[id];
  const vals = [...new Set(gs.ids.map(key))].sort((a, b) => b - a);
  return vals.map((v) => gs.ids.filter((id) => key(id) === v));
}

function finish(gs) {
  gs.podio = rankAll(gs);
  gs.phase = 'fine';
}

// Il libretto: sei esami in cerchio, pieni del colore della materia quando li hai passati.
function pizza(slices, opts = {}) {
  const size = opts.size || 64;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-52 -52 104 104');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', 'pizza' + (opts.cls ? ' ' + opts.cls : ''));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${slices.length} esami su 6${slices.length ? ': ' + slices.map((c) => CAT[c].name).join(', ') : ''}`);
  const parts = CATEGORIE.map((c, i) => {
    const a0 = ((i * 60 - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * 60 - 90) * Math.PI) / 180;
    const r = 46;
    const d = `M0 0 L${(r * Math.cos(a0)).toFixed(2)} ${(r * Math.sin(a0)).toFixed(2)} A${r} ${r} 0 0 1 ${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)} Z`;
    const on = slices.includes(c.id);
    return `<path d="${d}" fill="${on ? c.color : 'rgba(255,255,255,.1)'}" stroke="#FFF8EA" stroke-width="2.4" stroke-linejoin="round"/>`;
  }).join('');
  svg.innerHTML = `<circle r="50" fill="rgba(0,0,0,.25)" stroke="#FFF8EA" stroke-width="2"/>${parts}<circle r="9" fill="#FFF8EA"/>${slices.length === 6 ? '<path d="M-5 0l3.5 3.5L5-3" fill="none" stroke="#1B1714" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' : ''}`;
  return svg;
}

// La ruota della categoria: gira e si ferma sotto la freccia.
function ruota(gs, key) {
  const i = CATEGORIE.findIndex((c) => c.id === gs.cat);
  const end = gs.spinTurns * 360 + (360 - (i * 60 + 30));
  const wrap = h('div', { class: 'ruota', style: { '--end': end + 'deg' } });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-110 -110 220 220');
  svg.setAttribute('class', 'ruota__disc');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = CATEGORIE.map((c, k) => {
    const a0 = ((k * 60 - 90) * Math.PI) / 180;
    const a1 = (((k + 1) * 60 - 90) * Math.PI) / 180;
    const am = (((k + 0.5) * 60 - 90) * Math.PI) / 180;
    const r = 100;
    const d = `M0 0 L${(r * Math.cos(a0)).toFixed(2)} ${(r * Math.sin(a0)).toFixed(2)} A${r} ${r} 0 0 1 ${(r * Math.cos(a1)).toFixed(2)} ${(r * Math.sin(a1)).toFixed(2)} Z`;
    const tx = (62 * Math.cos(am)).toFixed(1);
    const ty = (62 * Math.sin(am)).toFixed(1);
    const label = c.name.split(' ')[0];
    return `<path d="${d}" fill="${c.color}" stroke="#FFF8EA" stroke-width="3"/><text x="${tx}" y="${ty}" transform="rotate(${(k + 0.5) * 60} ${tx} ${ty})" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="15" font-weight="800">${label}</text>`;
  }).join('') + '<circle r="16" fill="#FFF8EA"/>';
  wrap.append(svg, h('span', { class: 'ruota__arrow', 'aria-hidden': 'true' }));
  return once(wrap, key, 'is-spinning');
}

const LETTERE = ['A', 'B', 'C', 'D'];

export default {
  id: 'spicchi',
  name: 'La laurea',
  blurb: 'Il quiz a sei materie: rispondete tutti insieme, passate gli esami e laureatevi.',
  min: 1,
  max: 20,
  coppia: true,
  rules: [
    'La ruota sceglie una materia e la domanda arriva su tutti i telefoni, con quattro risposte.',
    'Rispondete tutti insieme prima che finisca il tempo. La risposta data non si cambia.',
    'Risposta giusta: punti, di più se sei veloce, e l\'esame di quella materia se non l\'avevi ancora passato.',
    'Chi passa per primo tutti e sei gli esami si laurea e vince. Se si laureano in più insieme, contano i punti.',
  ],
  settings: [
    { key: 'tempo', label: 'Tempo per rispondere', def: '20', options: [['15', '15 secondi'], ['20', '20 secondi'], ['30', '30 secondi']] },
    { key: 'max', label: 'Fine partita', def: 'pizza', options: [['pizza', 'Al primo che si laurea'], ['12', 'Dopo 12 domande'], ['24', 'Dopo 24 domande']] },
  ],

  setup(ids, s) {
    const gs = {
      ids, s, n: 0, decks: {},
      T: Number(s.tempo) * 1000 || 20000,
      slices: Object.fromEntries(ids.map((id) => [id, []])),
      punti: Object.fromEntries(ids.map((id) => [id, 0])),
    };
    nextQuestion(gs, Date.now());
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (a.type === 'answer' && gs.phase === 'domanda' && a.n === gs.n && !gs.answers[pid] && Number.isInteger(a.i) && a.i >= 0 && a.i < 4) {
      const now = Date.now();
      gs.answers[pid] = { i: a.i, t: Math.max(0, now - gs.startAt) };
      if (gs.ids.every((id) => gs.answers[id])) close(gs, now);
    }
  },

  host(gs, a, ctx) {
    const now = Date.now();
    if (a.type === 'close' && gs.phase === 'domanda' && a.n === gs.n) close(gs, now);
    if (a.type === 'next' && gs.phase === 'svela' && a.n === gs.n) {
      const full = gs.ids.filter((id) => gs.slices[id].length === CATEGORIE.length);
      const lim = gs.s.max === 'pizza' ? 0 : Number(gs.s.max);
      if ((gs.s.max === 'pizza' && full.length) || (lim && gs.n >= lim)) finish(gs);
      else nextQuestion(gs, now);
    }
    if (a.type === 'stop' && gs.phase !== 'fine') finish(gs);
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(perRivincita(gs, ctx, this.min), gs.s);
      Object.keys(gs).forEach((k) => delete gs[k]);
      Object.assign(gs, fresh);
    }
  },

  tick(gs, now) {
    if (gs.phase === 'ruota' && now >= gs.spinUntil) {
      gs.phase = 'domanda';
      gs.startAt = now;
      gs.endsAt = now + gs.T;
      return true;
    }
    if (gs.phase === 'domanda' && now >= gs.endsAt) { close(gs, now); return true; }
    return false;
  },

  skipTurn(gs, ctx) {
    // Chi è uscito non blocca la domanda: si chiude con chi ha risposto.
    if (gs.phase === 'domanda') close(gs, Date.now());
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const v = { phase: gs.phase, n: gs.n, cat: gs.cat, mine: gs.slices[pid].slice(), score: gs.punti[pid] };
    if (gs.phase === 'domanda') {
      v.q = gs.q;
      v.opts = gs.opts;
      v.left = gs.endsAt - Date.now();
      v.my = gs.answers[pid] ? gs.answers[pid].i : null;
    }
    if (gs.phase === 'svela') {
      v.q = gs.q;
      v.opts = gs.opts;
      v.correct = gs.correct;
      v.my = gs.answers[pid] ? gs.answers[pid].i : null;
      v.pts = gs.res.pts[pid] || 0;
      v.got = gs.res.newSlice.includes(pid);
      if (v.my !== null) v.fx = { k: 'q' + gs.n, kind: v.my === gs.correct ? 'ok' : 'ko', msg: v.my === gs.correct ? 'Risposta giusta' : 'Risposta sbagliata' };
    }
    if (gs.phase === 'fine') {
      v.place = gs.podio.findIndex((g) => g.includes(pid)) + 1;
      v.winners = gs.podio[0];
    }
    return v;
  },

  boardFlash(gs, ctx) {
    if (gs.phase !== 'svela' || !gs.res) return null;
    const first = gs.res.right[0];
    if (!first || !ctx.P[first]) return { k: 'n' + gs.n, text: 'Nessuno!', sub: 'questa era difficile', tone: 'bad' };
    return null;
  },

  board(gs, ctx) {
    const { P } = ctx;
    const c = CAT[gs.cat];
    const scoreboard = h('ol', { class: 'pzboard' }, [...gs.ids].sort((a, b) => (gs.slices[b].length - gs.slices[a].length) || (gs.punti[b] - gs.punti[a])).filter((id) => P[id]).map((id) =>
      h('li', { class: 'pzboard__row' + (gs.phase === 'domanda' && gs.answers[id] ? ' is-done' : '') },
        pizza(gs.slices[id], { size: 44 }), playerChip(P[id]), h('strong', { class: 'pzboard__pts' }, String(gs.punti[id])))));
    if (gs.phase === 'ruota') {
      return h('section', { class: 'stage stage--spicchi' },
        h('p', { class: 'kicker' }, `Domanda ${gs.n}${gs.s.max !== 'pizza' ? ' di ' + gs.s.max : ''}`),
        h('div', { class: 'spin-row' }, ruota(gs, 'pz' + gs.n + ':' + gs.q.length), scoreboard));
    }
    if (gs.phase === 'domanda' || gs.phase === 'svela') {
      const sv = gs.phase === 'svela';
      return h('section', { class: 'stage stage--spicchi', style: { '--cat': c.color } },
        h('div', { class: 'qhead' },
          h('span', { class: 'qcat' }, c.name),
          sv ? h('span', { class: 'qcount' }, `${gs.res.right.length} su ${gs.ids.length} giuste`) : countdown(gs.endsAt - Date.now(), 'countdown--quiz')),
        h('h1', { class: 'qtext' }, gs.q),
        h('ol', { class: 'qopts' }, gs.opts.map((o, i) => h('li', { class: 'qopt qopt--' + i + (sv && i === gs.correct ? ' is-right' : '') + (sv && i !== gs.correct ? ' is-off' : '') },
          h('span', { class: 'qopt__l', 'aria-hidden': 'true' }, LETTERE[i]), h('span', { class: 'qopt__t' }, o),
          sv ? h('span', { class: 'qopt__who' }, gs.ids.filter((id) => gs.answers[id] && gs.answers[id].i === i && P[id]).map((id) => token(P[id], { size: 'sm' }))) : null))),
        sv && gs.res.right.length ? h('p', { class: 'lead qfast' }, `Più veloce: ${P[gs.res.right[0]] ? P[gs.res.right[0]].name : ''}`, gs.res.newSlice.length ? `. Esame di ${c.name.toLowerCase()} passato da ${gs.res.newSlice.filter((id) => P[id]).map((id) => P[id].name).join(', ')}` : '') : null,
        scoreboard,
        h('div', { class: 'actions' },
          sv ? button(gs.s.max === 'pizza' && gs.ids.some((id) => gs.slices[id].length === 6) ? 'Proclamazione' : 'Prossima domanda', () => ctx.act({ type: 'next', n: gs.n }), { kind: 'primary' })
            : button('Chiudi adesso', () => ctx.act({ type: 'close', n: gs.n }), { kind: 'ghost' }),
          button('Finisci qui', () => ctx.act({ type: 'stop' }), { kind: 'ghost' })));
    }
    const win = gs.podio[0].filter((id) => P[id]);
    return h('section', { class: 'stage stage--spicchi' },
      h('p', { class: 'kicker' }, win.length && gs.slices[win[0]].length === 6 ? 'Centodieci e lode' : 'Fine della sessione'),
      h('h1', { class: 'display' }, !win.length ? 'Fine' : gs.slices[win[0]].length === 6
        ? `${win.length > 1 ? 'Si laureano' : 'Si laurea'} ${win.map((id) => P[id].name).join(' e ')}`
        : `${win.length > 1 ? 'Vincono' : 'Vince'} ${win.map((id) => P[id].name).join(' e ')}`),
      h('div', { class: 'pzwin' }, win.map((id) => h('div', { class: 'pzwin__one' }, pizza(gs.slices[id], { size: 180 }), token(P[id], { size: 'lg' })))),
      scoreboard,
      h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
  },

  phone(v, send, ctx) {
    const { P, me } = ctx;
    const c = CAT[v.cat];
    if (v.phase === 'ruota') {
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('p', { class: 'kicker' }, `Domanda ${v.n}`),
        h('h1', { class: 'display' }, 'Gira la ruota...'),
        pizza(v.mine, { size: 150, cls: 'pizza--me' }),
        h('p', { class: 'lead' }, `${v.mine.length} esami su 6, ${v.score} punti`));
    }
    if (v.phase === 'domanda') {
      const done = v.my !== null;
      return h('div', { class: 'phone-stage phone-stage--quiz', style: { '--cat': c.color } },
        h('div', { class: 'qhead' }, h('span', { class: 'qcat' }, c.name), countdown(v.left, 'countdown--quizphone')),
        h('p', { class: 'qtext qtext--phone' }, v.q),
        h('div', { class: 'qbtns' }, v.opts.map((o, i) => h('button', {
          type: 'button', class: 'qbtn qopt--' + i + (v.my === i ? ' is-mine' : '') + (done && v.my !== i ? ' is-off' : ''), disabled: done ? true : null,
          onClick: () => send({ type: 'answer', i, n: v.n }),
        }, h('span', { class: 'qopt__l', 'aria-hidden': 'true' }, LETTERE[i]), h('span', null, o)))),
        h('p', { class: 'hint', role: 'status' }, done ? 'Risposta data. Vediamo gli altri...' : 'Tocca la risposta giusta. Si può rispondere una volta sola.'));
    }
    if (v.phase === 'svela') {
      const right = v.my === v.correct;
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('h1', { class: 'display' }, v.my === null ? 'Tempo scaduto' : right ? 'Giusta!' : 'Sbagliata'),
        h('p', { class: 'lead' }, 'Era: ', h('strong', null, v.opts[v.correct])),
        right ? h('p', { class: 'qgain' }, `+${v.pts} punti`, v.got ? ` ed esame di ${c.name.toLowerCase()} passato` : '') : null,
        pizza(v.mine, { size: 150, cls: 'pizza--me' + (v.got ? ' is-new' : '') }),
        h('p', { class: 'hint' }, `${v.mine.length} esami su 6, ${v.score} punti`));
    }
    const win = (v.winners || []).includes(me);
    return h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, win ? (v.mine.length === 6 ? '110 e lode!' : 'Hai vinto!') : `Sei ${v.place}°`),
      pizza(v.mine, { size: 170, cls: 'pizza--me' }),
      h('p', { class: 'lead' }, `${v.mine.length} esami passati, ${v.score} punti`));
  },
};
