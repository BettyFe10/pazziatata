// Prova a rompere i giochi nuovi: azioni a caso, fuori turno, malformate.
// Controlla che non ci siano eccezioni e che nessun telefono veda i segreti dell'altro.
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };

const games = {};
// "telepatia" è Onda tutti insieme (onda/insieme.js); Onda a squadre la prova fuzz-tutti
const FILE = { telepatia: 'onda/insieme' };
for (const id of ['sincronia', 'maledizione', 'codice', 'navale', 'telepatia', 'tombola', 'cinque', 'mimo', 'storie', 'patata', 'ncc', 'asso', 'settemezzo', 'briscola', 'lupi', 'spicchi', 'botta', 'perfido', 'scarabocchi', 'mercante']) games[id] = (await import(`../js/games/${FILE[id] || id}.js`)).default;

const MAXSZ = {};
const junk = [null, undefined, -1, 1e9, 'x', {}, [], NaN, '<b>', { $gt: 1 }, 2.5, '0', true];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const num = () => (Math.random() < 0.7 ? Math.floor(Math.random() * 70) : pick(junk));
const code = () => (Math.random() < 0.8 ? Array.from({ length: Math.random() < 0.9 ? 4 : 5 }, () => Math.floor(Math.random() * 6)) : pick(junk));

