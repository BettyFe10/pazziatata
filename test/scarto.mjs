// Lo scarto tra due tavoli: applicato al vecchio deve dare esattamente il nuovo, sempre.
import { scarto, applica, firma } from '../js/scarto.js';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('NO   ' + m); } };
const caso = (n) => Math.floor(Math.random() * n);
const pezzo = () => ['<div class="a">', '</div>', '<span>' + caso(9), '</span>', '<p>ciao è "x"', '<b style="--i:' + caso(5) + '">', 'testo senza tag', '<svg>'][caso(8)];
for (let g = 0; g < 4000; g++) {
  const A = Array.from({ length: caso(60) }, pezzo);
  const B = A.slice();
  for (let k = caso(8); k > 0; k--) { const i = caso(B.length + 1); const t = caso(3); if (t === 0) B.splice(i, 1); else if (t === 1) B.splice(i, 0, pezzo()); else B[i] = pezzo(); }
  const a = A.join(''); const b = B.join('');
  const d = JSON.parse(JSON.stringify(scarto(a, b)));
  ok(applica(a, d, 1e6) === b, 'scarto sbagliato al giro ' + g);
  ok(a === b ? d.length === 0 : d.length > 0, 'scarto vuoto o di troppo');
}
const lungo = (s) => Array.from({ length: 1500 }, (_, i) => `<i>${s}${i}`).join('');
ok(applica(lungo('a'), scarto(lungo('a'), lungo('b')), 1e6) === lungo('b'), 'tavoli del tutto diversi');
ok(firma('abc') !== firma('abd'), 'la firma distingue');
for (const brutto of [null, 'x', [[0]], [[-1, 0, 'x']], [[0, 99, '']], [[3, 0, 'a'], [1, 0, 'b']], [[0, 0, 5]], [[0.5, 1, '']]]) ok(applica('ciao', brutto, 100) === null, 'rifiuta ' + JSON.stringify(brutto));
ok(applica('ciao', [[0, 0, 'x'.repeat(200)]], 100) === null, 'rifiuta un tavolo troppo lungo');
console.log(bad ? 'PROBLEMI ' + bad : 'TUTTO A POSTO'); process.exit(bad ? 1 : 0);
