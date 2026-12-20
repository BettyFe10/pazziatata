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
// "la prima", ma "l'ottava"
const laOrd = (i, up) => { const w = ORD[i] || `${i + 1}ª`; const a = /^[aeiou]/.test(w) ? 'l\'' : 'la '; return (up ? a[0].toUpperCase() + a.slice(1) : a) + w; };
const ORDM = ['primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ---------- 1. Cifre del lucchetto ----------
   Facile: ogni indizio dà una cifra. Medio: una cifra è data, le altre dipendono da cifre note.
   Difficile: nessuna cifra è data. Ogni cifra dipende da un'altra e c'è solo la somma di tutte:
   bisogna esprimere tutto in funzione di una cifra e ricavarla dalla somma. */
function cifre(r, L, p) {
  const len = [0, 3, 4, 5][L];
  const objs = shuffle(r, p.objs);
  const say = (k, t) => `${cap(objs[k % objs.length])}, ${pick(r, ['scritto a matita', 'inciso piccolo', 'su un\'etichetta', 'a penna, quasi cancellato'])}: «${t}»`;
  for (let attempt = 0; attempt < 200; attempt++) {
    const d = Array.from({ length: len }, (_, i) => (i === 0 ? int(r, 1, 9) : int(r, 0, 9)));
    const frags = [];
    if (L === 1) {
      shuffle(r, d.map((_, i) => i)).forEach((pos, k) => frags.push(say(k, `la ${ORD[pos]} è ${d[pos]}`)));
    } else {
      const order = shuffle(r, d.map((_, i) => i));
      const known = [order[0]];
      if (L === 2) frags.push(say(0, `la ${ORD[order[0]]} è ${d[order[0]]}`));
      let fine = true;
      order.slice(1).forEach((pos, k) => {
        const ref = pick(r, known);
        const diff = d[pos] - d[ref];
        let rel;
        if (diff === 0) rel = `la ${ORD[pos]} è uguale alla ${ORD[ref]}`;
        else if (d[ref] > 0 && d[pos] === 2 * d[ref] && L === 3) rel = `la ${ORD[pos]} è il doppio della ${ORD[ref]}`;
        else if (diff > 0) rel = `la ${ORD[pos]} è la ${ORD[ref]} più ${diff}`;
        else rel = `la ${ORD[pos]} è la ${ORD[ref]} meno ${-diff}`;
        frags.push(say(k + 1, rel));
        known.push(pos);
      });
      if (L === 3) {
        const sum = d.reduce((x, y) => x + y, 0);
        // senza cifre note serve che le relazioni non diano zero informazioni: almeno due cifre diverse
        if (new Set(d).size < 3) fine = false;
        frags.push(say(len, `tutte insieme fanno ${sum}`));
      }
      if (!fine) continue;
    }
    const code = d.join('');
    return {
      prompt: `${cap(p.lock)}: ${len} rotelle.`,
      frags: shuffle(r, frags),
      answers: [code],
      shown: code,
      numeric: Number(code),
      hint: L === 3 ? 'Chiamate x una cifra e scrivete le altre partendo da x: la somma vi dice quanto vale x.' : `La prima cifra è ${d[0]}.`,
    };
  }
  throw new Error('cifre: nessuna combinazione');
}

/* ---------- 2. Cifrario di Cesare ----------
   La parola è spostata in avanti nell'alfabeto inglese.
   Facile: si sa di quanto. Medio: il numero va calcolato. Difficile: non si sa di quanto,
   ma si conosce una lettera in chiaro: da lì si ricava lo spostamento. */
function cesare(r, L, p) {
  const word = pick(r, p.words);
  let shift;
  const frags = [];
  if (L === 1) {
    shift = int(r, 1, 3);
    frags.push(`Chi l'ha scritto ha spostato ogni lettera di ${shift} ${shift === 1 ? 'posto' : 'posti'} più avanti nell'alfabeto.`);
    frags.push('Alfabeto inglese, 26 lettere: dopo la Z si ricomincia dalla A.');
  } else if (L === 2) {
    const a = int(r, 2, 6);
    const b = int(r, 1, 5);
    shift = a + b;
    frags.push('Ogni lettera è stata spinta in avanti nell\'alfabeto inglese (26 lettere, dopo la Z torna la A).');
    frags.push(`Di quanto? Un appunto: «${a} + ${b}».`);
  } else {
    shift = int(r, 4, 21);
    const pos = int(r, 0, Math.min(word.length, 7) - 1);
    frags.push('Le lettere sono tutte spostate dello stesso numero di posti, nell\'alfabeto inglese (26 lettere, ciclico).');
    frags.push(`Qualcuno, a matita, ha decifrato una sola lettera: la ${ORD[pos]} è ${word[pos]}.`);
  }
  const enc = word.split('').map((ch) => AZ[(AZ.indexOf(ch) + shift) % 26]).join('');
  return {
    prompt: `${p.where}: ${enc}`,
    board: enc,
    frags,
    answers: [word],
    shown: word,
    numeric: null,
    hint: L === 3 ? `Confrontate la lettera nota con quella cifrata nello stesso posto: la distanza è ${shift}.` : `La parola inizia con ${word[0]}.`,
    check: { enc, shift },
  };
}

/* ---------- 3. Anagramma ---------- */
function anagramma(r, L, p) {
  const item = pick(r, p.words);
  const w = item.w;
  let s = w;
  for (let i = 0; i < 50 && (s === w || s === w.split('').reverse().join('')); i++) s = shuffle(r, w.split('')).join('');
  const frags = [`Scarabocchiato sotto: «${item.clue}».`];
  if (L <= 2) frags.push(`La prima lettera è una ${w[0]}.`);
  if (L === 1) frags.push(`L'ultima è una ${w[w.length - 1]}.`);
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
  const frags = vars.map((x, i) => x.text.replace('{n}', String(v[i])));
  if (L === 3) {
    // una quantità non si conta: si sa solo di quanto differisce da un'altra
    const i = int(r, 1, vars.length - 1);
    const j = i - 1;
    const k = v[i] - v[j];
    frags[i] = k === 0 ? `Di ${vars[i].name} ce ne sono tanti quanti di ${vars[j].name}.` : `Di ${vars[i].name} ce ne sono ${Math.abs(k)} ${k > 0 ? 'in più' : 'in meno'} che di ${vars[j].name}.`;
  }
  return {
    prompt: `${p.lead} Il codice è: ${formula}.`,
    frags,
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
    const kind = int(r, 0, 3);
    if (kind === 0) {
      const a = int(r, 1, 4);
      const c = int(r, 1, 3);
      t = [a];
      for (let i = 1; i < 6; i++) t.push(t[i - 1] * 2 + c);
      rule = `Ogni numero è il doppio del precedente più ${c}.`;
    } else if (kind === 1) {
      const a = int(r, 1, 5);
      let b = int(r, 1, 5);
      if (b === a) b += 1;
      t = [a, b];
      for (let i = 2; i < 6; i++) t.push(t[i - 1] + t[i - 2]);
      rule = 'Ogni numero è la somma dei due precedenti.';
    } else if (kind === 2) {
      // i salti crescono: +d, +(d+e), +(d+2e)...
      const a = int(r, 1, 9);
      const d = int(r, 1, 4);
      const e = int(r, 2, 4);
      t = [a];
      for (let i = 1; i < 6; i++) t.push(t[i - 1] + d + (i - 1) * e);
      rule = `I salti tra un numero e l'altro crescono ogni volta di ${e}.`;
    } else {
      // due operazioni a turno: per 2, poi meno c
      const a = int(r, 3, 7);
      const c = int(r, 1, 3);
      t = [a];
      for (let i = 1; i < 6; i++) t.push(i % 2 ? t[i - 1] * 2 : t[i - 1] - c);
      rule = `Si alternano due mosse: per 2, poi meno ${c}.`;
    }
  }
  const frags = shuffle(r, t.slice(0, 5).map((n, i) => `${cap(p.unit)} ${ROMAN[i]}: ${n}.`));
  return {
    prompt: `${p.lead} ${cap(p.units)} da I a V. Il codice è ${p.fem ? 'la sesta' : 'il sesto'}.`,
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
    prompt: `${p.lead} La risposta è una parola sola.`,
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
const ALLWORDS = [...new Set(Object.values(BANK).flat().concat(['Cassetta', 'Pentola', 'Martello', 'Bicicletta', 'Lavagna', 'Finestra', 'Bottiglia', 'Cuscino', 'Scarpone', 'Tappeto', 'Coperta', 'Fontana', 'Cartolina', 'Spazzola', 'Ventaglio', 'Specchio', 'Cucchiaio', 'Tovaglia', 'Valigia', 'Gelato', 'Pallone', 'Matita', 'Gomma', 'Panchina', 'Altalena', 'Scivolo', 'Ruscello', 'Mattone', 'Chitarra', 'Trombetta', 'Bambola', 'Soldatino', 'Pupazzo', 'Cavallo', 'Giraffa', 'Ippopotamo', 'Coccinella', 'Formica', 'Lucertola', 'Medusa', 'Tartaruga', 'Polipo', 'Gabbiano', 'Pesca', 'Albicocca', 'Melanzana', 'Zucchina', 'Peperone', 'Cipolla', 'Carciofo', 'Prezzemolo', 'Basilico', 'Rosmarino', 'Mozzarella', 'Sfogliatella', 'Pastiera', 'Tarallo', 'Zeppola', 'Friarielli', 'Vesuvio', 'Posillipo', 'Mergellina', 'Funicolare', 'Lungomare', 'Scugnizzo', 'Quaresima', 'Squadra', 'Equatore', 'Acquario', 'Liquore', 'Taxi', 'Fax', 'Boxe', 'Hobby', 'Kayak', 'Weekend', 'Puzzle', 'Pizza', 'Zanzara', 'Azzurro', 'Mezzanotte', 'Juventus', 'Vulcano', 'Uragano', 'Inverno', 'Estate', 'Autunno', 'Primavera', 'Domenica', 'Venerdi', 'Giovedi', 'Novembre', 'Dicembre', 'Gennaio', 'Febbraio', 'Ottobre', 'Settembre', 'Agosto', 'Luglio', 'Giugno', 'Maggio', 'Aprile', 'Marzo']))];
function nascosta(r, L, p) {
  const word = pick(r, p.words);
  if (L === 3) {
    // il numero del biglietto dice in che ordine metterli E quale lettera leggere
    const frags = [];
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const ok = ALLWORDS.filter((w) => w.length > i && normPlain(w)[i] === ch.toLowerCase() && normPlain(w)[0] !== ch.toLowerCase());
      if (!ok.length) return nascosta(r, 2, p);
      frags.push(`Biglietto ${ROMAN[i]}: «${pick(r, ok)}»`);
    }
    return {
      prompt: `${p.lead} ${word.length} biglietti con un numero romano. Sul retro di ognuno, la stessa frase: «conta fino al mio numero».`,
      frags: shuffle(r, frags),
      answers: [word],
      shown: word,
      numeric: null,
      hint: 'Dal biglietto II prendete la seconda lettera, dal III la terza, e così via.',
      check: { mode: 'pos' },
    };
  }
  const frags = word.split('').map((ch, i) => {
    const w = pick(r, BANK[ch]);
    return `Biglietto ${i + 1}: «${w}»`;
  });
  return {
    prompt: `${p.lead} ${word.length} biglietti numerati, ognuno con una parola.`,
    frags: shuffle(r, frags),
    answers: [word],
    shown: word,
    numeric: null,
    hint: `Mettete i biglietti in ordine e guardate le iniziali. La parola inizia con ${word.slice(0, 2)}.`,
    check: { mode: 'ini' },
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
    prompt: `${p.lead} Orologio a 12 ore. Il codice è l'ora finale senza i due punti (le 9:05 diventano 905).`,
    frags,
    answers: [code, `${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}`],
    shown: `${hh}:${String(mm).padStart(2, '0')}`,
    numeric: Number(code),
    hint: `L'ora finale è tra le ${hh} e le ${hh === 12 ? 1 : hh + 1}.`,
    check: { h0, m0, steps, code },
  };
}

/* ---------- 10. Finale (solo difficile) ----------
   Usa i codici numerici di enigmi già risolti, ma non sempre allo stesso modo:
   somma, differenza o cifre pescate da codici diversi. La ricetta è spezzata tra i telefoni:
   ognuno ha un pezzo, nessuno sa da solo da dove prendere i numeri. */
function finale(r, L, p, solvedNumeric) {
  const pool = shuffle(r, solvedNumeric);
  const mode = pool.length >= 3 && r() < 0.4 ? 'cifre' : pick(r, ['somma', 'somma', 'differenza']);
  if (mode === 'cifre') {
    // tre cifre, ognuna da un codice diverso: «la prima cifra di A», «l'ultima di B»...
    const src = pool.slice(0, 3);
    const parts = src.map((x) => {
      const digits = String(x.numeric);
      const which = digits.length === 1 ? 0 : pick(r, [0, digits.length - 1]);
      return { x, which, d: digits[which], last: which === digits.length - 1 && digits.length > 1 };
    });
    const code = parts.map((q) => q.d).join('');
    const say = (q, k) => `Cifra ${ROMAN[k]}: ${q.last ? 'l\'ultima' : 'la prima'} cifra del codice di «${q.x.title}».`;
    return {
      prompt: `${p.lead} Il codice finale ha 3 cifre, prese dai codici che avete già trovato. Ognuno di voi ha la ricetta di una cifra; il taccuino sul telefono ha i codici.`,
      frags: [...parts.map(say), p.frag],
      answers: [code],
      shown: code,
      numeric: Number(code),
      hint: `I codici che servono sono ${parts.map((q) => q.x.numeric).join(', ')}.`,
      check: { mode, parts: parts.map((q) => ({ title: q.x.title, which: q.last ? 'last' : 'first' })), code },
      refs: src.map((x) => x.title),
    };
  }
  const [a, b] = pool.slice(0, 2);
  // due codici uguali darebbero zero: lì meglio la somma
  if (mode === 'differenza' && a.numeric !== b.numeric) {
    const result = Math.abs(a.numeric - b.numeric);
    return {
      prompt: `${p.lead} Il codice finale è la differenza tra due codici già trovati: il più grande meno il più piccolo. Il taccuino sul telefono ha i codici.`,
      frags: [`Primo numero: il codice di «${a.title}».`, `Secondo numero: il codice di «${b.title}».`, p.frag],
      answers: [String(result)],
      shown: String(result),
      numeric: result,
      hint: `Sono ${Math.max(a.numeric, b.numeric)} e ${Math.min(a.numeric, b.numeric)}.`,
      check: { mode, a: a.title, b: b.title },
      refs: [a.title, b.title],
    };
  }
  const result = a.numeric + b.numeric;
  return {
    prompt: `${p.lead} Il codice finale è la somma di due codici già trovati. Il taccuino sul telefono ha i codici.`,
    frags: [`Primo numero: il codice di «${a.title}».`, `Secondo numero: il codice di «${b.title}».`, p.frag],
    answers: [String(result)],
    shown: String(result),
    numeric: result,
    hint: `Sono ${a.numeric} e ${b.numeric}.`,
    check: { mode, a: a.title, b: b.title },
    refs: [a.title, b.title],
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
    : `${laOrd(i, true)} lettera è nella casella ${coord(cells[i])}.`));
  const rows = Array.from({ length: size }, (_, y) => grid.slice(y * size, y * size + size).join(''));
  return {
    prompt: `${p.lead} Righe da A a ${ROWS[size - 1]} dall'alto, colonne da 1 a ${size} da sinistra. ${word.length} lettere.`,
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

/* ---------- 13. Chi siede dove ----------
   Alcune persone sedute in fila. Ogni telefono ha una sola frase su chi sta accanto a chi:
   solo mettendole tutte insieme la fila è una sola. Le frasi superflue vengono tolte,
   quindi ognuna serve davvero (verificato a forza bruta su tutte le file possibili). */
function perms(n) {
  if (n === 1) return [[0]];
  const out = [];
  for (const q of perms(n - 1)) for (let i = 0; i <= q.length; i++) out.push([...q.slice(0, i), n - 1, ...q.slice(i)]);
  return out;
}
// vale per la fila "seat" (seat[persona] = posto, da 0)
export function postiTrue(c, seat, n) {
  const a = seat[c.i];
  const b = c.j !== undefined ? seat[c.j] : null;
  switch (c.k) {
    case 'left': return b - a === 1;
    case 'adj': return Math.abs(a - b) === 1;
    case 'notadj': return Math.abs(a - b) !== 1;
    case 'before': return b - a > 1;
    case 'end': return a === 0 || a === n - 1;
    case 'notend': return a !== 0 && a !== n - 1;
    case 'at': return a === c.s;
    case 'notat': return a !== c.s;
    default: return false;
  }
}
function posti(r, L, p) {
  const n = L === 1 ? 3 : L === 2 ? 4 : 5;
  const all = perms(n).map((q) => { const seat = []; q.forEach((pi, s) => { seat[pi] = s; }); return seat; });
  for (let attempt = 0; attempt < 400; attempt++) {
    const people = shuffle(r, p.people).slice(0, n);
    const seat = all[int(r, 0, all.length - 1)];
    const cands = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        if (seat[j] - seat[i] === 1) cands.push({ k: 'left', i, j });
        if (seat[i] < seat[j] && seat[j] - seat[i] > 1) cands.push({ k: 'before', i, j });
        if (i < j) cands.push({ k: Math.abs(seat[i] - seat[j]) === 1 ? 'adj' : 'notadj', i, j });
      }
      cands.push({ k: seat[i] === 0 || seat[i] === n - 1 ? 'end' : 'notend', i });
      if (L < 3) cands.push({ k: 'at', i, s: seat[i] });
      cands.push({ k: 'notat', i, s: (seat[i] + int(r, 1, n - 1)) % n });
    }
    const left = (clues) => all.filter((st) => clues.every((c) => postiTrue(c, st, n)));
    const clues = [];
    for (const c of shuffle(r, cands)) {
      if (left(clues).length === 1) break;
      if (left([...clues, c]).length < left(clues).length) clues.push(c);
    }
    if (left(clues).length !== 1) continue;
    // si tolgono le frasi che non servono: ognuna deve essere necessaria
    for (const c of shuffle(r, clues.slice())) {
      const rest = clues.filter((x) => x !== c);
      if (left(rest).length === 1) clues.splice(clues.indexOf(c), 1);
    }
    if (clues.length < (L === 1 ? 2 : L === 2 ? 3 : 4) || clues.length > 7) continue;
    const nm = (i, up) => (up ? cap(people[i]) : people[i]);
    // "a sinistra di il custode" non si dice: di + articolo diventa del, della, dell'...
    const di = (i) => {
      const w = people[i];
      const m = /^(il|lo|la|l'|i|gli|le) (.*)$/.exec(w) || /^(l')(.*)$/.exec(w);
      if (!m) return `di ${w}`;
      return ({ il: 'del ', lo: 'dello ', la: 'della ', "l'": "dell'", i: 'dei ', gli: 'degli ', le: 'delle ' })[m[1]] + m[2];
    };
    const say = (c) => ({
      left: `${nm(c.i, 1)} sta subito a sinistra ${di(c.j)}.`,
      before: `${nm(c.i, 1)} sta più a sinistra ${di(c.j)}, ma non accanto.`,
      adj: `${nm(c.i, 1)} e ${nm(c.j)} sono seduti vicini.`,
      notadj: `${nm(c.i, 1)} e ${nm(c.j)} non sono vicini.`,
      end: `${nm(c.i, 1)} sta a un'estremità della fila.`,
      notend: `${nm(c.i, 1)} non sta alle estremità.`,
      at: `${nm(c.i, 1)} sta al posto ${c.s + 1}.`,
      notat: `${nm(c.i, 1)} non sta al posto ${c.s + 1}.`,
    })[c.k];
    const target = int(r, 0, n - 1);
    const holder = seat.indexOf(target);
    return {
      prompt: `${p.lead} ${cap(people.join(', '))}: sono seduti in fila ${p.where}, ${n} posti numerati da 1 a ${n} da sinistra. Chi sta al posto ${target + 1}? Scrivete il nome.`,
      frags: clues.map(say),
      answers: nameForms(people[holder]),
      shown: cap(people[holder]),
      numeric: null,
      hint: `Al posto 1 c'è ${people[seat.indexOf(0)]}.`,
      check: { people, n, clues, target, holder },
    };
  }
  throw new Error('posti: nessuna fila univoca');
}

/* ---------- 14. Simboli ----------
   Sullo schermo una parola scritta con simboli. La chiave è spezzata tra i telefoni,
   con qualche simbolo in più che non serve. Nel difficile alcune lettere vanno ricavate
   da altre ("viene due lettere dopo quella di ▲"): solo lettere che hanno lo stesso
   ordine nell'alfabeto italiano e in quello inglese, così non c'è da discutere su J, K, W, X, Y. */
export const GLYPHS = ['●', '■', '▲', '◆', '★', '○', '□', '△', '◇', '☆', '▼', '◐', '✚', '✱'];
const FOREIGN = 'JKWXY';
function simboli(r, L, p) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const word = pick(r, p.words);
    const letters = [...new Set(word.split(''))];
    const direct = new Set(letters);
    const rels = [];
    if (L === 3) {
      // da due a tre lettere della parola si ricavano contando nell'alfabeto
      for (const c of shuffle(r, letters).slice(0, Math.min(3, letters.length - 1))) {
        const k = int(r, 1, 3);
        const bi = AZ.indexOf(c) - k;
        if (bi < 0) continue;
        const span = AZ.slice(bi, AZ.indexOf(c) + 1);
        if ([...span].some((x) => FOREIGN.includes(x))) continue;
        const base = AZ[bi];
        if (rels.some((x) => x.c === base) || rels.some((x) => x.base === c)) continue;
        direct.delete(c);
        direct.add(base);
        rels.push({ c, base, k });
      }
      if (rels.length < 2) continue;
    }
    const decoyN = L === 1 ? 0 : 2;
    const pool = shuffle(r, AZ.split('').filter((x) => !direct.has(x) && !letters.includes(x) && !FOREIGN.includes(x)));
    const decoys = pool.slice(0, decoyN);
    const keys = [...new Set([...direct, ...rels.map((x) => x.c), ...decoys])];
    if (keys.length > GLYPHS.length) continue;
    const g = shuffle(r, GLYPHS);
    const sym = {};
    keys.forEach((c, i) => { sym[c] = g[i]; });
    const enc = word.split('').map((c) => sym[c]);
    const frags = [];
    for (const c of keys) if (direct.has(c) || decoys.includes(c)) frags.push(`${sym[c]} vale ${c}.`);
    for (const x of rels) frags.push(`${sym[x.c]} è la lettera che viene ${x.k === 1 ? 'subito dopo' : `${x.k} lettere dopo`} quella di ${sym[x.base]}.`);
    return {
      prompt: `${p.lead} ${word.length} simboli, una parola. Ognuno di voi ha un pezzo della chiave.`,
      glyphs: enc,
      frags: shuffle(r, frags),
      answers: [word],
      shown: word,
      numeric: null,
      hint: `La parola inizia con ${word.slice(0, 2)}.`,
      check: { enc, sym, rels },
    };
  }
  throw new Error('simboli: nessuna chiave');
}

