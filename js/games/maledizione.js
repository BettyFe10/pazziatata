// Maledizione: le regole di Vudù (Red Glove), con carte scritte da noi.
// Chi ha la bambola lancia 5 dadi di ingredienti. Con i dadi fa quello che vuole, anche più volte:
// rilanciare (si brucia un dado e si rilanciano gli altri scelti), pescare una maledizione o un artefatto
// (si bruciano due dadi), lanciare una maledizione (si bruciano gli ingredienti scritti sulla carta).
// Chi lancia prende i punti; se la vittima sgarra, chi l'ha lanciata la interrompe e prende altri punti.
// Primo a 11 (o a 8 nella partita veloce) vince.
import { h, button, holdButton, token, shuffle, waitFor, perRivincita } from '../ui.js';
import { MALEDIZIONI, PERMANENTI, ARTEFATTI, INGREDIENTI, FACCE, JOLLY, QUANDO, PENA, puntiLancio, puntiInterruzione } from '../content/maledizioni.js';

const DADI = 5;
const PAUSA_SGARRO = 8000; // tra una segnalazione e l'altra della stessa persona
const CURSE = Object.fromEntries(MALEDIZIONI.map((m) => [m.id, m]));
const PERM = Object.fromEntries(PERMANENTI.map((m) => [m.id, m]));
const ART = Object.fromEntries(ARTEFATTI.map((m) => [m.id, m]));
const ING = Object.fromEntries(INGREDIENTI.map((x) => [x.k, x]));
// teschioni sul tabellone. Il regolamento ne mette tre senza dire dove: noi li mettiamo a un terzo,
// due terzi e quasi in fondo (3, 6, 9 su 11; 2, 4, 6 su 8).
const TESCHIONI = { 11: [3, 6, 9], 8: [2, 4, 6] };

const roll = () => FACCE[Math.floor(Math.random() * FACCE.length)];

// Disegni degli ingredienti: tratto spesso e arrotondato come le icone dei giochi.
const ICONE = {
  P: '<path d="M19 4C11 5 7 10 6.5 17"/><path d="M6.5 17L4.5 20"/><path d="M19 4c-1 6-5 11-12.5 13"/><path d="M10 13.5l4-1M8.5 10.5l3.5-.5"/>',
  C: '<rect x="8.5" y="10" width="7" height="10" rx="1.5"/><path d="M12 10V8"/><path d="M12 2.8c1.8 2 2.2 3.4 0 5.2-2.2-1.8-1.8-3.2 0-5.2z" fill="currentColor"/>',
  S: '<path d="M5 19L15 9"/><circle cx="17" cy="7" r="3" fill="currentColor"/>',
  O: '<path d="M8 8l8 8"/><circle cx="6" cy="9" r="2.2"/><circle cx="9" cy="6" r="2.2"/><circle cx="15" cy="18" r="2.2"/><circle cx="18" cy="15" r="2.2"/>',
  E: '<path d="M5 19c0-8 6-13 14-14-.5 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
  F: '<path d="M4.5 12.5a7.5 7.5 0 0 1 15 0z"/><path d="M9.5 12.5v5a2.5 2.5 0 0 0 5 0v-5"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="14.5" cy="8" r="1.2" fill="currentColor"/>',
  J: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
  '*': '<circle cx="12" cy="12" r="7.5" stroke-dasharray="3 3"/><path d="M10 10a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.4M12 16h.01"/>',
};
const NOME = (f) => (f === JOLLY ? 'jolly' : f === '*' ? 'un ingrediente qualsiasi' : ING[f].nome);

