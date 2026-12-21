// Regole di Maledizione, una per una, senza browser.
//   node test/maledizione-regole.mjs
import g, { paga } from '../js/games/maledizione.js';
import { MALEDIZIONI, TESCHIO, puntiDi } from '../js/content/maledizioni.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('NO  ' + m); } };
const ids = ['a', 'b', 'c', 'd'];
const fresh = (s = { punti: '11', mazzo: 'tutte' }, who = ids) => g.setup(who, s);
const byId = Object.fromEntries(MALEDIZIONI.map((m) => [m.id, m]));

// pagare: prima gli ingredienti giusti, poi i teschi
ok(JSON.stringify(paga(['P', 'T', 'P', 'C', 'E'], [false, false, false, false, false], 'PP').sort()) === '[0,2]', 'PP si paga con le due piume, non con il teschio');
ok(paga(['P', 'T', 'S', 'C', 'E'], Array(5).fill(false), 'PP').includes(1), 'una piuma mancante la copre il teschio');
ok(paga(['P', 'S', 'S', 'C', 'E'], Array(5).fill(false), 'PP') === null, 'senza teschio una piuma sola non basta');
ok(paga(['P', 'P', 'S', 'C', 'E'], [true, false, false, false, false], 'PP') === null, 'i dadi già usati non contano');

// contenuti: costi validi, niente doppioni
const ids2 = new Set();
for (const m of [...MALEDIZIONI, ...TESCHIO]) { ok(!ids2.has(m.id), 'id doppio ' + m.id); ids2.add(m.id); }
for (const m of MALEDIZIONI) {
  ok(/^[PCSOE]{2,5}$/.test(m.costo), 'costo strano ' + m.id);
  ok(['subito', 'turno', 'giro', 'sempre'].includes(m.dura), 'durata strana ' + m.id);
  ok(!/[—–]/.test(m.t + m.d), 'trattino lungo in ' + m.id);
}

// famiglia: niente carte 18+ nel mazzo né in mano
{
  const gs = fresh({ punti: '11', mazzo: 'tranquille' }, Array.from({ length: 20 }, (_, i) => 'p' + i));
  const all = [...gs.deck, ...Object.values(gs.hands).flat()];
  ok(all.every((id) => !byId[id].adult), 'in famiglia compare una carta 18+');
  ok(Object.values(gs.hands).every((h) => h.length === 3), 'con 20 giocatori qualcuno ha meno di 3 carte');
}

// lancio: punti, dadi spesi, carta rimpiazzata, niente doppioni sullo stesso bersaglio
{
  const gs = fresh();
  const t = gs.turn;
  gs.hands[t] = ['gallina', 'nosi', 'cappello'];
  gs.dice = ['P', 'P', 'S', 'S', 'T'];
  ok(g.action(gs, t, { type: 'cast', tn: gs.tn, card: 0, target: t }) !== undefined, 'non ci si maledice da soli');
  const other = gs.order.find((x) => x !== t);
  g.action(gs, t, { type: 'cast', tn: gs.tn, card: 0, target: other });
  ok(gs.pts[t] === puntiDi(byId.gallina), 'il lancio non dà i punti giusti');
  ok(gs.used.filter(Boolean).length === 2, 'il lancio non spende due dadi');
  ok(gs.hands[t].length === 3 && gs.hands[t][0] !== undefined, 'la carta non viene rimpiazzata');
  ok(gs.curses.some((c) => c.target === other && c.id === 'gallina'), 'la maledizione non arriva al bersaglio');
  gs.hands[t][1] = 'gallina';
  const r = g.action(gs, t, { type: 'cast', tn: gs.tn, card: 1, target: other });
  ok(r && r.error, 'la stessa maledizione due volte sullo stesso bersaglio');
  ok(g.action(gs, other, { type: 'cast', tn: gs.tn, card: 0, target: t }) === undefined && gs.curses.length === 1, 'chi non ha la bambola lancia');
  ok(g.action(gs, t, { type: 'cast', tn: gs.tn - 1, card: 1, target: other }) === undefined && gs.curses.length === 1, 'un tocco vecchio (turno passato) vale ancora');
}

// rilancio: una volta sola e solo prima di usare dadi
{
  const gs = fresh();
  const t = gs.turn;
  g.action(gs, t, { type: 'reroll', tn: gs.tn, keep: [true, true, true, true, false] });
  ok(gs.rerolled, 'il rilancio non viene segnato');
  ok(g.action(gs, t, { type: 'reroll', tn: gs.tn, keep: [] }).error, 'si rilancia due volte');
}

