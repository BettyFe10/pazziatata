// Verifica automatica degli enigmi dell'escape room.
// Per ogni storia e livello genera molte partite e, per ogni enigma, ricava la
// risposta SOLO dagli indizi (come farebbero i giocatori) e la confronta con
// quella attesa. Uso: node test/escape-check.mjs
import { STORIE } from '../js/content/escape-storie.js';
import { buildRun, LEVELS, isRight, NUMERIC_TYPES } from '../js/content/escape-gen.js';

const SEEDS = Number(process.env.SEEDS || 400);
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const ORD = ['prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava'];
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
let fails = 0;
let checked = 0;
const fail = (ctx, msg) => { fails++; if (fails < 40) console.log('ERRORE', ctx, '->', msg); };

function solveCifre(z) {
  const len = Number(/ha (\d) cifre/.exec(z.prompt)[1]);
  const d = Array(len).fill(null);
  const rels = [];
  for (const f of z.frags) {
    let m = /la (\w+) cifra è (\d)\./.exec(f);
    if (m) { d[ORD.indexOf(m[1])] = Number(m[2]); continue; }
    m = /la (\w+) cifra (è uguale alla|è il doppio della|è (\d) in più della|è (\d) in meno della) (\w+)\./.exec(f);
    if (!m) return null;
    rels.push({ p: ORD.indexOf(m[1]), q: ORD.indexOf(m[5]), kind: m[2].startsWith('è uguale') ? 'eq' : m[2].startsWith('è il doppio') ? 'dbl' : m[3] ? 'plus' : 'minus', k: Number(m[3] || m[4] || 0) });
  }
  for (let it = 0; it < 10; it++) {
    for (const r of rels) {
      if (d[r.q] === null || d[r.p] !== null) continue;
      d[r.p] = r.kind === 'eq' ? d[r.q] : r.kind === 'dbl' ? d[r.q] * 2 : r.kind === 'plus' ? d[r.q] + r.k : d[r.q] - r.k;
    }
  }
  if (d.some((x) => x === null || x < 0 || x > 9)) return null;
  return d.join('');
}

function solveCesare(z) {
  const enc = /scritta in codice: ([A-Z]+)/.exec(z.prompt)[1];
  const nums = {};
  let shift = null;
  for (const f of z.frags) {
    let m = /Di quanti posti\? (\d+)\./.exec(f);
    if (m) shift = Number(m[1]);
    m = /(Primo|Secondo|Terzo) numero: (\d+)\./.exec(f);
    if (m) nums[m[1]] = Number(m[2]);
  }
  if (shift === null) {
    if (z.frags.some((f) => f.includes('somma'))) shift = nums.Primo + nums.Secondo;
    else shift = nums.Primo * nums.Secondo - nums.Terzo;
  }
  return enc.split('').map((c) => AZ[(AZ.indexOf(c) - shift + 26 * 3) % 26]).join('');
}

function solveConti(z) {
  const formula = /Il codice è: (.+)\.$/.exec(z.prompt)[1];
  const vals = {};
  // il nome della variabile è nella frase; si cerca il numero accanto al nome
  for (const f of z.frags) {
    const n = Number(/(\d+)/.exec(f)[1]);
    vals[f] = n;
  }
  // ricava il valore di ogni nome della formula cercando la frase che lo contiene
  const names = formula.replace(/[()]/g, '').split(/ [+×−] /);
  const map = {};
  for (const nm of names) {
    const re = new RegExp(`(^|[^a-zà-ù])${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-zà-ù]|$)`, 'i');
    const hits = z.frags.filter((f) => re.test(f));
    if (hits.length !== 1) return { err: `nome "${nm}" trovato in ${hits.length} indizi` };
    map[nm] = vals[hits[0]];
  }
  let expr = formula;
  for (const nm of names.sort((a, b) => b.length - a.length)) expr = expr.split(nm).join(String(map[nm]));
  expr = expr.replace(/×/g, '*').replace(/−/g, '-');
  // eslint-disable-next-line no-new-func
  return String(Function(`return (${expr})`)());
}

function solveSequenza(z) {
  const t = [];
  for (const f of z.frags) {
    const m = /(I|II|III|IV|V): (\d+)\./.exec(f);
    t[ROMAN[m[1]] - 1] = Number(m[2]);
  }
  return t;
}

function solveOrdine(z) {
  const desc = /dal più (\S+) al più/.exec(z.prompt);
  const pairs = z.frags.map((f) => {
    const m = /^(.+?): (?:\D*?)(\d+)/.exec(f);
    return { name: m[1], v: Number(m[2]) };
  });
  return { pairs, prompt: z.prompt };
}