function icona(f, cls) {
  return h('span', { class: 'mal-ico mal-ico--' + (f === '*' ? 'any' : f) + (cls ? ' ' + cls : ''), role: 'img', 'aria-label': NOME(f),
    html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE[f]}</svg>` });
}
function costoEl(costo) {
  return h('span', { class: 'mal-cost', 'aria-label': 'Costa: ' + [...costo].map(NOME).join(', ') }, [...costo].map((k) => icona(k, 'mal-ico--cost')));
}
// la bambola: disegnata a mano, con le crocette sugli occhi e due spilli
const BAMBOLA = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="12" r="7"/><path d="M20.5 10.5l2 2M22.5 10.5l-2 2M25.5 10.5l2 2M27.5 10.5l-2 2"/><path d="M18 21h12l3 10-5 1v9h-3.5l-.5-6-.5 6H20v-9l-5-1z"/><path d="M14 22l-6-3M34 22l6-3"/><path d="M29 26l9-6"/><circle cx="39" cy="19.3" r="1.6" fill="currentColor"/><path d="M19 30l-8 4"/><circle cx="10" cy="34.6" r="1.6" fill="currentColor"/></svg>';
const bambola = (cls) => h('span', { class: 'mal-doll' + (cls ? ' ' + cls : ''), html: BAMBOLA, 'aria-hidden': 'true' });
const TESCHIO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5a7 7 0 0 0-7 7c0 2.4 1.2 4 3 5v3.5h8V15.5c1.8-1 3-2.6 3-5a7 7 0 0 0-7-7z"/><circle cx="9.3" cy="11" r="1.7" fill="currentColor"/><circle cx="14.7" cy="11" r="1.7" fill="currentColor"/><path d="M11 19v-2M13 19v-2"/></svg>';

/* ---------- Dadi, con il lancio animato ----------
   La fila di dadi ricorda (per ogni schermo) l'ultimo lancio visto: quando ne arriva uno nuovo
   i dadi rotolano e le facce girano per un attimo prima di fermarsi. I dadi appena bruciati
   prendono fuoco e restano anneriti. Con "riduci movimento" si vede solo il risultato. */
const seen = {};
// prima del lancio la fila "si prepara": così il primo lancio del turno rotola anche lui
const preRoll = (where, tn) => { seen[where] = { key: `pre${tn}`, burned: [] }; };
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function diceRow(v, where, opts = {}) {
  const key = `${v.tn}:${v.rollN}`;
  const last = seen[where] || {};
  const animate = last.key !== undefined && last.key !== key && v.dice.length && !reduced();
  const burnedBefore = last.key === key ? last.burned || [] : (animate ? [] : v.burned);
  seen[where] = { key, burned: v.burned.slice() };
  return h('div', { class: 'mal-dice' + (opts.cls ? ' ' + opts.cls : ''), role: opts.selectable ? 'group' : null, 'aria-label': opts.label || 'Dadi' },
    v.dice.map((f, i) => {
      const burnt = v.burned[i];
      const fresh = burnt && !burnedBefore[i] && !reduced();
      const die = h('span', { class: 'mal-die mal-die--' + f + (burnt ? ' is-used' : '') + (fresh ? ' is-burning' : '') + (animate && !burnt ? ' is-rolling' : ''), style: `--i:${i}` }, icona(f));
      if (animate && !burnt) {
        die._vivo = true; // ha un timer: js/morfo.js non lo ricicla
        const ico = die.firstChild;
        const t0 = Date.now();
        const spin = setInterval(() => {
          if (Date.now() - t0 > 620 + i * 70) { clearInterval(spin); ico.innerHTML = icona(f).innerHTML; die.classList.remove('is-rolling'); return; }
          ico.innerHTML = icona(FACCE[Math.floor(Math.random() * FACCE.length)]).innerHTML;
        }, 75);
      }
      if (!opts.selectable || burnt) return die;
      const on = opts.sel.has(i);
      return h('button', { type: 'button', class: 'mal-die-b' + (on ? ' is-sel' : ''), 'aria-pressed': on ? 'true' : 'false', 'aria-label': NOME(f) + (on ? ', scelto' : ''),
        onClick: () => { opts.sel.has(i) ? opts.sel.delete(i) : opts.sel.add(i); opts.onSel && opts.onSel(); } }, die);
    }));
}

/* ---------- Regole ---------- */

// Con questi dadi si paga questo costo? Prima gli ingredienti esatti, poi i jolly,
// poi gli asterischi con quello che avanza. Restituisce gli indici da bruciare.
export function paga(dice, burned, costo) {
  const free = dice.map((f, i) => (burned[i] ? null : f));
  const take = [];
  const pickIdx = (test) => free.findIndex((f, j) => f !== null && !take.includes(j) && test(f));
  for (const k of [...costo].filter((x) => x !== '*')) {
    let i = pickIdx((f) => f === k);
    if (i < 0) i = pickIdx((f) => f === JOLLY);
    if (i < 0) return null;
    take.push(i);
  }
  for (const _ of [...costo].filter((x) => x === '*')) {
    let i = pickIdx((f) => f !== JOLLY);
    if (i < 0) i = pickIdx(() => true);
    if (i < 0) return null;
    take.push(i);
  }
  return take;
}

// due dadi da bruciare per pescare: quelli che servono meno alle carte in mano
function peggiori(gs, pid, n) {
  const need = {};
  for (const c of gs.hands[pid]) if (c.k === 'm') for (const x of CURSE[c.id].costo) need[x] = (need[x] || 0) + 1;
  return gs.dice.map((f, i) => ({ i, f })).filter((x) => !gs.burned[x.i])
    .sort((a, b) => (a.f === JOLLY) - (b.f === JOLLY) || (need[a.f] || 0) - (need[b.f] || 0))
    .slice(0, n).map((x) => x.i);
}

function validSel(gs, sel, n) {
  if (!Array.isArray(sel) || sel.length !== n) return null;
  const s = [...new Set(sel.map(Number))];
  if (s.length !== n || s.some((i) => !Number.isInteger(i) || i < 0 || i >= gs.dice.length || gs.burned[i])) return null;
  return s;
}

function evento(gs, pid, kind, msg) {
  const e = gs.ev[pid] || { n: 0 };
  gs.ev[pid] = { n: e.n + 1, kind, msg };
}
function logga(gs, x) { gs.log.push({ ...x, tn: gs.tn }); if (gs.log.length > 8) gs.log.shift(); }
const liberi = (gs) => gs.burned.filter((b) => !b).length;
const isLancio = (c) => (c.perm ? /^Prima di lanciare/i.test(PERM[c.id].d) : CURSE[c.id].quando === 'lancio');
const isPassa = (c) => (c.perm ? /^Prima di passare/i.test(PERM[c.id].d) : CURSE[c.id].quando === 'passa');

function startTurn(gs, pid) {
  gs.tn += 1;
  gs.turn = pid;
  gs.step = 'pronto';
  gs.dice = [];
  gs.burned = [];
  gs.libero = false;
  gs.drew = false;
  gs.cast = [];
  gs.checked = {};
}

// Chi ha una maledizione se la deve ricordare da solo: nessuno schermo glielo ricorda prima.
// Dopo il momento giusto il tavolo chiede "L'ha fatto?" e risponde chi l'ha lanciata
// (per le permanenti, chiunque tranne chi ce l'ha).
function controlli(gs) {
  const chk = gs.checked || {};
  const out = [];
  if (gs.phase !== 'gioco') return out;
  if (gs.step === 'pronto' && gs.recap && !gs.recap.skipped) {
    (gs.recap.passa || []).forEach((u) => {
      const c = gs.curses.find((x) => x.u === u);
      if (c && !chk['P:' + u]) out.push({ ...c, kind: 'P' });
    });
  }
  if (gs.step === 'azioni') {
    gs.curses.filter((c) => c.target === gs.turn && isLancio(c) && !chk['L:' + c.u]).forEach((c) => out.push({ ...c, kind: 'L' }));
  }
  return out;
}
const chiRisponde = (c, pid) => (c.perm ? pid !== c.target : pid === c.by);

function nextOf(gs, pid) {
  const i = gs.order.indexOf(pid);
  return gs.order[(i + 1) % gs.order.length];
}

// dopo ogni cambio di punti: i teschioni e la vittoria
function controlla(gs) {
  if (gs.phase !== 'gioco') return;
  for (const id of gs.order) {
    while (gs.taken[id] < gs.skulls.length && gs.pts[id] >= gs.skulls[gs.taken[id]]) {
      gs.taken[id] += 1;
      const pid = gs.permDeck.pop();
      if (!pid) continue; // mazzo finito: niente maledizione
      gs.curses.push({ u: gs.nextU++, id: pid, target: id, by: 'teschio', perm: true });
      logga(gs, { k: 'teschio', target: id, id: pid });
      evento(gs, id, 'ko', `Teschione! ${PERM[pid].t}`);
    }
  }
  const top = gs.order.filter((id) => gs.pts[id] >= gs.goal);
  if (top.length) {
    gs.phase = 'fine';
    const best = Math.max(...top.map((id) => gs.pts[id]));
    gs.winner = top.find((id) => gs.pts[id] === best);
    const vals = [...new Set(gs.order.map((id) => gs.pts[id]))].sort((a, b) => b - a);
    gs.podio = vals.map((v) => gs.order.filter((id) => gs.pts[id] === v));
  }
}

export default {
  id: 'maledizione',
  name: 'Maledizione',
  blurb: 'Le regole di Vudù: dadi di ingredienti, maledizioni da lanciare agli amici, teschioni e artefatti.',
  min: 3,
  max: 20,
  rules: [
    'Chi ha la bambola preme "Lancia i dadi": 5 dadi con piume, candele, spilli, ossa, erbe e funghi. Con i dadi si fanno queste azioni, in qualsiasi ordine e quante volte si vuole.',
    'Rilanciare: bruci un dado e rilanci quelli che vuoi. Pescare una maledizione o un artefatto: bruci due dadi qualsiasi. Lanciare una maledizione: bruci gli ingredienti scritti sulla carta (il punto di domanda vale qualsiasi ingrediente), scegli la vittima e prendi i punti del lancio.',
    'Chi è stato colpito per ultimo ha la carta bersaglio: finché ce l\'ha, nessuno può maledirlo. Le maledizioni restano finché non vengono interrotte: alcune vanno fatte prima di lanciare i dadi, altre prima di passare la bambola, altre sempre.',
    'Se la vittima sgarra, chi l\'ha lanciata tiene premuto "Interrotta!": la maledizione finisce e lui prende i punti di interruzione. Si può vincere anche nel turno di un altro.',
    'Quando il tuo punteggio passa un teschione ti prendi una maledizione permanente, che non finisce mai: se sgarri, chiunque se ne accorga la segnala e scatta la penalità scritta.',
    'Gli artefatti si usano nel proprio turno, dopo aver lanciato i dadi. Finito il turno si passa la bambola, e la TV ricorda a tutti cosa ha lanciato chi, così si vede se qualcuno ha barato. Vince chi arriva per primo a 11 punti, o a 8 nella partita veloce.',
  ],
  settings: [
    { key: 'tabellone', label: 'Tabellone', def: '11', options: [['11', 'A 11 punti (classico)'], ['8', 'A 8 punti (veloce: si parte con 2 maledizioni e 1 artefatto; chi non pesca nel turno, pesca alla fine)']] },
    { key: 'mazzo', label: 'Maledizioni', def: 'tutte', adult: ['tutte'], options: [['tranquille', 'Tranquille, per tutti'], ['tutte', 'Anche quelle 18+']] },
  ],

  setup(ids, s) {
    const goal = s.tabellone === '8' ? 8 : 11;
    const pool = MALEDIZIONI.filter((m) => s.mazzo === 'tutte' || !m.adult).map((m) => m.id);
    // con tanti giocatori i mazzi si raddoppiano, così non finiscono a metà partita
    const copie = Math.max(1, Math.ceil((ids.length * 3 + 12) / pool.length));
    const doppio = ids.length > 8 ? 2 : 1;
    const gs = {
      ids, s, goal, veloce: goal === 8, skulls: TESCHIONI[goal],
      order: shuffle(ids),
      deck: shuffle(Array.from({ length: copie }, () => pool).flat()),
      artDeck: shuffle(Array.from({ length: doppio }, () => ARTEFATTI.flatMap((a) => Array(a.n).fill(a.id))).flat()),
      permDeck: shuffle(Array.from({ length: doppio }, () => PERMANENTI.map((p) => p.id)).flat()),
      hands: {}, pts: {}, taken: {}, malus: {}, ev: {}, lastSgarro: {},
      curses: [], nextU: 1, bersaglio: null,
      log: [], recap: null, tn: 0, rollN: 0, phase: 'gioco', winner: null,
    };
    for (const id of ids) {
      gs.hands[id] = [];
      for (let i = 0; i < (gs.veloce ? 2 : 1); i++) { const c = gs.deck.pop(); if (c) gs.hands[id].push({ k: 'm', id: c }); }
      if (gs.veloce) { const a = gs.artDeck.pop(); if (a) gs.hands[id].push({ k: 'a', id: a }); }
      gs.pts[id] = 0; gs.taken[id] = 0; gs.malus[id] = 0;
    }
    startTurn(gs, gs.order[0]);
    return gs;
  },

  action(gs, pid, a) {
    if (gs.phase !== 'gioco' || !gs.ids.includes(pid) || !a || typeof a.type !== 'string') return;
    const now = Date.now();

    // in qualsiasi momento: interrompere le proprie maledizioni, segnalare chi sgarra una permanente
    if (a.type === 'fatto') {
      const c = controlli(gs).find((x) => x.u === Number(a.u) && x.kind === a.kind);
      if (!c || !chiRisponde(c, pid)) return;
      gs.checked = gs.checked || {};
      gs.checked[c.kind + ':' + c.u] = true;
      return;
    }
    if (a.type === 'interrompi') {
      const c = gs.curses.find((x) => x.u === Number(a.u) && !x.perm);
      if (!c) return;
      if (c.by !== pid) return { error: 'La interrompe solo chi l\'ha lanciata.' };
      gs.curses = gs.curses.filter((x) => x.u !== c.u);
      gs.deck.unshift(c.id); // torna in fondo al mazzo
      const p = puntiInterruzione(CURSE[c.id]);
      gs.pts[pid] += p;
      logga(gs, { k: 'interrotta', by: pid, target: c.target, id: c.id, p });
      evento(gs, pid, 'ok', `Interrotta! +${p}`);
      evento(gs, c.target, 'ko', `Hai interrotto «${CURSE[c.id].t}»`);
      controlla(gs);
      return;
    }
    if (a.type === 'sgarro') {
      const c = gs.curses.find((x) => x.u === Number(a.u) && x.perm);
      if (!c || c.target === pid) return;
      if (now - (gs.lastSgarro[pid] || 0) < PAUSA_SGARRO) return { error: 'Aspetta qualche secondo prima di segnalare ancora.' };
      gs.lastSgarro[pid] = now;
      const pena = PERM[c.id].pena;
      if (pena === 'punto') gs.pts[c.target] = Math.max(0, gs.pts[c.target] - 1);
      if (pena === 'dado') gs.malus[c.target] = Math.min(DADI - 1, (gs.malus[c.target] || 0) + 1);
      if (pena === 'regalo') gs.pts[pid] += 1;
      logga(gs, { k: 'sgarro', by: pid, target: c.target, id: c.id, pena });
      gs.checked = gs.checked || {};
      gs.checked['P:' + c.u] = gs.checked['L:' + c.u] = true;
      evento(gs, c.target, 'ko', `Sgarro: ${PERM[c.id].t}`);
      if (pena === 'regalo') evento(gs, pid, 'ok', 'Visto! +1');
      controlla(gs);
      return;
    }

    // il resto solo per chi ha la bambola, nel turno giusto
    if (pid !== gs.turn || a.tn !== gs.tn) return;
    const hand = gs.hands[pid];

    if (a.type === 'roll') {
      if (gs.step !== 'pronto') return;
      const n = Math.max(1, DADI - (gs.malus[pid] || 0));
      gs.malus[pid] = 0;
      gs.dice = Array.from({ length: n }, roll);
      gs.burned = Array(n).fill(false);
      gs.step = 'azioni';
      gs.rollN += 1;
      return;
    }
    if (gs.step !== 'azioni') return { error: 'Prima lancia i dadi.' };

    if (a.type === 'reroll') {
      const sel = Array.isArray(a.sel) ? validSel(gs, a.sel, a.sel.length) : null;
      if (!sel || sel.length < 2) return { error: 'Scegli almeno due dadi: uno si brucia, gli altri si rilanciano.' };
      gs.burned[sel[0]] = true;
      sel.slice(1).forEach((i) => { gs.dice[i] = roll(); });
      gs.rollN += 1;
      return;
    }
    if (a.type === 'drawc' || a.type === 'drawa') {
      if (liberi(gs) < 2) return { error: 'Servono due dadi da bruciare.' };
      const from = a.type === 'drawc' ? gs.deck : gs.artDeck;
      if (!from.length) return { error: a.type === 'drawc' ? 'Il mazzo delle maledizioni è finito.' : 'Gli artefatti sono finiti.' };
      const sel = validSel(gs, a.sel, 2) || peggiori(gs, pid, 2);
      sel.forEach((i) => { gs.burned[i] = true; });
      hand.push({ k: a.type === 'drawc' ? 'm' : 'a', id: from.pop() });
      gs.drew = true;
      return;
    }
    if (a.type === 'cast') {
      const i = Number(a.card);
      const card = hand[i];
      if (!card || card.k !== 'm') return;
      const m = CURSE[card.id];
      const target = String(a.target || '');
      if (target === pid || !gs.ids.includes(target)) return { error: 'Scegli a chi lanciarla.' };
      if (target === gs.bersaglio && !gs.libero) return { error: 'Ha la carta bersaglio: adesso non si può maledire.' };
      if (gs.curses.some((c) => !c.perm && c.target === target && c.id === m.id)) return { error: 'Ha già questa maledizione addosso.' };
      const take = paga(gs.dice, gs.burned, m.costo);
      if (!take) return { error: 'Non hai gli ingredienti per questa.' };
      take.forEach((j) => { gs.burned[j] = true; });
      hand.splice(i, 1);
      gs.curses.push({ u: gs.nextU++, id: m.id, target, by: pid });
      gs.bersaglio = target;
      const p = puntiLancio(m);
      gs.pts[pid] += p;
      gs.cast.push({ target, id: m.id });
      logga(gs, { k: 'lancio', by: pid, target, id: m.id, p });
      evento(gs, target, 'ko', `Maledizione: ${m.t}`);
      controlla(gs);
      return;
    }
    if (a.type === 'art') {
      const i = Number(a.card);
      const card = hand[i];
      if (!card || card.k !== 'a') return;
      const id = card.id;
      if (id === 'rilancio') {
        const sel = Array.isArray(a.sel) ? validSel(gs, a.sel, a.sel.length) : null;
        if (!sel || !sel.length) return { error: 'Scegli i dadi da rilanciare.' };
        sel.forEach((j) => { gs.dice[j] = roll(); });
        gs.rollN += 1;
      } else if (id === 'jolly') {
        const sel = validSel(gs, a.sel, 1);
        if (!sel) return { error: 'Scegli un dado da trasformare.' };
        gs.dice[sel[0]] = JOLLY;
      } else if (id === 'extra') {
        gs.dice.push(roll());
        gs.burned.push(false);
        gs.rollN += 1;
      } else if (id === 'antidoto') {
        const c = gs.curses.find((x) => x.u === Number(a.u) && x.target === pid && !x.perm);
        if (!c) return { error: 'Scegli una maledizione normale che hai addosso.' };
        gs.curses = gs.curses.filter((x) => x.u !== c.u);
        gs.deck.unshift(c.id);
        logga(gs, { k: 'antidoto', by: pid, id: c.id });
      } else if (id === 'libero') {
        gs.libero = true;
      } else if (id === 'furto') {
        const from = String(a.from || '');
        const theirs = from !== pid && gs.hands[from] ? gs.hands[from].filter((c) => c.k === 'm') : [];
        if (!theirs.length) return { error: 'Scegli qualcuno che ha maledizioni in mano.' };
        const c = theirs[Math.floor(Math.random() * theirs.length)];
        gs.hands[from].splice(gs.hands[from].indexOf(c), 1);
        hand.push(c);
        logga(gs, { k: 'furto', by: pid, target: from });
      } else return;
      hand.splice(hand.indexOf(card), 1);
      gs.artDeck.unshift(id);
      if (id !== 'antidoto' && id !== 'furto') logga(gs, { k: 'artefatto', by: pid, art: id });
      return;
    }
    if (a.type === 'pass') {
      // partita veloce: chi non ha pescato nel turno pesca una maledizione
      if (gs.veloce && !gs.drew && gs.deck.length) hand.push({ k: 'm', id: gs.deck.pop() });
      // il riepilogo resta sul tavolo: cosa ha lanciato e cosa doveva fare prima di passare
      gs.recap = { by: pid, tn: gs.tn, cast: gs.cast.slice(), passa: gs.curses.filter((c) => c.target === pid && isPassa(c)).map((c) => c.u) };
      startTurn(gs, nextOf(gs, pid));
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  stuck(gs) { return gs.phase === 'gioco' ? gs.turn : null; },
  skipTurn(gs) {
    if (gs.phase !== 'gioco') return;
    gs.recap = { by: gs.turn, tn: gs.tn, cast: gs.cast.slice(), passa: [], skipped: true };
    startTurn(gs, nextOf(gs, gs.turn));
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const myTurn = gs.phase === 'gioco' && gs.turn === pid;
    const cv = (c) => {
      const m = c.perm ? PERM[c.id] : CURSE[c.id];
      return { u: c.u, id: c.id, t: m.t, d: m.d, perm: !!c.perm, quando: c.perm ? null : m.quando, pena: c.perm ? m.pena : null, by: c.by, target: c.target, passa: isPassa(c), lancio: isLancio(c) };
    };
    const e = gs.ev[pid];
    return {
      phase: gs.phase, tn: gs.tn, turn: gs.turn, myTurn, step: gs.step, goal: gs.goal, skulls: gs.skulls, veloce: gs.veloce,
      dice: gs.dice, burned: gs.burned, rollN: gs.rollN, libero: gs.libero, bersaglio: gs.bersaglio,
      hand: (gs.hands[pid] || []).map((c, i) => {
        if (c.k === 'a') return { i, k: 'a', id: c.id, t: ART[c.id].t, d: ART[c.id].d };
        const m = CURSE[c.id];
        return { i, k: 'm', id: c.id, t: m.t, d: m.d, costo: m.costo, quando: m.quando, pl: puntiLancio(m), pi: puntiInterruzione(m), ok: myTurn && gs.step === 'azioni' && !!paga(gs.dice, gs.burned, m.costo) };
      }),
      free: liberi(gs),
      mine: gs.curses.filter((c) => c.target === pid).map(cv),
      // appena lanciata la si legge per intero, solo fino a quando la bambola passa
      fresh: gs.phase === 'gioco' ? gs.cast.filter((x) => x.target === pid && gs.curses.some((c) => !c.perm && c.id === x.id && c.target === pid)).map((x) => ({ t: CURSE[x.id].t, d: CURSE[x.id].d })) : [],
      checks: controlli(gs).filter((c) => chiRisponde(c, pid)).map((c) => ({ ...cv(c), kind: c.kind })),
      byMe: gs.curses.filter((c) => c.by === pid).map(cv),
      othersPerm: gs.curses.filter((c) => c.perm && c.target !== pid).map(cv),
      othersAll: gs.curses.filter((c) => c.target !== pid).map(cv),
      pts: gs.pts[pid] || 0,
      malus: gs.malus[pid] || 0,
      table: gs.order.map((id) => ({ id, pts: gs.pts[id], cards: (gs.hands[id] || []).length })),
      recap: gs.recap ? { ...gs.recap, castT: gs.recap.cast.map((x) => ({ target: x.target, t: CURSE[x.id].t })) } : null,
      winner: gs.winner,
      fx: e ? { k: e.n, kind: e.kind, msg: e.msg } : null,
    };
  },

  boardFlash(gs, ctx) {
    const L = gs.log[gs.log.length - 1];
    if (!L) return null;
    if (L.k === 'interrotta') return { k: 'i' + gs.tn + ':' + gs.log.length + L.id + L.target, text: 'Interrotta!', sub: `«${CURSE[L.id].t}» +${L.p}`, tone: 'hit' };
    if (L.k === 'lancio') return { k: 'l' + gs.tn + ':' + gs.log.length + L.id + L.target, text: `Maledizione per ${((ctx && ctx.P[L.target]) || {}).name || '?'}`, sub: `«${CURSE[L.id].t}»`, tone: 'hit' };
    if (L.k === 'teschio') return { k: 't' + gs.tn + ':' + gs.log.length + L.id, text: 'Teschione!', sub: PERM[L.id].t, tone: 'hit' };
    return null;
  },

  board(gs, ctx) {
    const P = ctx.P;
    const nm = (id) => (id === 'teschio' ? 'il teschio' : (P[id] || {}).name || '?');
    // il tabellone: una casella per punto, i teschioni segnati, i gettoni sopra
    const track = h('ol', { class: 'mal-track', style: `--cells:${gs.goal + 1}`, 'aria-label': `Tabellone a ${gs.goal} punti` },
      Array.from({ length: gs.goal + 1 }, (_, n) => h('li', { class: 'mal-track__c' + (gs.skulls.includes(n) ? ' is-skull' : '') + (n === gs.goal ? ' is-goal' : '') },
        h('span', { class: 'mal-track__n' }, gs.skulls.includes(n) ? h('span', { class: 'mal-track__sk', html: TESCHIO, role: 'img', 'aria-label': `${n}, teschione` }) : String(n)),
        h('span', { class: 'mal-track__tk' }, gs.order.filter((id) => Math.min(gs.pts[id], gs.goal) === n).map((id) => token(P[id], { size: 'sm' }))))));
    const rows = h('ul', { class: 'mal-table' }, gs.order.map((id) => {
      const cs = gs.curses.filter((c) => c.target === id);
      return h('li', { class: 'mal-seat' + (gs.turn === id && gs.phase === 'gioco' ? ' is-turn' : '') },
        h('div', { class: 'mal-seat__head' }, token(P[id]), h('span', { class: 'mal-seat__name' }, P[id].name),
          gs.bersaglio === id ? h('span', { class: 'mal-target-badge' }, 'bersaglio') : null,
          gs.turn === id && gs.phase === 'gioco' ? bambola('mal-doll--seat') : null,
          h('strong', { class: 'mal-seat__pts', 'aria-label': `${gs.pts[id]} punti` }, String(gs.pts[id]))),
        cs.length ? h('p', { class: 'mal-seat__count' }, cs.length === 1 ? '1 maledizione addosso' : `${cs.length} maledizioni addosso`) : null);
    }));

    if (gs.phase === 'fine') {
      return h('section', { class: 'stage mal-stage' },
        h('div', { class: 'spot' }, token(P[gs.winner], { size: 'xl' })),
        h('h1', { class: 'display' }, `Vince ${P[gs.winner].name}`),
        h('p', { class: 'lead' }, `Arrivato a ${gs.pts[gs.winner]} punti. Le maledizioni sono sciolte, per stasera.`),
        track, rows,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }

    // riepilogo del turno appena finito: chi ha maledetto chi, cosa doveva fare prima di passare
    const R = gs.recap;
    const strip = (d, re) => d.replace(re, '');
    const recap = R && gs.step === 'pronto' ? h('div', { class: 'mal-recap', role: 'status' },
      h('p', { class: 'kicker' }, `Turno di ${nm(R.by)}: controllate`),
      R.cast.length ? h('ul', { class: 'mal-recap__list' }, R.cast.map((x) => h('li', null, h('strong', null, `${nm(x.target)}: «${CURSE[x.id].t}»`))))
        : h('p', null, R.skipped ? 'Turno saltato.' : 'Non ha lanciato maledizioni.'),
      null) : null;
    const ask = controlli(gs);
    const must = ask.length ? h('div', { class: 'mal-ask', role: 'status' },
      h('p', { class: 'kicker' }, 'L\'ha fatto?'),
      h('ul', { class: 'mal-ask__list' }, ask.map((c) => {
        const m = c.perm ? PERM[c.id] : CURSE[c.id];
        return h('li', null, h('strong', null, `${nm(c.target)}, «${m.t}». `), m.d,
          h('small', null, c.perm ? ' Se no, chiunque preme "Ha sgarrato!".' : ` Risponde ${nm(c.by)} dal telefono.`));
      }))) : null;
    const L = gs.log[gs.log.length - 1];
    const say = (x) => {
      if (x.k === 'lancio') return gs.cast.some((y) => y.id === x.id && y.target === x.target)
        ? `${nm(x.by)} ha maledetto ${nm(x.target)}: «${CURSE[x.id].t}». ${CURSE[x.id].d} Ricordatelo: nessuno te lo ricorderà.`
        : `${nm(x.by)} ha maledetto ${nm(x.target)}: «${CURSE[x.id].t}».`;
      if (x.k === 'interrotta') return `${nm(x.by)} ha interrotto «${CURSE[x.id].t}» di ${nm(x.target)} (+${x.p})`;
      if (x.k === 'teschio') return x.tn === gs.tn ? `Teschione per ${nm(x.target)}: «${PERM[x.id].t}». ${PERM[x.id].d} Per sempre, e nessuno te lo ricorderà.` : `Teschione per ${nm(x.target)}: «${PERM[x.id].t}».`;
      if (x.k === 'sgarro') return `${nm(x.target)} ha sgarrato «${PERM[x.id].t}»: ${{ punto: 'perde un punto', dado: 'al prossimo turno un dado in meno', regalo: `un punto a ${nm(x.by)}` }[x.pena]}`;
      if (x.k === 'antidoto') return `${nm(x.by)} ha preso l'antidoto contro «${CURSE[x.id].t}»`;
      if (x.k === 'furto') return `${nm(x.by)} ha rubato una carta a ${nm(x.target)}`;
      if (x.k === 'artefatto') return `${nm(x.by)} ha usato «${ART[x.art].t}»`;
      return '';
    };
    return h('section', { class: 'stage mal-stage' },
      h('div', { class: 'mal-top' },
        h('div', { class: 'mal-top__turn' },
          bambola('mal-doll--big'),
          h('div', null,
            h('p', { class: 'kicker' }, `Tabellone a ${gs.goal}${gs.bersaglio ? ` · bersaglio: ${nm(gs.bersaglio)}` : ''}`),
            h('h1', { class: 'display mal-title' }, `Ha la bambola ${P[gs.turn].name}`),
            h('p', { class: 'lead' }, gs.step === 'pronto' ? 'Sta per lanciare i dadi.' : `Dadi rimasti: ${liberi(gs)}.`))),
        gs.step === 'azioni' ? diceRow({ tn: gs.tn, rollN: gs.rollN, dice: gs.dice, burned: gs.burned }, 'board', { label: 'Dadi di ' + P[gs.turn].name }) : (preRoll('board', gs.tn), null)),
      recap, must,
      L && !recap ? h('p', { class: 'mal-last' }, say(L)) : null,
      track,
      rows);
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const nm = (id) => (id === 'teschio' ? 'il teschio' : (P[id] || {}).name || '?');
    if (v.phase === 'fine') {
      return h('div', { class: 'phone-stage phone-stage--mid' },
        h('h2', { class: 'phone-title' }, v.winner === ctx.me ? 'Hai vinto!' : `Vince ${P[v.winner].name}`),
        h('p', { class: 'hint' }, `Hai fatto ${v.pts} punti.`));
    }
    const head = h('div', { class: 'mal-phead' },
      h('span', { class: 'mal-phead__pts' }, h('strong', null, String(v.pts)), ` su ${v.goal} punti`),
      v.bersaglio === ctx.me ? h('span', { class: 'mal-phead__am' }, 'Sei il bersaglio: nessuno può maledirti') : null);
    const fresh = (v.fresh || []).length ? h('section', { class: 'mal-ask mal-ask--phone', role: 'alert' },
      h('p', { class: 'kicker' }, 'Ti hanno maledetto'),
      v.fresh.map((c) => h('p', null, h('strong', null, `«${c.t}». `), c.d))) : null;
    // come le carte in mano: ci sono, ma chiuse. Nessuno schermo le tira fuori al momento giusto
    const mine0 = v.mine.length
      ? h('details', { class: 'mal-swap mal-mine' }, h('summary', null, `Le maledizioni che hai addosso (${v.mine.length})`),
        v.mine.map((c) => h('article', { class: 'mal-curse ' + (c.perm ? 'mal-curse--perm' : 'mal-curse--' + c.quando) },
          h('h3', { class: 'mal-curse__t' }, c.t),
          h('p', { class: 'mal-curse__d' }, c.d),
          h('p', { class: 'mal-curse__meta' }, c.perm ? `Permanente. ${PENA[c.pena]}` : `Da ${nm(c.by)}.`))))
      : h('p', { class: 'hint mal-free' }, 'Nessuna maledizione addosso. Per ora.');
    const mine = fresh ? h('div', null, fresh, mine0) : mine0;
    return v.myTurn ? turno(v, send, ctx, head, mine) : attesa(v, send, ctx, head, mine);
  },
};

