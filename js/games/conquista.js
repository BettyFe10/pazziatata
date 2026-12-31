// Conquista: le regole classiche del gioco dei carri armati (3-6 giocatori, dado di difesa fino a tre,
// obiettivi segreti), con nome, mappa e disegni nostri.
// Il tavolo mostra la mappa, i dadi e chi è messo come. Obiettivo e carte stanno solo sul telefono.
import { h, button, token, shuffle, holdCard, perRivincita, TOKEN_COLORS } from '../ui.js';
import { ZONE, TERRE, CONTORNI, ROTTE } from '../content/conquista-mappa.js';

const N = TERRE.length;
const INIZIO = { 3: 35, 4: 30, 5: 25, 6: 20 };
const GIRI_SALVI = 4; // nessuno può essere eliminato prima che finisca il quarto giro
const DELLA = ZONE.map((_, z) => TERRE.map((t, i) => (t.z === z ? i : -1)).filter((i) => i >= 0));
const zona = (id) => ZONE.findIndex((z) => z.id === id);

// Gli obiettivi: 8 di conquista e 6 "elimina l'armata di...", uno per posto a tavola.
// Se quel posto è vuoto, sei tu, o l'ha già eliminato un altro, diventa "24 territori".
const COPPIE = [['sud', 'nordovest'], ['sud', 'sardegna'], ['centro', 'sardegna'], ['centro', 'nordovest'], ['nordest', 'sicilia', '+'], ['nordest', 'sardegna', '+']]
  .map(([a, b, piu]) => ({ k: 'zone', z: [zona(a), zona(b)], piu: !!piu }));
const OBIETTIVI = [{ k: 'n18' }, { k: 'n24' }, ...COPPIE, ...[0, 1, 2, 3, 4, 5].map((p) => ({ k: 'via', p }))];

// Le carte: una per territorio (fante, cavaliere o cannone) più due jolly.
const ARMI = ['fante', 'cavaliere', 'cannone'];
const ARMA_NOME = { fante: 'Fante', cavaliere: 'Cavaliere', cannone: 'Cannone', jolly: 'Jolly' };
const arma = (c) => (c >= N ? 'jolly' : ARMI[c % 3]);
export function valoreTris(cards) {
  if (!Array.isArray(cards) || cards.length !== 3 || new Set(cards).size !== 3) return 0;
  const a = cards.map(arma);
  const j = a.filter((x) => x === 'jolly').length;
  const veri = a.filter((x) => x !== 'jolly');
  if (j === 1) return veri[0] === veri[1] ? 12 : 0;
  if (j) return 0;
  const tipi = new Set(veri).size;
  if (tipi === 3) return 10;
  return tipi === 1 ? { cannone: 4, fante: 6, cavaliere: 8 }[veri[0]] : 0;
}

const suoi = (gs, pid) => TERRE.map((_, i) => i).filter((i) => gs.own[i] === pid);
const somma = (gs, pid) => gs.arm.reduce((s, n, i) => s + (gs.own[i] === pid ? n : 0), 0);
const zoneDi = (own, pid) => DELLA.map((ts, z) => (ts.every((t) => own[t] === pid) ? z : -1)).filter((z) => z >= 0);
const dado = () => 1 + Math.floor(Math.random() * 6);
const tira = (n) => Array.from({ length: n }, dado).sort((a, b) => b - a);
const vicino = (a, b) => TERRE[a].v.includes(b);
const terra = (x) => (Number.isInteger(x) && x >= 0 && x < N ? x : -1);

export function rinforzi(own, pid) {
  const n = own.filter((x) => x === pid).length;
  const z = zoneDi(own, pid);
  return { terre: Math.floor(n / 3), zone: z.map((i) => ({ z: i, bonus: ZONE[i].bonus })), tot: Math.floor(n / 3) + z.reduce((s, i) => s + ZONE[i].bonus, 0) };
}

// l'obiettivo come vale adesso (gli "elimina" impossibili diventano 24 territori)
function obiettivo(gs, pid) {
  const o = OBIETTIVI[gs.obj[pid]];
  if (o.k !== 'via') return o;
  const chi = gs.posti[o.p];
  if (!chi || chi === pid || (gs.out[chi] && gs.out[chi].by !== pid)) return { k: 'n24', ex: true };
  return { k: 'via', chi };
}
export function raggiunto(gs, pid) {
  const o = obiettivo(gs, pid);
  const t = suoi(gs, pid);
  if (o.k === 'n24') return t.length >= 24;
  if (o.k === 'n18') return t.filter((i) => gs.arm[i] >= 2).length >= 18;
  if (o.k === 'via') return !!gs.out[o.chi] && gs.out[o.chi].by === pid;
  const z = zoneDi(gs.own, pid);
  return o.z.every((x) => z.includes(x)) && (!o.piu || z.length >= 3);
}
function testoObiettivo(o, nome) {
  if (o.k === 'n24') return 'Conquista 24 territori.' + (o.ex ? ' (L\'armata da eliminare non c\'è, quindi vale questo.)' : '');
  if (o.k === 'n18') return 'Conquista 18 territori e tieni almeno 2 armate su ognuno.';
  if (o.k === 'via') return `Elimina tutte le armate di ${nome(o.chi)}. Il colpo finale deve essere tuo.`;
  return `Conquista tutta la zona ${ZONE[o.z[0]].nome} e tutta la zona ${ZONE[o.z[1]].nome}${o.piu ? ', più una terza zona intera a tua scelta' : ''}.`;
}

function evento(gs, pid, kind, msg) { gs.ev[pid] = { n: ((gs.ev[pid] || {}).n || 0) + 1, kind, msg }; }
const vivi = (gs) => gs.ids.filter((id) => !gs.out[id]);

