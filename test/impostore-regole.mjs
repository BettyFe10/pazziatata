// Impostore: ogni parola ha il suo indizio, l'indizio non la regala e lo vede solo l'impostore.
import { PAROLE, CATEGORIE } from '../js/content/parole.js'; import INDIZI from '../js/content/indizi.js'; import g from '../js/games/impostore.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) bad++; };
const pul = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
ok(CATEGORIE.every((c) => INDIZI[c] && INDIZI[c].length === PAROLE[c].length && INDIZI[c].every((x) => x && x.length <= 20)) && Object.keys(INDIZI).length === CATEGORIE.length, 'un indizio per ogni parola');
const spie = CATEGORIE.flatMap((c) => PAROLE[c].filter((w, i) => { const t = pul(INDIZI[c][i]); return PAROLE[c].some((x) => pul(x) === t) || pul(w).split(' ').some((p) => p.length > 3 && t.split(' ').some((q) => q.length > 3 && (q.startsWith(p.slice(0, 5)) || p.startsWith(q.slice(0, 5))))); }).map((w) => w + '/' + INDIZI[c][PAROLE[c].indexOf(w)]));
ok(!spie.length, 'nessun indizio contiene o somiglia alla parola ' + spie);
const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
let giusti = true; let segreti = true;
for (let n = 0; n < 3000; n++) for (const hint of ['indizio', 'categoria', 'niente']) {
  const gs = g.setup(ids, { cat: 'tutte', imp: n % 2 ? '2' : '1', hint }); 
  for (const id of ids) { const v = g.view(gs, id); const imp = gs.imps.includes(id);
    if (imp) { if (v.word !== null || (hint === 'indizio' ? v.clue !== INDIZI[gs.cat][PAROLE[gs.cat].indexOf(gs.word)] || !v.clue : v.clue !== null) || (v.cat === null) !== (hint === 'niente')) giusti = false; if (JSON.stringify({ ...v, guessOptions: null }).includes(`"${gs.word}"`)) segreti = false; }
    else if (v.clue !== null || v.word !== gs.word || v.reveal) segreti = false; } }
ok(giusti, 'l\'impostore riceve quello che dice l\'opzione, anche quando sono due'); ok(segreti, 'la parola non arriva all\'impostore e l\'indizio non arriva agli altri');
const vecchia = g.setup(ids, { cat: 'Cibo', imp: '1', hint: 'si' }); ok(g.view(vecchia, vecchia.imps[0]).cat === 'Cibo', 'una partita iniziata prima dell\'aggiornamento continua');
console.log(bad ? 'PROBLEMI ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
