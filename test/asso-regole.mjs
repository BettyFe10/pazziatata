import g from '../js/games/asso.js';
const K = (v, seme = 0) => seme * 10 + (v - 1); // denari=0
function mk(hands) {
  const ids = Object.keys(hands);
  const gs = g.setup(ids, { vite: '3' });
  gs.order = ids; gs.dealer = ids[ids.length - 1]; gs.seq = ids.slice(); gs.pos = 0; gs.hand = { ...hands }; gs.shown = {}; gs.log = []; gs.phase = 'giro';
  return gs;
}
let ok = true; const t = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) ok = false; };
// A chiede di cambiare, B ha il cavallo: salta, cambia con C
let gs = mk({ A: K(2), B: K(9, 1), C: K(5, 2), D: K(4, 3) });
g.action(gs, 'A', { type: 'swap', hn: gs.hn });
t(gs.hand.A === K(5, 2) && gs.hand.C === K(2), 'Cavallo fa saltare: A cambia con C');
t(gs.hand.B === K(9, 1), 'B tiene il Cavallo');
t(gs.seq[gs.pos] === 'C', 'tocca a C (B è saltato)');
// A chiede, B ha il re: bloccato
gs = mk({ A: K(2), B: K(10, 1), C: K(5, 2), D: K(4, 3) });
g.action(gs, 'A', { type: 'swap', hn: gs.hn });
t(gs.hand.A === K(2) && gs.log[0].what === 'bloccato', 'Re blocca: A tiene la sua');
t(gs.seq[gs.pos] === 'C', 'dopo il Re tocca a C');
// cavallo poi re: salta e poi bloccato
gs = mk({ A: K(2), B: K(9, 1), C: K(10, 2), D: K(4, 3) });
g.action(gs, 'A', { type: 'swap', hn: gs.hn });
t(gs.hand.A === K(2) && gs.log[0].what === 'bloccato', 'Cavallo poi Re: bloccato');
t(gs.seq[gs.pos] === 'D', 'tocca al mazziere');
// due cavalli di fila
gs = mk({ A: K(2), B: K(9, 1), C: K(9, 2), D: K(4, 3), E: K(6) });
g.action(gs, 'A', { type: 'swap', hn: gs.hn });
t(gs.hand.A === K(4, 3) && gs.hand.D === K(2), 'due Cavalli: A cambia con D');
console.log(ok ? 'TUTTO OK' : 'PROBLEMI');
