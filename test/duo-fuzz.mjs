// Prova a rompere i giochi nuovi: azioni a caso, fuori turno, malformate.
// Controlla che non ci siano eccezioni e che nessun telefono veda i segreti dell'altro.
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };

const games = {};
for (const id of ['sincronia', 'dadi', 'codice', 'navale', 'telepatia']) games[id] = (await import(`../js/games/${id}.js`)).default;

const junk = [null, undefined, -1, 1e9, 'x', {}, [], NaN, '<b>', { $gt: 1 }, 2.5, '0', true];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const num = () => (Math.random() < 0.7 ? Math.floor(Math.random() * 70) : pick(junk));
const code = () => (Math.random() < 0.8 ? Array.from({ length: Math.random() < 0.9 ? 4 : 5 }, () => Math.floor(Math.random() * 6)) : pick(junk));

const ACTS = {
  sincronia: (gs) => [{ type: 'answer', text: pick(['mela', 'Mele', 'pera', '', pick(junk), 'x'.repeat(500)]), r: Math.random() < 0.8 ? gs.round : num() }],
  dadi: (gs) => [{ type: 'bid', q: num() % 12, f: Math.floor(Math.random() * 8), round: Math.random() < 0.85 ? gs.round : num() }, { type: 'call', round: gs.round }, { type: 'bid', q: pick(junk), f: pick(junk), round: gs.round }],
  codice: (gs) => [{ type: 'code', code: code() }, { type: 'guess', code: code(), n: Math.random() < 0.8 ? (gs.guesses[gs.turn || 'A'] || []).length : num() }],
  navale: (gs) => [{ type: 'shuffle' }, { type: 'ready' }, { type: 'fire', cell: Math.random() < 0.8 ? Math.floor(Math.random() * 64) : pick(junk), n: Math.random() < 0.8 ? Object.keys(gs.shots[gs.turn]).length : num() }],
  telepatia: (gs) => [{ type: 'clue', text: pick(['caldo', '', pick(junk)]), round: gs.round }, { type: 'dial', v: Math.random() < 0.8 ? Math.random() * 120 - 10 : pick(junk), round: gs.round }, { type: 'lock', round: Math.random() < 0.8 ? gs.round : num() }],
};
const HOST = {
  sincronia: (gs) => [{ type: 'reveal' }, { type: 'merge', g: Math.floor(Math.random() * 4), r: gs.round }, { type: 'next', r: gs.round }],
  dadi: (gs) => [{ type: 'next', round: gs.round }, { type: 'again' }],
  codice: () => [{ type: 'again' }],
  navale: () => [{ type: 'again' }],
  telepatia: (gs) => [{ type: 'skip', round: gs.round }, { type: 'next', round: gs.round }, { type: 'again' }],
};

function leaks(id, gs, pid, v) {
  const s = JSON.stringify(v);
  if (id === 'dadi') {
    for (const o of gs.ids) if (o !== pid && gs.phase === 'puntata' && s.includes(JSON.stringify(gs.dice[o])) && JSON.stringify(gs.dice[o]) !== JSON.stringify(gs.dice[pid])) {
      if (v.mine && JSON.stringify(v.mine) === JSON.stringify(gs.dice[o])) continue;
      return 'dadi altrui';
    }
    if (s.includes('"dice"')) return 'campo dice';
  }
  if (id === 'codice' || id === 'navale') {
    const t = games[id].teamOf(gs, pid);
    const o = t === 'A' ? 'B' : 'A';
    if (id === 'codice' && gs.phase !== 'fine' && gs.codes[o] && v.reveal) return 'codice altrui';
    if (id === 'codice' && s.includes('"codes"')) return 'campo codes';
    if (id === 'navale') {
      if (s.includes('"fleets"')) return 'campo fleets';
      if (JSON.stringify(v.fleet) !== JSON.stringify(gs.fleets[t].map((x) => x.cells))) return 'flotta sbagliata';
    }
  }
  if (id === 'telepatia' && v.role === 'guesser' && gs.phase !== 'rivela' && v.target !== null) return 'bersaglio visibile';
  if (id === 'sincronia' && gs.phase === 'scrivi' && s.includes('"answers"')) return 'risposte visibili';
  return null;
}

let problems = 0;
let ends = {};
for (const [id, g] of Object.entries(games)) {
  ends[id] = 0;
  for (let run = 0; run < 400; run++) {
    const n = id === 'codice' || id === 'navale' ? pick([2, 2, 3, 4]) : pick([2, 3, 5]);
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const ctx = { activeIds: () => ids, P: {}, act: () => {}, toLobby: () => {} };
    const s = Object.fromEntries((g.settings || []).map((x) => [x.key, pick(x.options)[0]]));
    let gs;
    try { gs = g.setup(ids, s, ctx); } catch (e) { console.log(id, 'setup', e); problems++; continue; }
    for (let step = 0; step < 600; step++) {
      try {
        if (Math.random() < 0.15) g.host(gs, pick(HOST[id](gs)), ctx);
        else {
          const who = Math.random() < 0.97 ? pick(ids) : pick(['intruso', '__proto__', 'constructor']);
          g.action(gs, who, pick(ACTS[id](gs)), ctx);
        }
        JSON.parse(JSON.stringify(gs)); // lo stato deve restare salvabile
        for (const pid of ids) {
          const v = g.view(gs, pid, ctx);
          const bad = v && leaks(id, gs, pid, v);
          if (bad) { console.log(id, 'FUGA', bad, gs.phase); problems++; break; }
        }
        if (g.view(gs, 'intruso', ctx) !== null) { console.log(id, 'intruso vede'); problems++; }
      } catch (e) { console.log(id, 'ECCEZIONE', e.message, e.stack.split('\n')[1]); problems++; break; }
      if (gs.phase === 'fine') { ends[id]++; break; }
    }
    // invarianti
    if (id === 'dadi' && Object.values(gs.count).some((c) => c < 0)) { console.log('dadi conteggio negativo'); problems++; }
    if (id === 'codice' && Math.abs(gs.guesses.A.length - gs.guesses.B.length) > 1) { console.log('codice tentativi squilibrati'); problems++; }
    if (id === 'codice' && gs.phase === 'fine' && gs.winner !== 'nessuno' && gs.winner !== 'pari') {
      const w = gs.winner; const l = w === 'A' ? 'B' : 'A';
      if (gs.guesses[l].length < gs.guesses[w].length && gs.guesses[l].length < gs.max) { console.log('codice: il perdente ha avuto meno tentativi'); problems++; }
    }
    if (id === 'telepatia' && (gs.dial < 0 || gs.dial > 100 || !Number.isFinite(gs.dial))) { console.log('lancetta fuori scala'); problems++; }
  }
}
console.log('partite finite:', ends);
console.log(problems ? `PROBLEMI: ${problems}` : 'nessun problema');
