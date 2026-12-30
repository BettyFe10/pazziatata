// Conquista: le regole una per una, poi partite intere giocate da giocatori che cercano davvero l'obiettivo.
import g, { valoreTris, scontro, rinforzi, raggiunto } from '../js/games/conquista.js';
import { TERRE, ZONE } from '../js/content/conquista-mappa.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('NO  ' + m); } else console.log('OK  ' + m); };
const N = 42; const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i);
const somma = (gs, id) => gs.arm.reduce((s, x, i) => s + (gs.own[i] === id ? x : 0), 0);
const conta = (gs, id) => gs.own.filter((x) => x === id).length;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// mappa
ok(TERRE.length === N && ZONE.map((_, z) => TERRE.filter((t) => t.z === z).length).join() === '4,4,6,7,9,12', '42 territori in zone da 4, 4, 6, 7, 9, 12');
ok(ZONE.map((z) => z.bonus).join() === '2,2,3,5,5,7', 'premi delle zone 2, 2, 3, 5, 5, 7');
ok(TERRE.every((t, i) => t.v.length && t.v.every((x) => x !== i && TERRE[x].v.includes(i))), 'confini reciproci');
ok(new Set(TERRE.map((t) => t.n)).size === N, 'nomi tutti diversi');

// preparazione
ok(g.min === 3 && g.max === 6, 'da 3 a 6 giocatori');
for (const [n, a] of [[3, 35], [4, 30], [5, 25], [6, 20]]) {
  const gs = g.setup(ids(n));
  ok(gs.ids.every((id) => somma(gs, id) + gs.put[id].left === a), `in ${n}: ${a} armate a testa`);
  ok(Math.max(...gs.ids.map((id) => conta(gs, id))) - Math.min(...gs.ids.map((id) => conta(gs, id))) <= 1, `in ${n}: territori divisi in parti uguali`);
}
ok(g.setup(ids(9)).ids.length === 6, 'in 9 ne giocano 6');

// dadi (gli esempi del regolamento)
const sc = (a, d) => { const r = scontro(a, d); return `${r.la}/${r.ld}`; };
ok(sc([5, 3, 2], [6, 2]) === '1/1' && sc([6, 4, 3], [5]) === '0/1' && sc([6], [6]) === '1/0' && sc([6, 2, 2], [5, 4, 2]) === '2/1', 'confronto dei dadi, pari al difensore');

// tris: carta c ha arma c % 3 (0 fante, 1 cavaliere, 2 cannone), 42 e 43 jolly
ok(valoreTris([2, 5, 8]) === 4 && valoreTris([0, 3, 6]) === 6 && valoreTris([1, 4, 7]) === 8 && valoreTris([0, 1, 2]) === 10 && valoreTris([42, 0, 3]) === 12, 'valore dei tris 4, 6, 8, 10, 12');
ok(!valoreTris([42, 0, 1]) && !valoreTris([42, 43, 0]) && !valoreTris([0, 0, 0]) && !valoreTris([0, 1]) && !valoreTris(null) && !valoreTris([0, 1, 4]), 'tris non validi rifiutati');

// rinforzi
const own = TERRE.map((t, i) => (t.z === 0 ? 'a' : 'b')); own[10] = 'a';
ok(rinforzi(own, 'a').tot === 1 + 2, '5 territori con una zona intera: 1 + 2');
own.fill('b'); own[0] = own[1] = 'a'; ok(rinforzi(own, 'a').tot === 0, 'meno di 3 territori: nessuna armata');

