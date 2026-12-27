// Regole che si erano inceppate, da non far tornare indietro:
// rivincita con chi è arrivato dopo, rotazione di chi descrive e mima, banco mai sotto zero,
// Asso con un vincitore sempre, un indizio per ognuno nella Fuga.
//   node test/regole-casa.mjs
const gioco = async (id) => (await import(`../js/games/${id}.js`)).default;
const gente = (n) => Array.from({ length: n }, (_, i) => 'p' + i);
const ctxDi = (ids) => ({ P: Object.fromEntries(ids.map((id) => [id, { id, name: id, connected: true }])), activeIds: () => ids, onlineIds: () => ids, mine: () => ({}) });
const opzioni = (g) => Object.fromEntries((g.settings || []).map((s) => [s.key, s.def]));
let male = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) male += 1; };

for (const id of ['asso', 'botta', 'lupi', 'maledizione', 'mercante', 'ncc', 'patata', 'perfido', 'scarabocchi', 'settemezzo', 'spicchi', 'storie', 'onda']) {
  const g = await gioco(id);
  const s = { ...opzioni(g), ...(id === 'onda' ? { modo: 'insieme' } : {}) };
  const gs = g.setup(gente(6), s, ctxDi(gente(6)));
  gs.phase = 'fine';
  const dopo = [...gente(6).slice(1), 'nuovo']; // uno è uscito, uno è arrivato
  g.host(gs, { type: 'again' }, ctxDi(dopo));
  ok(gs.phase !== 'fine' && gs.ids.length === 6 && gs.ids.includes('nuovo') && !gs.ids.includes('p0'), `${id}: la rivincita prende chi c'è adesso`);
}
for (const id of ['vietato', 'mimo']) {
  const g = await gioco(id);
  for (const n of [4, 8, 12, 15, 16]) {
    const gs = g.setup(gente(n), { secs: '60', turns: '4', lv: 'tutti' }, ctxDi(gente(n)));
    const chi = { A: new Set(), B: new Set() };
    let doppio = false;
    let controllava = null;
    while (gs.phase !== 'vittoria') {
      if (n > 5 && gs.giver === controllava) doppio = true;
      controllava = gs.judge;
      chi[gs.active].add(gs.giver);
      g.action(gs, gs.giver, { type: 'go' }); g.host(gs, { type: 'stop' }); g.host(gs, { type: 'next' });
    }
    ok(['A', 'B'].every((t) => chi[t].size === Math.min(4, gs.teams[t].length)) && !doppio, `${id} in ${n}: tocca a persone diverse`);
  }
}
{
  const g = await gioco('settemezzo');
  let sotto = 0; let somma = 0;
  for (let k = 0; k < 200; k++) {
    const gs = g.setup(gente(12), { fagioli: '20', giri: '1' }, ctxDi(gente(12)));
    for (let giri = 0; gs.phase !== 'fine' && giri < 3000; giri++) {
      if (gs.phase === 'puntate') for (const p of gs.players) g.action(gs, p, { type: 'bet', n: Math.min(5, gs.beans[p]), hn: gs.hn });
      else if (gs.phase === 'conti') g.host(gs, { type: 'next', hn: gs.hn });
      else { const p = gs.phase === 'banco' ? gs.bank : gs.players[gs.pos]; g.action(gs, p, { type: Math.random() < 0.5 ? 'card' : 'stay', n: gs.cards[p].length, hn: gs.hn }); }
      if (Object.values(gs.beans).some((b) => b < 0)) sotto += 1;
      if (Object.values(gs.beans).reduce((a, b) => a + b, 0) !== 240) somma += 1;
    }
  }
  ok(!sotto && !somma, 'settemezzo: nessuno sotto zero e i fagioli tornano sempre');
}
{
  const g = await gioco('asso');
  let senza = 0;
  for (let k = 0; k < 500; k++) {
    const gs = g.setup(gente(4), { vite: '2' }, ctxDi(gente(4)));
    while (gs.phase !== 'fine') { if (gs.phase === 'giro') g.action(gs, gs.seq[gs.pos], { type: 'keep', hn: gs.hn }); else g.host(gs, { type: 'next', hn: gs.hn }); }
    if (!gs.winner) senza += 1;
  }
  ok(!senza, 'asso: un vincitore c\'è sempre');
}
{
  const g = await gioco('escape');
  let vuoti = 0; let persi = 0;
  for (let k = 0; k < 200; k++) for (const n of [2, 7, 15, 20]) {
    const c = ctxDi(gente(n));
    const gs = g.setup(gente(n), { storia: 'caso', livello: 'medio', squadre: 'una' }, c);
    gs.run.forEach((z, i) => {
      const f = gs.teams.A.map((p) => g.myFrags(gs, 'A', p, i, c.P));
      if (n >= z.frags.length && f.some((x) => !x.length)) vuoti += 1;
      if (new Set(f.flat()).size !== new Set(z.frags).size) persi += 1;
    });
  }
  ok(!vuoti && !persi, 'fuga: ognuno ha un indizio e nessun indizio va perso');
}
console.log(male ? `${male} PROBLEMI` : 'TUTTO OK');
process.exit(male ? 1 : 0);
