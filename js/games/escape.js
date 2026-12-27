import { h, button, token, countdown, splitTeams, TEAM_NAMES } from '../ui.js';
import { STORIE } from '../content/escape-storie.js';
import { buildRun, LEVELS, isRight } from '../content/escape-gen.js';

const LOCK_AFTER = 3;      // risposte sbagliate di fila prima della pausa
const LOCK_MS = 30000;     // pausa contro i tentativi a raffica
const SKIP_MS = 2 * 60000; // in squadra unica si può saltare un enigma, costa 2 minuti

const storyOf = (gs) => STORIE.find((s) => s.id === gs.storyId);

// Parola scritta in simboli: caselle grandi, una per simbolo, con il numero sotto per potersi capire a voce.
function glyphsEl(g, small) {
  return h('ol', { class: 'glyphs' + (small ? ' glyphs--small' : ''), 'aria-label': `Parola di ${g.length} simboli` },
    g.map((x, i) => h('li', { class: 'glyphs__c' }, h('span', { class: 'glyphs__s' }, x), h('span', { class: 'glyphs__n', 'aria-hidden': 'true' }, String(i + 1)))));
}

// Griglia di lettere con le coordinate (righe A, B, C... e colonne 1, 2, 3...).
function gridEl(rows, small) {
  const n = rows.length;
  return h('table', { class: 'lgrid' + (small ? ' lgrid--small' : ''), 'aria-label': `Griglia ${n} per ${n}` },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Riga')), Array.from({ length: n }, (_, c) => h('th', { scope: 'col' }, String(c + 1))))),
    h('tbody', null, rows.map((row, y) => h('tr', null,
      h('th', { scope: 'row' }, 'ABCDEF'[y]),
      row.split('').map((ch) => h('td', null, ch))))));
}

function fresh(ids, s) {
  const pool = s.storia === 'caso' ? STORIE : s.storia === 'natale' ? STORIE.filter((x) => x.natale) : STORIE.filter((x) => x.id === s.storia);
  const story = (pool.length ? pool : STORIE)[Math.floor(Math.random() * (pool.length || STORIE.length))];
  const lv = LEVELS[s.livello] || LEVELS.facile;
  const two = s.squadre === 'due' && ids.length >= 2;
  const seed = Math.floor(Math.random() * 2 ** 31);
  return {
    ids, s,
    storyId: story.id,
    level: s.livello in LEVELS ? s.livello : 'facile',
    two,
    teams: two ? splitTeams(ids) : { A: ids.slice() },
    run: buildRun(story, s.livello in LEVELS ? s.livello : 'facile', seed),
    prog: { A: 0, B: 0 },
    hintsLeft: { A: lv.hints, B: lv.hints },
    hintShown: { A: {}, B: {} },
    wrong: { A: 0, B: 0 },
    lockUntil: { A: 0, B: 0 },
    skipped: { A: 0, B: 0 },
    later: { A: [], B: [] }, // enigmi saltati, ancora da risolvere
    cur: { A: null, B: null }, // enigma saltato su cui si sta tornando (null = si va avanti)
    doneAt: { A: null, B: null },
    phase: 'intro',
    startedAt: null,
    endsAt: null,
    result: null, // 'vinto' | 'perso' | 'A' | 'B' | 'pari'
    fx: { A: { n: 0, kind: null, title: '' }, B: { n: 0, kind: null, title: '' } }, // ultimo giusto/sbagliato della squadra
  };
}

// Giusto o sbagliato arriva a tutta la squadra, non solo a chi ha scritto: si festeggia (e si sbuffa) insieme.
function mark(gs, t, kind, title) {
  if (!gs.fx) gs.fx = { A: { n: 0, kind: null, title: '' }, B: { n: 0, kind: null, title: '' } };
  gs.fx[t] = { n: gs.fx[t].n + 1, kind, title: title || '' };
  gs.lastFxT = t;
}

