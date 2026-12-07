// Generatori degli enigmi dell'escape room.
// Ogni enigma è generato a ogni partita: numeri, codici e ordine cambiano,
// così la stessa storia si può rigiocare. Tutto è calcolato, quindi la
// risposta è sempre coerente con gli indizi.
//
// Un enigma generato ha questa forma:
//   { title, text, prompt, frags: [stringhe], answers: [risposte accettate],
//     shown: risposta da mostrare, hint, numeric: numero o null }
// "frags" sono gli indizi da distribuire tra i telefoni della squadra:
// nessuno li ha tutti, bisogna parlarsi.
//
// Questo file non usa il DOM: si può verificare con Node (test/escape-check.mjs).

export function rng(seed) {
  // mulberry32: veloce e ripetibile
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function normPlain(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Una risposta è giusta se coincide, con o senza articoli, con una di quelle accettate.
export function isRight(input, answers) {
  const a = normAnswer(input);
  const b = normPlain(input);
  return answers.some((x) => x === a || x === b || normPlain(x) === b);
}

export function normAnswer(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(il|lo|la|i|gli|le|un|uno|una|l)\b/g, ' ')
    .replace(/\s+/g, '').trim();
}

const ORD = ['prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava'];
const ORDM = ['primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ---------- 1. Cifre del lucchetto ----------
   Facile: ogni indizio dà una cifra. Medio/difficile: un'unica cifra è data,
   le altre sono relative a cifre già note (catena sempre risolvibile). */
function cifre(r, L, p) {
  const len = [0, 3, 4, 5][L];
  const d = Array.from({ length: len }, (_, i) => (i === 0 ? int(r, 1, 9) : int(r, 0, 9)));
  const objs = shuffle(r, p.objs);
  const frags = [];
  if (L === 1) {
    shuffle(r, d.map((_, i) => i)).forEach((pos, k) => {
      frags.push(`${cap(objs[k % objs.length])}: la ${ORD[pos]} cifra è ${d[pos]}.`);
    });
  } else {
    const order = shuffle(r, d.map((_, i) => i));
    const known = [order[0]];
    frags.push(`${cap(objs[0])}: la ${ORD[order[0]]} cifra è ${d[order[0]]}.`);
    order.slice(1).forEach((pos, k) => {
      const ref = pick(r, known);
      const diff = d[pos] - d[ref];
      let rel;
      if (diff === 0) rel = `è uguale alla ${ORD[ref]}`;
      else if (d[ref] > 0 && d[pos] === 2 * d[ref] && L === 3) rel = `è il doppio della ${ORD[ref]}`;
      else if (diff > 0) rel = `è ${diff} in più della ${ORD[ref]}`;
      else rel = `è ${-diff} in meno della ${ORD[ref]}`;
      frags.push(`${cap(objs[(k + 1) % objs.length])}: la ${ORD[pos]} cifra ${rel}.`);
      known.push(pos);
    });
  }
  const code = d.join('');
  return {
    prompt: `${cap(p.lock)} ha ${len} cifre. Ognuno di voi ha visto qualcosa: mettete insieme gli indizi.`,
    frags: shuffle(r, frags),
    answers: [code],
    shown: code,
    numeric: Number(code),
    hint: `La prima cifra è ${d[0]}.`,
  };
}

/* ---------- 2. Cifrario di Cesare ----------
   La parola è spostata in avanti nell'alfabeto inglese; per leggerla si torna indietro. */
function cesare(r, L, p) {
  const word = pick(r, p.words);
  let shift;
  const frags = [`Per leggere la scritta, sposta ogni lettera INDIETRO nell'alfabeto inglese (26 lettere: prima della A c'è la Z).`];
  if (L === 1) {
    shift = int(r, 1, 3);
    frags.push(`Di quanti posti? ${shift}.`);
  } else if (L === 2) {
    const a = int(r, 2, 6);
    const b = int(r, 1, 5);
    shift = a + b;
    frags.push('Il numero di posti è la somma dei due numeri che avete trovato.');
    frags.push(`Primo numero: ${a}.`);
    frags.push(`Secondo numero: ${b}.`);
  } else {
    const a = int(r, 2, 4);
    const b = int(r, 2, 4);
    const c = int(r, 1, 3);
    shift = a * b - c;
    frags.push('Il numero di posti è: (primo × secondo) − terzo.');
    frags.push(`Primo numero: ${a}.`);
    frags.push(`Secondo numero: ${b}.`);
    frags.push(`Terzo numero: ${c}.`);
  }
  const enc = word.split('').map((ch) => AZ[(AZ.indexOf(ch) + shift) % 26]).join('');
  return {
    prompt: `${p.where} c'è una scritta in codice: ${enc}`,
    board: enc,
    frags,
    answers: [word],
    shown: word,
    numeric: null,
    hint: `La parola inizia con ${word[0]} e le lettere vanno spostate di ${shift}.`,
    check: { enc, shift },
  };
}

/* ---------- 3. Anagramma ---------- */
function anagramma(r, L, p) {
  const item = pick(r, p.words);
  const w = item.w;
  let s = w;
  for (let i = 0; i < 50 && (s === w || s === w.split('').reverse().join('')); i++) s = shuffle(r, w.split('')).join('');
  const frags = [`Indizio: ${item.clue}.`];
  if (L <= 2) frags.push(`La parola inizia con ${w[0]}.`);
  if (L === 1) frags.push(`La parola finisce con ${w[w.length - 1]}.`);
  if (L === 3) frags.push(`La parola ha ${w.length} lettere e le usa tutte.`);
  return {
    prompt: `${p.where} le lettere sono mescolate: ${s.split('').join(' ')}`,
    board: s.split('').join(' '),
    frags,
    answers: [w, ...(item.alt || [])],
    shown: w,
    numeric: null,
    hint: `Le prime due lettere sono ${w.slice(0, 2)}.`,
  };
}

/* ---------- 4. Conti ---------- */
function conti(r, L, p) {
  const vars = shuffle(r, p.vars).slice(0, L + 1);
  const v = vars.map(() => int(r, 2, 9));
  let formula;
  let result;
  if (L === 1) {
    formula = `${vars[0].name} + ${vars[1].name}`;
    result = v[0] + v[1];
  } else if (L === 2) {
    if (v[2] > v[0] * v[1]) v[2] = int(r, 1, v[0] * v[1]);
    formula = `${vars[0].name} × ${vars[1].name} − ${vars[2].name}`;
    result = v[0] * v[1] - v[2];
  } else {
    if (v[3] > (v[0] + v[1]) * v[2]) v[3] = int(r, 1, (v[0] + v[1]) * v[2]);
    formula = `(${vars[0].name} + ${vars[1].name}) × ${vars[2].name} − ${vars[3].name}`;
    result = (v[0] + v[1]) * v[2] - v[3];
  }
  return {
    prompt: `${p.lead} Il codice è: ${formula}.`,
    frags: vars.map((x, i) => x.text.replace('{n}', String(v[i]))),
    answers: [String(result)],
    shown: String(result),
    numeric: result,
    hint: `Il risultato ha ${String(result).length} cifr${String(result).length === 1 ? 'a' : 'e'}.`,
    check: { vars: vars.map((x, i) => [x.name, v[i]]), formula, result },
  };
}

/* ---------- 5. Sequenza ----------
   I numeri sono sparsi tra i telefoni: bisogna rimetterli in fila e trovare il sesto. */
function sequenza(r, L, p) {
  let t;
  let rule;
  if (L === 1) {
    const a = int(r, 1, 9);
    const k = int(r, 2, 9);
    t = Array.from({ length: 6 }, (_, i) => a + i * k);
    rule = `Ogni numero è il precedente più ${k}.`;
  } else if (L === 2) {
    const a = int(r, 1, 9);
    const x = int(r, 2, 6);
    let y = int(r, 2, 9);
    if (y === x) y += 1;
    t = [a];
    for (let i = 1; i < 6; i++) t.push(t[i - 1] + (i % 2 ? x : y));
    rule = `Si aggiunge alternando ${x} e ${y}.`;
  } else {
    const kind = int(r, 0, 2);
    if (kind === 0) {
      const a = int(r, 1, 4);
      const c = int(r, 1, 3);
      t = [a];
      for (let i = 1; i < 6; i++) t.push(t[i - 1] * 2 + c);
      rule = `Ogni numero è il doppio del precedente più ${c}.`;
    } else if (kind === 1) {
      const a = int(r, 1, 5);
      const b = int(r, 1, 5);
      t = [a, b];
      for (let i = 2; i < 6; i++) t.push(t[i - 1] + t[i - 2]);
      rule = 'Ogni numero è la somma dei due precedenti.';
    } else {
      const s = int(r, 1, 4);
      const c = int(r, 0, 5);
      t = Array.from({ length: 6 }, (_, i) => (s + i) * (s + i) + c);
      rule = c ? `Sono quadrati (${s}×${s}, ${s + 1}×${s + 1}, …) più ${c}.` : `Sono quadrati: ${s}×${s}, ${s + 1}×${s + 1}, …`;
    }
  }
  const frags = shuffle(r, t.slice(0, 5).map((n, i) => `${cap(p.unit)} ${ROMAN[i]}: ${n}.`));
  return {
    prompt: `${p.lead} Ci sono cinque ${p.units} numerat${p.fem ? 'e' : 'i'} da I a V, ${p.fem ? 'ognuna' : 'ognuno'} con un numero. Il codice è il numero che verrebbe dopo il V.`,
    frags,
    answers: [String(t[5])],
    shown: String(t[5]),
    numeric: t[5],
    hint: rule,
    check: { t },
  };
}

/* ---------- 6. Indovinello ----------
   I versi sono divisi tra i telefoni. */
function indovinello(r, L, p) {
  const rd = pick(r, p.riddles);
  return {
    prompt: `${p.lead} Mettete in fila i versi e leggeteli ad alta voce. La risposta è una parola.`,
    frags: rd.lines.map((l, i) => `Verso ${i + 1}: «${l}»`),
    answers: rd.a,
    shown: rd.a[0],
    numeric: null,
    hint: (() => { const n = normPlain(rd.a[0]).length; return `La risposta inizia con ${rd.a[0][0].toUpperCase()} e ha ${n} letter${n === 1 ? 'a' : 'e'}.`; })(),
  };
}

/* ---------- 7. In ordine ----------
   Oggetti con un valore ciascuno, sparsi tra i telefoni. In ordine, le iniziali formano il codice. */
function ordine(r, L, p) {
  const n = [0, 4, 5, 6][L];
  // iniziali tutte diverse, così il codice non è ambiguo
  const pool = shuffle(r, p.items);
  const chosen = [];
  const used = new Set();
  for (const it of pool) {
    const ini = normAnswer(it)[0].toUpperCase();
    if (!used.has(ini)) { used.add(ini); chosen.push(it); }
    if (chosen.length === n) break;
  }
  const vals = shuffle(r, Array.from({ length: 40 }, (_, i) => p.min + i * p.step)).slice(0, chosen.length);
  const desc = r() < 0.5;
  const pairs = chosen.map((it, i) => ({ it, v: vals[i] }));
  const sorted = pairs.slice().sort((a, b) => (desc ? b.v - a.v : a.v - b.v));
  const code = sorted.map((x) => normAnswer(x.it)[0].toUpperCase()).join('');
  return {
    prompt: `${p.lead} Mettete in ordine ${desc ? `dal più ${p.big} al più ${p.small}` : `dal più ${p.small} al più ${p.big}`}: le iniziali, in fila, sono il codice (${chosen.length} lettere).`,
    frags: shuffle(r, pairs.map((x) => (p.pre ? `${cap(x.it)}: ${p.pre} ${x.v}.` : `${cap(x.it)}: ${x.v} ${p.unitOf}.`))),
    answers: [code],
    shown: code,
    numeric: null,
    hint: `La prima lettera è ${code[0]}.`,
    check: { pairs, desc, code },
  };
}

/* ---------- 8. Parola nascosta ----------
   Biglietti numerati sparsi tra i telefoni: in ordine, le iniziali formano la parola. */
const BANK = {
  A: ['Arancia', 'Albero', 'Anello', 'Aquilone'], B: ['Biscotto', 'Barca', 'Bottone', 'Bussola'], C: ['Candela', 'Castello', 'Cappello', 'Ciliegia'],
  D: ['Dado', 'Delfino', 'Divano', 'Drago'], E: ['Elefante', 'Edera', 'Elmo', 'Eco'], F: ['Fragola', 'Faro', 'Fiocco', 'Forchetta'],
  G: ['Gatto', 'Gomitolo', 'Girandola', 'Gufo'], H: ['Hotel', 'Hamburger', 'Hockey'], I: ['Isola', 'Igloo', 'Inchiostro', 'Insalata'],
  J: ['Jeans', 'Jazz', 'Judo'], K: ['Koala', 'Kiwi', 'Karaoke'], L: ['Luna', 'Lampada', 'Limone', 'Lanterna'],
  M: ['Mela', 'Mappa', 'Mulino', 'Moneta'], N: ['Neve', 'Nuvola', 'Nastro', 'Nocciola'], O: ['Orologio', 'Ombrello', 'Oca', 'Oliva'],
  P: ['Pane', 'Pinguino', 'Ponte', 'Pigna'], Q: ['Quadro', 'Quaderno', 'Quercia'], R: ['Renna', 'Razzo', 'Rosa', 'Ruota'],
  S: ['Stella', 'Slitta', 'Sciarpa', 'Sirena'], T: ['Torta', 'Tamburo', 'Trenino', 'Tazza'], U: ['Uva', 'Uovo', 'Uccello', 'Ufo'],
  V: ['Vela', 'Violino', 'Vaso', 'Volpe'], W: ['Würstel', 'Web', 'Windsurf'], X: ['Xilofono'], Y: ['Yogurt', 'Yacht', 'Yoga'], Z: ['Zucca', 'Zaino', 'Zebra', 'Zampogna'],
};
function nascosta(r, L, p) {
  const word = pick(r, p.words);
  const frags = word.split('').map((ch, i) => {
    const w = pick(r, BANK[ch]);
    const num = L === 3 ? ROMAN[i] : String(i + 1);
    return `Biglietto ${num}: «${w}»`;
  });
  return {
    prompt: `${p.lead} Ci sono ${word.length} biglietti numerati${L === 3 ? ' con numeri romani' : ''}. Messi in ordine, le loro iniziali formano la parola segreta.`,
    frags: shuffle(r, frags),
    answers: [word],
    shown: word,
    numeric: null,
    hint: `La parola inizia con ${word.slice(0, 2)}.`,
  };
}

/* ---------- 9. Orologio ---------- */
function orologio(r, L, p) {
  const h0 = int(r, 1, 11);
  const m0 = int(r, 0, 11) * 5;
  const steps = [];
  if (L === 1) steps.push(int(r, 2, 11) * 5);
  else if (L === 2) steps.push(int(r, 3, 9) * 10, -int(r, 1, 5) * 5);
  else steps.push(int(r, 1, 3) * 60 + int(r, 1, 11) * 5, -int(r, 2, 8) * 5, int(r, 1, 6) * 10);
  let tot = h0 * 60 + m0;
  steps.forEach((s) => { tot += s; });
  tot = ((tot % 720) + 720) % 720;
  let hh = Math.floor(tot / 60);
  if (hh === 0) hh = 12;
  const mm = tot % 60;
  const code = `${hh}${String(mm).padStart(2, '0')}`;
  const fmt = (min) => {
    const a = Math.abs(min);
    const hours = Math.floor(a / 60);
    const rest = a % 60;
    const parts = [];
    if (hours) parts.push(`${hours} or${hours === 1 ? 'a' : 'e'}`);
    if (rest) parts.push(`${rest} minuti`);
    return parts.join(' e ');
  };
  const frags = [`${cap(p.clock)} segna le ${h0}:${String(m0).padStart(2, '0')}.`];
  steps.forEach((s) => frags.push(s > 0 ? `Va avanti di ${fmt(s)}.` : `Poi torna indietro di ${fmt(s)}.`));
  return {
    prompt: `${p.lead} È un orologio a 12 ore (dopo le 12 viene l'1). Il codice è l'ora finale scritta di seguito, senza i due punti: per esempio le 9:05 diventano 905.`,
    frags,
    answers: [code, `${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}`],
    shown: `${hh}:${String(mm).padStart(2, '0')}`,
    numeric: Number(code),
    hint: `L'ora finale è tra le ${hh} e le ${hh === 12 ? 1 : hh + 1}.`,
    check: { h0, m0, steps, code },
  };
}

/* ---------- 10. Finale (solo difficile) ----------
   Somma i codici numerici di due enigmi già risolti. */
function finale(r, L, p, solvedNumeric) {
  const [a, b] = shuffle(r, solvedNumeric).slice(0, 2);
  const result = a.numeric + b.numeric;
  return {
    prompt: `${p.lead} Il codice finale è la somma dei codici di due enigmi già risolti: «${a.title}» e «${b.title}». Il taccuino sul telefono li ha segnati.`,
    frags: [p.frag],
    answers: [String(result)],
    shown: String(result),
    numeric: result,
    hint: `Sono ${a.numeric} e ${b.numeric}.`,
    check: { a: a.numeric, b: b.numeric },
  };
}


/* ---------- 11. Griglia di lettere ----------
   Sullo schermo c'è una griglia; ognuno ha le coordinate di alcune lettere. */
const ROWS = 'ABCDEF';
function griglia(r, L, p) {
  const word = pick(r, p.words);
  const size = L === 1 ? 4 : L === 2 ? 5 : 6;
  // la parola deve stare nella griglia senza riusare caselle
  const cells = shuffle(r, Array.from({ length: size * size }, (_, i) => i)).slice(0, word.length);
  const grid = Array.from({ length: size * size }, () => AZ[int(r, 0, 25)]);
  word.split('').forEach((ch, i) => { grid[cells[i]] = ch; });
  const coord = (c) => `${ROWS[Math.floor(c / size)]}${(c % size) + 1}`;
  const frags = word.split('').map((ch, i) => (L === 3
    ? `Lettera ${ROMAN[i]}: riga ${ROWS[Math.floor(cells[i] / size)]}, colonna ${(cells[i] % size) + 1}.`
    : `La ${ORD[i] || (i + 1) + 'ª'} lettera è nella casella ${coord(cells[i])}.`));
  const rows = Array.from({ length: size }, (_, y) => grid.slice(y * size, y * size + size).join(''));
  return {
    prompt: `${p.lead} La griglia ha le righe ${ROWS.slice(0, size).split('').join(', ')} (dall'alto) e le colonne da 1 a ${size} (da sinistra). La casella B3 è la riga B, colonna 3. La parola ha ${word.length} lettere.`,
    grid: rows,
    frags: shuffle(r, frags),
    answers: [word],
    shown: word,
    numeric: null,
    hint: `La parola inizia con ${word.slice(0, 2)}.`,
    check: { rows, cells, size },
  };
}

/* ---------- 12. Chi mente ----------
   Alcuni sospettati parlano; si sa quanti mentono. Uno solo ha l'oggetto.
   Gli indizi sono generati finché la soluzione è una sola (verificato a forza bruta). */
// "zia Concetta" vale anche solo "Concetta"
const TITLES = ['zia', 'zio', 'cugino', 'cugina', 'nonna', 'nonno', 'nipote', 'don', 'donna'];
function nameForms(name) {
  const w = name.split(' ');
  return TITLES.includes(w[0].toLowerCase()) && w.length > 1 ? [name, w.slice(1).join(' ')] : [name];
}

function bugiardo(r, L, p) {
  const n = L === 1 ? 3 : 4;
  const mode = L === 3 ? 'veri' : 'bugia'; // 'bugia' = uno solo mente; 'veri' = uno solo dice il vero
  for (let attempt = 0; attempt < 400; attempt++) {
    const people = shuffle(r, p.people).slice(0, n);
    const holder = int(r, 0, n - 1);
    const kinds = people.map((_, i) => {
      const t = int(r, 0, 2);
      const other = (i + 1 + int(r, 0, n - 2)) % n;
      return t === 0 ? { k: 'me', i } : t === 1 ? { k: 'is', j: other } : { k: 'not', j: other };
    });
    const truth = (st, h) => (st.k === 'me' ? h !== st.i : st.k === 'is' ? h === st.j : h !== st.j);
    const okFor = (h) => {
      const t = kinds.filter((st) => truth(st, h)).length;
      return mode === 'bugia' ? t === n - 1 : t === 1;
    };
    const sols = people.map((_, h) => h).filter(okFor);
    if (sols.length !== 1 || sols[0] !== holder) continue;
    const say = (st, i) => (st.k === 'me' ? `${cap(people[i])}: «${cap(p.item)} non ce l'ho io.»`
      : st.k === 'is' ? `${cap(people[i])}: «${cap(p.item)} ce l'ha ${people[st.j]}.»`
        : `${cap(people[i])}: «${cap(p.item)} non ce l'ha ${people[st.j]}.»`);
    return {
      prompt: `${p.lead} I sospettati sono ${people.join(', ')}. ${mode === 'bugia' ? 'Uno solo di loro mente, gli altri dicono la verità.' : 'Uno solo di loro dice la verità, gli altri mentono.'} Chi ha ${p.item}? Scrivete il nome.`,
      frags: kinds.map((st, i) => say(st, i)),
      answers: nameForms(people[holder]),
      shown: cap(people[holder]),
      numeric: null,
      hint: mode === 'bugia' ? 'Provate a supporre, uno alla volta, chi ha l\'oggetto: solo in un caso c\'è esattamente un bugiardo.' : 'Provate a supporre, uno alla volta, chi ha l\'oggetto: solo in un caso c\'è esattamente una frase vera.',
      check: { people, kinds, mode, holder },
    };
  }
  throw new Error('bugiardo: nessuna combinazione univoca');
}

const GEN = { cifre, cesare, anagramma, conti, sequenza, indovinello, ordine, nascosta, orologio, finale, griglia, bugiardo };
export const NUMERIC_TYPES = ['cifre', 'conti', 'sequenza', 'orologio'];

function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

export const LEVELS = {
  facile: { L: 1, count: 4, minutes: 20, hints: 3, label: 'Facile' },
  medio: { L: 2, count: 6, minutes: 35, hints: 2, label: 'Medio' },
  difficile: { L: 3, count: 8, minutes: 50, hints: 1, label: 'Difficile' },
};

// Costruisce la sequenza di enigmi di una partita.
// Facile: gli enigmi di livello 1. Medio: livello 1 e 2. Difficile: tutti.
// L'ultimo enigma resta l'ultimo, gli altri vengono mescolati.
export function buildRun(story, levelKey, seed) {
  const lv = LEVELS[levelKey];
  const r = rng(seed);
  const defs = story.puzzles.filter((d) => d.lvl <= lv.L);
  const last = defs[defs.length - 1];
  const order = [...shuffle(r, defs.slice(0, -1)), last];
  const out = [];
  for (const slot of order) {
    const d = slot.alt ? pick(r, [slot, ...slot.alt]) : slot;
    const gen = GEN[d.type];
    const solvedNumeric = out.filter((x) => x.numeric !== null);
    const g = gen(r, lv.L, d.p, solvedNumeric);
    out.push({ type: d.type, title: d.title, text: d.text, ...g, answers: [...new Set([...g.answers.map(normAnswer), ...g.answers.map(normPlain)])] });
  }
  return out;
}
