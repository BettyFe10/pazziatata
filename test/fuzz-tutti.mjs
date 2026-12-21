// Prova a caso su TUTTI i giochi, senza conoscerli: dal codice di ogni gioco si ricavano i nomi delle mosse
// ("a.type === 'vota'") e i campi che legge ("a.k", "a.r"...), poi si mandano mosse vere e mosse spazzatura
// da giocatori veri, da intrusi e dal tavolo. Si controlla che niente si rompa, che le viste restino sotto
// il limite di Firebase e che stato e viste si possano sempre salvare e spedire.
//   node test/fuzz-tutti.mjs [partite per gioco] [mosse per partita]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js', 'games');
const N = Number(process.argv[2]) || 120;
const STEPS = Number(process.argv[3]) || 400;
const junk = [null, undefined, '', 'x'.repeat(5000), -1, 0, 1, 2, 3, 1e9, -1e9, NaN, Infinity, 2.5, '1', '0', true, false, [], {}, [1, 2], { a: 1 },
  '<img src=x onerror=alert(1)>', '__proto__', 'constructor', 'toString', '🍕', 'ciao', 'a\u0000b'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function shapeOf(src) {
  const types = [...new Set([...src.matchAll(/a\.type === '([a-zA-Z_-]+)'/g)].map((m) => m[1]))];
  const fields = [...new Set([...src.matchAll(/\ba\.([a-zA-Z_]+)\b/g)].map((m) => m[1]))].filter((f) => f !== 'type');
  return { types, fields };
}

// valori plausibili per un campo, presi dallo stato del gioco quando si può
function valueFor(f, gs, ids) {
  if (Math.random() < 0.25) return pick(junk);
  const num = ['r', 'n', 'hn', 'tn', 'round', 'day', 'aid', 'turn', 'i', 'k', 'p', 'price', 'e'];
  if (['r'].includes(f) && Number.isInteger(gs.r)) return Math.random() < 0.85 ? gs.r : gs.r + pick([-1, 1]);
  if (f === 'round' && Number.isInteger(gs.round)) return gs.round;
  if (f in gs && (typeof gs[f] === 'number' || typeof gs[f] === 'string')) return Math.random() < 0.8 ? gs[f] : pick(junk);
  if (['t', 'to', 'target', 'who', 'id', 'pid'].includes(f)) return pick([...ids, 'intruso']);
  if (['text', 'q', 'a', 'ans', 'name', 'word', 'w', 'guess'].includes(f)) return pick(['casa', 'Pizza', '', '<b>x</b>', 'x'.repeat(300), '🍕🍕', 'Rana']);
  if (['card', 'c', 'cell', 'pos', 'seg'].includes(f)) return pick([0, 1, 5, 'pizzaiolo', 'A1', 'B3', '1:0:1:1,1,2,2', -1]);
  if (num.includes(f)) return Math.floor(Math.random() * 12) - 1;
  if (f === 'lines' || f === 'list') return pick([['a', 'b', 'c'], ['x'], 'abc', [1, 2, 3]]);
  if (f === 'yes' || f === 'ok' || f === 'stop') return Math.random() < 0.5;
  return Math.random() < 0.5 ? Math.floor(Math.random() * 10) : pick(['a', 'b', 'x']);
}

function randomAction(sh, gs, ids) {
  const a = { type: Math.random() < 0.92 && sh.types.length ? pick(sh.types) : pick(['nope', '__proto__', '', 'constructor']) };
  for (const f of sh.fields) if (Math.random() < 0.7) a[f] = valueFor(f, gs, ids);
  return a;
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
const problems = [];
const maxView = {};
const ends = {};
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const g = (await import(path.join(dir, f))).default;
  if (!g || !g.setup) continue;
  const sh = shapeOf(src);
  ends[g.id] = 0;
  for (let n = 0; n < N; n++) {
    // una partita su quattro al massimo dei giocatori (20 per quasi tutti): il caso peggiore va provato
    const count = n % 4 === 0 ? (g.max || 8) : Math.max(g.min || 2, Math.min(g.max || 8, (g.min || 2) + Math.floor(Math.random() * 5)));
    const ids = Array.from({ length: count }, (_, i) => 'p' + i);
    const s = {};
    for (const st of g.settings || []) s[st.key] = pick(st.options)[0]; // l'app passa solo valori tra le opzioni
    const P = Object.fromEntries(ids.map((id, i) => [id, { id, name: 'Nome' + i, color: i, connected: true }]));
    let now = Date.now();
    const ctx = { P, act: () => {}, toLobby: () => {}, activeIds: () => ids, onlineIds: () => ids, mine: () => [], me: ids[0] };
    let gs;
    try { gs = g.setup(ids, s, ctx); } catch (e) { problems.push(`${g.id} setup: ${e.message}`); break; }
    for (let step = 0; step < STEPS; step++) {
      const r = Math.random();
      try {
        if (r < 0.75) g.action(gs, Math.random() < 0.93 ? pick(ids) : 'intruso', randomAction(sh, gs, ids), ctx);
        else if (r < 0.9 && g.host) g.host(gs, randomAction(sh, gs, ids), ctx);
        else if (g.tick) { now += pick([500, 5000, 60000, 600000]); g.tick(gs, now); }
        else if (g.skipTurn && Math.random() < 0.3) g.skipTurn(gs, ctx);
        if (Math.random() < 0.03 && g.skipTurn) g.skipTurn(gs, ctx);
        // stato salvabile e viste spedibili
        JSON.stringify(gs);
        for (const id of [...ids, 'intruso']) {
          const v = g.view(gs, id, ctx);
          const sz = JSON.stringify(v ?? null).length;
          if (sz > (maxView[g.id] || 0)) maxView[g.id] = sz;
          if (sz > 48000) { problems.push(`${g.id}: vista troppo grande (${sz})`); break; }
          if (id === 'intruso' && v && Object.keys(v).length > 0 && gs.ids && !gs.ids.includes('intruso') && v.hand) problems.push(`${g.id}: l'intruso vede una mano`);
        }
        if (g.boardFlash) g.boardFlash(gs, ctx);
      } catch (e) {
        problems.push(`${g.id}: ${e.message} (${e.stack.split('\n')[1].trim()})`);
        break;
      }
      if (gs.phase && /fine|vittoria|classifica/.test(gs.phase)) { ends[g.id]++; break; }
    }
    if (problems.length > 30) break;
  }
}
const uniq = [...new Set(problems)];
console.log('giochi provati:', Object.keys(ends).length);
console.log('partite arrivate in fondo per gioco:', ends);
console.log('vista più grande (caratteri):', maxView);
console.log(uniq.length ? 'PROBLEMI:\n' + uniq.slice(0, 40).join('\n') : 'nessun problema');