// una partita pronta al turno di p0, con la mappa decisa da noi
function pronta(n, mappa, arm = 3) {
  const gs = g.setup(ids(n)); gs.ids = ids(n); gs.posti = ids(n);
  gs.own = TERRE.map((_, i) => mappa(i)); gs.arm = Array(N).fill(arm); gs.phase = 'gioco'; gs.turn = 'p0'; gs.step = 'attacco'; gs.tn = 5; gs.giro = 5;
  gs.ids.forEach((id) => { gs.obj[id] = 1; gs.ok[id] = true; gs.put[id] = { left: 0, messe: {} }; gs.cards[id] = []; });
  return gs;
}
const dado = (...v) => { const r = Math.random; let i = 0; Math.random = () => (i < v.length ? (v[i++] - 1) / 6 + .01 : r()); return () => { Math.random = r; }; };
{
  const gs = pronta(3, (i) => (i < 14 ? 'p0' : i < 28 ? 'p1' : 'p2'));
  const from = TERRE.findIndex((t, i) => i < 14 && t.v.some((x) => x >= 14)); const to = TERRE[from].v.find((x) => x >= 14);
  const lontano = TERRE.findIndex((t, i) => i >= 14 && !TERRE[from].v.includes(i));
  const att = (o) => g.action(gs, 'p0', { type: 'attacca', from, to, dadi: 3, tn: gs.tn, n: gs.bat ? gs.bat.n : 0, ...o });
  att({ to: lontano }); ok(!gs.bat, 'non si attacca un territorio non confinante');
  g.action(gs, 'p1', { type: 'attacca', from: to, to: from, dadi: 3, tn: gs.tn, n: 0 }); ok(!gs.bat, 'non si attacca nel turno di un altro');
  gs.arm[from] = 1; ok(att({}).error && !gs.bat, 'con una sola armata non si attacca');
  gs.arm[from] = 8; gs.arm[to] = 3;
  let via = dado(6, 6, 6, 1, 1, 1); att({}); via();
  ok(gs.own[to] === 'p0' && gs.arm[to] === 3 && gs.arm[from] === 5 && gs.step === 'occupa', 'difesa con 3 dadi; conquista con le armate dell\'ultimo lancio');
  g.action(gs, 'p0', { type: 'entra', q: 99, tn: gs.tn }); ok(gs.arm[from] === 1 && gs.arm[to] === 7, 'se ne aggiungono altre, una resta sempre');
  const n = gs.bat.n; const altro = TERRE[to].v.find((x) => gs.own[x] !== 'p0');
  if (altro !== undefined) { via = dado(1, 1, 1, 6, 6, 6); g.action(gs, 'p0', { type: 'attacca', from: to, to: altro, dadi: 3, tn: gs.tn, n }); via(); const q = gs.arm[to]; g.action(gs, 'p0', { type: 'attacca', from: to, to: altro, dadi: 3, tn: gs.tn, n }); ok(gs.arm[to] === q && q === 4, 'doppio tocco: un lancio solo'); }
  g.action(gs, 'p0', { type: 'basta', tn: gs.tn }); const a = TERRE[to].v.find((x) => gs.own[x] === 'p0'); const prima = gs.arm[a];
  g.action(gs, 'p0', { type: 'muovi', from: to, to: a, q: 2, tn: gs.tn });
  ok(gs.arm[a] === prima + 2 && gs.turn === 'p1' && gs.cards.p0.length === 1, 'uno spostamento solo, poi una carta e tocca all\'altro');
}
{ // chi non conquista non pesca
  const gs = pronta(3, (i) => ids(3)[i % 3]); g.action(gs, 'p0', { type: 'basta', tn: 5 }); g.action(gs, 'p0', { type: 'passa', tn: 5 });
  ok(gs.cards.p0.length === 0 && gs.turn === 'p1' && gs.step === 'rinforzi', 'senza conquiste niente carta');
}
{ // tris con il premio per i territori propri
  const gs = pronta(3, (i) => ids(3)[i % 3]); gs.step = 'rinforzi'; gs.cards.p0 = [0, 1, 2]; gs.put.p0 = { left: 4, messe: {} };
  ok(g.action(gs, 'p0', { type: 'pronto', tn: 5 }).error, 'prima si piazzano tutte le armate');
  g.action(gs, 'p0', { type: 'tris', c: [0, 1, 2], tn: 5 }); ok(gs.put.p0.left === 4 + 10 + 2 && !gs.cards.p0.length && gs.scarti.length === 3, 'tris da 10, più 2 per il territorio posseduto');
  ok(g.action(gs, 'p0', { type: 'tris', c: [3, 4, 5], tn: 5 }).error, 'un tris con carte che non hai non vale');
}
{ // eliminazione
  const fai = (giro, obj0) => { const u = 13; const gs = pronta(3, (i) => (i === u ? 'p1' : i % 2 ? 'p0' : 'p2')); const from = TERRE[u].v[0]; gs.own[from] = 'p0'; gs.giro = giro; gs.arm[from] = 9; gs.arm[u] = 1; gs.cards.p1 = [7, 8]; gs.obj.p0 = obj0; gs.obj.p2 = 9; const via = dado(6, 6, 6, 1); const r = g.action(gs, 'p0', { type: 'attacca', from, to: u, dadi: 3, tn: 5, n: 0 }); via(); return { gs, r }; };
  ok(fai(4, 1).r.error, 'nel quarto giro nessuno può essere eliminato');
  let { gs } = fai(5, 0); ok(gs.out.p1.by === 'p0' && gs.cards.p0.length === 2 && !gs.cards.p1.length, 'dal quinto sì, e le sue carte passano a chi lo elimina');
  ok(g.view(gs, 'p2').obj.k === 'n24', 'se l\'armata da eliminare l\'ha presa un altro, l\'obiettivo diventa 24 territori');
  ({ gs } = fai(5, 9)); ok(gs.phase === 'fine' && gs.winner === 'p0' && gs.podio[0][0] === 'p0', 'elimina l\'armata del tuo obiettivo: hai vinto');
}
{ // obiettivi
  const gs = pronta(3, (i) => (i < 18 ? 'p0' : 'p1'), 2); gs.obj.p0 = 0; ok(raggiunto(gs, 'p0'), '18 territori con 2 armate'); gs.arm[3] = 1; ok(!raggiunto(gs, 'p0'), 'con una armata sola su uno, no');
  gs.obj.p0 = 1; ok(!raggiunto(gs, 'p0'), '18 non sono 24'); for (let i = 0; i < 24; i++) gs.own[i] = 'p0'; ok(raggiunto(gs, 'p0'), '24 territori');
  gs.obj.p0 = 8; ok(g.view(gs, 'p0').obj.k === 'n24', 'l\'armata da eliminare sei tu: 24 territori'); gs.obj.p0 = 12; ok(g.view(gs, 'p0').obj.k === 'n24', 'nessuno ha quel posto: 24 territori');
  gs.own = TERRE.map((t) => ([3, 0].includes(t.z) ? 'p0' : 'p1')); gs.obj.p0 = 7; ok(!raggiunto(gs, 'p0'), 'due zone senza la terza non bastano'); TERRE.forEach((t, i) => { if (t.z === 1) gs.own[i] = 'p0'; }); ok(raggiunto(gs, 'p0'), 'con la terza zona sì');
}
{ // segreti
  const gs = g.setup(ids(4)); gs.cards.p1 = [5]; const v = JSON.stringify(g.view(gs, 'p0'));
  ok(!v.includes('"deck"') && !v.includes('"posti"') && !('cards1' in g.view(gs, 'p0')) && g.view(gs, 'p0').cards.length === 0 && g.view(gs, 'intruso') === null, 'obiettivi e carte degli altri non partono mai');
}