// Scelte che restano mentre arrivano schermate nuove nello stesso turno.
const sel = { tn: -1, dice: new Set(), card: null };
function selFor(tn, rollN) {
  if (sel.tn !== tn) { sel.tn = tn; sel.dice = new Set(); sel.card = null; }
  if (sel.rollN !== rollN) { sel.rollN = rollN; sel.dice = new Set(); }
  return sel;
}
const strip = (d, re) => d.replace(re, '');

function turno(v, send, ctx, head, mine) {
  const P = ctx.P;
  const s = selFor(v.tn, v.rollN);
  let root;
  const rerender = () => { const fresh = turno(v, send, ctx, head, mine); root.replaceWith(fresh); root = fresh; };

  if (v.step === 'pronto') {
    preRoll('phone', v.tn);
    root = h('div', { class: 'phone-stage mal-turn' }, head,
      h('h2', { class: 'phone-title' }, 'Hai la bambola'),
      v.malus ? h('p', { class: 'hint' }, `Per una penalità lanci ${5 - v.malus} dadi invece di 5.`) : null,
      h('div', { class: 'mal-roll' },
        h('div', { class: 'mal-dice mal-dice--idle', 'aria-hidden': 'true' }, ['P', 'C', 'S', 'O', 'E'].slice(0, Math.max(1, 5 - v.malus)).map((f, i) => h('span', { class: 'mal-die mal-die--' + f, style: `--i:${i}` }, icona(f)))),
        button('Lancia i dadi', () => send({ type: 'roll', tn: v.tn }), { kind: 'primary', class: 'mal-roll__go' })),
      mine);
    return root;
  }

  const n = s.dice.size;
  const selArr = () => [...s.dice];
  const go = (msg) => { s.dice = new Set(); send(msg); };
  const reroll = button(n >= 2 ? `Rilancia: bruci 1 dado e ne rilanci ${n - 1}` : 'Rilancia: scegli almeno 2 dadi', () => go({ type: 'reroll', tn: v.tn, sel: selArr() }), { kind: 'option' });
  reroll.disabled = n < 2;
  const drawc = button(n === 2 ? 'Pesca una maledizione: bruci i 2 dadi scelti' : 'Pesca una maledizione: bruci 2 dadi', () => go({ type: 'drawc', tn: v.tn, sel: n === 2 ? selArr() : null }), { kind: 'option' });
  const drawa = button(n === 2 ? 'Pesca un artefatto: bruci i 2 dadi scelti' : 'Pesca un artefatto: bruci 2 dadi', () => go({ type: 'drawa', tn: v.tn, sel: n === 2 ? selArr() : null }), { kind: 'option' });
  drawc.disabled = v.free < 2;
  drawa.disabled = v.free < 2;
  const dice = diceRow(v, 'phone', { cls: 'mal-dice--phone', selectable: true, sel: s.dice, onSel: rerender, label: 'I tuoi dadi: tocca per sceglierli' });

  const others = v.table.map((x) => x.id).filter((id) => id !== ctx.me && P[id]);
  const cards = h('div', { class: 'mal-hand' }, v.hand.map((c) => {
    const open = s.card === c.i;
    if (c.k === 'a') {
      const use = (extra) => { s.card = null; go({ type: 'art', tn: v.tn, card: c.i, sel: selArr(), ...extra }); };
      let act;
      if (c.id === 'antidoto' || c.id === 'furto') {
        if (!open) act = button('Usa', () => { s.card = c.i; rerender(); }, { kind: 'primary' });
        else if (c.id === 'antidoto') {
          const normal = v.mine.filter((m) => !m.perm);
          act = h('div', { class: 'mal-targets' }, normal.length ? normal.map((m) => h('button', { type: 'button', class: 'mal-target mal-target--curse', onClick: () => use({ u: m.u }) }, h('strong', null, m.t))) : h('p', { class: 'hint' }, 'Non hai maledizioni normali addosso.'), button('Annulla', () => { s.card = null; rerender(); }, { kind: 'ghost' }));
        } else {
          const withCards = others.filter((id) => (v.table.find((x) => x.id === id) || {}).cards);
          act = h('div', { class: 'mal-targets' }, withCards.map((id) => h('button', { type: 'button', class: 'mal-target', onClick: () => use({ from: id }) }, token(P[id], { size: 'sm' }), h('span', null, P[id].name))), button('Annulla', () => { s.card = null; rerender(); }, { kind: 'ghost' }));
        }
      } else if (c.id === 'rilancio' || c.id === 'jolly') {
        const okSel = c.id === 'jolly' ? n === 1 : n >= 1;
        act = button(okSel ? 'Usa sui dadi scelti' : (c.id === 'jolly' ? 'Prima scegli un dado' : 'Prima scegli i dadi'), () => use({}), { kind: 'primary' });
        act.disabled = !okSel;
      } else act = button('Usa', () => use({}), { kind: 'primary' });
      return h('article', { class: 'mal-card mal-card--art' },
        h('header', { class: 'mal-card__top' }, h('h3', { class: 'mal-card__t' }, c.t), h('span', { class: 'mal-card__pts' }, 'artefatto')),
        h('p', { class: 'mal-card__d' }, c.d), h('div', { class: 'mal-card__foot' }, act));
    }
    const card = h('article', { class: 'mal-card mal-card--' + c.quando + (c.ok ? ' is-ok' : ' is-no') + (open ? ' is-open' : '') },
      h('header', { class: 'mal-card__top' }, h('h3', { class: 'mal-card__t' }, c.t), h('span', { class: 'mal-card__pts', 'aria-label': `${c.pl} punti al lancio, ${c.pi} all'interruzione` }, `+${c.pl} · +${c.pi}`)),
      h('p', { class: 'mal-card__d' }, c.d),
      h('div', { class: 'mal-card__foot' }, costoEl(c.costo),
        c.ok ? button(open ? 'Annulla' : 'Lancia', () => { s.card = open ? null : c.i; rerender(); }, { kind: open ? 'ghost' : 'primary', class: 'mal-card__go' })
          : h('span', { class: 'mal-card__miss' }, 'Mancano ingredienti')));
    if (open) {
      card.append(h('div', { class: 'mal-targets', role: 'group', 'aria-label': 'A chi la lanci?' },
        h('p', { class: 'kicker' }, 'A chi la lanci?'),
        others.map((id) => {
          const blocked = id === v.bersaglio && !v.libero;
          const has = v.othersAll.some((x) => !x.perm && x.target === id && x.id === c.id);
          return h('button', { type: 'button', class: 'mal-target', disabled: blocked || has ? true : null, onClick: () => { s.card = null; send({ type: 'cast', tn: v.tn, card: c.i, target: id }); } },
            token(P[id], { size: 'sm' }), h('span', null, P[id].name), blocked ? h('small', null, 'bersaglio') : has ? h('small', null, 'ce l\'ha già') : null);
        })));
    }
    return card;
  }));
  root = h('div', { class: 'phone-stage mal-turn' }, head,
    h('h2', { class: 'phone-title' }, 'I tuoi dadi'),
    dice,
    h('p', { class: 'hint' }, v.free ? `Ti restano ${v.free} ${v.free === 1 ? 'dado' : 'dadi'}. Tocca i dadi per sceglierli.${v.libero ? ' In questo turno puoi maledire anche il bersaglio.' : ''}` : 'Dadi finiti: passa la bambola.'),
    h('div', { class: 'mal-bar' }, reroll, drawc, drawa),
    v.hand.length ? h('p', { class: 'kicker' }, 'Le tue carte') : h('p', { class: 'hint' }, 'Non hai carte: pescane una bruciando due dadi.'),
    cards,
    h('div', { class: 'phone-actions' }, holdButton('Passa la bambola', () => send({ type: 'pass', tn: v.tn }), { kind: 'option' })),
    mine,
    watch(v, send, ctx));
  return root;
}

