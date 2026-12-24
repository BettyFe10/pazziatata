// Regole di Maledizione (quelle di Vudù), una per una, senza browser.
//   node test/maledizione-regole.mjs
import g, { paga } from '../js/games/maledizione.js';
import { MALEDIZIONI, PERMANENTI, ARTEFATTI, puntiLancio, puntiInterruzione } from '../js/content/maledizioni.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('NO  ' + m); } };
const ids = ['a', 'b', 'c', 'd'];
const fresh = (s = { tabellone: '11', mazzo: 'tutte' }, who = ids) => g.setup(who, s);
const C = Object.fromEntries(MALEDIZIONI.map((m) => [m.id, m]));
const F = Array(6).fill(false);
// turno già lanciato con dadi decisi
function dadi(gs, faces) { gs.step = 'azioni'; gs.dice = faces.slice(); gs.burned = faces.map(() => false); }

// pagare
ok(JSON.stringify(paga(['P', 'J', 'P', 'C', 'E'], F, 'PP').sort()) === '[0,2]', 'PP si paga con le due piume, non con il jolly');
ok(paga(['P', 'J', 'S', 'C', 'E'], F, 'PP') && paga(['P', 'J', 'S', 'C', 'E'], F, 'PP').includes(1), 'il jolly non copre la piuma mancante');
ok(paga(['P', 'S', 'S', 'C', 'E'], F, 'PP') === null, 'una piuma sola basta per due');
ok(paga(['C', 'S', 'O', 'E', 'F'], F, 'C*') !== null, 'l\'asterisco non accetta un ingrediente qualsiasi');
ok(paga(['C'], [false], 'C*') === null, 'l\'asterisco si paga senza dadi');
ok(paga(['P', 'P', 'S', 'C', 'E'], [true, false, false, false, false], 'PP') === null, 'i dadi bruciati contano ancora');

// contenuti
const seenIds = new Set();
for (const m of [...MALEDIZIONI, ...PERMANENTI, ...ARTEFATTI]) { ok(!seenIds.has(m.id), 'id doppio ' + m.id); seenIds.add(m.id); }
for (const m of MALEDIZIONI) {
  ok(/^[PCSOEF*]{2,5}$/.test(m.costo), 'costo strano ' + m.id);
  ok(['lancio', 'passa', 'sempre'].includes(m.quando), 'momento strano ' + m.id);
  if (m.quando === 'lancio') ok(/^Prima di lanciare i dadi, /.test(m.d), 'testo "prima di lanciare" mancante ' + m.id);
  if (m.quando === 'passa') ok(/^Prima di passare la bambola, /.test(m.d), 'testo "prima di passare" mancante ' + m.id);
  ok(!/[—–]/.test(m.t + m.d), 'trattino lungo in ' + m.id);
}
ok(PERMANENTI.length === 13 && ARTEFATTI.reduce((s, a) => s + a.n, 0) === 13, 'servono 13 permanenti e 13 artefatti');

// partenza: classico 1 maledizione, veloce 2 + 1 artefatto; famiglia senza 18+
{
  const gs = fresh();
  ok(Object.values(gs.hands).every((h) => h.length === 1 && h[0].k === 'm'), 'nel classico si parte con una maledizione');
  ok(gs.step === 'pronto' && gs.dice.length === 0, 'i dadi sono già lanciati prima del pulsante');
  const gv = fresh({ tabellone: '8', mazzo: 'tutte' });
  ok(gv.goal === 8 && Object.values(gv.hands).every((h) => h.filter((c) => c.k === 'm').length === 2 && h.filter((c) => c.k === 'a').length === 1), 'il veloce non parte con 2 maledizioni e 1 artefatto');
  const gf = fresh({ tabellone: '11', mazzo: 'tranquille' }, Array.from({ length: 20 }, (_, i) => 'p' + i));
  ok([...gf.deck, ...Object.values(gf.hands).flat().map((c) => c.id)].every((id) => !C[id].adult), 'in famiglia compare una carta 18+');
}

