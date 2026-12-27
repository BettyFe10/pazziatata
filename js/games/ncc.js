import { h, button, token, playerChip, shuffle, countdown, perRivincita } from '../ui.js';
import { play, buzz } from '../sfx.js';

export const CATEGORIE = {
  classiche: ['Nomi', 'Cose', 'Città', 'Animali', 'Fiori e frutti'],
  complete: ['Nomi', 'Cose', 'Città', 'Animali', 'Fiori e frutti', 'Mestieri', 'Nazioni', 'Cibi'],
  feste: ['Nomi', 'Cose', 'Città', 'Cibi', 'Regali', 'Cantanti', 'Film'],
};
// lettere con cui si gioca davvero in italiano
export const LETTERE = 'ABCDEFGILMNOPRSTUV'.split('');

export const pulisci = (s) => String(typeof s === 'string' ? s : '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
const valida = (txt, lettera) => {
  const p = pulisci(txt);
  return p.length >= 2 && p[0] === lettera.toLowerCase();
};

function newRound(gs) {
  if (!gs.letters.length) gs.letters = shuffle(LETTERE);
  gs.letter = gs.letters.pop();
  gs.ans = Object.fromEntries(gs.ids.map((id) => [id, {}]));
  gs.flags = {}; // "pid|cat" -> elenco di chi dice che non vale
  gs.phase = 'scrivi';
  gs.endsAt = Date.now() + gs.secs * 1000;
  gs.stopBy = null;
  gs.pts = null;
}

// In due il voto di uno solo non può annullare: la risposta contestata vale metà.
function score(gs) {
  const pts = Object.fromEntries(gs.ids.map((id) => [id, {}]));
  const judges = gs.ids.length - 1;
  const flags = (id, cat) => (gs.flags[id + '|' + cat] || []).length;
  for (const cat of gs.cats) {
    const ok = gs.ids.filter((id) => valida(gs.ans[id][cat], gs.letter) && !(judges > 1 && flags(id, cat) * 2 > judges));
    for (const id of gs.ids) {
      if (!ok.includes(id)) { pts[id][cat] = 0; continue; }
      const mine = pulisci(gs.ans[id][cat]);
      const same = ok.filter((o) => o !== id && pulisci(gs.ans[o][cat]) === mine).length;
      let p = ok.length === 1 ? 20 : same ? 5 : 10;
      if (judges === 1 && flags(id, cat)) p = Math.round(p / 2);
      pts[id][cat] = p;
    }
  }
  return pts;
}

// Quando qualcuno dice Stop lo si vede su ogni telefono, ovunque si sia arrivati a scrivere:
// una fascia fissa in alto con il nome e i secondi che restano.
function stopBanner(who, left) {
  return h('div', { class: 'ncc-stop', role: 'alert' },
    h('strong', null, `${who} ha finito!`), h('span', null, 'Stop: ultimi secondi'), countdown(left, 'countdown--inline ncc-stop__cd'));
}

export default {
  id: 'ncc',
  name: 'Nomi, cose, città',
  blurb: 'Il classico con carta e penna, ma la penna è il telefono.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'Esce una lettera. Ognuno scrive sul telefono una parola per ogni colonna: un nome, una cosa, una città e così via.',
    'Chi ha riempito tutto può gridare Stop: gli altri hanno ancora 10 secondi.',
    'Poi tutte le risposte compaiono sulla TV e sui telefoni. Se più della metà degli altri dice che una risposta non vale, vale zero. In due, una risposta contestata vale la metà.',
    'Punti: 10 per una risposta valida, 5 se un altro ha scritto la stessa, 20 se sei l\'unico ad aver trovato qualcosa in quella colonna.',
  ],
  settings: [
    { key: 'cats', label: 'Colonne', def: 'classiche', options: [['classiche', 'Classiche: nomi, cose, città, animali, fiori e frutti'], ['complete', 'Complete: anche mestieri, nazioni e cibi'], ['feste', 'Feste: cibi, regali, cantanti, film']] },
    { key: 'secs', label: 'Tempo massimo', def: '120', options: [['90', '1 minuto e mezzo'], ['120', '2 minuti'], ['180', '3 minuti']] },
    { key: 'rounds', label: 'Lettere', def: '3', options: [['3', '3'], ['5', '5'], ['8', '8']] },
  ],

  setup(ids, s) {
    const gs = { ids, s, cats: CATEGORIE[s.cats] || CATEGORIE.classiche, secs: Number(s.secs) || 120, rounds: Number(s.rounds) || 3, round: 0, letters: shuffle(LETTERE), total: Object.fromEntries(ids.map((id) => [id, 0])) };
    newRound(gs);
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || a.r !== gs.round) return;
    if (a.type === 'fill' && (gs.phase === 'scrivi' || gs.phase === 'stop') && a.ans && typeof a.ans === 'object') {
      for (const cat of gs.cats) {
        if (typeof a.ans[cat] === 'string') gs.ans[pid][cat] = a.ans[cat].slice(0, 40);
      }
      if (a.stop && gs.phase === 'scrivi' && gs.cats.every((c) => valida(gs.ans[pid][c], gs.letter))) {
        gs.phase = 'stop';
        gs.stopBy = pid;
        gs.endsAt = Math.min(gs.endsAt, Date.now() + 10000);
      }
    }
    if (a.type === 'flag' && gs.phase === 'verifica' && typeof a.k === 'string') {
      const [owner, cat] = a.k.split('|');
      if (!gs.ids.includes(owner) || owner === pid || !gs.cats.includes(cat)) return;
      const list = gs.flags[a.k] || (gs.flags[a.k] = []);
      const i = list.indexOf(pid);
      if (i >= 0) list.splice(i, 1); else list.push(pid);
    }
  },

  tick(gs, now) {
    if ((gs.phase === 'scrivi' || gs.phase === 'stop') && now >= gs.endsAt) {
      gs.phase = 'verifica';
      return true;
    }
    return false;
  },

  host(gs, a, ctx) {
    if (a.type === 'count' && gs.phase === 'verifica' && a.r === gs.round) {
      gs.pts = score(gs);
      for (const id of gs.ids) gs.total[id] += gs.cats.reduce((s, c) => s + gs.pts[id][c], 0);
      gs.phase = 'punti';
    }
    if (a.type === 'next' && gs.phase === 'punti' && a.r === gs.round) {
      gs.round += 1;
      if (gs.round >= gs.rounds) { gs.phase = 'fine'; return; }
      newRound(gs);
    }
    if (a.type === 'stopnow' && (gs.phase === 'scrivi' || gs.phase === 'stop')) { gs.endsAt = Date.now(); this.tick(gs, Date.now()); }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  view(gs, pid, ctx) {
    if (!gs.ids.includes(pid)) return null;
    const writing = gs.phase === 'scrivi' || gs.phase === 'stop';
    return {
      phase: gs.phase, round: gs.round, rounds: gs.rounds, letter: gs.letter, cats: gs.cats,
      left: writing ? gs.endsAt - Date.now() : 0, stopBy: gs.stopBy, stopByName: gs.stopBy && ctx && ctx.P && ctx.P[gs.stopBy] ? ctx.P[gs.stopBy].name : null,
      mine: gs.ans[pid],
      // le risposte degli altri si vedono solo quando si è smesso di scrivere
      all: writing ? null : gs.ans,
      flags: writing ? null : Object.fromEntries(Object.entries(gs.flags).map(([k, l]) => [k, { n: l.length, me: l.includes(pid) }])),
      pts: gs.pts, total: gs.total, ids: gs.ids,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const ids = gs.ids.filter((id) => P[id]);
    const letter = h('div', { class: 'ncc-letter', 'aria-label': 'Lettera ' + gs.letter }, gs.letter);
    if (gs.phase === 'fine') {
      const top = ids.slice().sort((a, b) => gs.total[b] - gs.total[a]);
      return h('section', { class: 'stage' },
        h('h1', { class: 'display display--huge' }, `Vince ${P[top[0]].name}`),
        h('ol', { class: 'order' }, top.map((id) => h('li', null, playerChip(P[id], { after: `${gs.total[id]} punti` })))),
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'scrivi' || gs.phase === 'stop') {
      const done = ids.filter((id) => gs.cats.every((c) => valida(gs.ans[id][c], gs.letter)));
      return h('section', { class: 'stage stage--center' },
        h('p', { class: 'kicker' }, `Lettera ${gs.round + 1} di ${gs.rounds}`),
        letter,
        countdown(gs.endsAt - Date.now(), 'countdown--board'),
        h('p', { class: 'lead lead--center' }, gs.phase === 'stop' ? `${P[gs.stopBy].name} ha detto Stop! Ultimi secondi.` : `Colonne: ${gs.cats.join(', ')}.`),
        h('div', { class: 'tokens' }, ids.map((id) => h('span', { class: 'ncc-who' + (done.includes(id) ? ' is-done' : '') }, token(P[id], { size: 'sm' }), h('span', null, done.includes(id) ? 'ha finito' : 'scrive')))),
        h('div', { class: 'actions actions--center' }, button('Ferma il tempo', () => ctx.act({ type: 'stopnow' }), { kind: 'ghost' })));
    }
    // tabella delle risposte: verifica e punti
    const k = (id, c) => id + '|' + c;
    const judges = ids.length - 1;
    const table = h('div', { class: 'ncc-wrap' }, h('table', { class: 'ncc-table' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Giocatore')), gs.cats.map((c) => h('th', { scope: 'col' }, c)), gs.phase === 'punti' ? h('th', { scope: 'col' }, 'Punti') : null)),
      h('tbody', null, ids.map((id) => h('tr', null,
        h('th', { scope: 'row' }, playerChip(P[id])),
        gs.cats.map((c) => {
          const txt = gs.ans[id][c] || '';
          const fl = (gs.flags[k(id, c)] || []).length;
          const bad = !valida(txt, gs.letter) || (judges > 1 && fl * 2 > judges);
          return h('td', { class: 'ncc-cell' + (bad ? ' is-bad' : '') },
            h('span', null, txt || '-'),
            gs.phase === 'punti' ? h('small', null, String(gs.pts[id][c])) : (fl ? h('small', null, `${fl} no`) : null));
        }),
        gs.phase === 'punti' ? h('td', { class: 'ncc-tot' }, String(gs.cats.reduce((s, c) => s + gs.pts[id][c], 0))) : null)))));
    return h('section', { class: 'stage' },
      h('div', { class: 'ncc-head' }, letter, h('div', null,
        h('h1', { class: 'display' }, gs.phase === 'verifica' ? 'Valgono tutte?' : 'Punti'),
        h('p', { class: 'lead' }, gs.phase === 'verifica' ? (judges > 1 ? 'Dal telefono toccate le risposte che secondo voi non valgono. Se più della metà degli altri dice no, vale zero.' : 'Dal telefono toccate le risposte che secondo voi non valgono. In due, una risposta contestata vale la metà.') : 'Le risposte barrate valgono zero.'))),
      table,
      h('div', { class: 'actions' }, gs.phase === 'verifica'
        ? button('Conta i punti', () => ctx.act({ type: 'count', r: gs.round }), { kind: 'primary' })
        : button(gs.round + 1 >= gs.rounds ? 'Classifica' : 'Prossima lettera', () => ctx.act({ type: 'next', r: gs.round }), { kind: 'primary' })));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    if (v.phase === 'fine') return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, `${v.total[ctx.me]} punti`), h('p', { class: 'hint' }, 'La classifica è sulla TV.'));
    if (v.phase === 'scrivi' || v.phase === 'stop') {
      const inputs = {};
      let timer = null;
      const collect = () => Object.fromEntries(v.cats.map((c) => [c, inputs[c].value]));
      const push = (stop) => { clearTimeout(timer); send({ type: 'fill', r: v.round, ans: collect(), stop: !!stop }); };
      const stopBtn = button('Stop!', () => push(true), { kind: 'primary', class: 'btn--huge ncc-stopbtn' });
      const check = () => {
        const all = v.cats.every((c) => valida(inputs[c].value, v.letter));
        stopBtn.disabled = !all || v.phase === 'stop' || stopBtn.dataset.locked === '1';
      };
      const fields = v.cats.map((c, i) => {
        const id = `ncc-${v.round}-${i}`;
        const inp = h('input', { class: 'field ncc-field', id, 'data-keep': id, maxlength: '40', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: i === v.cats.length - 1 ? 'done' : 'next', placeholder: `${c} con la ${v.letter}` });
        if (v.mine && typeof v.mine[c] === 'string' && !inp.value) inp.value = v.mine[c];
        inp.addEventListener('input', () => { check(); clearTimeout(timer); timer = setTimeout(() => push(false), v.phase === 'stop' || stopBtn.dataset.locked === '1' ? 150 : 500); });
        inp.addEventListener('blur', () => push(false));
        inputs[c] = inp;
        return h('label', { class: 'ncc-row', for: id }, h('span', null, c), inp);
      });
      queueMicrotask(check);
      return h('div', { class: 'phone-stage' },
        h('div', { class: 'ncc-top' }, h('span', { class: 'ncc-letter ncc-letter--phone' }, v.letter), countdown(v.left, 'countdown--phone')),
        v.phase === 'stop' ? stopBanner(v.stopByName || (P[v.stopBy] && P[v.stopBy].name) || 'Qualcuno', v.left) : null,
        h('div', { class: 'ncc-form' }, fields),
        stopBtn,
        h('p', { class: 'hint' }, 'Stop si accende quando hai riempito tutte le colonne con la lettera giusta.'));
    }
    // verifica e punti: si vedono tutte le risposte
    const others = v.ids.filter((id) => id !== ctx.me && P[id]);
    return h('div', { class: 'phone-stage' },
      h('h2', { class: 'phone-title' }, v.phase === 'verifica' ? 'Tocca quelle che non valgono' : 'Punti'),
      v.phase === 'punti' ? h('p', { class: 'hint hint--big' }, `Questa lettera: ${v.cats.reduce((s, c) => s + v.pts[ctx.me][c], 0)} punti. In tutto: ${v.total[ctx.me]}.`) : null,
      v.cats.map((c) => h('div', { class: 'ncc-cat' },
        h('p', { class: 'small-title' }, c),
        h('div', { class: 'ncc-list' }, others.map((id) => {
          const txt = (v.all[id] && v.all[id][c]) || '';
          const key = id + '|' + c;
          const f = v.flags[key] || { n: 0, me: false };
          if (!valida(txt, v.letter)) return h('span', { class: 'ncc-ans is-bad' }, `${P[id].name}: ${txt || '-'}`);
          return h('button', {
            type: 'button', class: 'ncc-ans' + (f.me ? ' is-flag' : ''), 'aria-pressed': f.me ? 'true' : 'false', disabled: v.phase !== 'verifica' ? true : null,
            onClick: () => send({ type: 'flag', k: key, r: v.round }),
          }, h('strong', null, txt), h('span', null, ` ${P[id].name}`), f.n ? h('small', null, ` ${f.n} no`) : null);
        })))));
  },

  // mentre si scrive, gli aggiornamenti degli altri non devono ridisegnare i campi
  // Mentre si scrive (anche negli ultimi 10 secondi dopo lo Stop) i campi non si ridisegnano mai:
  // ridisegnarli chiuderebbe la tastiera a chi sta scrivendo.
  patchPhone(root, v, prev) {
    const writing = (x) => x.phase === 'scrivi' || x.phase === 'stop';
    if (!prev || prev.round !== v.round || !writing(prev) || !writing(v)) return false;
    const cd = root.querySelector('.countdown');
    if (cd) cd.dataset.deadline = String(Date.now() + Math.max(0, v.left));
    if (v.phase === 'stop' && !root.querySelector('.ncc-stop')) {
      const who = v.stopByName || 'Qualcuno';
      const top = root.querySelector('.ncc-top');
      const al = stopBanner(who, v.left);
      if (top) top.after(al);
      play('bad'); buzz([200, 80, 200]);
      const st = root.querySelector('.ncc-stopbtn');
      if (st) { st.dataset.locked = '1'; st.disabled = true; }
    }
    return true;
  },
};