function vince(gs, pid) {
  gs.phase = 'fine';
  gs.winner = pid;
  gs.come = raggiunto(gs, pid) ? obiettivo(gs, pid) : { k: 'solo' };
  const altri = gs.ids.filter((id) => id !== pid);
  const punti = (id) => (gs.out[id] ? -1 : suoi(gs, id).length);
  gs.podio = [[pid], ...[...new Set(altri.map(punti))].sort((a, b) => b - a).map((p) => altri.filter((id) => punti(id) === p))];
}
function controlla(gs) {
  if (gs.phase !== 'gioco') return true;
  if (vivi(gs).length === 1 || raggiunto(gs, gs.turn)) { vince(gs, gs.turn); return true; }
  return false;
}

function iniziaTurno(gs, pid) {
  gs.turn = pid;
  gs.tn += 1;
  gs.step = 'rinforzi';
  gs.preso = false;
  gs.occ = null;
  gs.da = rinforzi(gs.own, pid);
  gs.put[pid] = { left: gs.da.tot, messe: {} };
  controlla(gs);
}
function pesca(gs, pid) {
  if (!gs.deck.length) { gs.deck = shuffle(gs.scarti); gs.scarti = []; }
  const c = gs.deck.pop();
  if (c === undefined) return;
  gs.cards[pid].push(c);
  gs.pescata = { pid, c };
}
function fineTurno(gs) {
  const pid = gs.turn;
  gs.pescata = null;
  if (gs.preso) pesca(gs, pid);
  let i = gs.ids.indexOf(pid);
  do { i += 1; if (i >= gs.ids.length) { i = 0; gs.giro += 1; } } while (gs.out[gs.ids[i]]);
  iniziaTurno(gs, gs.ids[i]);
}

// armate sparse a caso sui propri territori: per chi non ha voglia o se n'è andato
function aCaso(gs, pid) {
  const p = gs.put[pid];
  const mine = suoi(gs, pid);
  if (!mine.length) { p.left = 0; return; }
  const bordo = mine.filter((i) => TERRE[i].v.some((x) => gs.own[x] !== pid));
  const dove = bordo.length ? bordo : mine;
  while (p.left > 0) { const t = dove[Math.floor(Math.random() * dove.length)]; gs.arm[t] += 1; p.messe[t] = (p.messe[t] || 0) + 1; p.left -= 1; }
}
function schierato(gs, pid) {
  gs.ok[pid] = true;
  if (gs.ids.every((id) => gs.ok[id])) { gs.phase = 'gioco'; gs.giro = 1; iniziaTurno(gs, gs.ids[0]); }
}

// un lancio: dadi dal più alto, si confrontano a coppie, il pari è del difensore
export function scontro(att, dif) {
  let la = 0; let ld = 0;
  for (let i = 0; i < Math.min(att.length, dif.length); i++) { if (att[i] > dif[i]) ld += 1; else la += 1; }
  return { la, ld };
}

function lancio(gs, from, to, dadi) {
  const pid = gs.turn;
  const dif = gs.own[to];
  const a = tira(dadi);
  const d = tira(Math.min(3, gs.arm[to]));
  const { la, ld } = scontro(a, d);
  gs.arm[from] -= la;
  gs.arm[to] -= ld;
  const b = gs.bat && gs.bat.serie === gs.serie ? gs.bat : { n: gs.bat ? gs.bat.n : 0, serie: gs.serie, from, to, by: pid, dif, tla: 0, tld: 0, lanci: 0 };
  gs.bat = { ...b, a, d, la, ld, tla: b.tla + la, tld: b.tld + ld, lanci: b.lanci + 1, preso: false, via: false };
  if (gs.arm[to] > 0) return false;
  // conquistato: entrano le armate dell'ultimo lancio, poi se ne possono aggiungere altre
  gs.own[to] = pid;
  gs.arm[to] = dadi;
  gs.arm[from] -= dadi;
  gs.preso = true;
  gs.bat.preso = true;
  evento(gs, dif, 'ko', `Hai perso ${TERRE[to].n}`);
  if (!gs.own.includes(dif)) {
    gs.out[dif] = { by: pid, giro: gs.giro };
    gs.bat.via = true;
    gs.cards[pid].push(...gs.cards[dif]);
    gs.cards[dif] = [];
    evento(gs, dif, 'ko', 'Le tue armate sono finite');
  }
  if (controlla(gs)) return true;
  if (gs.arm[from] > 1) { gs.occ = { from, to }; gs.step = 'occupa'; }
  return true;
}