/* ---------- 15. La mappa ----------
   Sullo schermo una griglia di lettere. Si parte da una casella e si fanno le mosse in ordine;
   le mosse sono sparse tra i telefoni, quindi bisogna chiamarle a voce una dopo l'altra.
   Dove ci si ferma dopo ogni mossa c'è una lettera della parola. */
const MOVES = [[-1, 0, 'in su'], [1, 0, 'in giù'], [0, -1, 'a sinistra'], [0, 1, 'a destra']];
function mappa(r, L, p) {
  const size = L === 3 ? 6 : 5;
  const maxLen = L === 1 ? 5 : L === 2 ? 6 : 7;
  const words = p.words.filter((w) => w.length >= 4 && w.length <= maxLen);
  const coord = (c) => `${ROWS[Math.floor(c / size)]}${(c % size) + 1}`;
  for (let attempt = 0; attempt < 300; attempt++) {
    const word = pick(r, words.length ? words : p.words.slice(0, 1));
    const start = int(r, 0, size * size - 1);
    let cur = start;
    const used = new Set([start]);
    const moves = [];
    let ok = true;
    for (let i = 0; i < word.length; i++) {
      const opts = [];
      for (const [dr, dc, label] of MOVES) {
        for (let k = 1; k <= size - 1; k++) {
          const y = Math.floor(cur / size) + dr * k;
          const x = (cur % size) + dc * k;
          if (y < 0 || y >= size || x < 0 || x >= size) break;
          const to = y * size + x;
          if (!used.has(to)) opts.push({ to, k, label, dr, dc });
        }
      }
      if (!opts.length) { ok = false; break; }
      const m = pick(r, opts);
      moves.push(m);
      used.add(m.to);
      cur = m.to;
    }
    if (!ok) continue;
    const grid = Array.from({ length: size * size }, () => AZ[int(r, 0, 25)]);
    moves.forEach((m, i) => { grid[m.to] = word[i]; });
    const frags = moves.map((m, i) => `Mossa ${ROMAN[i]}: ${m.k} ${m.k === 1 ? 'casella' : 'caselle'} ${m.label}.`);
    if (L === 3) {
      // una mossa si ricava da un'altra: stessa lunghezza, direzione diversa
      const i = moves.findIndex((m, k) => k > 0 && moves.slice(0, k).some((o) => o.k === m.k && o.label !== m.label));
      if (i > 0) {
        const j = moves.slice(0, i).findIndex((o) => o.k === moves[i].k && o.label !== moves[i].label);
        frags[i] = `Mossa ${ROMAN[i]}: tante caselle quante la mossa ${ROMAN[j]}, ma ${moves[i].label}.`;
      }
    }
    const rows = Array.from({ length: size }, (_, y) => grid.slice(y * size, y * size + size).join(''));
    return {
      prompt: `${p.lead} Partite dalla casella ${coord(start)}: righe da A a ${ROWS[size - 1]} dall'alto, colonne da 1 a ${size} da sinistra, "in su" è verso la riga A. Fate le ${word.length} mosse in ordine: dove vi fermate ogni volta c'è una lettera della parola.`,
      grid: rows,
      frags: shuffle(r, frags),
      answers: [word],
      shown: word,
      numeric: null,
      hint: `La prima mossa porta alla casella ${coord(moves[0].to)}, la parola inizia con ${word.slice(0, 2)}.`,
      check: { start, size, moves: moves.map((m) => ({ to: m.to, k: m.k, label: m.label })) },
    };
  }
  throw new Error('mappa: nessun percorso');
}