// lancio dei dadi con il pulsante, poi le azioni
{
  const gs = fresh();
  const t = gs.turn;
  ok(g.action(gs, t, { type: 'drawc', tn: gs.tn }).error, 'si pesca prima di lanciare i dadi');
  g.action(gs, t, { type: 'roll', tn: gs.tn });
  ok(gs.step === 'azioni' && gs.dice.length === 5 && gs.rollN === 1, 'il lancio non dà 5 dadi');
  g.action(gs, t, { type: 'roll', tn: gs.tn });
  ok(gs.rollN === 1, 'si lancia due volte');
  // rilancio: brucia il primo scelto, rilancia gli altri; si può ripetere
  g.action(gs, t, { type: 'reroll', tn: gs.tn, sel: [0, 1, 2] });
  ok(gs.burned[0] && !gs.burned[1] && gs.rollN === 2, 'il rilancio non brucia un dado');
  ok(g.action(gs, t, { type: 'reroll', tn: gs.tn, sel: [3] }).error, 'si rilancia scegliendo un dado solo');
  g.action(gs, t, { type: 'reroll', tn: gs.tn, sel: [3, 4] });
  ok(gs.burned[3] && gs.rollN === 3, 'il secondo rilancio non funziona');
  // pescare brucia due dadi
  const before = gs.hands[t].length;
  g.action(gs, t, { type: 'drawc', tn: gs.tn });
  ok(gs.hands[t].length === before + 1 && gs.burned.filter(Boolean).length === 4, 'pescare non brucia due dadi');
  ok(g.action(gs, t, { type: 'drawa', tn: gs.tn }).error, 'si pesca con un dado solo');
}

// lanciare: punti, bersaglio, niente doppioni
{
  const gs = fresh();
  const [A, B, Cc] = gs.order;
  dadi(gs, ['P', 'P', 'C', 'C', 'F']);
  gs.hands[A] = [{ k: 'm', id: 'gallina' }, { k: 'm', id: 'tenore' }];
  ok(g.action(gs, A, { type: 'cast', tn: gs.tn, card: 0, target: A }).error, 'ci si maledice da soli');
  g.action(gs, A, { type: 'cast', tn: gs.tn, card: 0, target: B });
  ok(gs.pts[A] === puntiLancio(C.gallina) && gs.bersaglio === B && gs.curses.length === 1, 'lancio senza punti o senza bersaglio');
  ok(gs.hands[A].length === 1 && gs.hands[A][0].id === 'tenore', 'la carta lanciata resta in mano');
  ok(g.action(gs, A, { type: 'cast', tn: gs.tn, card: 0, target: B }).error, 'si maledice chi ha la carta bersaglio');
  g.action(gs, A, { type: 'cast', tn: gs.tn, card: 0, target: Cc });
  ok(gs.bersaglio === Cc && gs.cast.length === 2, 'il bersaglio non passa all\'ultimo colpito');
}

// interruzione: solo chi l'ha lanciata, punti di interruzione, la carta torna in fondo
{
  const gs = fresh();
  const [A, B, Cc] = gs.order;
  gs.curses = [{ u: 7, id: 'nosi', target: B, by: A }];
  ok(g.action(gs, Cc, { type: 'interrompi', u: 7 }).error, 'interrompe chi non l\'ha lanciata');
  const bottom = gs.deck.length;
  g.action(gs, A, { type: 'interrompi', u: 7 });
  ok(!gs.curses.length && gs.pts[A] === puntiInterruzione(C.nosi) && gs.deck.length === bottom + 1 && gs.deck[0] === 'nosi', 'interruzione sbagliata');
  ok(gs.pts[B] === 0, 'chi sgarra perde punti (non deve)');
}

// teschioni e maledizioni permanenti con penalità
{
  const gs = fresh();
  const [A, B, Cc] = gs.order;
  gs.pts[A] = 2;
  gs.curses = [{ u: 1, id: 'nosi', target: B, by: A }];
  g.action(gs, A, { type: 'interrompi', u: 1 }); // +1 -> 3, teschione
  const perm = gs.curses.find((c) => c.perm && c.target === A);
  ok(perm && gs.taken[A] === 1, 'al teschione non arriva la permanente');
  ok(g.action(gs, A, { type: 'sgarro', u: perm.u }) === undefined && gs.log[gs.log.length - 1].k !== 'sgarro', 'ci si segnala da soli');
  const pena = PERMANENTI.find((p) => p.id === perm.id).pena;
  const ptsA = gs.pts[A]; const ptsB = gs.pts[B];
  g.action(gs, B, { type: 'sgarro', u: perm.u });
  if (pena === 'punto') ok(gs.pts[A] === ptsA - 1, 'la penalità "punto" non toglie un punto');
  if (pena === 'regalo') ok(gs.pts[B] === ptsB + 1, 'la penalità "regalo" non dà un punto');
  if (pena === 'dado') ok(gs.malus[A] === 1, 'la penalità "dado" non toglie un dado');
  ok(gs.curses.some((c) => c.u === perm.u), 'la permanente sparisce dopo lo sgarro');
  ok(g.action(gs, B, { type: 'sgarro', u: perm.u }).error, 'si segnala due volte di fila');
  // il dado in meno vale al turno dopo
  gs.malus[gs.turn] = 1;
  g.action(gs, gs.turn, { type: 'roll', tn: gs.tn });
  ok(gs.dice.length === 4 && gs.malus[gs.order[0]] === 0, 'la penalità "dado" non toglie un dado al lancio');
}