function teamOf(gs, pid) {
  if (gs.teams.A.includes(pid)) return 'A';
  if (gs.teams.B && gs.teams.B.includes(pid)) return 'B';
  return null;
}

function finish(gs, now) {
  gs.phase = 'fine';
  if (!gs.two) { gs.result = gs.doneAt.A ? 'vinto' : 'perso'; return; }
  if (gs.doneAt.A && !gs.doneAt.B) gs.result = 'A';
  else if (gs.doneAt.B && !gs.doneAt.A) gs.result = 'B';
  else if (gs.prog.A !== gs.prog.B) gs.result = gs.prog.A > gs.prog.B ? 'A' : 'B';
  else gs.result = 'pari';
  gs.endedAt = now;
}

function fmtTime(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)} minuti e ${s % 60} secondi`;
}

// Gli aiuti sono pochi: il pulsante chiede conferma per non sprecarne uno per sbaglio.
function hintButton(v, send) {
  const label = v.hintsLeft > 0 ? `Chiedi un aiuto (${v.hintsLeft === 1 ? 'resta 1' : `restano ${v.hintsLeft}`})` : 'Aiuti finiti';
  let armed = false;
  let timer = null;
  const b = button(label, () => {
    if (!armed) {
      armed = true;
      b.textContent = 'Sicuro? Tocca ancora per usarlo';
      timer = setTimeout(() => { armed = false; b.textContent = label; }, 3000);
      return;
    }
    clearTimeout(timer);
    send({ type: 'hint', idx: v.idx });
  }, { kind: 'ghost', disabled: v.hintsLeft <= 0 });
  return b;
}

export default {
  id: 'escape',
  name: 'Fuga',
  blurb: 'Escape room: 10 storie, enigmi sparsi sui vostri telefoni, il tempo che corre.',
  min: 1,
  duo: true,
  max: 20,
  minFor: (s) => (s.squadre === 'due' ? 2 : 1),
  rules: [
    'Siete chiusi dentro una storia e dovete uscire prima che finisca il tempo.',
    'Ogni enigma ha degli indizi divisi tra i vostri telefoni: nessuno li ha tutti, bisogna parlarsi. Se siete in tanti, lo stesso indizio può arrivare a più persone.',
    'Chiunque della squadra può scrivere la risposta dal suo telefono. Dopo 3 risposte sbagliate di fila, 30 secondi di pausa.',
    'Gli aiuti sono pochi: Facile 3, Medio 2, Difficile 1. Con una squadra sola si può anche saltare un enigma, ma costa 2 minuti.',
    'A due squadre: stessa storia, stessi enigmi, vince chi esce prima. Se scade il tempo, vince chi è più avanti.',
  ],
  settings: [
    { key: 'storia', label: 'Storia', def: 'caso', options: [['caso', 'A sorpresa'], ['natale', 'A sorpresa, di Natale'], ...STORIE.map((s) => [s.id, s.name + (s.natale ? ' (Natale)' : '')])] },
    { key: 'livello', label: 'Livello', def: 'facile', options: [['facile', 'Facile: 4 enigmi, 20 minuti'], ['medio', 'Medio: 6 enigmi, 35 minuti'], ['difficile', 'Difficile: 8 enigmi, 50 minuti']] },
    { key: 'squadre', label: 'Squadre', def: 'una', options: [['una', 'Tutti insieme contro il tempo'], ['due', 'Due squadre in gara']] },
  ],

  setup(ids, s) { return fresh(ids, s); },

  action(gs, pid, a) {
    const t = teamOf(gs, pid);
    if (!t || gs.phase !== 'gioco') return;
    const now = Date.now();
    if (gs.doneAt[t]) return;
    // "idx" è l'enigma che il telefono aveva davanti: se la squadra è già andata avanti
    // (due risposte giuste quasi insieme, doppio tocco) la richiesta viene ignorata, senza contare un errore.
    if (!gs.later) { gs.later = { A: [], B: [] }; gs.cur = { A: null, B: null }; }
    // tornare a un enigma saltato, o riprendere da dove si era
    if (a.type === 'open') {
      if (gs.later[t].includes(a.idx)) gs.cur[t] = a.idx;
      return;
    }
    if (a.type === 'back') { gs.cur[t] = null; return; }
    const target = gs.cur[t] !== null ? gs.cur[t] : gs.prog[t];
    if (a.idx !== target) return;
    if (a.type === 'answer') {
      if (gs.lockUntil[t] > now) return { error: `Pausa: ancora ${Math.ceil((gs.lockUntil[t] - now) / 1000)} secondi.` };
      const z = gs.run[target];
      const text = String(a.text || '').slice(0, 60);
      if (!text.trim()) return;
      if (isRight(text, z.answers)) {
        if (gs.cur[t] !== null) {
          // enigma saltato risolto: torna indietro un minuto, e si riprende da dove si era
          gs.later[t] = gs.later[t].filter((x) => x !== target);
          gs.cur[t] = null;
          gs.wrong[t] = 0;
          gs.skipped[t] = Math.max(0, gs.skipped[t] - 1);
          if (gs.endsAt) gs.endsAt += SKIP_MS / 2;
          gs.lastLater = { t, title: z.title };
          mark(gs, t, 'ok', z.title);
          return;
        }
        gs.prog[t] += 1;
        gs.wrong[t] = 0;
        gs.lastLater = null;
        mark(gs, t, 'ok', z.title);
        if (gs.prog[t] >= gs.run.length) {
          gs.doneAt[t] = now;
          if (!gs.two || gs.doneAt.A || gs.doneAt.B) finish(gs, now);
        }
        return;
      }
      gs.wrong[t] += 1;
      mark(gs, t, 'ko');
      if (gs.wrong[t] >= LOCK_AFTER) {
        gs.wrong[t] = 0;
        gs.lockUntil[t] = now + LOCK_MS;
        return { error: 'Tre risposte sbagliate di fila: 30 secondi di pausa.' };
      }
      return { error: 'Non è questa. Riprovate.' };
    }
    if (a.type === 'hint') {
      const i = target;
      if (gs.hintShown[t][i] || gs.hintsLeft[t] <= 0) return;
      gs.hintsLeft[t] -= 1;
      gs.hintShown[t][i] = true;
    }
  },

  tick(gs, now) {
    if (gs.phase !== 'gioco') return false;
    if (gs.endsAt && now >= gs.endsAt) { finish(gs, now); return true; }
    // fine della pausa: i telefoni vanno aggiornati per riattivare la risposta
    let changed = false;
    for (const t of ['A', 'B']) if (gs.lockUntil[t] && now >= gs.lockUntil[t]) { gs.lockUntil[t] = 0; changed = true; }
    return changed;
  },

  host(gs, a, ctx) {
    const now = Date.now();
    if (a.type === 'start' && gs.phase === 'intro') {
      gs.phase = 'gioco';
      gs.startedAt = now;
      gs.endsAt = now + LEVELS[gs.level].minutes * 60000;
    }
    if (!gs.later) { gs.later = { A: [], B: [] }; gs.cur = { A: null, B: null }; }
    if (a.type === 'skip' && gs.phase === 'gioco' && !gs.two && !gs.doneAt.A && gs.cur.A === null && a.idx === gs.prog.A) {
      gs.later.A.push(gs.prog.A);
      gs.prog.A += 1;
      gs.skipped.A += 1;
      gs.endsAt -= SKIP_MS;
      gs.wrong.A = 0;
      if (gs.prog.A >= gs.run.length) { gs.doneAt.A = now; finish(gs, now); }
      else if (gs.endsAt <= now) finish(gs, now);
    }
    if (a.type === 'again') Object.assign(gs, fresh(ctx.activeIds(), gs.s));
  },

  // Indizi del telefono: divisi tra i compagni collegati, a rotazione.
  myFrags(gs, t, pid, i, P) {
    const team = gs.teams[t];
    const online = team.filter((id) => !P || !P[id] || P[id].connected !== false);
    const members = online.length ? online : team;
    const at = members.indexOf(pid);
    if (at < 0) return [];
    const z = gs.run[i];
    // più telefoni che indizi: lo stesso indizio va a più persone, così nessuno resta a guardare
    if (z.frags.length && members.length > z.frags.length) return [z.frags[(at + i) % z.frags.length]];
    return z.frags.filter((f, k) => (k + i) % members.length === at);
  },

  view(gs, pid, ctx) {
    const t = teamOf(gs, pid);
    if (!t) return null;
    const story = storyOf(gs);
    const later = (gs.later && gs.later[t]) || [];
    const cur = gs.cur ? gs.cur[t] : null;
    const i = cur !== null && cur !== undefined ? cur : gs.prog[t];
    const z = gs.run[Math.min(i, gs.run.length - 1)];
    const now = Date.now();
    const base = {
      phase: gs.phase, two: gs.two, team: t, story: story.name, level: LEVELS[gs.level].label,
      total: gs.run.length, idx: i, result: gs.result,
    };
    if (gs.phase === 'intro') return { ...base, intro: story.intro };
    if (gs.phase === 'fine') {
      const won = gs.two ? gs.result === t : gs.result === 'vinto';
      return { ...base, outro: story.outro, lose: story.lose, solved: gs.prog[t], other: gs.two ? gs.prog[t === 'A' ? 'B' : 'A'] : null,
        fx: gs.result === 'pari' ? null : { k: 'fine', kind: won ? 'ok' : 'ko', msg: won ? 'Siete fuori!' : 'Tempo scaduto' } };
    }
    const done = !!gs.doneAt[t];
    const f = gs.fx && gs.fx[t];
    return {
      ...base,
      done,
      fx: f && f.n ? { k: f.n, kind: f.kind, msg: f.kind === 'ok' ? `Aperto: ${f.title}` : 'Risposta sbagliata' } : null,
      left: gs.endsAt - now,
      puzzle: done ? null : { title: z.title, text: z.text, prompt: z.prompt, grid: z.grid || null, glyphs: z.glyphs || null },
      // il finale usa codici di enigmi saltati: senza quei codici non si può fare, meglio dirlo
      missing: done || !z.refs ? [] : z.refs.filter((title) => later.some((k) => gs.run[k].title === title)),
      frags: done ? [] : this.myFrags(gs, t, pid, i, ctx && ctx.P),
      hint: !done && gs.hintShown[t][i] ? z.hint : null,
      hintsLeft: gs.hintsLeft[t],
      lockLeft: Math.max(0, gs.lockUntil[t] - now),
      notebook: gs.run.slice(0, gs.prog[t]).map((x, k) => ({ title: x.title, code: later.includes(k) ? null : x.shown })),
      lastSolved: gs.lastLater && gs.lastLater.t === t ? gs.lastLater.title : (gs.prog[t] > 0 && !later.includes(gs.prog[t] - 1) ? gs.run[gs.prog[t] - 1].title : null),
      later: later.map((k) => ({ idx: k, title: gs.run[k].title })),
      back: cur !== null && cur !== undefined, mainIdx: gs.prog[t],
      other: gs.two ? gs.prog[t === 'A' ? 'B' : 'A'] : null,
    };
  },

  boardFlash(gs) {
    if (gs.phase !== 'gioco' || !gs.fx) return null;
    const t = gs.lastFxT === 'B' ? 'B' : 'A';
    const f = gs.fx[t];
    if (!f.n || f.kind !== 'ok') return null;
    return { k: t + f.n, text: gs.two ? `${TEAM_NAMES[t]}: aperto!` : 'Aperto!', sub: f.title, tone: 'big', side: gs.two };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const story = storyOf(gs);
    const lv = LEVELS[gs.level];
    const teamBox = (t) => h('div', { class: 'team' },
      h('div', { class: 'team__head' }, h('span', { class: 'team__name' }, gs.two ? TEAM_NAMES[t] : 'La squadra'), h('strong', { class: 'team__pts' }, `${gs.prog[t]}/${gs.run.length}`)),
      h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' }))));

    if (gs.phase === 'intro') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `${lv.label}: ${lv.count} enigmi, ${lv.minutes} minuti, ${lv.hints} ${lv.hints === 1 ? 'aiuto' : 'aiuti'}`),
        h('h1', { class: 'display' }, story.name),
        h('p', { class: 'lead lead--story' }, story.intro),
        h('div', { class: 'kit' },
          h('strong', null, 'Cosa serve'),
          h('p', null, gs.level === 'difficile'
            ? 'Niente da preparare: indizi ed enigmi sono sui telefoni. Per il Difficile tenete carta e penna a portata di mano: ci sono conti e codici da tenere a mente.'
            : 'Niente da preparare: indizi ed enigmi sono sui telefoni. Carta e penna possono aiutare, ma non servono.')),
        h('div', { class: gs.two ? 'teams' : 'teams teams--one' }, (gs.two ? ['A', 'B'] : ['A']).map(teamBox)),
        h('div', { class: 'actions' }, button('Iniziamo: parte il tempo', () => ctx.act({ type: 'start' }), { kind: 'primary' })));
    }

    if (gs.phase === 'fine') {
      const win = gs.result === 'vinto';
      const title = gs.two
        ? (gs.result === 'pari' ? 'Pareggio' : `Esce per prima la ${TEAM_NAMES[gs.result]}`)
        : (win ? 'Siete fuori!' : 'Tempo scaduto');
      const used = gs.two ? null : (win ? fmtTime(gs.doneAt.A - gs.startedAt) : null);
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, story.name),
        h('h1', { class: 'display display--huge' }, title),
        h('p', { class: 'lead lead--story' }, gs.two ? (gs.result === 'pari' ? 'Stessi enigmi risolti, stesso punto. Serve una rivincita.' : story.outro) : (win ? story.outro : story.lose)),
        used ? h('p', { class: 'note' }, `Tempo: ${used}${gs.skipped.A ? `, con ${gs.skipped.A} ${gs.skipped.A === 1 ? 'enigma saltato' : 'enigmi saltati'}` : ''}.`) : null,
        !gs.two && !win ? h('p', { class: 'note' }, `Enigmi risolti: ${gs.prog.A} su ${gs.run.length}.`) : null,
        gs.two ? h('div', { class: 'teams' }, ['A', 'B'].map(teamBox)) : null,
        h('div', { class: 'actions' },
          button('Rigioca (enigmi nuovi)', () => ctx.act({ type: 'again' }), { kind: 'primary' }),
          button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }

    // in gioco
    const clock = countdown(gs.endsAt - Date.now(), 'countdown--esc');
    if (gs.two) {
      return h('section', { class: 'stage stage--center' },
        h('p', { class: 'kicker' }, story.name),
        clock,
        h('div', { class: 'race' }, ['A', 'B'].map((t) => h('div', { class: 'race__lane' },
          h('div', { class: 'race__head' }, h('strong', null, TEAM_NAMES[t]), h('span', null, gs.doneAt[t] ? 'Fuori!' : `Enigma ${gs.prog[t] + 1} di ${gs.run.length}`)),
          h('ol', { class: 'steps', 'aria-label': `Avanzamento ${TEAM_NAMES[t]}` }, gs.run.map((z, k) => h('li', { class: 'steps__dot' + (k < gs.prog[t] ? ' is-done' : k === gs.prog[t] ? ' is-now' : '') }, h('span', { class: 'sr-only' }, k < gs.prog[t] ? 'risolto' : 'da fare')))),
          h('div', { class: 'tokens tokens--tight' }, gs.teams[t].map((id) => token(P[id], { size: 'sm' })))))),
        h('p', { class: 'lead lead--center' }, 'Gli enigmi sono sui vostri telefoni. Parlate piano: gli altri ascoltano.'));
    }
    const later = (gs.later && gs.later.A) || [];
    const back = gs.cur && gs.cur.A !== null;
    const i = back ? gs.cur.A : gs.prog.A;
    const z = gs.run[i];
    return h('section', { class: 'stage stage--esc' },
      h('div', { class: 'esc-top' },
        h('ol', { class: 'steps', 'aria-label': `Enigma ${i + 1} di ${gs.run.length}` }, gs.run.map((x, k) => h('li', { class: 'steps__dot' + (later.includes(k) ? ' is-skip' : k < gs.prog.A ? ' is-done' : '') + (k === i ? ' is-now' : '') }, h('span', { class: 'sr-only' }, later.includes(k) ? 'saltato' : k < gs.prog.A ? 'risolto' : 'da fare')))),
        clock),
      h('div', { class: 'esc-card' },
        h('p', { class: 'kicker' }, back ? `Enigma saltato (${i + 1} di ${gs.run.length}): se lo risolvete vi ridà un minuto` : `Enigma ${i + 1} di ${gs.run.length}`),
        h('h1', { class: 'esc-card__title' }, z.title),
        h('p', { class: 'esc-card__text' }, z.text),
        h('p', { class: 'esc-card__prompt' }, z.prompt),
        z.glyphs ? glyphsEl(z.glyphs) : null,
        z.grid ? gridEl(z.grid) : null,
        gs.hintShown.A[i] ? h('p', { class: 'esc-hint' }, h('strong', null, 'Aiuto: '), z.hint) : null),
      h('p', { class: 'note' }, `Gli indizi sono divisi tra i vostri telefoni. Aiuti rimasti: ${gs.hintsLeft.A}.${later.length ? ` Enigmi saltati da riprendere: ${later.length}, si riaprono dal telefono.` : ''}`),
      back ? null : h('div', { class: 'actions' }, button('Salta questo enigma (−2 minuti, si può riprendere dopo)', () => ctx.act({ type: 'skip', idx: i }), { kind: 'ghost' })));
  },

  phone(v, send) {
    const head = h('p', { class: 'kicker' }, `${v.story}${v.two ? `, ${TEAM_NAMES[v.team]}` : ''}`);
    if (v.phase === 'intro') {
      return h('div', { class: 'phone-stage' }, head,
        h('h2', { class: 'phone-title' }, 'Si sta per partire'),
        h('p', { class: 'hint' }, v.intro),
        h('p', { class: 'hint' }, 'Quando parte il tempo, qui compariranno i tuoi indizi. Leggili ad alta voce alla tua squadra.'));
    }
    if (v.phase === 'fine') {
      let title;
      let text;
      if (!v.two) { title = v.result === 'vinto' ? 'Siete fuori!' : 'Tempo scaduto'; text = v.result === 'vinto' ? v.outro : v.lose; }
      else if (v.result === 'pari') { title = 'Pareggio'; text = 'Stesso punto, serve una rivincita.'; }
      else { title = v.result === v.team ? 'Avete vinto la gara' : 'Gli altri sono usciti prima'; text = `Enigmi risolti: voi ${v.solved}, loro ${v.other}.`; }
      return h('div', { class: 'phone-stage' }, head, h('h2', { class: 'phone-title' }, title), h('p', { class: 'hint' }, text));
    }
    const timer = h('div', { class: 'esc-phone-top' },
      countdown(v.left, 'countdown--escphone'),
      h('span', { class: 'esc-count' }, v.done ? 'Fuori!' : v.back ? `Saltato, ${v.idx + 1} di ${v.total}` : `Enigma ${v.idx + 1} di ${v.total}`),
      v.two ? h('span', { class: 'esc-count' }, `Avversari: ${v.other} di ${v.total}`) : null);
    if (v.done) {
      return h('div', { class: 'phone-stage' }, timer, h('h2', { class: 'phone-title' }, 'Siete usciti!'), h('p', { class: 'hint' }, 'Aspettate l\'altra squadra.'));
    }
    const input = h('input', { class: 'field', 'data-keep': 'esc-ans-' + v.idx + (v.back ? 'b' : ''), id: 'esc-ans', maxlength: '60', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'La risposta della squadra', disabled: v.lockLeft > 0 ? true : null });
    const submit = (e) => { e.preventDefault(); if (input.value.trim()) send({ type: 'answer', text: input.value, idx: v.idx }); };
    return h('div', { class: 'phone-stage' },
      timer,
      v.lastSolved && !v.back ? h('p', { class: 'esc-ok', role: 'status' }, `Risolto: ${v.lastSolved}`) : null,
      v.back ? h('div', { class: 'esc-back' }, h('p', null, 'State riprovando un enigma saltato. Se lo risolvete vi torna un minuto.'),
        button('Torna all\'enigma di prima', () => send({ type: 'back' }), { kind: 'ghost' })) : null,
      h('div', { class: 'esc-pcard' },
        h('h2', { class: 'phone-title' }, v.puzzle.title),
        h('p', { class: 'hint' }, v.puzzle.text),
        h('p', { class: 'esc-pcard__prompt' }, v.puzzle.prompt),
        v.puzzle.glyphs ? glyphsEl(v.puzzle.glyphs, true) : null,
        v.puzzle.grid ? gridEl(v.puzzle.grid, true) : null),
      v.missing && v.missing.length ? h('p', { class: 'esc-hint', role: 'status' }, h('strong', null, 'Attenzione: '), `serve il codice di ${v.missing.map((t) => `«${t}»`).join(' e ')}, che avete saltato. Riprendetelo qui sotto.`) : null,
      h('div', { class: 'esc-frags' },
        h('p', { class: 'esc-frags__label' }, v.frags.length ? 'I tuoi indizi (leggili ad alta voce)' : 'Per questo enigma non hai indizi: aiuta gli altri a ragionare.'),
        v.frags.length ? h('ul', null, v.frags.map((f) => h('li', null, f))) : null),
      v.hint ? h('p', { class: 'esc-hint' }, h('strong', null, 'Aiuto: '), v.hint) : null,
      h('form', { class: 'esc-answer', onSubmit: submit },
        h('label', { class: 'labeled', for: 'esc-ans' }, h('span', null, 'Risposta')),
        input,
        v.lockLeft > 0 ? h('p', { class: 'hint', role: 'status' }, 'Pausa per troppi errori: ', countdown(v.lockLeft, 'countdown--inline'), ' secondi.') : null,
        h('button', { class: 'btn btn--primary', type: 'submit', disabled: v.lockLeft > 0 ? true : null }, 'Prova')),
      !v.hint ? hintButton(v, send) : null,
      !v.back && v.later && v.later.length ? h('div', { class: 'esc-later' },
        h('p', { class: 'small-title' }, 'Enigmi saltati'),
        v.later.map((x) => button(`Riprova «${x.title}»`, () => send({ type: 'open', idx: x.idx }), { kind: 'option' }))) : null,
      v.notebook.length ? h('details', { class: 'rules' }, h('summary', null, 'Taccuino: codici trovati'),
        h('ul', { class: 'rules-list' }, v.notebook.map((n) => h('li', null, `${n.title}: ${n.code === null ? 'saltato, ancora da trovare' : n.code}`)))) : null);
  },
};