const ACTS = {
  mercante: (gs, pid) => {
    const au = gs.auction;
    const cards = Object.keys(gs.owner || {});
    const c = pick(cards.length ? cards : ['pizzaiolo']);
    return [
      { type: 'claim' },
      { type: 'open' }, { type: 'stopAsta' }, { type: 'draw', n: (gs.drawn || []).length }, { type: 'reveal', n: gs.revealed },
      { type: 'hammer', aid: au ? au.id : 0 }, { type: 'pass', aid: au ? au.id : 0 },
      { type: 'bid', aid: au ? au.id : 0, p: au ? pick([au.best, au.best + 1, au.best + 5, au.best + 100, -5, 1e9, 2.5, '7', null]) : 1 },
      { type: 'sell', card: c, price: pick([5, 10, 0, -3, 1e6, 2.5, '5', null]) },
      { type: 'unsell', card: c },
      { type: 'buy', card: c, price: gs.offers && gs.offers[c] ? pick([gs.offers[c].price, gs.offers[c].price - 1]) : 5 },
      { type: pick(['buy', 'sell']), card: pick(junk), price: pick(junk) },
    ];
  },
  scarabocchi: (gs, pid) => [
    { type: 'choose', i: Math.random() < 0.85 ? Math.floor(Math.random() * 3) : pick(junk), r: gs.r },
    { type: 'ink', seg: pick(['1:0:1:10,10,20,20', 'C', 'U:1', '9:7:2:' + '5,5,'.repeat(400) + '1,1', '1:9:1:1,1', 'x'.repeat(5000), pick(junk), '1:0:1:<b>']), r: gs.r },
    { type: 'guess', text: pick([gs.word || 'casa', (gs.word || 'casa').toUpperCase(), 'casa', '', '<img src=x onerror=1>', 'x'.repeat(300), pick(junk)]), r: Math.random() < 0.9 ? gs.r : num() },
    { type: 'skip', r: gs.r }],
  perfido: (gs, pid) => [{ type: 'play', k: Math.random() < 0.85 && gs.hands[pid] && gs.hands[pid].length ? pick(gs.hands[pid]) : Math.floor(Math.random() * 400) - 5, r: gs.r }, { type: pick(['write', 'redraw', 'pick', 'next', 'undo']), text: pick(['<b>x</b>', 'ciao', '', 'a'.repeat(300)]), i: Math.floor(Math.random() * 6) - 1, r: Math.random() < 0.9 ? gs.r : num() }],
  botta: (gs) => [{ type: pick(['go', 'swap', 'yes', 'no', 'x']), r: Math.random() < 0.9 ? gs.r : num() }],
  spicchi: (gs) => [{ type: 'answer', i: Math.random() < 0.85 ? Math.floor(Math.random() * 4) : pick(junk), n: Math.random() < 0.9 ? gs.n : num() }],
  asso: (gs) => [{ type: pick(['keep', 'swap', 'deck', 'x']), hn: Math.random() < 0.9 ? gs.hn : num() }],
  settemezzo: (gs) => [{ type: 'bet', n: Math.random() < 0.8 ? 1 + Math.floor(Math.random() * 6) : pick(junk), hn: gs.hn }, { type: pick(['card', 'stay']), n: Math.random() < 0.8 ? ((gs.cards[pick(Object.keys(gs.cards))] || []).length) : num(), hn: gs.hn }],
  briscola: (gs) => [{ type: 'play', k: Math.random() < 0.8 && gs.hands[gs.turn] && gs.hands[gs.turn].length ? pick(gs.hands[gs.turn]) : Math.floor(Math.random() * 45) - 2, tn: Math.random() < 0.9 ? gs.tn : num() }],
  lupi: (gs) => [{ type: 'ready' }, { type: pick(['wolf', 'seer', 'guard', 'fake']), t: Math.random() < 0.85 ? pick(gs.ids) : pick(junk), day: gs.day }, { type: 'vote', t: Math.random() < 0.85 ? pick(gs.ids) : pick(junk), day: gs.day }],
  patata: (gs) => [{ type: 'go', r: gs.round }, { type: 'pass', to: pick([...gs.ids, 'intruso', pick(junk)]), n: Math.random() < 0.8 ? gs.passes : num(), r: gs.round }],
  ncc: (gs) => [{ type: 'fill', r: gs.round, ans: Math.random() < 0.8 ? Object.fromEntries(gs.cats.map((c) => [c, pick([gs.letter + 'abc', gs.letter.toLowerCase() + 'ola', 'zzz', '', pick(junk), 'x'.repeat(300)])])) : pick(junk), stop: Math.random() < 0.3 }, { type: 'flag', k: pick(gs.ids) + '|' + pick(gs.cats), r: gs.round }, { type: 'flag', k: pick(junk), r: gs.round }],
  tombola: (gs) => [{ type: 'pick', i: Math.floor(Math.random() * 8) - 1 }, { type: 'reroll' }, { type: 'seg', seg: pick(['nocciolina', 'mandarino', 'x']) }, { type: 'ready' }, { type: 'mark', c: Math.floor(Math.random() * 3), n: Math.random() < 0.7 && gs.drawn.length ? pick(gs.drawn) : Math.floor(Math.random() * 95) }, { type: 'mark', c: pick(junk), n: pick(junk) }, { type: pick(junk) }],
  cinque: () => [{ type: 'turn', n: 0 }],
  mimo: (gs) => [{ type: 'go' }, { type: 'ok', n: gs.log ? gs.log.length : 0 }, { type: 'pass', n: gs.log ? gs.log.length : 0 }, { type: 'ok', n: num() }],
  storie: (gs) => [{ type: 'ans', v: pick(['si', 'no', 'nc', 'x', pick(junk)]), n: Math.random() < 0.8 ? gs.asked : num(), r: gs.round }, { type: 'undo', n: gs.asked, r: gs.round }, { type: 'hint', h: gs.hints, r: gs.round }, { type: 'solved', who: pick([...gs.ids, 'intruso', '__proto__', pick(junk)]), r: gs.round }, { type: 'giveup', r: gs.round }],
  sincronia: (gs) => [{ type: 'answer', text: pick(['mela', 'Mele', 'pera', '', pick(junk), 'x'.repeat(500)]), r: Math.random() < 0.8 ? gs.round : num() }],
  maledizione: (gs) => [{ type: 'roll', tn: gs.tn }, { type: 'reroll', tn: gs.tn, sel: [0, 1, pick(junk)] }, { type: 'reroll', tn: gs.tn, sel: [Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)] }, { type: pick(['drawc', 'drawa']), tn: gs.tn, sel: pick([null, [0, 1], [9, 9], junk]) }, { type: 'cast', tn: Math.random() < 0.85 ? gs.tn : num(), card: Math.floor(Math.random() * 4), target: pick([...gs.ids, 'intruso', pick(junk)]) }, { type: 'art', tn: gs.tn, card: Math.floor(Math.random() * 4), sel: pick([[0], [0, 1], [7], junk]), u: gs.curses.length ? pick(gs.curses).u : num(), from: pick(gs.ids) }, { type: 'pass', tn: gs.tn }, { type: 'interrompi', u: gs.curses.length ? pick(gs.curses).u : num() }, { type: 'sgarro', u: gs.curses.length ? pick(gs.curses).u : num() }, { type: 'fatto', u: gs.curses.length ? pick(gs.curses).u : num(), kind: pick(['P', 'L', junk]) }],
  codice: (gs) => [{ type: 'code', code: code() }, { type: 'guess', code: code(), n: Math.random() < 0.8 ? (gs.guesses[gs.turn || 'A'] || []).length : num() }],
  navale: (gs) => [{ type: 'shuffle' }, { type: 'ready' }, { type: 'fire', cell: Math.random() < 0.8 ? Math.floor(Math.random() * 64) : pick(junk), n: Math.random() < 0.8 ? Object.keys(gs.shots[gs.turn]).length : num() }],
  telepatia: (gs) => [{ type: 'clue', text: pick(['caldo', '', pick(junk)]), round: gs.round }, { type: 'dial', v: Math.random() < 0.8 ? Math.random() * 120 - 10 : pick(junk), round: gs.round }, { type: 'lock', round: Math.random() < 0.8 ? gs.round : num() }],
};
const HOST = {
  mercante: (gs) => [{ type: 'random' }, { type: 'pick', pid: pick([...gs.ids, 'intruso', null]) }, { type: 'open' }, { type: 'hammer', aid: gs.auction ? gs.auction.id : 0 }, { type: 'pass', aid: gs.auction ? gs.auction.id : 0 }, { type: 'draw', n: (gs.drawn || []).length }, { type: 'reveal', n: gs.revealed }, { type: 'again' }],
  scarabocchi: (gs) => [{ type: 'next', r: gs.r }, { type: 'skip', r: gs.r }, { type: 'again' }],
  perfido: (gs) => [{ type: pick(['open', 'next', 'skipq']), r: gs.r }, { type: 'again' }],
  botta: (gs) => [{ type: pick(['go', 'yes', 'no']), r: gs.r }, { type: 'again' }],
  spicchi: (gs) => [{ type: 'next', n: gs.n }, { type: 'close', n: gs.n }, { type: 'again' }],
  asso: (gs) => [{ type: 'next', hn: gs.hn }, { type: 'again' }],
  settemezzo: (gs) => [{ type: 'next', hn: gs.hn }, { type: 'again' }],
  briscola: () => [{ type: 'again' }],
  lupi: (gs) => [{ type: 'night' }, { type: 'dawn', day: gs.day }, { type: 'vote', day: gs.day }, { type: 'count', day: gs.day }, { type: 'again' }],
  patata: (gs) => [{ type: 'next', r: gs.round }, { type: 'again' }],
  ncc: (gs) => [{ type: 'count', r: gs.round }, { type: 'next', r: gs.round }, { type: 'stopnow' }, { type: 'again' }],
  tombola: (gs) => [{ type: 'begin' }, { type: 'draw', n: gs.drawn.length }, { type: 'draw', n: gs.drawn.length }, { type: 'draw', n: num() }, { type: 'again' }],
  cinque: (gs) => [{ type: 'turn', n: gs.out.length }, { type: 'turn', n: gs.out.length }, { type: 'turn', n: num() }, { type: 'again' }],
  mimo: () => [{ type: 'next' }, { type: 'stop' }, { type: 'reshuffle' }],
  storie: (gs) => [{ type: 'next', r: gs.round }, { type: 'skip', r: gs.round }, { type: 'again' }],
  sincronia: (gs) => [{ type: 'reveal' }, { type: 'merge', g: Math.floor(Math.random() * 4), r: gs.round }, { type: 'next', r: gs.round }],
  maledizione: (gs) => [{ type: 'again' }],
  codice: () => [{ type: 'again' }],
  navale: () => [{ type: 'again' }],
  telepatia: (gs) => [{ type: 'skip', round: gs.round }, { type: 'next', round: gs.round }, { type: 'again' }],
};