// interrompere le proprie maledizioni e segnalare le permanenti: si può sempre, anche con la bambola
function watch(v, send, ctx) {
  const P = ctx.P;
  const nm = (id) => (P[id] || {}).name || '?';
  const parts = [];
  (v.checks || []).forEach((c) => {
    parts.push(h('article', { class: 'mal-ask mal-ask--phone', role: 'alert' },
      h('p', { class: 'kicker' }, `L'ha fatto ${nm(c.target)}?`),
      h('p', null, h('strong', null, `«${c.t}». `), c.d),
      h('div', { class: 'mal-ask__do' },
        button('Sì, l\'ha fatto', () => send({ type: 'fatto', u: c.u, kind: c.kind }), { kind: 'ghost' }),
        c.perm ? holdButton('No: ha sgarrato!', () => send({ type: 'sgarro', u: c.u }), { kind: 'danger' })
          : holdButton('No: interrotta!', () => send({ type: 'interrompi', u: c.u }), { kind: 'danger' }))));
  });
  if (v.byMe.length) {
    parts.push(h('p', { class: 'kicker' }, 'Le maledizioni che hai lanciato'),
      h('p', { class: 'hint' }, 'Se qualcuno sgarra, tieni premuto "Interrotta!": la maledizione finisce e prendi i punti.'),
      ...v.byMe.map((c) => h('article', { class: 'mal-curse mal-curse--' + c.quando },
        h('h3', { class: 'mal-curse__t' }, `${c.t} · ${nm(c.target)}`),
        h('p', { class: 'mal-curse__d' }, c.d),
        holdButton('Interrotta!', () => send({ type: 'interrompi', u: c.u }), { kind: 'danger', class: 'mal-int' }))));
  }
  if (v.othersPerm.length) {
    parts.push(h('p', { class: 'kicker' }, 'Maledizioni permanenti degli altri'),
      ...v.othersPerm.map((c) => h('article', { class: 'mal-curse mal-curse--perm' },
        h('h3', { class: 'mal-curse__t' }, `${c.t} · ${nm(c.target)}`),
        h('p', { class: 'mal-curse__d' }, c.d),
        h('p', { class: 'mal-curse__meta' }, PENA[c.pena]),
        holdButton('Ha sgarrato!', () => send({ type: 'sgarro', u: c.u }), { kind: 'ghost', class: 'mal-int' }))));
  }
  return parts.length ? h('section', { class: 'mal-watch' }, parts) : null;
}

