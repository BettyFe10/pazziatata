import { h, button, holdButton, token, playerChip, shuffle, countdown, perRivincita } from '../ui.js';
import { PAROLE } from '../content/scarabocchi.js';
import { getInk, paint, parseInk, validSeg, COLORI, SPESSORI } from '../ink.js';

// Scarabocchi: uno disegna sul telefono, il disegno compare in diretta sulla TV e sugli altri telefoni,
// gli altri scrivono cosa pensano che sia. Prima indovini, più punti prendi; chi disegna guadagna per ogni persona che indovina.

const SCELTA_MS = 15000;
const MAX_FEED = 14;

// ---- confronto delle risposte: senza accenti, articoli, punteggiatura; un errore di battitura è perdonato
export function norm(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(il|lo|la|i|gli|le|un|uno|una|l|un)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
function dist(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
export function judge(guess, word) {
  const g = norm(guess);
  const w = norm(word);
  if (!g) return 'no';
  if (g === w || g.replace(/ /g, '') === w.replace(/ /g, '')) return 'ok';
  const d = dist(g.replace(/ /g, ''), w.replace(/ /g, ''));
  if (w.length >= 5 && d === 1) return 'ok';
  if (d <= (w.length > 5 ? 2 : 1) || (g.length >= 4 && w.includes(g)) || (w.length >= 4 && g.includes(w))) return 'quasi';
  return 'no';
}

function pick(list, used) {
  const free = list.filter((w) => !used.includes(w));
  const src = free.length ? free : list;
  return src[Math.floor(Math.random() * src.length)];
}

function newTurn(gs, now) {
  gs.r += 1;
  gs.drawer = gs.order[gs.t % gs.order.length];
  const lv = gs.s.lvl;
  const pools = lv === 'facili' ? [PAROLE.facili, PAROLE.facili, PAROLE.medie] : lv === 'difficili' ? [PAROLE.medie, PAROLE.difficili, PAROLE.difficili] : [PAROLE.facili, PAROLE.medie, PAROLE.difficili];
  gs.choices = [];
  for (const p of pools) { const w = pick(p, [...gs.used, ...gs.choices]); gs.choices.push(w); }
  gs.word = null;
  gs.ink = [];
  gs.inkLen = 0;
  gs.hintStep = 0;
  gs.guessed = {};
  gs.feed = [];
  gs.close = {};
  gs.lastG = {};
  gs.reveal = [];
  gs.phase = 'scelta';
  gs.chooseUntil = now + SCELTA_MS;
}

function startDrawing(gs, i, now) {
  gs.word = gs.choices[i];
  gs.used.push(gs.word);
  gs.phase = 'disegno';
  gs.startAt = now;
  gs.endsAt = now + gs.T;
  // due lettere da scoprire durante il turno, in posizioni scelte a caso fra le lettere
  const pos = [...gs.word].map((c, k) => (/[a-zàèéìòù]/i.test(c) ? k : -1)).filter((k) => k >= 0);
  gs.hintPos = shuffle(pos).slice(0, gs.word.replace(/[^a-z]/gi, '').length >= 5 ? 2 : 1);
}

function endTurn(gs, now) {
  const n = Object.keys(gs.guessed).length;
  gs.drawPts = Math.min(n * 40, 200);
  gs.score[gs.drawer] += gs.drawPts;
  gs.phase = 'svela';
  gs.endedAt = now;
}

const guessers = (gs) => gs.ids.filter((id) => id !== gs.drawer);

// "_ _ _   _ _": lettere separate da uno spazio, parole da tre
export const spaced = (m) => m.split(' ').map((w) => w.split('').join(' ')).join('   ');

function mask(gs, now) {
  const frac = (now - gs.startAt) / gs.T;
  const open = gs.hintPos.slice(0, frac > 0.75 ? 2 : frac > 0.5 ? 1 : 0);
  return [...gs.word].map((c, k) => (c === ' ' ? ' ' : /[a-zàèéìòù]/i.test(c) ? (open.includes(k) ? c : '_') : c)).join('');
}

// ---- disegno sul telefono di chi disegna: tratti locali, spediti a pezzetti ogni 100 ms
let pad = null;
function makePad(send, r) {
  const cv = h('canvas', { class: 'sk-canvas sk-canvas--pad', width: '1000', height: '750', 'aria-label': 'Foglio da disegno' });
  const st = { color: 0, size: 1, s: 1, cur: null, queue: [], timer: null, items: [] };
  const ink = getInk();
  st.items = ink && ink.key === 'r' + r ? ink.items.slice() : [];
  for (const it of st.items) { const m = /^(\d+):/.exec(it); if (m) st.s = Math.max(st.s, Number(m[1]) + 1); }
  paint(cv, st.items);
  const flush = () => {
    st.timer = null;
    if (!st.cur || st.cur.sent >= st.cur.pts.length) return;
    const from = Math.max(0, st.cur.sent - 1);
    const pts = st.cur.pts.slice(from);
    const seg = `${st.cur.s}:${st.cur.c}:${st.cur.w}:${pts.flat().join(',')}`;
    st.cur.sent = st.cur.pts.length;
    st.items.push(seg);
    send({ type: 'ink', seg, r });
  };
  const sched = () => { if (!st.timer) st.timer = setTimeout(flush, 100); };
  const at = (e) => {
    const b = cv.getBoundingClientRect();
    return [Math.max(0, Math.min(999, Math.round(((e.clientX - b.left) / b.width) * 1000))), Math.max(0, Math.min(749, Math.round(((e.clientY - b.top) / b.height) * 750)))];
  };
  const g = cv.getContext('2d');
  const k = 1;
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch { /* niente */ }
    const p = at(e);
    st.cur = { s: st.s++, c: st.color, w: st.size, pts: [p], sent: 0 };
    g.fillStyle = COLORI[st.color];
    g.beginPath(); g.arc(p[0] * k, p[1] * k, SPESSORI[st.size] / 2, 0, Math.PI * 2); g.fill();
    sched();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!st.cur) return;
    e.preventDefault();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) {
      const p = at(ev);
      const last = st.cur.pts[st.cur.pts.length - 1];
      if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) continue;
      st.cur.pts.push(p);
      g.strokeStyle = COLORI[st.cur.c]; g.lineWidth = SPESSORI[st.cur.w]; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke();
    }
    if (st.cur.pts.length - st.cur.sent > 250) flush(); else sched();
  });
  const up = () => { if (!st.cur) return; clearTimeout(st.timer); flush(); st.cur = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  // Safari su iPhone: senza questi il dito sul foglio fa scorrere, zoomare o tornare indietro la pagina,
  // e il tocco lungo apre la lente d'ingrandimento
  for (const ev of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  cv.addEventListener('gesturestart', (e) => e.preventDefault());
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  const undo = () => {
    const strokes = parseInk(st.items);
    if (!strokes.length || st.cur) return;
    const seg = 'U:' + strokes[strokes.length - 1].s;
    st.items.push(seg);
    paint(cv, st.items);
    send({ type: 'ink', seg, r });
  };
  const clear = () => { st.items.push('C'); paint(cv, st.items); send({ type: 'ink', seg: 'C', r }); };
  const tools = h('div', { class: 'sk-tools' },
    h('div', { class: 'sk-colors', role: 'radiogroup', 'aria-label': 'Colore' }, COLORI.map((c, i) => h('button', {
      type: 'button', class: 'sk-swatch' + (i === st.color ? ' is-on' : '') + (i === 7 ? ' sk-swatch--gomma' : ''), role: 'radio',
      'aria-checked': i === st.color ? 'true' : 'false', 'aria-label': i === 7 ? 'Gomma' : 'Colore ' + (i + 1), style: { '--c': c },
      onClick: (e) => { st.color = i; e.currentTarget.parentNode.querySelectorAll('.sk-swatch').forEach((b, j) => { b.classList.toggle('is-on', j === i); b.setAttribute('aria-checked', j === i ? 'true' : 'false'); }); },
    }))),
    h('div', { class: 'sk-row' }, h('div', { class: 'sk-sizes', role: 'radiogroup', 'aria-label': 'Spessore' }, SPESSORI.map((w, i) => h('button', {
      type: 'button', class: 'sk-size' + (i === st.size ? ' is-on' : ''), role: 'radio', 'aria-checked': i === st.size ? 'true' : 'false', 'aria-label': ['Fine', 'Medio', 'Grosso'][i], style: { '--w': Math.max(6, w * 0.7) + 'px' },
      onClick: (e) => { st.size = i; e.currentTarget.parentNode.querySelectorAll('.sk-size').forEach((b, j) => { b.classList.toggle('is-on', j === i); b.setAttribute('aria-checked', j === i ? 'true' : 'false'); }); },
    }))),
    h('div', { class: 'sk-acts' },
      h('button', { type: 'button', class: 'sk-tool', onClick: undo }, 'Annulla'),
      holdButton('Cancella tutto', () => { clear(); setTimeout(() => wipe.classList.remove('is-done'), 500); }, { class: 'sk-tool sk-tool--hold' }))));
  const wipe = tools.querySelector('.sk-tool--hold');
  // se il telefono si è ricaricato a metà disegno, riprende il foglio che il tavolo rimanda
  const adopt = () => {
    if (!cv.isConnected || st.items.length || st.cur) return;
    const ink = getInk();
    if (!ink || ink.key !== 'r' + r || !ink.items.length) return;
    st.items = ink.items.slice();
    for (const it of st.items) { const m = /^(\d+):/.exec(it); if (m) st.s = Math.max(st.s, Number(m[1]) + 1); }
    paint(cv, st.items);
  };
  document.addEventListener('pazz-ink', adopt);
  // il foglio del turno prima libera subito la memoria: Safari su iPhone ha un tetto basso per i canvas
  if (pad && pad.cv !== cv) { pad.cv.width = 0; pad.cv.height = 0; }
  pad = { r, cv, tools };
  return pad;
}

const closeNote = (t) => h('p', { class: 'sk-close', role: 'status' }, `"${t}" ci sei quasi!`);

function feedList(feed) {
  return h('ol', { class: 'sk-feed sk-feed--phone', 'aria-live': 'polite' }, feed.map((f) => h('li', { class: 'sk-feed__i' + (f.ok ? ' is-ok' : '') },
    h('b', null, f.n + ': '), f.ok ? 'ha indovinato!' : f.text)));
}

// Un solo canvas per pagina (uno per la TV, uno per il telefono), spostato da una schermata all'altra:
// Safari su iPhone libera tardi la memoria dei canvas buttati, e dopo molti turni potrebbe smettere di disegnare.
const lives = {};
function liveCanvas(cls) {
  const key = cls || 'phone';
  let cv = lives[key];
  if (!cv) {
    cv = h('canvas', { class: 'sk-canvas sk-live ' + (cls || ''), width: '1000', height: '750', role: 'img', 'aria-label': 'Il disegno' });
    lives[key] = cv;
  }
  paint(cv, getInk().items);
  return cv;
}
// Con la tastiera aperta su iPhone resta poco schermo: il foglio si rimpicciolisce per restare visibile.
// Si misura quanto spazio resta tra il campo e la tastiera e si dà al foglio esattamente quello.
// l'altezza "senza tastiera" si ricorda per larghezza: girando il telefono cambia la larghezza
// e si ricomincia; la tastiera invece cambia solo l'altezza
let tallest = 0;
let tallestW = 0;
function fitLater() { requestAnimationFrame(fitGuess); return null; }
function fitGuess() {
  if (typeof window === 'undefined') return;
  if (!document.querySelector('.sk-paper--guess')) { document.documentElement.classList.remove('kb-open'); return; }
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  if (window.innerWidth !== tallestW) { tallestW = window.innerWidth; tallest = 0; }
  tallest = Math.max(tallest, vh);
  document.documentElement.classList.toggle('kb-open', vh < tallest - 150);
  const p = document.querySelector('.sk-paper--guess');
  if (!p) return;
  p.style.width = '';
  const top = p.getBoundingClientRect().top + window.scrollY;
  const room = vh - top - 10;
  const w = p.parentNode.getBoundingClientRect().width;
  p.style.width = Math.max(150, Math.min(w, room * 4 / 3)) + 'px';
}
if (typeof window !== 'undefined') {
  // solo sulla schermata di chi indovina: negli altri giochi la pagina non va toccata
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (document.querySelector('.sk-paper--guess')) { fitGuess(); window.scrollTo(0, 0); } });
  window.addEventListener('resize', () => { if (document.querySelector('.sk-paper--guess')) fitGuess(); });
}
if (typeof document !== 'undefined') {
  document.addEventListener('pazz-ink', () => {
    const ink = getInk();
    document.querySelectorAll('canvas.sk-live').forEach((cv) => paint(cv, ink.items));
  });
}