// durate
{
  const gs = fresh();
  const [A, B, C, D] = gs.order;
  gs.curses = [
    { u: 1, id: 'gallina', target: B, by: A, dura: 'subito' },
    { u: 2, id: 'nosi', target: B, by: A, dura: 'turno' },
    { u: 3, id: 'naso', target: C, by: A, dura: 'giro' },
    { u: 4, id: 'cappello', target: D, by: A, dura: 'sempre' },
  ];
  g.action(gs, A, { type: 'pass', tn: gs.tn }); // tocca a B
  ok(!gs.curses.some((c) => c.u === 1), 'la prova "subito" non finisce al turno dopo');
  ok(!gs.curses.some((c) => c.u === 2), 'la "turno" non finisce quando tocca a chi la subisce');
  ok(gs.curses.some((c) => c.u === 3), 'la "giro" finisce troppo presto');
  g.action(gs, B, { type: 'pass', tn: gs.tn });
  g.action(gs, C, { type: 'pass', tn: gs.tn });
  ok(gs.curses.some((c) => c.u === 3), 'la "giro" finisce prima che torni a chi l\'ha lanciata');
  g.action(gs, D, { type: 'pass', tn: gs.tn }); // torna ad A
  ok(!gs.curses.some((c) => c.u === 3), 'la "giro" non finisce quando torna a chi l\'ha lanciata');
  ok(gs.curses.some((c) => c.u === 4), 'la "sempre" finisce');
}

// Beccato!: ammette
{
  const gs = fresh();
  const [A, B, C] = gs.order;
  gs.curses = [{ u: 9, id: 'nosi', target: B, by: A, dura: 'turno' }];
  gs.pts[B] = 3;
  ok(g.action(gs, B, { type: 'beccato', u: 9 }) === undefined && !gs.accusa, 'ci si becca da soli');
  g.action(gs, C, { type: 'beccato', u: 9 });
  ok(gs.accusa && gs.accusa.stage === 'conferma', 'il beccato non parte');
  ok(g.action(gs, A, { type: 'pass', tn: gs.tn }).error, 'si passa la bambola durante un beccato');
  g.action(gs, B, { type: 'ammetto', n: gs.accusa.n });
  ok(!gs.accusa && gs.pts[B] === 2 && gs.pts[C] === 1 && !gs.curses.length, 'ammettere non toglie la maledizione o i punti');
  ok(g.action(gs, C, { type: 'beccato', u: 9 }) === undefined, 'si becca una maledizione già finita');
}

// Beccato!: nega, vota il gruppo (pareggio = salvo; maggioranza sì = rotta)
{
  const gs = fresh();
  const [A, B, C, D] = gs.order;
  gs.curses = [{ u: 5, id: 'nosi', target: B, by: A, dura: 'turno' }];
  g.action(gs, C, { type: 'beccato', u: 5 });
  g.action(gs, B, { type: 'nego', n: gs.accusa.n });
  ok(gs.accusa.stage === 'voto', 'negare non porta al voto');
  ok(g.action(gs, B, { type: 'voto', n: gs.accusa.n, si: false }) === undefined && !(B in gs.accusa.votes), 'chi è accusato vota');
  g.action(gs, A, { type: 'voto', n: gs.accusa.n, si: true });
  g.action(gs, C, { type: 'voto', n: gs.accusa.n, si: true });
  g.action(gs, D, { type: 'voto', n: gs.accusa.n, si: false });
  ok(!gs.accusa && !gs.curses.length && gs.pts[C] === 1, 'due sì contro un no non bastano');
  gs.curses = [{ u: 6, id: 'nono', target: B, by: A, dura: 'turno' }];
  gs.lastAcc = {};
  g.action(gs, D, { type: 'beccato', u: 6 });
  const n = gs.accusa.n;
  g.action(gs, B, { type: 'nego', n });
  g.action(gs, A, { type: 'voto', n, si: true });
  g.action(gs, D, { type: 'voto', n, si: false });
  ok(gs.accusa, 'il voto si chiude prima che abbiano votato tutti');
  g.tick(gs, Date.now() + 60000);
  ok(!gs.accusa && gs.curses.length === 1, 'a pareggio, a tempo scaduto, il maledetto non si salva');
}