// artefatti
{
  const gs = fresh();
  const [A, B] = gs.order;
  dadi(gs, ['P', 'C', 'S', 'O', 'E']);
  gs.hands[A] = [{ k: 'a', id: 'jolly' }, { k: 'a', id: 'extra' }, { k: 'a', id: 'antidoto' }, { k: 'a', id: 'furto' }, { k: 'a', id: 'libero' }, { k: 'a', id: 'rilancio' }];
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0, sel: [2] });
  ok(gs.dice[2] === 'J', 'Polvere di stelle non fa il jolly');
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0 }); // ora l'extra è in posizione 0
  ok(gs.dice.length === 6 && gs.burned.length === 6, 'il sesto dado non arriva');
  gs.curses = [{ u: 3, id: 'nosi', target: A, by: B }];
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0, u: 3 });
  ok(!gs.curses.length && gs.pts[B] === 0, 'l\'antidoto non toglie la maledizione o dà punti');
  gs.hands[B] = [{ k: 'm', id: 'tenore' }];
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0, from: B });
  ok(gs.hands[B].length === 0 && gs.hands[A].some((c) => c.id === 'tenore'), 'Mano lesta non ruba');
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0 });
  ok(gs.libero, 'Senza bersaglio non funziona');
  const art = gs.artDeck.length;
  g.action(gs, A, { type: 'art', tn: gs.tn, card: 0, sel: [0, 1] });
  ok(gs.burned.every((b) => !b) && gs.artDeck.length === art + 1, 'Dado matto brucia dadi o non torna nel mazzo');
}

// passare: riepilogo per scoprire chi bara; veloce pesca a fine turno
{
  const gs = fresh({ tabellone: '8', mazzo: 'tutte' });
  const [A, B] = gs.order;
  gs.curses = [{ u: 2, id: 'miss', target: A, by: B }];
  g.action(gs, A, { type: 'roll', tn: gs.tn });
  const n = gs.hands[A].length;
  g.action(gs, A, { type: 'pass', tn: gs.tn });
  ok(gs.recap && gs.recap.by === A && gs.recap.passa.includes(2), 'il riepilogo non ricorda cosa doveva fare prima di passare');
  ok(gs.hands[A].length === n + 1, 'nel veloce chi non pesca non pesca a fine turno');
  ok(gs.turn === B && gs.step === 'pronto', 'la bambola non passa');
  ok(g.view(gs, 'c').recap.by === A, 'i telefoni non vedono il riepilogo');
}