export default {
  id: 'scarabocchi',
  name: 'Scarabocchi',
  blurb: 'Uno disegna sul telefono, gli altri indovinano scrivendo. Niente lettere nel disegno!',
  min: 2,
  max: 12,
  coppia: true,
  rules: [
    'A turno si disegna: scegli una parola fra tre e disegnala sul telefono. Il disegno compare in diretta sulla TV.',
    'Gli altri scrivono cosa pensano che sia. Prima indovini, più punti prendi. Gli errori di battitura piccoli valgono.',
    'Chi disegna prende 40 punti per ogni persona che indovina, fino a 200. Vietato scrivere lettere o numeri nel disegno.',
    'Dopo metà tempo compare una lettera, dopo tre quarti un\'altra. Vince chi ha più punti alla fine dei giri.',
  ],
  settings: [
    { key: 'secs', label: 'Tempo per disegnare', def: '80', options: [['60', '60 secondi'], ['80', '80 secondi'], ['100', '100 secondi']] },
    { key: 'giri', label: 'Giri', def: '1', options: [['1', 'Ognuno disegna una volta'], ['2', 'Ognuno disegna due volte']] },
    { key: 'lvl', label: 'Parole', def: 'misto', options: [['misto', 'Una facile, una media, una difficile'], ['facili', 'Più facili'], ['difficili', 'Più difficili']] },
  ],

  setup(ids, s) {
    const gs = {
      ids, s, order: shuffle(ids), t: 0, r: 0, used: [],
      T: (Number(s.secs) || 80) * 1000, turns: ids.length * (Number(s.giri) || 1),
      score: Object.fromEntries(ids.map((id) => [id, 0])),
    };
    newTurn(gs, Date.now());
    return gs;
  },

  stream(gs) {
    return gs.phase === 'disegno' || gs.phase === 'svela' ? { key: 'r' + gs.r, items: gs.ink } : null;
  },

  action(gs, pid, a, ctx) {
    if (!gs.ids.includes(pid) || a.r !== gs.r) return;
    const now = Date.now();
    if (a.type === 'choose' && gs.phase === 'scelta' && pid === gs.drawer && Number.isInteger(a.i) && a.i >= 0 && a.i < 3) startDrawing(gs, a.i, now);
    if (a.type === 'ink' && gs.phase === 'disegno' && pid === gs.drawer && validSeg(a.seg) && gs.ink.length < 2500 && (gs.inkLen || 0) < 300000) { gs.ink.push(a.seg); gs.inkLen = (gs.inkLen || 0) + a.seg.length; }
    if (a.type === 'skip' && gs.phase === 'disegno' && pid === gs.drawer) endTurn(gs, now);
    if (a.type === 'guess' && gs.phase === 'disegno' && pid !== gs.drawer && !gs.guessed[pid] && typeof a.text === 'string') {
      if (now - (gs.lastG[pid] || 0) < 600) return;
      gs.lastG[pid] = now;
      const text = a.text.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!text) return;
      const res = judge(text, gs.word);
      if (res === 'ok') {
        const first = !Object.keys(gs.guessed).length;
        const p = 50 + Math.round(100 * Math.max(0, (gs.endsAt - now) / gs.T)) + (first ? 20 : 0);
        gs.guessed[pid] = { t: now - gs.startAt, pts: p };
        gs.score[pid] += p;
        gs.feed.push({ pid, ok: true });
        delete gs.close[pid];
        // si aspetta solo chi è collegato adesso: un telefono spento non blocca il turno
        const here = ctx && ctx.onlineIds ? ctx.onlineIds() : gs.ids;
        if (guessers(gs).filter((id) => here.includes(id)).every((id) => gs.guessed[id])) endTurn(gs, now);
      } else if (res === 'quasi') {
        gs.close[pid] = text;
      } else {
        gs.feed.push({ pid, text });
      }
      if (gs.feed.length > MAX_FEED) gs.feed = gs.feed.slice(-MAX_FEED);
    }
  },

  host(gs, a, ctx) {
    const now = Date.now();
    if (a.type === 'next' && gs.phase === 'svela' && a.r === gs.r) {
      gs.t += 1;
      // chi è uscito dal tavolo non disegna: si passa al prossimo
      const here = ctx && ctx.activeIds ? ctx.activeIds() : gs.ids;
      while (gs.t < gs.turns && !here.includes(gs.order[gs.t % gs.order.length])) gs.t += 1;
      if (gs.t >= gs.turns) { gs.phase = 'fine'; const vals = [...new Set(gs.ids.map((id) => gs.score[id]))].sort((x, y) => y - x); gs.podio = vals.map((v) => gs.ids.filter((id) => gs.score[id] === v)); }
      else newTurn(gs, now);
    }
    if (a.type === 'skip' && gs.phase === 'disegno' && a.r === gs.r) endTurn(gs, now);
    if (a.type === 'again' && gs.phase === 'fine') {
      const fresh = this.setup(perRivincita(gs, ctx, this.min), gs.s);
      Object.keys(gs).forEach((k) => delete gs[k]);
      Object.assign(gs, fresh);
    }
  },

  tick(gs, now) {
    if (gs.phase === 'scelta' && now >= gs.chooseUntil) { startDrawing(gs, Math.floor(Math.random() * 3), now); return true; }
    if (gs.phase === 'disegno') {
      if (now >= gs.endsAt) { endTurn(gs, now); return true; }
      // le lettere-aiuto cambiano a metà e a tre quarti: aggiorna le viste in quei momenti
      const frac = (now - gs.startAt) / gs.T;
      const step = frac > 0.75 ? 2 : frac > 0.5 ? 1 : 0;
      if (step !== gs.hintStep) { gs.hintStep = step; return true; }
    }
    return false;
  },

  stuck(gs) { return gs.phase === 'scelta' || gs.phase === 'disegno' ? gs.drawer : null; },
  skipTurn(gs) { if (gs.phase === 'disegno' || gs.phase === 'scelta') { if (!gs.word) gs.word = gs.choices[0]; endTurn(gs, Date.now()); } },

  view(gs, pid, ctx) {
    if (!gs.ids.includes(pid)) return null;
    const P = (ctx && ctx.P) || {};
    const now = Date.now();
    const drawer = pid === gs.drawer;
    const v = {
      phase: gs.phase, r: gs.r, drawer: gs.drawer, isDrawer: drawer, myTurn: drawer && gs.phase === 'scelta',
      turn: gs.t + 1, turns: gs.turns, score: gs.score[pid],
      guessed: Object.keys(gs.guessed), iGuessed: !!gs.guessed[pid], myPts: gs.guessed[pid] ? gs.guessed[pid].pts : 0,
      fx: gs.guessed[pid] ? { k: 't' + gs.t, kind: 'ok', msg: 'Indovinato!' } : null,
      feed: gs.feed.slice(-6).map((f) => ({ n: P[f.pid] ? P[f.pid].name : '', ok: !!f.ok, text: f.ok ? '' : f.text })), close: gs.close[pid] || null,
    };
    if (gs.phase === 'scelta') { v.left = gs.chooseUntil - now; if (drawer) v.choices = gs.choices.slice(); }
    if (gs.phase === 'disegno') {
      v.left = gs.endsAt - now;
      v.word = drawer || gs.guessed[pid] ? gs.word : null;
      v.mask = mask(gs, now);
    }
    if (gs.phase === 'svela' || gs.phase === 'fine') { v.word = gs.word; v.drawPts = gs.drawPts; }
    if (gs.phase === 'fine') { v.place = gs.podio.findIndex((g) => g.includes(pid)) + 1; v.winners = gs.podio[0]; }
    return v;
  },

  board(gs, ctx) {
    const { P } = ctx;
    const D = P[gs.drawer];
    const now = Date.now();
    const table = h('ol', { class: 'pzboard sk-score' }, [...gs.ids].filter((id) => P[id]).sort((a, b) => gs.score[b] - gs.score[a]).map((id) =>
      h('li', { class: 'pzboard__row' + (gs.guessed && gs.guessed[id] ? ' is-done' : '') }, playerChip(P[id]), h('strong', { class: 'pzboard__pts' }, String(gs.score[id])))));
    if (gs.phase === 'fine') {
      const win = gs.podio[0].filter((id) => P[id]);
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, 'Fine partita'),
        h('h1', { class: 'display' }, win.length ? `${win.length > 1 ? 'Vincono' : 'Vince'} ${win.map((id) => P[id].name).join(' e ')}` : 'Fine'),
        table,
        h('div', { class: 'actions' }, button('Rivincita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
    }
    if (gs.phase === 'scelta') {
      return h('section', { class: 'stage' },
        h('p', { class: 'kicker' }, `Turno ${gs.t + 1} di ${gs.turns}`),
        h('h1', { class: 'display' }, D ? `${D.name} sceglie cosa disegnare` : 'Si sceglie la parola'),
        D ? token(D, { size: 'xl' }) : null,
        countdown(gs.chooseUntil - now, 'countdown--botta'),
        table);
    }
    const sv = gs.phase === 'svela';
    return h('section', { class: 'stage stage--sk' },
      h('div', { class: 'sk-head' },
        D ? h('span', { class: 'botta__role botta__role--t' }, token(D, { size: 'sm' }), `Disegna ${D.name}`) : null,
        sv ? h('strong', { class: 'sk-word' }, gs.word) : h('strong', { class: 'sk-mask', 'aria-label': `Parola di ${gs.word.length} caratteri` }, spaced(mask(gs, now))),
        sv ? null : countdown(gs.endsAt - now, 'countdown--quiz')),
      h('div', { class: 'sk-main' },
        h('div', { class: 'sk-paper' }, liveCanvas('sk-canvas--board')),
        h('div', { class: 'sk-side' },
          h('ol', { class: 'sk-feed', 'aria-live': 'polite' }, gs.feed.slice(-10).filter((f) => P[f.pid]).map((f) => h('li', { class: 'sk-feed__i' + (f.ok ? ' is-ok' : '') },
            token(P[f.pid], { size: 'sm' }), f.ok ? h('strong', null, 'ha indovinato!') : h('span', null, f.text)))),
          h('div', { class: 'actions' },
            sv ? button(gs.t + 1 >= gs.turns ? 'Classifica finale' : 'Prossimo turno', () => ctx.act({ type: 'next', r: gs.r }), { kind: 'primary' })
              : button('Salta questo disegno', () => ctx.act({ type: 'skip', r: gs.r }), { kind: 'ghost' })))));
  },

  phone(v, send, ctx) {
    const { P } = ctx;
    if (v.phase === 'fine') {
      const win = (v.winners || []).includes(ctx.me);
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('h1', { class: 'display' }, win ? 'Hai vinto!' : `Sei ${v.place}°`),
        h('p', { class: 'lead' }, `${v.score} punti`));
    }
    if (v.phase === 'scelta') {
      if (v.isDrawer) {
        return h('div', { class: 'phone-stage' },
          h('p', { class: 'kicker' }, 'Tocca a te disegnare: scegli la parola'),
          countdown(v.left, 'countdown--quizphone'),
          h('div', { class: 'pf-hand' }, v.choices.map((w, i) => h('button', { type: 'button', class: 'pf-a pf-a--btn sk-choice', onClick: () => send({ type: 'choose', i, r: v.r }) },
            h('span', null, w), h('small', null, ['facile', 'media', 'difficile'][i])))),
          h('p', { class: 'hint' }, 'Niente lettere né numeri nel disegno.'));
      }
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('p', { class: 'kicker' }, `Turno ${v.turn} di ${v.turns}`),
        h('h1', { class: 'display' }, `${P[v.drawer] ? P[v.drawer].name : ''} sceglie la parola`),
        h('div', { class: 'wait' }, h('p', { class: 'hint' }, `Hai ${v.score} punti.`)));
    }
    if (v.phase === 'svela') {
      return h('div', { class: 'phone-stage phone-stage--center' },
        h('p', { class: 'kicker' }, 'Era'),
        h('h1', { class: 'display' }, v.word),
        h('div', { class: 'sk-paper sk-paper--phone' }, liveCanvas()),
        h('p', { class: 'lead' }, v.isDrawer ? `+${v.drawPts} punti per il disegno` : v.iGuessed ? `+${v.myPts} punti` : 'Questa ti è sfuggita'),
        h('p', { class: 'hint' }, `Totale: ${v.score} punti`));
    }
    // disegno
    if (v.isDrawer) {
      const p = pad && pad.r === v.r ? pad : makePad(send, v.r);
      return h('div', { class: 'phone-stage phone-stage--draw' },
        h('div', { class: 'sk-drawhead' }, h('span', { class: 'phone-title sk-what' }, 'Disegna: ', h('strong', null, v.word)), countdown(v.left, 'countdown--quizphone')),
        h('div', { class: 'sk-paper sk-paper--pad' }, p.cv),
        p.tools,
        h('p', { class: 'hint sk-count', role: 'status' }, `${v.guessed.length} ${v.guessed.length === 1 ? "ha" : "hanno"} indovinato`),
        button('Passo, troppo difficile', () => send({ type: 'skip', r: v.r }), { kind: 'ghost' }));
    }
    // niente correttore automatico: su iPhone trasformerebbe "falo" in "fallo"
    const input = h('input', { class: 'field sk-input', maxlength: '40', placeholder: 'Che cos\'è?', 'aria-label': 'La tua risposta', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', 'data-keep': 'sk-' + v.r });
    const submit = (e) => {
      e.preventDefault();
      const t = input.value.trim();
      if (t) { send({ type: 'guess', text: t, r: v.r }); input.value = ''; }
      input.focus({ preventScroll: true }); // la tastiera resta aperta per il tentativo dopo
    };
    // il campo sta sopra il foglio: con la tastiera aperta si vedono tutti e due
    return h('div', { class: 'phone-stage phone-stage--guess' },
      h('div', { class: 'sk-drawhead' }, h('strong', { class: 'sk-mask sk-mask--phone' }, v.iGuessed ? v.word : spaced(v.mask)), countdown(v.left, 'countdown--quizphone')),
      v.iGuessed
        ? h('p', { class: 'qgain', role: 'status' }, `Indovinato! +${v.myPts}`)
        : h('form', { class: 'sk-form', onSubmit: submit, 'aria-label': 'Indovina il disegno' }, input, h('button', { class: 'btn btn--primary', type: 'submit', onPointerdown: (e) => e.preventDefault() }, 'Prova')),
      v.close && !v.iGuessed ? closeNote(v.close) : null,
      h('div', { class: 'sk-paper sk-paper--phone sk-paper--guess' }, liveCanvas(), fitLater()),
      v.iGuessed || v.feed.some((f) => f.n === (ctx.P[ctx.me] || {}).name) ? null : h('p', { class: 'hint sk-help' }, 'Scrivi cosa pensi che sia e premi Prova. Puoi provare quante volte vuoi.'),
      feedList(v.feed));
  },

  // Mentre si disegna o si indovina il telefono non va ridisegnato da capo: si perderebbero il foglio e la tastiera.
  patchPhone(root, v, old) {
    if (v.phase !== 'disegno' || old.phase !== 'disegno' || v.r !== old.r || v.isDrawer !== old.isDrawer) return false;
    if (v.isDrawer) {
      const c = root.querySelector('.sk-count');
      if (c) c.textContent = `${v.guessed.length} ${v.guessed.length === 1 ? "ha" : "hanno"} indovinato`;
      return true;
    }
    if (v.iGuessed !== old.iGuessed) return false;
    // il "ci sei quasi" si cambia sul posto: ridisegnare la pagina chiuderebbe la tastiera dell'iPhone
    if (v.close !== old.close) {
      const was = root.querySelector('.sk-close');
      const now = v.close ? closeNote(v.close) : null;
      if (was && now) was.replaceWith(now);
      else if (was) was.remove();
      else if (now) { const form = root.querySelector('.sk-form'); if (!form) return false; form.after(now); }
    }
    const m = root.querySelector('.sk-mask');
    if (m) m.textContent = spaced(v.mask);
    const f = root.querySelector('.sk-feed--phone');
    if (f && JSON.stringify(v.feed) !== JSON.stringify(old.feed)) f.replaceWith(feedList(v.feed));
    return true;
  },
};