function leaks(id, gs, pid, v) {
  const s = JSON.stringify(v);
  if (id === 'maledizione') {
    // le carte in mano degli altri non devono arrivare: si confrontano con la mano di chi guarda
    if (s.includes('"hands"')) return 'campo hands';
        if ((v.hand || []).length !== (gs.hands[pid] || []).length) return 'mano diversa da quella vera';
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
  if (id === 'storie' && pid !== gs.keeper && gs.phase === 'domande' && v.sol) return 'soluzione visibile';
  if (id === 'storie' && pid !== gs.keeper && v.aiuti.length > gs.hints) return 'aiuti non dati visibili';
  if (id === 'mimo' && v.role !== 'giver' && v.card) return 'parola visibile';
  if (id === 'asso' && gs.phase === 'giro' && v.all) return 'carte altrui visibili';
  if (id === 'asso' && v.card !== null && gs.hand[pid] !== v.card) return 'carta sbagliata';
  if ((id === 'settemezzo' || id === 'briscola') && (s.includes('"deck"') || s.includes('"hands"'))) return 'mazzo o mani visibili';
  if (id === 'settemezzo' && v.cards && JSON.stringify(v.cards) !== JSON.stringify(gs.cards[pid])) return 'carte sbagliate';
  if (id === 'perfido') {
    if (s.includes('"hands"') || (v && v.hand && JSON.stringify(v.hand.map((c) => c.k).sort()) !== JSON.stringify([...gs.hands[pid]].sort()))) return 'mano sbagliata o mani altrui visibili';
    if (gs.phase === 'scegli' && v && v.authors) return 'autori visibili prima della scelta';
    if (s.includes('"partial"') && v.partial && JSON.stringify(v.partial.length) !== JSON.stringify(((gs.partial || {})[pid] || []).length)) return 'carte a metà sbagliate';
    // nessuna carta può sparire o duplicarsi: mano + a metà + giocate devono essere tutte diverse
    const all = [...Object.values(gs.hands).flat(), ...Object.values(gs.partial || {}).flat(), ...Object.values(gs.played).flat().filter((x) => typeof x === 'number')];
    if (new Set(all).size !== all.length) return 'carta duplicata';
    if (gs.need === 2 && Object.values(gs.played).some((x) => typeof x === 'number')) return 'una carta sola su domanda da due';
  }
  if (id === 'mercante') {
    // le fiches non si creano e non spariscono: quelle in mano più il piatto (meno quanto già pagato in premi) restano costanti
    if (gs.merchant !== null && gs.beans) {
      const tot = Object.values(gs.beans).reduce((a, b) => a + b, 0) + gs.pot - gs.results.reduce((a, r) => a + r.amount, 0);
      const start = Object.keys(gs.beans).length * gs.s.fiches;
      if (tot !== start) return `fiches sbagliate: ${tot} invece di ${start}`;
      if (Object.values(gs.beans).some((b) => !Number.isInteger(b) || b < 0)) return 'fiches negative o non intere';
      if (gs.owner[gs.merchant]) return 'il mercante ha comprato';
    }
    if (gs.auction && gs.auction.bidder && gs.beans[gs.auction.bidder] < gs.auction.best) return 'offerta oltre le fiches';
    if (v && v.frase && pid !== gs.merchant) return 'battute del mercante a un altro';
    if (gs.phase === 'gira' || gs.phase === 'svela') {
      // i premi coperti non devono arrivare a nessun telefono finché non si scoprono
      const hidden = gs.prizes.filter((c, i) => !gs.results.some((r) => r.place === i + 1));
      if (hidden.some((c) => s.includes('"prizes"') || (v.lastDrawn !== c && JSON.stringify(v).includes('"' + c + '"') && !v.mine.includes(c) && !(v.offers || []).some((o) => o.card === c) && !(v.burnedMine || []).includes(c) && !(v.results || []).some((r) => r.card === c) && !(v.last && v.last.card === c)))) return 'premio coperto visibile';
    }
  }
  if (id === 'scarabocchi') {
    if ((gs.phase === 'scelta' && pid !== gs.drawer && s.includes('"choices"')) || (gs.phase === 'scelta' && gs.choices.some((w) => pid !== gs.drawer && s.includes(JSON.stringify(w))))) return 'parole da scegliere visibili';
    if (gs.phase === 'disegno' && pid !== gs.drawer && !gs.guessed[pid] && (v.word || s.toLowerCase().includes(JSON.stringify(gs.word.toLowerCase())))) return 'parola visibile a chi indovina';
    if (gs.ink && gs.ink.some((x) => typeof x !== 'string' || x.length > 3600)) return 'tratto non valido salvato';
  }
  if (id === 'spicchi' && gs.phase === 'domanda' && v && 'correct' in v) return 'risposta giusta visibile durante la domanda';
  if (id === 'lupi') {
    if (v.allRoles && gs.phase !== 'fine') return 'ruoli visibili';
    if (gs.role[pid] !== 'lupo' && (v.wolfVotes || v.mates.length)) return 'segreti dei lupi visibili';
    if (gs.role[pid] !== 'veggente' && v.seen) return 'visioni della veggente visibili';
    if (v.outRoles && Object.keys(v.outRoles).some((x) => gs.alive[x])) return 'ruolo di un vivo visibile';
  }
  if (id === 'patata' && (s.includes('boomAt') || s.includes('startAt'))) return 'tempo della patata visibile';
  if (id === 'ncc' && (gs.phase === 'scrivi' || gs.phase === 'stop') && v.all) return 'risposte altrui visibili';
  if ((id === 'tombola') && s.includes('"bag"')) return 'sacchetto visibile';
  if (id === 'tombola' && gs.phase !== 'scelta' && s.includes('"offers"')) return 'offerte visibili';
  if ((id === 'cinque') && s.includes('"deck"')) return 'mazzo visibile';
  return null;
}

let problems = 0;
let ends = {};
for (const [id, g] of Object.entries(games)) {
  ends[id] = 0;
  for (let run = 0; run < 400; run++) {
    const n = id === 'lupi' ? pick([5, 6, 8, 11]) : id === 'briscola' ? pick([2, 3, 4]) : id === 'codice' || id === 'navale' ? pick([2, 2, 3, 4]) : pick([2, 3, 5]);
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const ctx = { activeIds: () => ids, P: {}, act: () => {}, toLobby: () => {} };
    const s = Object.fromEntries((g.settings || []).map((x) => [x.key, pick(x.options)[0]]));
    let gs;
    try { gs = g.setup(ids, s, ctx); } catch (e) { console.log(id, 'setup', e); problems++; continue; }
    for (let step = 0; step < 600; step++) {
      try {
        if (Math.random() < (id === 'tombola' || id === 'cinque' ? 0.9 : 0.15)) g.host(gs, pick(HOST[id](gs)), ctx);
        if (g.tick && Math.random() < 0.3) g.tick(gs, Date.now() + 10 * 60 * 1000);
        else {
          const who = Math.random() < 0.97 ? pick(ids) : pick(['intruso', '__proto__', 'constructor']);
          g.action(gs, who, pick(ACTS[id](gs, who)), ctx);
        }
        JSON.parse(JSON.stringify(gs)); // lo stato deve restare salvabile
        for (const pid of ids) {
          const v = g.view(gs, pid, ctx);
          const sz = JSON.stringify(v || null).length; if (sz > (MAXSZ[id] || 0)) MAXSZ[id] = sz;
          const bad = v && leaks(id, gs, pid, v);
          if (bad) { console.log(id, 'FUGA', bad, gs.phase); problems++; break; }
        }
        if (g.view(gs, 'intruso', ctx) !== null) { console.log(id, 'intruso vede'); problems++; }
      } catch (e) { console.log(id, 'ECCEZIONE', e.message, e.stack.split('\n')[1]); problems++; break; }
      if (gs.phase === 'fine') { ends[id]++; break; }
    }
    // invarianti
    if (id === 'maledizione' && Object.values(gs.pts).some((c) => c < 0)) { console.log('maledizione punti negativi'); problems++; }
    if (id === 'codice' && Math.abs(gs.guesses.A.length - gs.guesses.B.length) > 1) { console.log('codice tentativi squilibrati'); problems++; }
    if (id === 'codice' && gs.phase === 'fine' && gs.winner !== 'nessuno' && gs.winner !== 'pari') {
      const w = gs.winner; const l = w === 'A' ? 'B' : 'A';
      if (gs.guesses[l].length < gs.guesses[w].length && gs.guesses[l].length < gs.max) { console.log('codice: il perdente ha avuto meno tentativi'); problems++; }
    }
    if (id === 'tombola') {
      if (new Set(gs.drawn).size !== gs.drawn.length || gs.drawn.length > 90) { console.log('tombola: numeri ripetuti'); problems++; }
      for (const id2 of gs.ids) for (const [ci, mk] of (gs.marks[id2] || []).entries()) if (mk.some((n) => !gs.drawn.includes(n) || !gs.cards[id2][ci].flat().includes(n))) { console.log('tombola: segnato un numero non valido'); problems++; }
      for (const id2 of gs.ids) for (const c of (gs.cards[id2] || [])) {
        if (c.some((r) => r.filter(Boolean).length !== 5)) { console.log('tombola: riga senza 5 numeri'); problems++; }
        const vals = c.flat().filter(Boolean);
        if (new Set(vals).size !== 15 || vals.some((x, i) => { const col = c.findIndex(() => false); return false; })) { console.log('tombola: cartella sbagliata'); problems++; }
        for (let col = 0; col < 9; col++) for (const r of c) { const n = r[col]; if (n && (col === 0 ? n < 1 || n > 9 : col === 8 ? n < 80 || n > 90 : Math.floor(n / 10) !== col)) { console.log('tombola: decina sbagliata', n, col); problems++; } }
      }
      if (gs.phase === 'fine' && !gs.won.Tombola) { console.log('tombola: finita senza tombola'); problems++; }
    }
    if (id === 'cinque' && new Set(gs.out).size !== gs.out.length) { console.log('cinque: carta ripetuta'); problems++; }
    if (id === 'ncc' && gs.pts) for (const id2 of gs.ids) for (const c of gs.cats) if (![0, 3, 5, 10, 20].includes(gs.pts[id2][c])) { console.log('ncc: punti strani'); problems++; }
    if (id === 'ncc') for (const id2 of gs.ids) for (const c of gs.cats) if (gs.ans[id2][c] !== undefined && (typeof gs.ans[id2][c] !== 'string' || gs.ans[id2][c].length > 40)) { console.log('ncc: risposta non pulita'); problems++; }
    if (id === 'asso' && Object.values(gs.lives).some((l) => l < -1)) { console.log('asso: vite sotto zero'); problems++; }
    if (id === 'settemezzo') { const tot = Object.values(gs.beans).reduce((a, b) => a + b, 0); if (tot !== gs.start * gs.ids.length) { console.log('settemezzo: fagioli creati dal nulla', tot); problems++; } }
    if (id === 'briscola' && gs.phase === 'fine' && gs.final.A + gs.final.B !== 120) { console.log('briscola: punti non tornano'); problems++; }
    if (id === 'briscola') { const all = [...gs.deck, ...Object.values(gs.hands).flat(), ...gs.trick.map((x) => x.k), ...gs.taken.A, ...gs.taken.B]; if (all.length !== 40 || new Set(all).size !== 40) { console.log('briscola: carte perse o doppie', all.length); problems++; } }
    if (id === 'lupi' && gs.phase === 'fine' && !gs.winner) { console.log('lupi: finita senza vincitore'); problems++; }
    if (id === 'telepatia' && (gs.dial < 0 || gs.dial > 100 || !Number.isFinite(gs.dial))) { console.log('lancetta fuori scala'); problems++; }
  }
}
console.log('partite finite:', ends);
console.log(problems ? `PROBLEMI: ${problems}` : 'nessun problema');
console.log('vista più grande (caratteri, limite 50000):', MAXSZ);