// partite intere
function gioca(n) {
  const gs = g.setup(ids(n)); let passi = 0;
  gs.ids.forEach((id) => { g.action(gs, id, { type: 'caso', tn: 0 }); g.action(gs, id, { type: 'pronto', tn: 0 }); });
  while (gs.phase !== 'fine' && passi++ < 60000) {
    const p = gs.turn; const A = (a) => g.action(gs, p, { ...a, tn: gs.tn });
    const mie = TERRE.map((_, i) => i).filter((i) => gs.own[i] === p); const o = g.view(gs, p).obj;
    const utile = (t) => (o.k === 'zone' && o.z.includes(TERRE[t].z) ? 3 : 0) + (o.k === 'via' && gs.own[t] === o.chi ? 3 : 0) - gs.arm[t] * .3 + Math.random();
    if (gs.step === 'rinforzi') {
      const c = gs.cards[p]; let t = null; for (let i = 0; i < c.length && !t; i++) for (let j = i + 1; j < c.length && !t; j++) for (let k = j + 1; k < c.length; k++) if (valoreTris([c[i], c[j], c[k]]) >= 6) { t = [c[i], c[j], c[k]]; break; }
      if (t) A({ type: 'tris', c: t });
      const b = mie.filter((i) => TERRE[i].v.some((x) => gs.own[x] !== p)).sort((x, y) => Math.max(...TERRE[y].v.filter((q) => gs.own[q] !== p).map(utile)) - Math.max(...TERRE[x].v.filter((q) => gs.own[q] !== p).map(utile)));
      if (gs.put[p].left) A({ type: 'metti', t: b[0] ?? mie[0], q: gs.put[p].left, n: gs.put[p].left });
      A({ type: 'pronto' });
    } else if (gs.step === 'attacco') {
      const m = mie.flatMap((f) => TERRE[f].v.filter((t) => gs.own[t] !== p && gs.arm[f] >= 4 && gs.arm[f] > gs.arm[t] + 1).map((t) => [f, t])).sort((x, y) => utile(y[1]) - utile(x[1]));
      const e = m.length ? A({ type: 'attacca', from: m[0][0], to: m[0][1], dadi: 3, fondo: true, n: gs.bat ? gs.bat.n : 0 }) : 1; if (e) A({ type: 'basta' });
    } else if (gs.step === 'occupa') A({ type: 'entra', q: 99 });
    else { const f = mie.filter((i) => gs.arm[i] > 2 && TERRE[i].v.every((x) => gs.own[x] === p)); if (f.length) { const x = pick(f); A({ type: 'muovi', from: x, to: pick(TERRE[x].v), q: gs.arm[x] - 1 }); } else A({ type: 'passa' }); }
    if (gs.arm.some((x) => !Number.isInteger(x) || x < 1)) return { err: 'armate sbagliate', gs };
    const carte = [...gs.deck, ...gs.scarti, ...Object.values(gs.cards).flat()]; if (carte.length !== 44 || new Set(carte).size !== 44) return { err: 'carte perse', gs };
    if (gs.phase === 'fine' && gs.come.k !== 'solo' && !raggiunto(gs, gs.winner)) return { err: 'vittoria senza obiettivo', gs };
  }
  return { gs, err: gs.phase === 'fine' ? null : 'non finisce' };
}
for (const n of [3, 4, 5, 6]) {
  const r = Array.from({ length: 150 }, () => gioca(n)); const e = r.filter((x) => x.err);
  const giri = r.map((x) => x.gs.giro).sort((a, b) => a - b);
  ok(!e.length, `150 partite in ${n}: ${e.length ? e.length + ' con ' + e[0].err : 'tutte finite bene'} (giri: metà entro ${giri[75]}, massimo ${giri[149]})`);
}
console.log(bad ? 'PROBLEMI ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