/* ---------- 16. La bilancia ----------
   Oggetti uguali di colori diversi. Ogni telefono ha un confronto ("la rossa pesa il doppio
   della blu"): solo mettendoli in catena si arriva al peso chiesto. Nel difficile non si
   conosce nessun peso, solo il totale: si scrive tutto partendo da un oggetto e si ricava. */
const COLORI = ['rossa', 'blu', 'verde', 'gialla', 'nera', 'bianca', 'viola', 'grigia'];
function bilancia(r, L, p) {
  const n = L === 1 ? 3 : 4;
  const unit = p.unit || 'chili';
  const un = (k) => (k === 1 ? ({ chili: 'chilo', etti: 'etto', grammi: 'grammo' })[unit] || unit : unit);
  for (let attempt = 0; attempt < 300; attempt++) {
    const cols = shuffle(r, COLORI).slice(0, n);
    const la = (i) => `la ${p.box} ${cols[i]}`;
    const della = (i) => `della ${p.box} ${cols[i]}`;
    const ex = [[1, 0]]; // peso = a*x + b
    const rels = [];
    for (let i = 1; i < n; i++) {
      const kinds = ['dbl', 'plus', 'minus'];
      if (i >= 2) kinds.push('sum', 'sum');
      if (L > 1) kinds.push('tri');
      const kind = pick(r, kinds);
      const j = int(r, 0, i - 1);
      let w;
      let rel;
      if (kind === 'dbl' || kind === 'tri') { const m = kind === 'dbl' ? 2 : 3; w = [ex[j][0] * m, ex[j][1] * m]; rel = { kind, i, j }; }
      else if (kind === 'plus' || kind === 'minus') { const k = int(r, 1, 6); w = [ex[j][0], ex[j][1] + (kind === 'plus' ? k : -k)]; rel = { kind, i, j, k }; }
      else { let q = int(r, 0, i - 1); if (q === j) q = (q + 1) % i; if (q === j) continue; w = [ex[j][0] + ex[q][0], ex[j][1] + ex[q][1]]; rel = { kind, i, j, q }; }
      ex.push(w);
      rels.push(rel);
    }
    if (rels.length !== n - 1) continue;
    const x = int(r, 2, 9);
    const wt = ex.map(([a, b]) => a * x + b);
    if (wt.some((v) => v < 1 || v > 60) || new Set(wt).size !== n) continue;
    const say = (c) => ({
      dbl: `${cap(la(c.i))} pesa il doppio ${della(c.j)}.`,
      tri: `${cap(la(c.i))} pesa il triplo ${della(c.j)}.`,
      plus: `${cap(la(c.i))} pesa ${c.k} ${un(c.k)} più ${della(c.j)}.`,
      minus: `${cap(la(c.i))} pesa ${c.k} ${un(c.k)} meno ${della(c.j)}.`,
      sum: `${cap(la(c.i))} pesa quanto ${la(c.j)} e ${la(c.q)} insieme.`,
    })[c.kind];
    const frags = rels.map(say);
    const total = wt.reduce((s, v) => s + v, 0);
    if (L === 3) frags.push(`Tutte insieme pesano ${total} ${un(total)}.`);
    else frags.push(`${cap(la(0))} pesa ${x} ${un(x)}.`);
    // si chiede l'ultima della catena, o un'altra che non sia la base
    const target = L === 3 ? int(r, 0, n - 1) : n - 1;
    return {
      prompt: `${p.lead} ${cap(p.boxes)} ${cols.join(', ')}. Quanto pesa ${la(target)}? Scrivete solo il numero (in ${unit}).`,
      frags: shuffle(r, frags),
      answers: [String(wt[target])],
      shown: String(wt[target]),
      numeric: wt[target],
      hint: L === 3 ? `Chiamate x il peso ${della(0)} e scrivete gli altri partendo da x: il totale vi dà x. ${cap(la(0))} pesa ${x}.` : `${cap(la(rels[0].i))} pesa ${wt[rels[0].i]} ${un(wt[rels[0].i])}.`,
      check: { cols, ex, x, wt, target, unit, box: p.box },
    };
  }
  throw new Error('bilancia: nessuna catena');
}

const GEN = { cifre, cesare, anagramma, conti, sequenza, indovinello, ordine, nascosta, orologio, finale, griglia, bugiardo, posti, simboli, mappa, bilancia };
export const NUMERIC_TYPES = ['cifre', 'conti', 'sequenza', 'orologio', 'bilancia'];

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