function solveNascosta(z) {
  const items = z.frags.map((f) => {
    const m = /Biglietto (\w+): «(.+)»/.exec(f);
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : ROMAN[m[1]];
    return { n, w: m[2] };
  });
  items.sort((a, b) => a.n - b.n);
  return items.map((x) => x.w.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase()).join('');
}

function solveOrologio(z) {
  let tot = 0;
  for (const f of z.frags) {
    let m = /segna le (\d+):(\d+)\./.exec(f);
    if (m) { tot += Number(m[1]) * 60 + Number(m[2]); continue; }
    const sign = f.startsWith('Va avanti') ? 1 : -1;
    const h = /(\d+) or[ae]/.exec(f);
    const mi = /(\d+) minuti/.exec(f);
    tot += sign * ((h ? Number(h[1]) * 60 : 0) + (mi ? Number(mi[1]) : 0));
  }
  tot = ((tot % 720) + 720) % 720;
  let hh = Math.floor(tot / 60);
  if (hh === 0) hh = 12;
  return `${hh}${String(tot % 60).padStart(2, '0')}`;
}

for (const story of STORIE) {
  // titoli unici dentro la storia (il finale li cita per nome)
  const titles = story.puzzles.map((p) => p.title);
  if (new Set(titles).size !== titles.length) fail(story.id, 'titoli ripetuti');
  for (const lk of Object.keys(LEVELS)) {
    const lv = LEVELS[lk];
    const defs = story.puzzles.filter((d) => d.lvl <= lv.L);
    if (defs.length !== lv.count) fail(`${story.id}/${lk}`, `enigmi ${defs.length} invece di ${lv.count}`);
    if (lk === 'difficile' && defs[defs.length - 1].type !== 'finale') fail(story.id, 'il difficile non finisce con il finale');
    if (lk === 'difficile' && defs.slice(0, -1).filter((d) => NUMERIC_TYPES.includes(d.type) && !(d.alt || []).some((a) => !NUMERIC_TYPES.includes(a.type))).length < 2) fail(story.id, 'meno di 2 enigmi numerici prima del finale');
    if (lk !== 'difficile' && defs.some((d) => d.type === 'finale')) fail(story.id, 'finale fuori dal difficile');
    for (let seed = 1; seed <= SEEDS; seed++) {
      let run;
      try { run = buildRun(story, lk, seed * 7919 + 13); } catch (e) { fail(`${story.id}/${lk}/${seed}`, 'eccezione: ' + e.message); continue; }
      run.forEach((z, i) => {
        checked++;
        const ctx = `${story.id}/${lk}/seme ${seed}/${z.type} "${z.title}"`;
        const all = [z.prompt, z.hint, ...z.frags].join(' ');
        if (/undefined|NaN|null|\[object/.test(all)) fail(ctx, 'testo rotto: ' + all.slice(0, 160));
        if (!z.frags.length) fail(ctx, 'nessun indizio');
        if (!isRight(z.shown, z.answers)) fail(ctx, `la risposta mostrata "${z.shown}" non è accettata`);
        let got = null;
        if (z.type === 'cifre') got = solveCifre(z);
        if (z.type === 'cesare') got = solveCesare(z);
        if (z.type === 'conti') { got = solveConti(z); if (got && got.err) { fail(ctx, got.err); got = null; } }
        if (z.type === 'orologio') got = solveOrologio(z);
        if (z.type === 'nascosta') got = solveNascosta(z);
        if (z.type === 'sequenza') {
          const t = solveSequenza(z);
          if (t.length !== 5 || t.some((x) => typeof x !== 'number')) fail(ctx, 'sequenza incompleta');
          // la regola dichiarata nell'aiuto deve generare i 5 numeri visti e il sesto atteso
          if (!z.check.t.slice(0, 5).every((x, k) => x === t[k])) fail(ctx, 'indizi diversi dalla serie');
          got = String(z.check.t[5]);
        }
        if (z.type === 'ordine') {
          const { pairs } = solveOrdine(z);
          const vals = pairs.map((x) => x.v);
          if (new Set(vals).size !== vals.length) fail(ctx, 'valori ripetuti: ordine ambiguo');
          const ini = pairs.map((x) => x.name.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase());
          if (new Set(ini).size !== ini.length) fail(ctx, 'iniziali ripetute');
          const desc = z.check.desc;
          got = pairs.slice().sort((a, b) => (desc ? b.v - a.v : a.v - b.v)).map((x) => x.name.normalize('NFD').replace(/[̀-ͯ]/g, '')[0].toUpperCase()).join('');
        }
        if (z.type === 'anagramma') {
          const letters = /mescolate: (.+)$/.exec(z.prompt)[1].replace(/ /g, '');
          if (letters === z.shown) fail(ctx, 'anagramma uguale alla parola');
          if (letters.split('').sort().join('') !== z.shown.split('').sort().join('')) fail(ctx, 'lettere diverse dalla parola');
          got = z.shown;
        }
        if (z.type === 'indovinello') got = z.shown;
        if (z.type === 'griglia') {
          // si legge la griglia mostrata e si seguono le coordinate degli indizi
          const rows = z.grid;
          const size = rows.length;
          if (rows.some((x) => x.length !== size)) fail(ctx, 'griglia non quadrata');
          const letters = [];
          for (const f of z.frags) {
            let m = /La (\w+) lettera è nella casella ([A-F])(\d)\./.exec(f);
            let idx;
            let row;
            let col;
            if (m) { idx = ORD.indexOf(m[1]); row = 'ABCDEF'.indexOf(m[2]); col = Number(m[3]) - 1; } else {
              m = /Lettera (\w+): riga ([A-F]), colonna (\d)\./.exec(f);
              if (!m) { fail(ctx, 'indizio illeggibile: ' + f); continue; }
              idx = ROMAN[m[1]] - 1; row = 'ABCDEF'.indexOf(m[2]); col = Number(m[3]) - 1;
            }
            if (row >= size || col >= size || idx < 0) fail(ctx, 'coordinata fuori griglia: ' + f);
            letters[idx] = rows[row][col];
          }
          got = letters.join('');
        }
        if (z.type === 'bugiardo') {
          // forza bruta dalle sole frasi: per ogni possibile colpevole conta le frasi vere
          const people = /I sospettati sono (.+?)\. Un/.exec(z.prompt)[1].split(', ');
          const oneLiar = z.prompt.includes('Uno solo di loro mente');
          const sts = z.frags.map((f) => {
            const sp = people.find((pp) => f.toLowerCase().startsWith(pp.toLowerCase() + ':'));
            const body = f.slice(f.indexOf('«') + 1, f.indexOf('»'));
            if (/non ce l'ho io/.test(body)) return { k: 'me', i: people.indexOf(sp) };
            const who = people.find((pp) => body.endsWith(` ${pp}.`));
            return { k: /non ce l'ha/.test(body) ? 'not' : 'is', j: people.indexOf(who) };
          });
          if (sts.some((x) => (x.k === 'me' ? x.i < 0 : x.j < 0))) fail(ctx, 'frase non attribuibile');
          const ok = people.map((_, h) => {
            const t = sts.filter((st) => (st.k === 'me' ? h !== st.i : st.k === 'is' ? h === st.j : h !== st.j)).length;
            return oneLiar ? t === people.length - 1 : t === 1;
          });
          const sols = people.filter((_, h) => ok[h]);
          if (sols.length !== 1) fail(ctx, `soluzioni possibili: ${sols.length}`);
          else got = sols[0];
        }
        if (z.type === 'finale') {
          const prev = run.slice(0, i);
          const m = /«(.+?)» e «(.+?)»/.exec(z.prompt);
          const a = prev.find((x) => x.title === m[1]);
          const b = prev.find((x) => x.title === m[2]);
          if (!a || !b || a.numeric === null || b.numeric === null) fail(ctx, 'il finale cita enigmi non numerici o non ancora risolti');
          else got = String(a.numeric + b.numeric);
        }
        if (got === null) fail(ctx, 'non risolvibile dagli indizi');
        else if (!isRight(got, z.answers)) fail(ctx, `dagli indizi esce "${got}", atteso "${z.shown}"`);
      });
      if (lk === 'difficile' && run[run.length - 1].type !== 'finale') fail(`${story.id}/${lk}`, 'il finale non è ultimo');
    }
  }
}

// risposte sbagliate non devono passare
const sample = buildRun(STORIE[0], 'medio', 42);
for (const z of sample) {
  for (const wrong of ['', 'abc', '0000', 'xyz123']) {
    if (isRight(wrong, z.answers) && !z.answers.includes(wrong)) fail(z.title, `risposta sbagliata "${wrong}" accettata`);
  }
}

console.log(`Enigmi verificati: ${checked}. Errori: ${fails}.`);
process.exit(fails ? 1 : 0);