// chi ha la maledizione se la ricorda da solo: nessun promemoria prima, "L'ha fatto?" dopo, a chi l'ha lanciata
{
  const gs = fresh();
  const [A, B, Cc] = gs.order;
  const passa = MALEDIZIONI.find((m) => m.quando === 'passa').id;
  const lancio = MALEDIZIONI.find((m) => m.quando === 'lancio').id;
  gs.curses = [{ u: 7, id: passa, target: A, by: B }, { u: 8, id: lancio, target: B, by: Cc }];
  const vA = g.view(gs, A);
  ok(vA.mine.length === 1 && vA.mine[0].d === undefined && !JSON.stringify(vA.mine).includes(C[passa].d), 'il telefono della vittima mostra il testo della maledizione');
  ok(!g.view(gs, B).checks.length, 'si chiede "l\'ha fatto?" prima del momento giusto');
  g.action(gs, A, { type: 'roll', tn: gs.tn });
  g.action(gs, A, { type: 'pass', tn: gs.tn });
  ok(g.view(gs, B).checks.some((c) => c.u === 7 && c.kind === 'P'), 'dopo il passaggio chi l\'ha lanciata non riceve "l\'ha fatto?"');
  ok(!g.view(gs, A).checks.length && !g.view(gs, Cc).checks.some((c) => c.u === 7), 'la domanda arriva a chi non l\'ha lanciata');
  g.action(gs, Cc, { type: 'fatto', u: 7, kind: 'P' });
  ok(g.view(gs, B).checks.some((c) => c.u === 7), 'un altro può rispondere al posto di chi l\'ha lanciata');
  g.action(gs, B, { type: 'fatto', u: 7, kind: 'P' });
  ok(!g.view(gs, B).checks.some((c) => c.u === 7), '"sì, l\'ha fatto" non chiude la domanda');
  ok(gs.curses.some((c) => c.u === 7), 'rispondere sì toglie la maledizione');
  // prima di lanciare: la domanda arriva dopo il lancio dei dadi
  ok(!g.view(gs, Cc).checks.some((c) => c.u === 8), 'si chiede prima che lanci i dadi');
  g.action(gs, B, { type: 'roll', tn: gs.tn });
  ok(g.view(gs, Cc).checks.some((c) => c.u === 8 && c.kind === 'L'), 'dopo il lancio non si chiede se l\'ha fatto');
  const p0 = gs.pts[Cc];
  g.action(gs, Cc, { type: 'interrompi', u: 8 });
  ok(gs.pts[Cc] > p0 && !g.view(gs, Cc).checks.length, '"no: interrotta" non funziona');
}

// vittoria a 11 e anche nel turno di un altro
{
  const gs = fresh();
  const [A, B] = gs.order;
  gs.pts[B] = 10;
  gs.curses = [{ u: 9, id: 'nosi', target: A, by: B }];
  g.action(gs, B, { type: 'interrompi', u: 9 });
  ok(gs.phase === 'fine' && gs.winner === B && gs.podio[0].includes(B), 'non si vince con un\'interruzione nel turno di un altro');
}

// nessuno vede le carte degli altri
{
  const gs = fresh();
  const v = g.view(gs, 'a');
  ok(!JSON.stringify(v).includes('"hands"') && v.hand.length === gs.hands.a.length, 'la vista mostra le mani degli altri');
}

// partite lunghe a 20 giocatori con mosse sensate: finiscono e non perdono carte
{
  const who = Array.from({ length: 20 }, (_, i) => 'p' + i);
  let fine = 0;
  for (let k = 0; k < 30; k++) {
    const gs = fresh({ tabellone: k % 2 ? '8' : '11', mazzo: 'tutte' }, who);
    const tot = () => gs.deck.length + Object.values(gs.hands).flat().filter((c) => c.k === 'm').length + gs.curses.filter((c) => !c.perm).length;
    const total = tot();
    for (let step = 0; step < 6000 && gs.phase === 'gioco'; step++) {
      const t = gs.turn;
      if (gs.step === 'pronto') { g.action(gs, t, { type: 'roll', tn: gs.tn }); continue; }
      const i = gs.hands[t].findIndex((c) => c.k === 'm' && paga(gs.dice, gs.burned, C[c.id].costo));
      const targets = who.filter((x) => x !== t && x !== gs.bersaglio);
      if (i >= 0) g.action(gs, t, { type: 'cast', tn: gs.tn, card: i, target: targets[Math.floor(Math.random() * targets.length)] });
      else if (gs.burned.filter((b) => !b).length >= 2 && Math.random() < 0.7) g.action(gs, t, { type: Math.random() < 0.85 ? 'drawc' : 'drawa', tn: gs.tn });
      else {
        if (gs.curses.length && Math.random() < 0.3) { const c = gs.curses[Math.floor(Math.random() * gs.curses.length)]; if (!c.perm) g.action(gs, c.by, { type: 'interrompi', u: c.u }); }
        if (gs.phase === 'gioco') g.action(gs, t, { type: 'pass', tn: gs.tn });
      }
      if (tot() !== total) { ok(false, `carte perse: ${tot()} invece di ${total}`); break; }
      if (JSON.stringify(gs).length > 80000) { ok(false, 'stato troppo grande'); break; }
    }
    if (gs.phase === 'fine') fine++;
  }
  ok(fine === 30, `a 20 giocatori finiscono solo ${fine} partite su 30`);
}

console.log(bad ? `${bad} problemi` : 'Maledizione: tutte le regole a posto');
process.exit(bad ? 1 : 0);
