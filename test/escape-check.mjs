// Verifica automatica degli enigmi dell'escape room.
// Per ogni storia e livello genera molte partite e, per ogni enigma, ricava la
// risposta SOLO dagli indizi (come farebbero i giocatori) e la confronta con
// quella attesa. Uso: node test/escape-check.mjs
import { STORIE } from '../js/content/escape-storie.js';
import { buildRun, LEVELS, isRight, NUMERIC_TYPES, GLYPHS } from '../js/content/escape-gen.js';

const SEEDS = Number(process.env.SEEDS || 400);
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const ORD = ['prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava'];
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
let fails = 0;
let checked = 0;
const fail = (ctx, msg) => { fails++; if (fails < 40) console.log('ERRORE', ctx, '->', msg); };

function solveCifre(z) {
  const len = Number(/(\d) rotelle/.exec(z.prompt)[1]);
  // ogni cifra come a*x + b, con x = una cifra scelta; se una cifra è data, x è nota subito
  const known = Array(len).fill(null);
  const rels = [];
  let sum = null;
  for (const f of z.frags) {
    const t = /«(.+)»/.exec(f)[1];
    let m = /^la (\w+) è (\d)$/.exec(t);
    if (m) { known[ORD.indexOf(m[1])] = [0, Number(m[2])]; continue; }
    m = /^tutte insieme fanno (\d+)$/.exec(t);
    if (m) { sum = Number(m[1]); continue; }
    m = /^la (\w+) è (uguale alla|il doppio della|la) (\w+)(?: (più|meno) (\d+))?$/.exec(t);
    if (!m) return null;
    rels.push({ p: ORD.indexOf(m[1]), q: ORD.indexOf(m[3]), kind: m[2] === 'uguale alla' ? 'eq' : m[2] === 'il doppio della' ? 'dbl' : m[4] === 'più' ? 'plus' : 'minus', k: Number(m[5] || 0) });
  }
  if (known.every((x) => x === null)) {
    // la prima cifra citata come riferimento e mai come risultato è la base
    const base = rels.map((x) => x.q).find((q) => !rels.some((x) => x.p === q));
    if (base === undefined) return null;
    known[base] = [1, 0];
  }
  for (let it = 0; it < 10; it++) {
    for (const r of rels) {
      if (known[r.q] === null || known[r.p] !== null) continue;
      const [a, b] = known[r.q];
      known[r.p] = r.kind === 'eq' ? [a, b] : r.kind === 'dbl' ? [2 * a, 2 * b] : r.kind === 'plus' ? [a, b + r.k] : [a, b - r.k];
    }
  }
  if (known.some((x) => x === null)) return null;
  let x = 0;
  const A = known.reduce((s, v) => s + v[0], 0);
  const B = known.reduce((s, v) => s + v[1], 0);
  if (A) { if (sum === null || (sum - B) % A) return null; x = (sum - B) / A; }
  const d = known.map(([a, b]) => a * x + b);
  if (d.some((v) => v < 0 || v > 9 || !Number.isInteger(v))) return null;
  // con più valori possibili il lucchetto sarebbe ambiguo: x è unica perché A > 0
  return d.join('');
}