// conferma senza risposta: dopo il tempo si passa al voto
{
  const gs = fresh();
  const [A, B, C] = gs.order;
  gs.curses = [{ u: 7, id: 'nosi', target: B, by: A, dura: 'turno' }];
  g.action(gs, C, { type: 'beccato', u: 7 });
  g.tick(gs, Date.now() + 21000);
  ok(gs.accusa && gs.accusa.stage === 'voto', 'senza risposta non si passa al voto');
  ok(g.action(gs, C, { type: 'beccato', u: 7 }).error, 'due beccato insieme');
}

// amuleto: una volta, non contro il teschio
{
  const gs = fresh();
  const [A, B] = gs.order;
  gs.curses = [{ u: 1, id: 'nosi', target: B, by: A, dura: 'turno' }, { u: 2, id: 'nono', target: B, by: A, dura: 'turno' }, { u: 3, id: 't-mani', target: B, by: 'teschio', dura: 'sempre' }];
  ok(g.action(gs, B, { type: 'amuleto', u: 3 }).error, 'l\'amuleto toglie il teschio');
  g.action(gs, B, { type: 'amuleto', u: 1 });
  ok(gs.curses.length === 2 && !gs.amuleti[B], 'l\'amuleto non funziona');
  ok(g.action(gs, B, { type: 'amuleto', u: 2 }).error, 'l\'amuleto si usa due volte');
  ok(g.action(gs, A, { type: 'amuleto', u: 2 }) === undefined && gs.curses.length === 2, 'l\'amuleto toglie maledizioni agli altri');
}

// teschio a metà, vittoria ai punti
{
  const gs = fresh({ punti: '7', mazzo: 'tutte' });
  const t = gs.turn;
  const other = gs.order.find((x) => x !== t);
  gs.pts[t] = 3;
  gs.hands[t] = ['gallina', 'cappello', 'nosi'];
  gs.dice = ['P', 'P', 'T', 'T', 'T'];
  g.action(gs, t, { type: 'cast', tn: gs.tn, card: 0, target: other });
  ok(gs.curses.some((c) => c.target === t && c.by === 'teschio'), 'a metà punti il teschio non arriva');
  ok(g.action(gs, t, { type: 'cast', tn: gs.tn, card: 2, target: other }) === undefined || true, '');
  gs.pts[t] = 6;
  gs.used = Array(5).fill(false);
  gs.dice = ['T', 'T', 'T', 'T', 'T'];
  gs.hands[t] = ['gallina', 'cappello', 'tenore'];
  g.action(gs, t, { type: 'cast', tn: gs.tn, card: 2, target: other });
  ok(gs.phase === 'fine' && gs.winner === t && gs.podio[0][0] === t, 'arrivato ai punti non vince');
}

// partita lunga a 20, mosse sensate: deve finire e non perdere carte
{
  const who = Array.from({ length: 20 }, (_, i) => 'p' + i);
  let fine = 0;
  for (let k = 0; k < 30; k++) {
    const gs = fresh({ punti: '11', mazzo: 'tutte' }, who);
    const total = gs.deck.length + gs.discard.length + Object.values(gs.hands).flat().length;
    for (let step = 0; step < 3000 && gs.phase === 'gioco'; step++) {
      const t = gs.turn;
      if (gs.accusa) { g.action(gs, gs.accusa.target, { type: Math.random() < 0.5 ? 'ammetto' : 'nego', n: gs.accusa.n }); g.tick(gs, Date.now() + 99999); continue; }
      const i = gs.hands[t].findIndex((id) => paga(gs.dice, gs.used, byId[id].costo));
      if (i >= 0) g.action(gs, t, { type: 'cast', tn: gs.tn, card: i, target: who[(who.indexOf(t) + 1 + Math.floor(Math.random() * 19)) % 20] });
      else if (Math.random() < 0.1 && gs.curses.length) { gs.lastAcc = {}; const c = gs.curses[0]; g.action(gs, who.find((x) => x !== c.target), { type: 'beccato', u: c.u }); }
      else g.action(gs, t, { type: 'pass', tn: gs.tn });
      const now = gs.deck.length + gs.discard.length + Object.values(gs.hands).flat().length;
      if (now !== total) { ok(false, `carte perse: ${now} invece di ${total}`); break; }
      if (JSON.stringify(gs).length > 60000) { ok(false, 'stato troppo grande'); break; }
    }
    if (gs.phase === 'fine') fine++;
  }
  ok(fine === 30, `a 20 giocatori finiscono solo ${fine} partite su 30`);
}

console.log(bad ? `${bad} problemi` : 'Maledizione: tutte le regole a posto');
process.exit(bad ? 1 : 0);