function attesa(v, send, ctx, head, mine) {
  const P = ctx.P;
  const nm = (id) => (id === 'teschio' ? 'il teschio' : (P[id] || {}).name || '?');
  const R = v.recap;
  const recap = R && v.step === 'pronto' ? h('section', { class: 'mal-recap mal-recap--phone' },
    h('p', { class: 'kicker' }, `Turno di ${nm(R.by)}`),
    R.castT.length ? h('ul', { class: 'mal-recap__list' }, R.castT.map((x) => h('li', null, `Ha maledetto ${nm(x.target)}: «${x.t}»`))) : h('p', null, R.skipped ? 'Turno saltato.' : 'Non ha lanciato maledizioni.')) : null;
  const hand = v.hand.length ? h('details', { class: 'mal-swap' }, h('summary', null, `Le tue carte (${v.hand.length})`),
    h('div', { class: 'mal-hand mal-hand--peek' }, v.hand.map((c) => h('article', { class: 'mal-card ' + (c.k === 'a' ? 'mal-card--art' : 'mal-card--' + c.quando) },
      h('header', { class: 'mal-card__top' }, h('h3', { class: 'mal-card__t' }, c.t), h('span', { class: 'mal-card__pts' }, c.k === 'a' ? 'artefatto' : `+${c.pl} · +${c.pi}`)),
      h('p', { class: 'mal-card__d' }, c.d),
      c.k === 'm' ? h('div', { class: 'mal-card__foot' }, costoEl(c.costo)) : null)))) : null;
  return h('div', { class: 'phone-stage' }, head,
    mine,
    recap,
    v.step === 'azioni' ? diceRow(v, 'phone-watch', { cls: 'mal-dice--phone mal-dice--watch', label: 'Dadi di ' + nm(v.turn) }) : (preRoll('phone-watch', v.tn), null),
    waitFor(P[v.turn], `Ha la bambola ${nm(v.turn)}`, v.step === 'pronto' ? 'Sta per lanciare i dadi.' : 'Sta scegliendo cosa fare con i dadi.'),
    watch(v, send, ctx),
    hand);
}
