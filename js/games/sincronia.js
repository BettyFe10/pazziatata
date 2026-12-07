import { h, button, token, playerChip, shuffle } from '../ui.js';
import { RICHIESTE } from '../content/sincronia.js';

// Chiave di confronto tollerante: maiuscole, accenti, articoli e singolare/plurale non contano.
const ARTICOLI = new Set(['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'l', 'del', 'della', 'dei', 'delle']);
export function matchKey(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !ARTICOLI.has(w))
    .map((w) => (w.length > 3 && /[aeio]$/.test(w) ? w.slice(0, -1) : w)).join(' ');
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
// Raggruppa le risposte simili; un piccolo errore di battitura (parole da 5 lettere in su) è perdonato.
export function groupAnswers(answers) {
  const groups = [];
  for (const [pid, text] of Object.entries(answers)) {
    const k = matchKey(text);
    let g = groups.find((x) => x.key === k || (k.length >= 5 && x.key.length >= 5 && lev(k, x.key) <= 1));
    if (!g) { g = { key: k, text, ids: [] }; groups.push(g); }
    g.ids.push(pid);
  }
  return groups.sort((a, b) => b.ids.length - a.ids.length);
}

function score(gs) {
  const top = gs.groups[0];
  gs.got = top && top.ids.length >= 2 ? top.ids.length : 0;
}

function recordKey(gs) { return `sgx-record-sincronia-${gs.ids.length}-${gs.rounds}`; }

export default {
  id: 'sincronia',
  name: 'Sincronia',
  blurb: 'Rispondete in segreto alla stessa domanda. Vince la testa comune.',
  min: 2,
  max: 16,
  duo: true,
  rules: [
    'Compare una richiesta, per esempio "un frutto rosso". Ognuno scrive la sua risposta di nascosto.',
    'Si scoprono le risposte: la più scritta vale un punto per ognuno che l\'ha data, se almeno in due ci avete pensato.',
    'Maiuscole, accenti e singolare o plurale non contano. Se due risposte vogliono dire la stessa cosa, il tavolo le può unire.',
    'Si gioca insieme, contro il vostro record.',
  ],
  settings: [
    { key: 'rounds', label: 'Domande', def: '10', options: [['8', '8'], ['10', '10'], ['15', '15']] },
  ],

  setup(ids, s) {
    const rounds = Number(s.rounds) || 10;
    return {
      ids, rounds,
      deck: shuffle(RICHIESTE.map((r, i) => i)).slice(0, rounds),
      round: 0,
      phase: 'scrivi',
      answers: {},
      groups: [],
      got: 0,
      total: 0,
      max: 0,
      history: [],
      record: null,
    };
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || gs.phase !== 'scrivi' || a.type !== 'answer' || a.r !== gs.round) return;
    const t = String(a.text || '').trim().slice(0, 40);
    if (!t) return;
    gs.answers[pid] = t;
    if (gs.ids.every((id) => gs.answers[id])) this.reveal(gs);
  },

  reveal(gs) {
    gs.groups = groupAnswers(gs.answers);
    score(gs);
    gs.phase = 'risultato';
  },

  host(gs, a) {
    if (a.type === 'reveal' && gs.phase === 'scrivi' && Object.keys(gs.answers).length >= 2) this.reveal(gs);
    if (a.type === 'merge' && gs.phase === 'risultato' && a.r === gs.round) {
      // il tavolo decide che una risposta vale come la più scritta (per esempio "pomodoro" e "pomodorino")
      const g = gs.groups[a.g];
      if (g && a.g > 0) {
        gs.groups[0].ids.push(...g.ids);
        gs.groups[0].merged = true;
        gs.groups.splice(a.g, 1);
        score(gs);
      }
    }
    if (a.type === 'next' && gs.phase === 'risultato' && a.r === gs.round) {
      gs.total += gs.got;
      gs.max += Object.keys(gs.answers).length;
      gs.history.push({ q: RICHIESTE[gs.deck[gs.round]], got: gs.got, n: Object.keys(gs.answers).length });
      if (gs.round + 1 >= gs.rounds) {
        gs.phase = 'fine';
        const pct = gs.max ? Math.round((gs.total / gs.max) * 100) : 0;
        gs.pct = pct;
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem(recordKey(gs)) || 'null'); } catch (e) { prev = null; }
        gs.record = prev;
        gs.newRecord = prev === null || pct > prev;
        try { if (gs.newRecord) localStorage.setItem(recordKey(gs), JSON.stringify(pct)); } catch (e) { /* */ }
        return;
      }
      gs.round += 1;
      gs.answers = {};
      gs.groups = [];
      gs.got = 0;
      gs.phase = 'scrivi';
    }
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const mine = gs.groups.find((g) => g.ids.includes(pid));
    return {
      phase: gs.phase, round: gs.round, rounds: gs.rounds,
      q: RICHIESTE[gs.deck[Math.min(gs.round, gs.deck.length - 1)]],
      sent: gs.answers[pid] || null,
      inTop: gs.phase === 'risultato' && gs.got > 0 && mine === gs.groups[0],
      mates: mine ? mine.ids.length - 1 : 0,
      got: gs.got, total: gs.total, max: gs.max, pct: gs.pct, newRecord: gs.newRecord,
      // a distanza la TV non si vede: le risposte arrivano anche sui telefoni, ma solo dopo
      groups: gs.phase === 'risultato' ? gs.groups.map((g) => ({ words: [...new Set(g.ids.map((id) => gs.answers[id]))], ids: g.ids })) : null,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const q = RICHIESTE[gs.deck[Math.min(gs.round, gs.deck.length - 1)]];
    const counter = h('p', { class: 'kicker' }, `Domanda ${gs.round + 1} di ${gs.rounds}. Punti: ${gs.total}`);
    if (gs.phase === 'scrivi') {
      const n = Object.keys(gs.answers).length;
      return h('section', { class: 'stage' }, counter,
        h('h1', { class: 'display' }, q),
        h('p', { class: 'lead' }, 'Scrivete di nascosto la prima cosa che vi viene in mente. L\'obiettivo è scrivere la stessa cosa.'),
        h('div', { class: 'tokens' }, gs.ids.map((id) => playerChip(P[id], { mark: gs.answers[id] ? '✓' : null }))),
        h('div', { class: 'actions' }, button(`Scopri le risposte (${n}/${gs.ids.length})`, () => ctx.act({ type: 'reveal' }), { kind: 'ghost', disabled: n < 2 })));
    }
    if (gs.phase === 'risultato') {
      return h('section', { class: 'stage' }, counter,
        h('h1', { class: 'display' }, q),
        h('p', { class: 'lead' }, gs.got ? `Sincronia: ${gs.got} su ${Object.keys(gs.answers).length}!` : 'Nessuna risposta uguale. Teste diverse.'),
        h('ul', { class: 'syncs' }, gs.groups.map((g, i) => h('li', { class: 'sync' + (i === 0 && gs.got ? ' is-top' : '') },
          h('strong', { class: 'sync__text' }, gs.answers[g.ids[0]]),
          g.ids.length > 1 || g.merged ? h('span', { class: 'sync__also' }, [...new Set(g.ids.map((id) => gs.answers[id]))].slice(1).join(', ')) : null,
          h('span', { class: 'sync__who' }, g.ids.map((id) => token(P[id], { size: 'sm' }))),
          i > 0 && gs.groups[0] ? button(`Vale come «${gs.answers[gs.groups[0].ids[0]]}»`, () => ctx.act({ type: 'merge', g: i, r: gs.round }), { kind: 'ghost', class: 'sync__merge' }) : null))),
        h('div', { class: 'actions' }, button(gs.round + 1 >= gs.rounds ? 'Risultato finale' : 'Prossima domanda', () => ctx.act({ type: 'next', r: gs.round }), { kind: 'primary' })));
    }
    return h('section', { class: 'stage' },
      h('p', { class: 'kicker' }, gs.newRecord ? (gs.record === null ? 'Primo record' : `Nuovo record! Prima era ${gs.record}%`) : `Record da battere: ${gs.record}%`),
      h('h1', { class: 'display display--huge' }, `${gs.pct}% in sintonia`),
      h('p', { class: 'lead' }, `${gs.total} punti su ${gs.max} possibili.`),
      h('ol', { class: 'order' }, gs.history.map((x) => h('li', null, h('span', null, `${x.q}: ${x.got ? `${x.got} su ${x.n}` : 'nessuna'}`)))),
      h('div', { class: 'actions' }, button('Torna alla sala', () => ctx.toLobby(), { kind: 'primary' })));
  },

  phone(v, send, ctx) {
    if (v.phase === 'scrivi') {
      if (v.sent) {
        return h('div', { class: 'phone-stage phone-stage--mid' }, h('p', { class: 'kicker' }, 'Hai scritto'), h('h2', { class: 'phone-title' }, v.sent), h('p', { class: 'hint' }, 'Aspettate gli altri.'));
      }
      const input = h('input', { class: 'field', 'data-keep': 'sync-' + v.round, maxlength: '40', placeholder: 'La tua risposta', autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'La tua risposta' });
      const go = (e) => { e.preventDefault(); if (input.value.trim()) send({ type: 'answer', text: input.value, r: v.round }); };
      return h('form', { class: 'phone-stage', onSubmit: go },
        h('p', { class: 'kicker' }, `Domanda ${v.round + 1} di ${v.rounds}`),
        h('div', { class: 'qcard' }, v.q),
        input,
        h('button', { class: 'btn btn--primary', type: 'submit' }, 'Invia'),
        h('p', { class: 'hint' }, 'Non pensare a cosa è giusto: pensa a cosa scriverebbe l\'altro.'));
    }
    if (v.phase === 'risultato') {
      const P = (ctx && ctx.P) || {};
      return h('div', { class: 'phone-stage' },
        h('h2', { class: 'phone-title' }, v.inTop ? 'Sincronia!' : v.mates ? `In sintonia con ${v.mates}` : 'Testa tua'),
        h('p', { class: 'hint' }, `+${v.got} punti. Punti finora: ${v.total + v.got}`),
        v.groups ? h('ul', { class: 'syncs syncs--phone' }, v.groups.map((g, i) => h('li', { class: 'sync' + (i === 0 && v.got ? ' is-top' : '') },
          h('strong', { class: 'sync__text' }, g.words.join(', ')),
          h('span', { class: 'sync__who' }, g.ids.filter((id) => P[id]).map((id) => token(P[id], { size: 'sm' })))))) : null);
    }
    return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, `${v.pct}% in sintonia`), h('p', { class: 'hint' }, v.newRecord ? 'Nuovo record!' : 'Il risultato è sullo schermo.'));
  },
};