export default {
  id: 'conquista',
  name: 'Conquista',
  blurb: 'Carri armati, dadi e un obiettivo segreto, sulla mappa d\'Italia. Partita lunga.',
  min: 3,
  max: 6,
  rules: [
    'Ognuno riceve territori a caso e un obiettivo segreto sul telefono. Si parte con 35 armate in 3, 30 in 4, 25 in 5, 20 in 6: le piazzate tutti insieme.',
    'Nel tuo turno prima arrivano i rinforzi: un\'armata ogni 3 territori, più il premio di ogni zona tutta tua. Con un tris di carte ne arrivano altre, e 2 in più per ogni carta di un territorio che è tuo.',
    'Poi attacchi i territori confinanti, anche via mare lungo le linee tratteggiate. Tiri fino a 3 dadi, chi difende pure, con tutti quelli che può. Si confrontano dal più alto: a parità vince chi difende.',
    'Se conquisti, entrano le armate dell\'ultimo lancio e puoi aggiungerne altre. Su ogni territorio ne resta sempre almeno una.',
    'Alla fine fai un solo spostamento tra due tuoi territori vicini. Se hai conquistato qualcosa, peschi una carta.',
    'Nessuno può essere eliminato nei primi 4 giri. Chi elimina un giocatore prende le sue carte. Vince chi raggiunge per primo il suo obiettivo.',
  ],
  settings: [],

  setup(all) {
    const ids = shuffle(all).slice(0, 6); // se siete di più, sei estratti a sorte
    const n = ids.length;
    const own = Array(N).fill(null);
    // si parte a distribuire da un giocatore a caso: chi ne ha uno in più non è sempre il primo
    const off = Math.floor(Math.random() * n);
    shuffle(own.map((_, i) => i)).forEach((t, i) => { own[t] = ids[(i + off) % n]; });
    const gs = {
      ids, all, posti: ids.slice(), own, arm: Array(N).fill(1), phase: 'schiera', step: 'schiera',
      put: {}, ok: {}, cards: {}, obj: {}, out: {}, ev: {},
      deck: shuffle(Array.from({ length: N + 2 }, (_, i) => i)), scarti: [],
      turn: null, tn: 0, giro: 0, bat: null, serie: 0, occ: null, preso: false, da: null, pescata: null, mossa: null, winner: null,
    };
    const ob = shuffle(OBIETTIVI.map((_, i) => i));
    ids.forEach((id, i) => {
      gs.obj[id] = ob[i];
      gs.cards[id] = [];
      gs.put[id] = { left: (INIZIO[n] || 35) - own.filter((x) => x === id).length, messe: {} };
    });
    return gs;
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid) || !a || typeof a.type !== 'string' || gs.phase === 'fine' || gs.out[pid]) return;
    const schiera = gs.phase === 'schiera';
    if (schiera ? gs.ok[pid] : pid !== gs.turn) return;
    if (a.tn !== gs.tn) return;
    const p = gs.put[pid];

    if (schiera || gs.step === 'rinforzi') {
      if (a.type === 'metti') {
        const t = terra(a.t);
        if (t < 0 || gs.own[t] !== pid || a.n !== p.left) return; // il secondo tocco di un doppio tocco non vale
        const q = Math.min(p.left, Number.isInteger(a.q) && a.q > 0 ? a.q : 1);
        if (!q) return;
        gs.arm[t] += q; p.left -= q; p.messe[t] = (p.messe[t] || 0) + q;
        if (!schiera) controlla(gs);
        return;
      }
      if (a.type === 'rifai') {
        for (const [t, q] of Object.entries(p.messe)) { gs.arm[t] -= q; p.left += q; }
        p.messe = {};
        return;
      }
      if (a.type === 'caso') { aCaso(gs, pid); if (!schiera) controlla(gs); return; }
      if (a.type === 'tris' && !schiera) {
        const c = a.c;
        const val = valoreTris(c);
        if (!val || !c.every((x) => gs.cards[pid].includes(x))) return { error: 'Queste tre carte non fanno un tris.' };
        const extra = c.filter((x) => x < N && gs.own[x] === pid).length * 2;
        gs.cards[pid] = gs.cards[pid].filter((x) => !c.includes(x));
        gs.scarti.push(...c);
        p.left += val + extra;
        gs.tris = { pid, tn: gs.tn, val, extra };
        return;
      }
      if (a.type === 'pronto') {
        if (p.left > 0) return { error: `Hai ancora ${p.left} armate da piazzare.` };
        if (schiera) { schierato(gs, pid); return; }
        gs.step = 'attacco';
      }
      return;
    }

    if (gs.step === 'attacco') {
      if (a.type === 'attacca') {
        const from = terra(a.from); const to = terra(a.to);
        if (a.n !== (gs.bat ? gs.bat.n : 0) || from < 0 || to < 0) return;
        if (gs.own[from] !== pid || gs.own[to] === pid || !vicino(from, to)) return;
        if (gs.arm[from] < 2) return { error: 'Servono almeno 2 armate per attaccare.' };
        const dif = gs.own[to];
        if (gs.giro <= GIRI_SALVI && suoi(gs, dif).length === 1) return { error: 'È il suo ultimo territorio: nei primi 4 giri nessuno può essere eliminato.' };
        const vuole = [1, 2, 3].includes(a.dadi) ? a.dadi : 3;
        gs.serie += 1;
        const n = gs.bat ? gs.bat.n : 0;
        if (a.fondo === true) {
          // si va avanti da soli finché si conquista o non restano tre dadi da tirare
          do { if (lancio(gs, from, to, Math.min(3, gs.arm[from] - 1))) break; } while (gs.arm[from] >= 4);
        } else lancio(gs, from, to, Math.min(vuole, gs.arm[from] - 1));
        gs.bat.n = n + 1;
        return;
      }
      if (a.type === 'basta') gs.step = 'sposta';
      return;
    }

    if (gs.step === 'occupa' && a.type === 'entra') {
      const { from, to } = gs.occ;
      const q = Number.isInteger(a.q) ? Math.max(0, Math.min(a.q, gs.arm[from] - 1)) : 0;
      gs.arm[from] -= q; gs.arm[to] += q;
      gs.occ = null;
      gs.step = 'attacco';
      controlla(gs);
      return;
    }

    if (gs.step === 'sposta') {
      if (a.type === 'muovi') {
        const from = terra(a.from); const to = terra(a.to);
        if (from < 0 || to < 0 || gs.own[from] !== pid || gs.own[to] !== pid || !vicino(from, to)) return;
        if (!Number.isInteger(a.q) || a.q < 1 || a.q > gs.arm[from] - 1) return { error: 'Almeno un\'armata deve restare.' };
        gs.arm[from] -= a.q; gs.arm[to] += a.q;
        gs.mossa = { pid, from, to, q: a.q };
        if (!controlla(gs)) fineTurno(gs);
        return;
      }
      if (a.type === 'passa') { gs.mossa = null; fineTurno(gs); }
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, { podio: undefined, come: undefined, tris: undefined }, this.setup(perRivincita({ ...gs, ids: gs.all }, ctx, this.min)));
  },

  // chi si aspetta: nello schieramento il primo che manca e non è collegato
  stuck(gs, ctx) {
    if (gs.phase === 'gioco') return gs.turn;
    if (gs.phase !== 'schiera') return null;
    const mancano = gs.ids.filter((id) => !gs.ok[id]);
    const P = ctx && ctx.P;
    return (P && mancano.find((id) => P[id] && P[id].connected === false)) || mancano[0] || null;
  },
  skipTurn(gs, ctx) {
    if (gs.phase === 'schiera') { const id = this.stuck(gs, ctx); if (id) { aCaso(gs, id); schierato(gs, id); } return; }
    if (gs.phase !== 'gioco') return;
    if (gs.step === 'rinforzi') aCaso(gs, gs.turn);
    gs.occ = null; gs.mossa = null;
    if (!controlla(gs)) fineTurno(gs);
  },

  boardFlash(gs, ctx) {
    const b = gs.bat;
    if (!b || !b.preso) return null;
    const nome = (id) => ((ctx && ctx.P[id]) || {}).name || '?';
    return b.via
      ? { k: b.n, text: `${nome(b.dif)} è fuori!`, sub: `L'ha eliminato ${nome(b.by)}`, tone: 'big', side: true }
      : { k: b.n, text: `${TERRE[b.to].n} è di ${nome(b.by)}`, sub: `Prima era di ${nome(b.dif)}`, tone: 'hit', side: true };
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const p = gs.put[pid];
    const e = gs.ev[pid];
    const mio = gs.phase === 'gioco' && gs.turn === pid;
    return {
      phase: gs.phase, step: gs.step, tn: gs.tn, giro: gs.giro, turn: gs.turn, mio, ids: gs.ids,
      own: gs.own.map((x) => gs.ids.indexOf(x)), arm: gs.arm,
      obj: obiettivo(gs, pid), fatte: suoi(gs, pid).length,
      cards: gs.cards[pid], left: p.left, messe: Object.keys(p.messe).length > 0, ok: !!gs.ok[pid], manca: gs.ids.filter((id) => !gs.ok[id]),
      da: mio ? gs.da : null, bat: gs.bat, occ: mio ? gs.occ : null, out: gs.out[pid] || null,
      nuova: gs.pescata && gs.pescata.pid === pid ? gs.pescata.c : null,
      winner: gs.winner, come: gs.come || null,
      fx: e ? { k: e.n, kind: e.kind, msg: e.msg } : null,
    };
  },

  board(gs, ctx) {
    const P = ctx.P;
    const nome = (id) => (P[id] || {}).name || '?';
    const own = gs.own.map((x) => gs.ids.indexOf(x));
    const b = gs.bat;
    const fermo = gs.phase === 'schiera';
    const titolo = gs.phase === 'fine' ? `Vince ${nome(gs.winner)}!` : fermo ? 'Piazzate le armate' : `Tocca a ${nome(gs.turn)}`;
    const cosa = gs.phase === 'fine' ? (gs.come.k === 'solo' ? 'È rimasto solo sulla mappa.' : 'Obiettivo: ' + testoObiettivo(gs.come, nome))
      : fermo ? `Tutti insieme, dal telefono. ${gs.ids.every((id) => gs.ok[id]) ? '' : 'Mancano: ' + gs.ids.filter((id) => !gs.ok[id]).map(nome).join(', ') + '.'}`
        : { rinforzi: `Piazza i rinforzi${gs.put[gs.turn].left ? `: ne restano ${gs.put[gs.turn].left}` : ''}.`, attacco: 'Attacca, o si ferma.', occupa: `Entra a ${TERRE[(gs.occ || { to: 0 }).to].n}.`, sposta: 'Ultimo spostamento.' }[gs.step];
    return h('section', { class: 'stage cq' },
      mappa(own, gs.arm, gs.ids.map((id) => P[id]), { bat: gs.phase === 'gioco' && b && b.by === gs.turn && gs.step !== 'rinforzi' ? b : null, grande: true }),
      h('div', { class: 'cq-lato' },
        h('p', { class: 'kicker' }, gs.phase === 'gioco' ? `Giro ${gs.giro}` : gs.phase === 'fine' ? `Dopo ${gs.giro} ${gs.giro === 1 ? 'giro' : 'giri'}` : 'Si comincia'),
        h('h1', { class: 'display cq-titolo' }, titolo),
        h('p', { class: 'cq-cosa' }, cosa),
        b && gs.phase !== 'schiera' ? battaglia(b, nome, 'tv') : null,
        h('ul', { class: 'cq-chi' }, gs.ids.map((id) => h('li', { class: (id === gs.turn && gs.phase === 'gioco' ? 'is-on' : '') + (gs.out[id] ? ' is-out' : '') },
          token(P[id], { size: 'sm' }), h('strong', null, nome(id)),
          gs.out[id] ? h('span', { class: 'cq-num' }, 'fuori')
            : h('span', { class: 'cq-num' }, h('b', null, String(suoi(gs, id).length)), ' terr. ', h('b', null, String(somma(gs, id))), ' arm. ', h('b', null, String(gs.cards[id].length)), gs.cards[id].length === 1 ? ' carta' : ' carte')))),
        gs.phase === 'fine'
          ? h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' }))
          : null));
  },

  phone(v, send, ctx) { return telefono(v, send, ctx); },
};

