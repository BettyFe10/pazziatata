// Battaglia navale: le navi si mettono a mano, ma le regole restano (dentro il mare, senza toccarsi, solo le proprie, solo prima del via).
import g, { randomFleet, caselle, libera, gira } from '../js/games/navale.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) bad++; };
const N = 8; const vicine = (a, b) => Math.abs((a >> 3) - (b >> 3)) <= 1 && Math.abs(a % N - b % N) <= 1;
const valida = (f) => f.map((s) => s.cells.length).join() === '4,3,3,2,2' && f.every((s, i) => { const d = s.cells[1] - s.cells[0]; return (d === 1 || d === N) && s.cells.every((c, k) => c >= 0 && c < 64 && c === s.cells[0] + k * d) && (d === N || (s.cells[0] >> 3) === (s.cells.at(-1) >> 3)) && f.every((t, j) => j === i || !s.cells.some((a) => t.cells.some((b) => vicine(a, b)))); });
ok(caselle(6, 3, false) === null && caselle(56, 2, true) === null && caselle(-1, 2, false) === null && caselle(1.5, 2, false) === null && caselle(5, 3, false).join() === '5,6,7', 'le navi non escono dal mare');
ok(!libera([[0, 1], [9, 10]], 1, [18, 19]) === false && !libera([[0, 1], [40, 41]], 1, [10, 11]), 'non si toccano, neanche in diagonale');
const nuova = () => { const gs = g.setup(['a', 'b'], { ritiro: 'no' }); gs.teams = { A: ['a'], B: ['b'] }; return gs; };
let gs = nuova(); gs.fleets.A = [[0, 1, 2, 3], [16, 17, 18], [32, 33, 34], [48, 49], [52, 53]].map((cells) => ({ cells, len: cells.length }));
g.action(gs, 'a', { type: 'sposta', i: 0, c: 4, v: false }); ok(gs.fleets.A[0].cells.join() === '4,5,6,7', 'spostata');
ok(g.action(gs, 'a', { type: 'sposta', i: 0, c: 8, v: false }).error && gs.fleets.A[0].cells[0] === 4, 'dove tocca un\'altra nave: rifiutata');
const prima = JSON.stringify(gs.fleets.B); g.action(gs, 'a', { type: 'sposta', i: 4, c: 54, v: false }); ok(JSON.stringify(gs.fleets.B) === prima, 'si muovono solo le proprie');
g.action(gs, 'a', { type: 'ready' }); const f = JSON.stringify(gs.fleets.A); g.action(gs, 'a', { type: 'sposta', i: 0, c: 3, v: false }); ok(JSON.stringify(gs.fleets.A) === f, 'dopo Pronti restano ferme');
g.action(gs, 'a', { type: 'cambia' }); ok(!gs.ready.A, 'si può ripensarci finché l\'altro non è pronto');
g.action(gs, 'a', { type: 'ready' }); g.action(gs, 'b', { type: 'ready' }); g.action(gs, 'a', { type: 'cambia' }); g.action(gs, 'a', { type: 'sposta', i: 0, c: 3, v: false }); ok(gs.phase === 'gioco' && gs.ready.A && JSON.stringify(gs.fleets.A) === f, 'a partita iniziata non si tocca più niente');
let giri = 0; let fatte = 0;
for (let n = 0; n < 4000; n++) {
  gs = nuova();
  for (let k = 0; k < 12; k++) {
    const i = Math.floor(Math.random() * 6) - 0; const navi = gs.fleets.A.map((s) => s.cells);
    if (Math.random() < 0.5 && navi[i]) { const p = navi[i][Math.floor(Math.random() * navi[i].length)]; const r = gira(navi, i, p); giri++; if (r) { fatte++; const e = g.action(gs, 'a', { type: 'sposta', i, c: r[0], v: r[1] - r[0] === N }); if (e || (r[1] - r[0] === N) === (navi[i][1] - navi[i][0] === N) || !r.includes(p)) { bad++; console.log('NO  giro sbagliato'); } } }
    else g.action(gs, 'a', { type: 'sposta', i: [i, 'x', null, -1][Math.random() < .9 ? 0 : 1 + n % 3], c: [Math.floor(Math.random() * 70) - 3, 'a', NaN][Math.random() < .95 ? 0 : 1 + n % 2], v: Math.random() < .5 });
    if (!valida(gs.fleets.A) || !valida(gs.fleets.B)) { bad++; console.log('NO  flotta non valida', JSON.stringify(gs.fleets.A)); k = 99; n = 1e9; }
  }
}
ok(!bad, `4000 flotte mosse a caso: sempre valide (${fatte} giri riusciti su ${giri})`);
console.log(bad ? 'PROBLEMI ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