function solveCesare(z) {
  const enc = /: ([A-Z]+)$/.exec(z.prompt)[1];
  let shift = null;
  for (const f of z.frags) {
    let m = /spostato ogni lettera di (\d+) post/.exec(f);
    if (m) shift = Number(m[1]);
    m = /«(\d+) \+ (\d+)»/.exec(f);
    if (m) shift = Number(m[1]) + Number(m[2]);
    m = /(?:la |l')(\w+) è ([A-Z])\.$/.exec(f);
    if (m) { const pos = ORD.indexOf(m[1]); shift = (AZ.indexOf(enc[pos]) - AZ.indexOf(m[2]) + 26) % 26; }
  }
  if (shift === null) return null;
  return enc.split('').map((c) => AZ[(AZ.indexOf(c) - shift + 26 * 3) % 26]).join('');
}

function solveConti(z) {
  const formula = /Il codice è: (.+)\.$/.exec(z.prompt)[1];
  const names = formula.replace(/[()]/g, '').split(/ [+×−] /);
  const map = {};
  const rel = [];
  const esc = (nm) => nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const f of z.frags) {
    const m = /^Di (.+) ce ne sono (?:(\d+) (in più|in meno) che|tanti quanti) di (.+)\.$/.exec(f);
    if (m) { rel.push({ a: m[1], b: m[4], k: m[2] ? (m[3] === 'in più' ? 1 : -1) * Number(m[2]) : 0 }); continue; }
    const hits = names.filter((nm) => new RegExp(`(^|[^a-zà-ù])${esc(nm)}([^a-zà-ù]|$)`, 'i').test(f));
    if (hits.length !== 1) return { err: `indizio con ${hits.length} nomi: ${f}` };
    map[hits[0]] = Number(/(\d+)/.exec(f)[1]);
  }
  for (const r of rel) { if (map[r.b] === undefined) return { err: 'relazione su un valore ignoto' }; map[r.a] = map[r.b] + r.k; }
  if (names.some((nm) => map[nm] === undefined)) return { err: 'manca un valore' };
  let expr = formula;
  for (const nm of names.slice().sort((a, b) => b.length - a.length)) expr = expr.split(nm).join(String(map[nm]));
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
  const pos = z.prompt.includes('conta fino al mio numero');
  const items = z.frags.map((f) => {
    const m = /Biglietto (\w+): «(.+)»/.exec(f);
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : ROMAN[m[1]];
    return { n, w: m[2].normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase() };
  });
  items.sort((a, b) => a.n - b.n);
  return items.map((x) => (pos ? x.w[x.n - 1] : x.w[0])).join('');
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

// Chi siede dove: si leggono le frasi e si provano tutte le file possibili.
function permsOf(arr) { if (arr.length <= 1) return [arr]; return arr.flatMap((x, i) => permsOf([...arr.slice(0, i), ...arr.slice(i + 1)]).map((q) => [x, ...q])); }
function solvePosti(z, ctx) {
  const m = /: sono seduti in fila .*?, (\d) posti .*Chi sta al posto (\d)\?/.exec(z.prompt);
  if (!m) { fail(ctx, 'domanda illeggibile: ' + z.prompt); return null; }
  const n = Number(m[1]);
  const target = Number(m[2]) - 1;
  const people = z.check.people;
  if (!z.prompt.split(': sono seduti')[0].toLowerCase().endsWith(people.join(', ').toLowerCase()) || people.length !== n) { fail(ctx, 'nomi nella domanda diversi'); return null; }
  const low = people.map((x) => x.toLowerCase());
  const di = (w) => { const q = /^(il|lo|la|i|gli|le) (.*)$/.exec(w); const q2 = /^l'(.*)$/.exec(w); if (q) return ({ il: 'del ', lo: 'dello ', la: 'della ', i: 'dei ', gli: 'degli ', le: 'delle ' })[q[1]] + q[2]; if (q2) return "dell'" + q2[1]; return 'di ' + w; };
  const who = (txt) => low.findIndex((x) => txt.toLowerCase() === x);
  const rules = [];
  for (const f of z.frags) {
    const t = f.replace(/\.$/, '');
    let r = null;
    let q;
    for (let i = 0; i < n && !r; i++) for (let j = 0; j < n && !r; j++) {
      if (i === j) continue;
      const A = people[i].toLowerCase(); const B = people[j].toLowerCase();
      const tl = t.toLowerCase();
      if (tl === `${A} sta subito a sinistra ${di(B)}`) r = (s) => s[j] - s[i] === 1;
      else if (tl === `${A} sta più a sinistra ${di(B)}, ma non accanto`) r = (s) => s[j] - s[i] > 1;
      else if (tl === `${A} e ${B} sono seduti vicini`) r = (s) => Math.abs(s[i] - s[j]) === 1;
      else if (tl === `${A} e ${B} non sono vicini`) r = (s) => Math.abs(s[i] - s[j]) !== 1;
    }
    if (!r && (q = /^(.+) sta a un'estremità della fila$/.exec(t))) { const i = who(q[1]); if (i >= 0) r = (s) => s[i] === 0 || s[i] === n - 1; }
    if (!r && (q = /^(.+) non sta alle estremità$/.exec(t))) { const i = who(q[1]); if (i >= 0) r = (s) => s[i] !== 0 && s[i] !== n - 1; }
    if (!r && (q = /^(.+) non sta al posto (\d)$/.exec(t))) { const i = who(q[1]); const k = Number(q[2]) - 1; if (i >= 0) r = (s) => s[i] !== k; }
    if (!r && (q = /^(.+) sta al posto (\d)$/.exec(t))) { const i = who(q[1]); const k = Number(q[2]) - 1; if (i >= 0) r = (s) => s[i] === k; }
    if (!r) { fail(ctx, 'frase illeggibile: ' + f); return null; }
    rules.push(r);
  }
  const seats = permsOf([...Array(n).keys()]); // seats[persona] = posto
  const sols = seats.filter((s) => rules.every((r) => r(s)));
  if (sols.length !== 1) { fail(ctx, `file possibili: ${sols.length}`); return null; }
  // ogni frase deve servire
  rules.forEach((_, k) => { if (seats.filter((s) => rules.every((r, h) => h === k || r(s))).length === 1) fail(ctx, 'frase superflua: ' + z.frags[k]); });
  return people[sols[0].indexOf(target)];
}

function solveSimboli(z, ctx) {
  const key = {};
  const rel = [];
  for (const f of z.frags) {
    let m = /^(\S) vale ([A-Z])\.$/.exec(f);
    if (m) { if (key[m[1]] && key[m[1]] !== m[2]) fail(ctx, 'chiave doppia'); key[m[1]] = m[2]; continue; }
    m = /^(\S) è la lettera che viene (subito dopo|(\d) lettere dopo) quella di (\S)\.$/.exec(f);
    if (m) { rel.push({ s: m[1], k: m[3] ? Number(m[3]) : 1, base: m[4] }); continue; }
    fail(ctx, 'indizio illeggibile: ' + f); return null;
  }
  for (const r of rel) {
    if (!key[r.base]) { fail(ctx, 'simbolo base sconosciuto'); return null; }
    const ch = AZ[AZ.indexOf(key[r.base]) + r.k];
    // stessa distanza anche nell'alfabeto italiano (senza J K W X Y)
    const IT = 'ABCDEFGHILMNOPQRSTUVZ';
    if (IT[IT.indexOf(key[r.base]) + r.k] !== ch) fail(ctx, 'conteggio diverso tra alfabeto italiano e inglese');
    key[r.s] = ch;
  }
  if (z.glyphs.some((g) => !GLYPHS.includes(g))) fail(ctx, 'simbolo non previsto');
  const vals = Object.values(key);
  if (new Set(vals).size !== vals.length) fail(ctx, 'due simboli per la stessa lettera');
  if (z.glyphs.some((g) => !key[g])) { fail(ctx, 'simbolo senza chiave'); return null; }
  return z.glyphs.map((g) => key[g]).join('');
}

function solveMappa(z, ctx) {
  const rows = z.grid;
  const size = rows.length;
  const m0 = /Partite dalla casella ([A-F])(\d)/.exec(z.prompt);
  let y = 'ABCDEF'.indexOf(m0[1]);
  let x = Number(m0[2]) - 1;
  const moves = [];
  for (const f of z.frags) {
    let m = /^Mossa (\w+): (\d) casell[ae] (in su|in giù|a sinistra|a destra)\.$/.exec(f);
    if (m) { moves[ROMAN[m[1]] - 1] = { k: Number(m[2]), d: m[3] }; continue; }
    m = /^Mossa (\w+): tante caselle quante la mossa (\w+), ma (in su|in giù|a sinistra|a destra)\.$/.exec(f);
    if (m) { moves[ROMAN[m[1]] - 1] = { ref: ROMAN[m[2]] - 1, d: m[3] }; continue; }
    fail(ctx, 'mossa illeggibile: ' + f); return null;
  }
  let out = '';
  for (let i = 0; i < moves.length; i++) {
    const mv = moves[i];
    if (!mv) { fail(ctx, 'manca una mossa'); return null; }
    const k = mv.ref !== undefined ? moves[mv.ref].k : mv.k;
    if (mv.ref !== undefined && mv.ref >= i) fail(ctx, 'mossa che rimanda avanti');
    if (mv.d === 'in su') y -= k; else if (mv.d === 'in giù') y += k; else if (mv.d === 'a sinistra') x -= k; else x += k;
    if (y < 0 || y >= size || x < 0 || x >= size) { fail(ctx, 'si esce dalla griglia'); return null; }
    out += rows[y][x];
  }
  return out;
}

function solveBilancia(z, ctx) {
  const unit = `(?:${z.check.unit}|chilo|etto|grammo)`;
  const names = z.check.cols.map((c) => `${z.check.box} ${c}`);
  const idx = (t) => names.findIndex((nm) => t.toLowerCase().includes(nm) && new RegExp(`${nm}(\\b|$)`).test(t.toLowerCase()));
  const ex = names.map(() => null);
  const rels = [];
  let known = null;
  let total = null;
  for (const f of z.frags) {
    const t = f.replace(/\.$/, '');
    let m = new RegExp(`^La (.+) pesa (\\d+) ${unit}$`).exec(t);
    if (m) { known = { i: names.indexOf(m[1]), v: Number(m[2]) }; continue; }
    m = new RegExp(`^Tutte insieme pesano (\\d+) ${unit}$`).exec(t);
    if (m) { total = Number(m[1]); continue; }
    m = /^La (.+) pesa il (doppio|triplo) della (.+)$/.exec(t);
    if (m) { rels.push({ i: names.indexOf(m[1]), j: names.indexOf(m[3]), f: ([a, b]) => (m[2] === 'doppio' ? [2 * a, 2 * b] : [3 * a, 3 * b]) }); continue; }
    m = new RegExp(`^La (.+) pesa (\\d+) ${unit} (più|meno) della (.+)$`).exec(t);
    if (m) { const k = Number(m[2]) * (m[3] === 'più' ? 1 : -1); rels.push({ i: names.indexOf(m[1]), j: names.indexOf(m[4]), f: ([a, b]) => [a, b + k] }); continue; }
    m = /^La (.+) pesa quanto la (.+) e la (.+) insieme$/.exec(t);
    if (m) { const q = names.indexOf(m[3]); rels.push({ i: names.indexOf(m[1]), j: names.indexOf(m[2]), q, f: ([a, b]) => [a + ex[q][0], b + ex[q][1]] }); continue; }
    fail(ctx, 'confronto illeggibile: ' + f); return null;
  }
  if (rels.some((r) => r.i < 0 || r.j < 0 || (r.q !== undefined && r.q < 0))) { fail(ctx, 'nome non trovato'); return null; }
  // la base è quella che non dipende da nessuno
  const base = names.findIndex((_, i) => !rels.some((r) => r.i === i));
  ex[base] = [1, 0];
  for (let it = 0; it < 6; it++) for (const r of rels) if (!ex[r.i] && ex[r.j] && (r.q === undefined || ex[r.q])) ex[r.i] = r.f(ex[r.j]);
  if (ex.some((e) => !e)) { fail(ctx, 'catena incompleta'); return null; }
  let x;
  if (known) { const [a, b] = ex[known.i]; x = (known.v - b) / a; } else if (total !== null) { const A = ex.reduce((s, e) => s + e[0], 0); const B = ex.reduce((s, e) => s + e[1], 0); x = (total - B) / A; } else { fail(ctx, 'nessun peso noto'); return null; }
  if (!Number.isInteger(x)) { fail(ctx, 'peso non intero'); return null; }
  const m = /Quanto pesa la (.+)\?/.exec(z.prompt);
  const ti = names.indexOf(m[1]);
  const [a, b] = ex[ti];
  return String(a * x + b);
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
            let m = /(?:La |L')(\w+) lettera è nella casella ([A-F])(\d)\./.exec(f);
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
        if (z.type === 'posti') got = solvePosti(z, ctx);
        if (z.type === 'simboli') got = solveSimboli(z, ctx);
        if (z.type === 'mappa') got = solveMappa(z, ctx);
        if (z.type === 'bilancia') got = solveBilancia(z, ctx);
        if (z.type === 'finale') {
          // la ricetta è nei frammenti: si rifà da quelli e dai codici del taccuino
          const prev = run.slice(0, i);
          const byTitle = (t) => { const x = prev.find((y) => y.title === t); return x && x.numeric !== null ? x : null; };
          if (/la somma di due/.test(z.prompt) || /la differenza tra due/.test(z.prompt)) {
            const ts = z.frags.map((f) => /(?:Primo|Secondo) numero: il codice di «(.+)»\./.exec(f)).filter(Boolean).map((m) => m[1]);
            const [a, b] = ts.map(byTitle);
            if (ts.length !== 2 || !a || !b) fail(ctx, 'il finale cita enigmi non numerici o non ancora risolti');
            else got = String(/somma/.test(z.prompt) ? a.numeric + b.numeric : Math.abs(a.numeric - b.numeric));
          } else if (/ha 3 cifre/.test(z.prompt)) {
            const parts = [];
            for (const f of z.frags) {
              const m = /^Cifra (\w+): (la prima|l'ultima) cifra del codice di «(.+)»\.$/.exec(f);
              if (!m) continue;
              const x = byTitle(m[3]);
              if (!x) { fail(ctx, 'cifra da un enigma non numerico'); continue; }
              const d = String(x.numeric);
              parts[ROMAN[m[1]] - 1] = m[2] === 'la prima' ? d[0] : d[d.length - 1];
            }
            if (parts.length !== 3 || parts.some((x) => x === undefined)) fail(ctx, 'ricetta del finale incompleta');
            else got = parts.join('');
          } else fail(ctx, 'finale di tipo sconosciuto');
        }
        if (/\bla ottava\b/i.test(all)) fail(ctx, 'scritto "la ottava"');
        if (/\b1 (chili|etti|grammi|caselle|lettere|posti)\b/.test(all)) fail(ctx, 'singolare sbagliato: ' + all.slice(0, 120));
        if (/\bdi (il|lo|la|i|gli|le|l') /i.test(all.replace(/«[^»]*»/g, ''))) fail(ctx, 'preposizione non articolata: ' + all.slice(0, 120));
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