/* ---------- La mappa ---------- */

const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, val] of Object.entries(attrs)) if (val !== null && val !== undefined && val !== false) el.setAttribute(k, val);
  kids.flat().forEach((k) => { if (k !== null && k !== undefined && k !== false) el.append(k); });
  return el;
}
const colore = (p) => TOKEN_COLORS[((p && p.color) || 0) % TOKEN_COLORS.length];
const sigla = (p) => String((p && p.name) || '?').trim().slice(0, 2).toUpperCase();
// dove si scrive il nome di ogni zona, fuori dai territori
const ETICHETTE = { sardegna: [120, 745], sicilia: [450, 885], nordovest: [120, 48], nordest: [590, 205], sud: [765, 505], centro: [250, 455] };

// opts.scegli: territori toccabili; opts.sel: quelli scelti; opts.bat: attacco in corso
function mappa(own, arm, gente, opts = {}) {
  const si = opts.scegli ? new Set(opts.scegli) : null;
  const sel = new Set(opts.sel || []);
  const terre = TERRE.map((t, i) => {
    const c = colore(gente[own[i]]);
    return s('path', { class: 'cq-t' + (si ? (si.has(i) ? ' is-si' : ' is-no') : '') + (sel.has(i) ? ' is-sel' : ''), 'data-k': i, d: t.d, fill: c.bg });
  });
  const segni = TERRE.map((t, i) => {
    const p = gente[own[i]];
    const c = colore(p);
    const spento = si && !si.has(i) && !sel.has(i);
    const righe = t.n.length > 12 && t.n.includes(' ') ? [t.n.slice(0, t.n.lastIndexOf(' ')), t.n.slice(t.n.lastIndexOf(' ') + 1)] : [t.n];
    return s('g', { class: 'cq-s' + (spento ? ' is-no' : ''), transform: `translate(${t.x} ${t.y})` },
      opts.grande ? righe.map((r, k) => s('text', { class: 'cq-n', y: (righe.length - 1 - k) * -15 - 9, 'text-anchor': 'middle' }, r)) : null,
      opts.grande
        ? [s('rect', { class: 'cq-p', x: -26, y: -5, width: 52, height: 23, rx: 11.5 }), s('text', { class: 'cq-i', x: -11, y: 11, 'text-anchor': 'middle' }, sigla(p)), s('text', { class: 'cq-a', x: 12, y: 13, 'text-anchor': 'middle' }, String(arm[i]))]
        : [s('circle', { class: 'cq-p', r: 21, cy: 0 }), s('text', { class: 'cq-a', y: 9.5, 'text-anchor': 'middle' }, String(arm[i]))]);
  });
  const b = opts.bat;
  let freccia = null;
  if (b) {
    const A = TERRE[b.from]; const B = TERRE[b.to];
    const d = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const ux = (B.x - A.x) / d; const uy = (B.y - A.y) / d;
    const k = d < 75 ? 14 : 26;
    const x1 = A.x + ux * k; const y1 = A.y + uy * k; const x2 = B.x - ux * k; const y2 = B.y - uy * k;
    freccia = s('g', { class: 'cq-f' }, s('path', { d: `M${x1} ${y1}L${x2} ${y2}` }), s('path', { d: `M${x2 - ux * 15 - uy * 11} ${y2 - uy * 15 + ux * 11}L${x2} ${y2}L${x2 - ux * 15 + uy * 11} ${y2 - uy * 15 - ux * 11}` }));
  }
  const svg = s('svg', { class: 'cq-mappa' + (opts.grande ? ' cq-mappa--tv' : ''), viewBox: '18 10 890 908', role: 'img', 'aria-label': 'Mappa dei territori con le armate' },
    ROTTE.map((r) => s('path', { class: 'cq-r', d: r.d })),
    terre,
    CONTORNI.map((d, i) => s('path', { class: 'cq-z', 'data-z': i, d })),
    opts.grande ? ZONE.map((z) => s('text', { class: 'cq-e', x: ETICHETTE[z.id][0], y: ETICHETTE[z.id][1], 'text-anchor': 'middle' }, `${z.nome} +${z.bonus}`)) : null,
    freccia, segni);
  if (si && opts.onScegli) svg.addEventListener('click', (e) => { const k = e.target.getAttribute && e.target.getAttribute('data-k'); if (k !== null && si.has(Number(k))) opts.onScegli(Number(k)); });
  return svg;
}

/* ---------- I dadi ---------- */

const PALLINI = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
const facce = (n) => PALLINI[n].map(([x, y]) => `<circle cx="${11 + x * 9}" cy="${11 + y * 9}" r="3.3" fill="currentColor"/>`).join('');
const visti = {};
const fermi = () => typeof matchMedia === 'function' && (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lite'));
function fila(dadi, chi, perde, gira) {
  return h('span', { class: `cq-dadi cq-dadi--${chi}`, role: 'img', 'aria-label': `${chi === 'a' ? 'Attacco' : 'Difesa'}: ${dadi.join(', ')}` }, dadi.map((n, i) => {
    const el = h('span', { class: 'cq-dado' + (perde.includes(i) ? ' is-ko' : '') + (gira ? ' is-gira' : ''), html: `<svg viewBox="0 0 40 40" aria-hidden="true">${facce(n)}</svg>` });
    if (gira) {
      el._vivo = true; // i dadi che rotolano hanno un timer: js/morfo.js non li ricicla
      const g = el.firstChild; const t0 = Date.now();
      const iv = setInterval(() => {
        if (Date.now() - t0 > 480 + i * 90) { clearInterval(iv); g.innerHTML = facce(n); el.classList.remove('is-gira'); return; }
        g.innerHTML = facce(dado());
      }, 70);
    }
    return el;
  }));
}
function battaglia(b, nome, dove) {
  const gira = visti[dove] !== undefined && visti[dove] !== b.n && !fermi();
  visti[dove] = b.n;
  const koA = []; const koD = [];
  for (let i = 0; i < Math.min(b.a.length, b.d.length); i++) (b.a[i] > b.d[i] ? koD : koA).push(i);
  const arm = (n) => (n === 1 ? '1 armata' : `${n} armate`);
  const esito = b.preso ? (b.via ? `Territorio conquistato, ${nome(b.dif)} è fuori.` : 'Territorio conquistato!') : `${TERRE[b.to].n} resiste.`;
  return h('div', { class: 'cq-bat' },
    h('p', { class: 'cq-bat__t' }, `${TERRE[b.from].n} attacca ${TERRE[b.to].n}`),
    h('div', { class: 'cq-bat__r' }, h('span', { class: 'cq-bat__n' }, nome(b.by)), fila(b.a, 'a', koA, gira)),
    h('div', { class: 'cq-bat__r' }, h('span', { class: 'cq-bat__n' }, nome(b.dif)), fila(b.d, 'd', koD, gira)),
    h('p', { class: 'cq-bat__e' }, h('strong', null, esito), ` ${b.lanci > 1 ? `In ${b.lanci} lanci perse` : 'Perse'}: ${nome(b.by)} ${arm(b.tla)}, ${nome(b.dif)} ${arm(b.tld)}.`));
}

/* ---------- Il telefono ---------- */

// scelte che restano mentre arrivano schermate nuove; si azzerano quando cambia turno o fase
const L = { key: '', from: null, to: null, q: 1, n: 0, carte: [], tutte: false };
const ICONE = {
  fante: '<circle cx="12" cy="6" r="3"/><path d="M7 21v-6l-1-4h12l-1 4v6M12 11v10"/>',
  cavaliere: '<path d="M7 21c0-5 1-6 1-9L5 13l-1-3 5-5 1-2 2 2c5 1 7 5 7 9v7z"/><path d="M11 8h.01"/>',
  cannone: '<path d="M4 13l13-7 2 4-13 7z"/><circle cx="9" cy="18" r="3"/>',
  jolly: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
};
const disegno = (k) => h('span', { class: 'cq-ico', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONE[k]}</svg>` });
const chiave = (v) => `${v.tn}:${v.phase}:${v.step}`;

function telefono(v, send, ctx) {
  const P = ctx.P;
  const nome = (id) => (P[id] || {}).name || '?';
  const io = v.ids.indexOf(ctx.me);
  const gente = v.ids.map((id) => P[id]);
  const manda = (a) => send({ ...a, tn: v.tn });
  if (L.key !== chiave(v)) Object.assign(L, { key: chiave(v), from: null, to: null, q: v.phase === 'schiera' ? 3 : 1, n: 0, carte: [], tutte: false });
  let root;
  const ridisegna = () => { const y = window.scrollY; const f = telefono(v, send, ctx); root.replaceWith(f); root = f; window.scrollTo(0, y); };
  const mie = v.own.map((o, i) => (o === io ? i : -1)).filter((i) => i >= 0);
  const nemici = (i) => TERRE[i].v.filter((x) => v.own[x] !== io);
  const amici = (i) => TERRE[i].v.filter((x) => v.own[x] === io);
  const pagina = (...kids) => { root = h('div', { class: 'phone-stage cq-tel' }, kids); return root; };
  const disegna = (o) => mappa(v.own, v.arm, gente, o);

  // un territorio da toccare
  const riga = (i, onClick, o = {}) => h('button', { type: 'button', class: 'cq-riga' + (o.on ? ' is-on' : ''), 'aria-pressed': o.on === undefined ? null : String(!!o.on), onClick },
    h('span', { class: 'cq-riga__c', style: { '--tk': colore(gente[v.own[i]]).bg, '--tk-ink': colore(gente[v.own[i]]).fg } }, String(v.arm[i])),
    h('span', { class: 'cq-riga__n' }, h('strong', null, TERRE[i].n), h('small', null, o.sotto || ZONE[TERRE[i].z].nome)));

  const segreto = h('div', { class: 'cq-segreto' }, holdCard({ label: 'Il tuo obiettivo segreto', front: 'Il tuo obiettivo: tieni premuto', back: h('span', { class: 'cq-segreto__t' }, testoObiettivo(v.obj, nome)) }));

  // le carte in mano; con onTris si possono giocare
  const mano = (gioca) => {
    if (!v.cards.length) return null;
    L.carte = L.carte.filter((c) => v.cards.includes(c));
    const val = valoreTris(L.carte);
    const extra = L.carte.filter((c) => c < N && v.own[c] === io).length * 2;
    return h('section', { class: 'cq-mano' },
      h('h3', { class: 'small-title' }, `Le tue carte (${v.cards.length})`),
      h('div', { class: 'cq-carte' }, v.cards.map((c) => {
        const dentro = [disegno(arma(c)), h('strong', null, ARMA_NOME[arma(c)]), h('small', null, c < N ? TERRE[c].n + (v.own[c] === io ? ', tuo' : '') : 'vale tutto')];
        const on = L.carte.includes(c);
        return gioca && v.cards.length >= 3
          ? h('button', { type: 'button', class: 'cq-carta' + (on ? ' is-on' : ''), 'aria-pressed': String(on), onClick: () => { L.carte = on ? L.carte.filter((x) => x !== c) : [...L.carte, c].slice(-3); ridisegna(); } }, dentro)
          : h('span', { class: 'cq-carta' + (v.nuova === c ? ' is-nuova' : '') }, dentro);
      })),
      gioca && v.cards.length >= 3
        ? (L.carte.length === 3
          ? (val ? button(`Gioca il tris: +${val + extra} armate`, () => manda({ type: 'tris', c: L.carte }), { kind: 'primary' }) : h('p', { class: 'hint' }, 'Queste tre non fanno un tris.'))
          : h('p', { class: 'hint' }, 'Tocca tre carte: 3 cannoni 4 armate, 3 fanti 6, 3 cavalieri 8, tre diverse 10, un jolly con due uguali 12.'))
        : null);
  };
  const testa = (t, sotto) => h('div', { class: 'cq-testa' }, h('h2', { class: 'phone-title' }, t), sotto ? h('p', { class: 'hint' }, sotto) : null);
  // sceglie quante: uno in meno, uno in più, tutte
  const quante = (max, min, testo, fatto) => {
    L.n = Math.max(min, Math.min(max, L.n));
    return h('div', { class: 'cq-quante' },
      h('div', { class: 'cq-passo' },
        h('button', { type: 'button', 'aria-label': 'Una in meno', disabled: L.n <= min || null, onClick: () => { L.n -= 1; ridisegna(); } }, '-'),
        h('output', { 'aria-live': 'polite' }, String(L.n)),
        h('button', { type: 'button', 'aria-label': 'Una in più', disabled: L.n >= max || null, onClick: () => { L.n += 1; ridisegna(); } }, '+'),
        h('button', { type: 'button', class: 'cq-passo__t', disabled: L.n >= max || null, onClick: () => { L.n = max; ridisegna(); } }, `Tutte (${max})`)),
      button(testo(L.n), fatto, { kind: 'primary' }));
  };

  if (v.phase === 'fine') {
    return pagina(testa(v.winner === ctx.me ? 'Hai vinto!' : `Vince ${nome(v.winner)}`, v.come && v.come.k !== 'solo' ? 'Obiettivo: ' + testoObiettivo(v.come, nome) : 'Le altre armate sono finite.'), disegna({}));
  }
  if (v.out) return pagina(testa('Sei fuori', `Ti ha eliminato ${nome(v.out.by)}. Le tue carte sono sue. Resta a fare il tifo, o il consigliere.`), disegna({}));

  // piazzare armate: all'inizio e nei rinforzi
  if ((v.phase === 'schiera' && !v.ok) || (v.mio && v.step === 'rinforzi')) {
    const inizio = v.phase === 'schiera';
    const bordo = mie.filter((i) => nemici(i).length);
    const elenco = (L.tutte || !bordo.length ? mie : bordo).slice().sort((a, b) => TERRE[a].z - TERRE[b].z);
    const metti = (t) => manda({ type: 'metti', t, q: L.q, n: v.left });
    const daDove = !inizio && v.da ? `${v.da.terre} per i territori${v.da.zone.map((z) => `, ${z.bonus} per ${ZONE[z.z].nome}`).join('')}.` : 'Tocca un territorio per metterle lì.';
    return pagina(
      testa(v.left ? `${v.left} ${v.left === 1 ? 'armata' : 'armate'} da piazzare` : 'Tutte piazzate', v.left ? daDove : inizio ? 'Quando sei pronto, conferma.' : 'Adesso puoi combattere.'),
      segreto,
      disegna(v.left ? { scegli: mie, onScegli: metti } : {}),
      v.left ? h('div', { class: 'cq-q', role: 'group', 'aria-label': 'Quante per tocco' }, h('span', null, 'A ogni tocco:'), [1, 3, 5].map((q) => h('button', { type: 'button', class: L.q === q ? 'is-on' : '', 'aria-pressed': String(L.q === q), onClick: () => { L.q = q; ridisegna(); } }, String(q)))) : null,
      v.left ? null : button(inizio ? 'Sono pronto' : 'Vai ai combattimenti', () => manda({ type: 'pronto' }), { kind: 'primary' }),
      h('div', { class: 'split phone-actions' },
        v.left ? button('Piazzale a caso', () => manda({ type: 'caso' }), { kind: 'option' }) : null,
        v.messe ? button('Ricomincia', () => manda({ type: 'rifai' }), { kind: 'option' }) : null),
      inizio ? null : mano(true),
      v.left ? h('section', null,
        h('h3', { class: 'small-title' }, L.tutte ? 'Tutti i tuoi territori' : 'I tuoi territori al confine'),
        h('div', { class: 'cq-lista' }, elenco.map((i) => riga(i, () => metti(i)))),
        bordo.length && bordo.length < mie.length ? button(L.tutte ? 'Solo quelli al confine' : `Mostrali tutti (${mie.length})`, () => { L.tutte = !L.tutte; ridisegna(); }, { kind: 'option' }) : null) : null);
  }
  if (v.phase === 'schiera') {
    return pagina(testa('Pronto', `Aspettiamo ${v.manca.map(nome).join(', ')}.`), segreto, disegna({}));
  }

  if (!v.mio) {
    const b = v.bat;
    return pagina(testa(`Tocca a ${nome(v.turn)}`, { rinforzi: 'Sta piazzando i rinforzi.', attacco: 'Sta decidendo chi attaccare.', occupa: 'Ha conquistato un territorio.', sposta: 'Fa l\'ultimo spostamento.' }[v.step]),
      v.nuova !== null ? h('p', { class: 'esc-ok', role: 'status' }, `Hai pescato: ${ARMA_NOME[arma(v.nuova)]}${v.nuova < N ? `, ${TERRE[v.nuova].n}` : ''}.`) : null,
      b ? battaglia(b, nome, 'tel') : null, segreto, disegna({}), h('p', { class: 'hint' }, `Hai ${v.fatte} territori.`), mano(false));
  }

  if (v.step === 'attacco') {
    const puo = mie.filter((i) => v.arm[i] >= 2 && nemici(i).length);
    const b = v.bat;
    if (L.from !== null && !puo.includes(L.from)) { L.from = null; L.to = null; }
    if (L.to !== null && v.own[L.to] === io) L.to = null;
    const scegli = (i) => { if (v.own[i] === io) { L.from = L.from === i ? null : i; L.to = null; } else L.to = i; ridisegna(); };
    const recente = b && b.by === ctx.me ? battaglia(b, nome, 'tel') : null;
    const basta = button('Ho finito di attaccare', () => manda({ type: 'basta' }), { kind: 'option' });
    if (!puo.length) return pagina(testa('Non puoi più attaccare', 'Nessun tuo territorio ha armate da mandare.'), recente, disegna({}), button('Vai allo spostamento', () => manda({ type: 'basta' }), { kind: 'primary' }), segreto);
    if (L.from === null) {
      return pagina(testa('Da dove attacchi?', 'Solo da un territorio con almeno 2 armate.'), recente, disegna({ scegli: puo, onScegli: scegli }), basta,
        h('div', { class: 'cq-lista' }, puo.map((i) => riga(i, () => scegli(i), { sotto: `contro ${nemici(i).length}` }))), segreto);
    }
    if (L.to === null) {
      return pagina(testa(`Da ${TERRE[L.from].n} contro chi?`, `Hai ${v.arm[L.from]} armate lì.`), recente,
        disegna({ scegli: [...nemici(L.from), L.from], sel: [L.from], onScegli: scegli }),
        h('div', { class: 'cq-lista' }, nemici(L.from).map((i) => riga(i, () => scegli(i), { sotto: `di ${nome(v.ids[v.own[i]])}` }))),
        button('Cambia partenza', () => { L.from = null; ridisegna(); }, { kind: 'option' }), segreto);
    }
    const max = Math.min(3, v.arm[L.from] - 1);
    const tira1 = (dadi, fondo) => manda({ type: 'attacca', from: L.from, to: L.to, dadi, fondo: fondo || undefined, n: b ? b.n : 0 });
    return pagina(testa(`${TERRE[L.from].n} contro ${TERRE[L.to].n}`, `${v.arm[L.from]} armate tue contro ${v.arm[L.to]} di ${nome(v.ids[v.own[L.to]])}.`), recente,
      button(max === 1 ? 'Attacca con 1 dado' : `Attacca con ${max} dadi`, () => tira1(max), { kind: 'primary' }),
      v.arm[L.from] >= 4 ? button('Fino in fondo', () => tira1(3, true), { kind: 'dark' }) : null,
      max > 1 ? h('div', { class: 'split phone-actions' }, [1, 2].filter((d) => d < max).map((d) => button(d === 1 ? 'Solo 1 dado' : 'Solo 2 dadi', () => tira1(d), { kind: 'option' }))) : null,
      disegna({ sel: [L.from, L.to], scegli: [L.from, L.to], bat: { from: L.from, to: L.to } }),
      h('div', { class: 'split phone-actions' }, button('Cambia bersaglio', () => { L.to = null; ridisegna(); }, { kind: 'option' }), basta), segreto);
  }

  if (v.step === 'occupa' && v.occ) {
    const { from, to } = v.occ;
    const max = v.arm[from] - 1;
    return pagina(testa(`Hai preso ${TERRE[to].n}!`, `Sono entrate ${v.arm[to]} armate. A ${TERRE[from].n} ne restano ${v.arm[from]}: vuoi mandarne altre?`),
      quante(max, 0, (n) => (n ? `Mandane ${n}` : 'Nessun\'altra, va bene così'), () => { const q = L.n; manda({ type: 'entra', q }); }),
      battaglia(v.bat, nome, 'tel'), disegna({ sel: [from, to] }), segreto);
  }

  // l'ultimo spostamento
  const muove = mie.filter((i) => v.arm[i] >= 2 && amici(i).length);
  const passa = button(muove.length ? 'Non sposto, passo il turno' : 'Passa il turno', () => manda({ type: 'passa' }), { kind: muove.length ? 'option' : 'primary' });
  const vai = (i) => { if (L.from === null) L.from = i; else if (i === L.from) { L.from = null; L.to = null; } else { L.to = i; L.n = v.arm[L.from] - 1; } ridisegna(); };
  if (!muove.length) return pagina(testa('Niente da spostare', 'Nessun territorio ha armate libere accanto a un altro tuo.'), disegna({}), passa, segreto);
  if (L.from === null) return pagina(testa('Un ultimo spostamento?', 'Uno solo, tra due tuoi territori vicini. Da dove parti?'), passa, disegna({ scegli: muove, onScegli: vai }), h('div', { class: 'cq-lista' }, muove.map((i) => riga(i, () => vai(i)))), segreto);
  if (L.to === null) return pagina(testa(`Da ${TERRE[L.from].n} a dove?`), disegna({ scegli: [...amici(L.from), L.from], sel: [L.from], onScegli: vai }), h('div', { class: 'cq-lista' }, amici(L.from).map((i) => riga(i, () => vai(i)))), button('Cambia partenza', () => { L.from = null; ridisegna(); }, { kind: 'option' }), passa, segreto);
  return pagina(testa(`Da ${TERRE[L.from].n} a ${TERRE[L.to].n}`, 'Poi il turno finisce.'),
    quante(v.arm[L.from] - 1, 1, (n) => (n === 1 ? 'Sposta 1 armata' : `Sposta ${n} armate`), () => manda({ type: 'muovi', from: L.from, to: L.to, q: L.n })),
    disegna({ sel: [L.from, L.to] }), button('Cambia', () => { L.from = null; L.to = null; ridisegna(); }, { kind: 'option' }), passa, segreto);
}
