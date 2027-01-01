import { play, buzz, reduced } from './sfx.js';
// Piccoli attrezzi per l'interfaccia, senza framework.

import { figli } from './morfo.js';

// Le funzioni dei tasti si tengono in el._ev, così js/morfo.js può cambiarle senza rifare il tasto.
function ascolta(el, tipo, fn) {
  if (!el._ev) {
    el._ev = {};
    el._attivi = new Set();
    el._ascolta = (nuove) => {
      el._ev = nuove;
      el._rifatto = true;
      for (const t of Object.keys(nuove)) {
        if (el._attivi.has(t)) continue;
        el._attivi.add(t);
        el.addEventListener(t, (e) => {
          const f = el._ev[t];
          if (!f) return undefined;
          if (t === 'click') {
            // Doppio tocco: se nel frattempo il tavolo ha cambiato il compito del tasto, il secondo colpo non vale.
            const ora = Date.now();
            if (el._rifatto && ora - el._clic < 260) { e.preventDefault(); return undefined; }
            el._clic = ora;
            el._rifatto = false;
          }
          return f.call(el, e);
        });
      }
    };
    el._passa = (altro) => { for (const [t, f] of Object.entries(el._ev)) ascolta(altro, t, f); };
  }
  el._ascolta({ ...el._ev, [tipo]: fn });
}

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else el.style[sk] = sv;
        }
      }
      else if (k.startsWith('on') && typeof v === 'function') ascolta(el, k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Colori dei gettoni: saturi, distinguibili tra loro, testo leggibile sopra.
export const TOKEN_COLORS = [
  // Ogni coppia ha contrasto almeno 4.5:1 tra fondo e iniziali (WCAG AA).
  { bg: '#FF5A36', fg: '#140F2E' },
  { bg: '#1F5FFF', fg: '#FFFFFF' },
  { bg: '#FFC21A', fg: '#140F2E' },
  { bg: '#0FA37F', fg: '#140F2E' },
  { bg: '#8B3FD9', fg: '#FFFFFF' },
  { bg: '#FF7AB8', fg: '#140F2E' },
  { bg: '#00B8D9', fg: '#140F2E' },
  { bg: '#8A5A2B', fg: '#FFFFFF' },
  { bg: '#9BE15D', fg: '#140F2E' },
  { bg: '#E8E4F8', fg: '#140F2E' },
  { bg: '#FF9F1C', fg: '#140F2E' },
  { bg: '#5B6878', fg: '#FFFFFF' },
  // dal tredicesimo al ventesimo: scelti per non confondersi con i primi dodici
  { bg: '#C2185B', fg: '#FFFFFF' },
  { bg: '#2E7D32', fg: '#FFFFFF' },
  { bg: '#F4D9A0', fg: '#140F2E' },
  { bg: '#0B3D91', fg: '#FFFFFF' },
  { bg: '#B8C1FF', fg: '#140F2E' },
  { bg: '#7FDBCA', fg: '#140F2E' },
  { bg: '#B71C1C', fg: '#FFFFFF' },
  { bg: '#556B2F', fg: '#FFFFFF' },
];

// Faccine da scegliere al posto delle iniziali. Elenco fisso: il tavolo accetta solo un numero di questa lista.
export const AVATAR = ['🦊', '🐙', '🦄', '🐸', '🐼', '🦁', '🐧', '🐢', '🌶️', '🍕', '🍋', '🎸', '🚀', '👑', '🎩', '🌵', '🐝', '🍩', '🐳', '🦉', '🍉', '🎈'];
export const validAv = (x) => (Number.isInteger(x) && x >= 0 && x < AVATAR.length ? x : null);

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  const s = parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2);
  return s.toUpperCase();
}

// Gettone tondo, come quelli fustellati delle scatole di gioco.
export function token(p, opts = {}) {
  const col = TOKEN_COLORS[(p && p.color) % TOKEN_COLORS.length] || TOKEN_COLORS[0];
  const el = h('span', {
    class: 'token' + (opts.size ? ' token--' + opts.size : '') + (p && p.connected === false ? ' is-away' : '') + (opts.mark ? ' has-mark' : ''),
    style: { '--tk': col.bg, '--tk-ink': col.fg },
    title: p ? p.name : '',
  }, h('span', { class: 'token__face' + (p && validAv(p.av) !== null ? ' token__face--av' : '') }, p && validAv(p.av) !== null ? AVATAR[p.av] : initials(p && p.name)));
  if (opts.mark) el.append(h('span', { class: 'token__mark', 'aria-hidden': 'true' }, opts.mark));
  return el;
}

export function playerChip(p, opts = {}) {
  return h('span', { class: 'chip' + (opts.class ? ' ' + opts.class : '') },
    token(p, { size: 'sm', mark: opts.mark }),
    h('span', { class: 'chip__name' }, p ? p.name : '?'),
    opts.after ? h('span', { class: 'chip__after' }, opts.after) : null,
  );
}

// Ridisegna un contenitore conservando quello che l'utente sta scrivendo.
// morbido: cambia solo le differenze (il tavolo); altrimenti rifà tutto (i telefoni).
export function renderInto(el, build, morbido = false) {
  const kept = {};
  let focusKey = null;
  let selStart = null;
  el.querySelectorAll('[data-keep]').forEach((inp) => {
    kept[inp.dataset.keep] = inp.value;
    if (document.activeElement === inp) {
      focusKey = inp.dataset.keep;
      try { selStart = inp.selectionStart; } catch (e) { /* */ }
    }
  });
  const scroll = el.scrollTop;
  if (morbido === true && el.firstChild) {
    const scena = document.createElement('div');
    const node = build();
    if (node) scena.append(node);
    figli(el, scena);
  } else {
    const node = typeof morbido === 'function' ? morbido(el, build()) : (el.replaceChildren(), build());
    if (node) el.append(node);
  }
  el.querySelectorAll('[data-keep]').forEach((inp) => {
    const k = inp.dataset.keep;
    if (k in kept && !inp.dataset.fresh) inp.value = kept[k];
    if (k === focusKey) {
      inp.focus({ preventScroll: true });
      try { if (selStart !== null) inp.setSelectionRange(selStart, selStart); } catch (e) { /* */ }
    }
  });
  el.scrollTop = scroll;
}

// La carta segreta: si vede solo tenendo premuto.
export function holdCard({ label = 'Tieni premuto per vedere', front, back, tone }) {
  const card = h('button', { class: 'hold' + (tone ? ' hold--' + tone : ''), type: 'button', 'aria-label': label + '. Copri lo schermo agli altri.' },
    h('span', { class: 'hold__cover' },
      h('span', { class: 'hold__pattern', 'aria-hidden': 'true' }),
      h('span', { class: 'hold__label' }, front || label),
    ),
    h('span', { class: 'hold__secret' }, back),
  );
  const on = (e) => { e.preventDefault(); card.classList.add('is-open'); if (navigator.vibrate) navigator.vibrate(12); };
  const off = () => card.classList.remove('is-open');
  card.addEventListener('pointerdown', on);
  card.addEventListener('pointerup', off);
  card.addEventListener('pointerleave', off);
  card.addEventListener('pointercancel', off);
  card.addEventListener('contextmenu', (e) => e.preventDefault());
  card.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') on(e); });
  card.addEventListener('keyup', off);
  // Con VoiceOver/TalkBack il doppio tocco arriva come click senza pressione: la carta resta aperta 5 secondi.
  let t = null;
  card.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    card.classList.add('is-open');
    clearTimeout(t);
    t = setTimeout(off, 5000);
  });
  return card;
}

export function button(label, onClick, opts = {}) {
  return h('button', {
    type: 'button',
    class: 'btn' + (opts.kind ? ' btn--' + opts.kind : '') + (opts.class ? ' ' + opts.class : ''),
    disabled: opts.disabled || null,
    onClick,
  }, label);
}

// Tasto da tenere premuto: per le mosse che non si possono annullare (un'accusa, un "Bugiardo!").
// Un anello si riempie in 0,6 secondi; se lasci prima non succede niente. Funziona anche da tastiera.
export function holdButton(label, onDone, opts = {}) {
  const ms = opts.ms || 600;
  const b = h('button', { type: 'button', class: 'btn btn--hold' + (opts.kind ? ' btn--' + opts.kind : '') + (opts.class ? ' ' + opts.class : ''), style: { '--hold': ms + 'ms' } },
    h('span', { class: 'btn--hold__fill', 'aria-hidden': 'true' }), h('span', { class: 'btn--hold__label' }, label), h('span', { class: 'btn--hold__hint' }, 'tieni premuto'));
  let t = null;
  const start = (e) => {
    if (t) return;
    if (e && e.type === 'pointerdown') { try { b.setPointerCapture(e.pointerId); } catch { /* niente */ } }
    b.classList.add('is-holding');
    t = setTimeout(() => { t = null; b.classList.remove('is-holding'); b.classList.add('is-done'); onDone(); }, ms);
  };
  const stop = () => { if (!t) return; clearTimeout(t); t = null; b.classList.remove('is-holding'); };
  b.addEventListener('pointerdown', start);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, stop));
  b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(); } });
  b.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') stop(); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return b;
}

// Animazioni da fare una volta sola: il tavolo si ridisegna spesso, la rivelazione no.
const onceSeen = new Set();
export function once(el, key, cls) {
  if (key && !onceSeen.has(key)) { onceSeen.add(key); el.classList.add(cls); if (cls === 'vbars--reveal') play('drum'); }
  return el;
}

// Barre dei voti, rivelate dal meno votato al più votato, una alla volta.
// rows: [[id, voti]] in ordine dal più votato; total: quanti votavano; key: chiave unica della rivelazione.
export function voteBars(rows, players, { total, key, voters } = {}) {
  const max = rows.length ? Math.max(...rows.map((r) => r[1])) : 0;
  const n = rows.length;
  const list = h('ol', { class: 'vbars' }, rows.map(([id, v], i) => h('li', { class: 'vbar' + (v === max ? ' is-top' : ''), style: { '--i': String(n - 1 - i) } },
    playerChip(players[id]),
    h('span', { class: 'vbar__track', 'aria-hidden': 'true' }, h('span', { class: 'vbar__fill', style: { width: ((v / Math.max(1, total || max)) * 100).toFixed(0) + '%' } })),
    h('strong', { class: 'vbar__n' }, `${v} vot${v === 1 ? 'o' : 'i'}`),
    voters && voters[id] ? h('span', { class: 'vbar__voters' }, voters[id].map((x) => token(players[x], { size: 'sm' }))) : null)));
  return once(list, key, 'vbars--reveal');
}

// Lista di voto: tocchi un gettone per votare.
export function voteList(options, myVote, onVote, players) {
  return h('div', { class: 'votes' }, options.map((id) => {
    const p = players[id];
    return h('button', {
      type: 'button',
      class: 'vote' + (myVote === id ? ' is-picked' : ''),
      onClick: () => onVote(id),
      'aria-pressed': myVote === id ? 'true' : 'false',
    }, token(p), h('span', { class: 'vote__name' }, p ? p.name : '?'));
  }));
}

// Chi gioca la rivincita: chi è al tavolo adesso, compreso chi è arrivato a partita iniziata e senza chi è uscito.
// Se nel frattempo si è rimasti in troppo pochi, restano i giocatori di prima.
export function perRivincita(gs, ctx, min) {
  const qui = ctx && ctx.activeIds ? ctx.activeIds() : gs.ids;
  return qui.length >= min ? qui : gs.ids;
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\b(il|lo|la|i|gli|le|un|uno|una|l|del|della|dei|degli|delle|di)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

let toastTimer = null;
export function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2600);
}

// Conteggio voti condiviso da più giochi.
export function tally(votes) {
  const count = {};
  for (const v of Object.values(votes)) if (v) count[v] = (count[v] || 0) + 1;
  const max = Math.max(0, ...Object.values(count));
  const top = Object.keys(count).filter((k) => count[k] === max);
  return { count, max, top };
}

// "Nevica, nevica!": fiocchi sullo schermo a fine partita.
// Festa di fine gioco: neve per Natale e la sala classica, coriandoli per le feste.
const CONFETTI = {
  capodanno: ['#FFD166', '#F5E6B8', '#FFFFFF', '#E9B949', '#C9D1E8'],
  festa: ['#D9F99D', '#FF8FAB', '#FFD23F', '#7DD3FC', '#FFFFFF', '#C084FC'],
};
export function snow(ms = 4200) {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const old = document.querySelector('.snow');
  if (old) old.remove();
  const palette = CONFETTI[document.documentElement.dataset.mood];
  if (document.documentElement.classList.contains('lite') || window.innerWidth >= 1000) { festaGrande(palette); return; }
  const layer = h('div', { class: 'snow' + (palette ? ' snow--confetti' : ''), 'aria-hidden': 'true' });
  for (let i = 0; i < 70; i++) {
    const s = 4 + Math.random() * 9;
    if (palette) {
      layer.append(h('span', { class: 'flake flake--paper', style: {
        '--x': (Math.random() * 100).toFixed(1) + 'vw',
        '--s': (6 + Math.random() * 7).toFixed(1) + 'px',
        '--t': (2.6 + Math.random() * 3).toFixed(2) + 's',
        '--d': (-Math.random() * 4).toFixed(2) + 's',
        '--dx': ((Math.random() - 0.5) * 140).toFixed(0) + 'px',
        '--r': (Math.random() * 720 - 360).toFixed(0) + 'deg',
        '--c': palette[i % palette.length],
        '--o': '1',
      } }));
      continue;
    }
    layer.append(h('span', { class: 'flake', style: {
      '--x': (Math.random() * 100).toFixed(1) + 'vw',
      '--s': s.toFixed(1) + 'px',
      '--t': (3 + Math.random() * 3.5).toFixed(2) + 's',
      '--d': (-Math.random() * 4).toFixed(2) + 's',
      '--dx': ((Math.random() - 0.5) * 80).toFixed(0) + 'px',
      '--o': (0.55 + Math.random() * 0.45).toFixed(2),
    } }));
  }
  document.body.append(layer);
  setTimeout(() => layer.classList.add('is-out'), ms);
  setTimeout(() => layer.remove(), ms + 900);
}

// La festa sullo schermo grande. Un solo disegno su tela al posto di decine di elementi animati: le TV lo reggono,
// e la modalità leggera (che spegne le animazioni dello stile) non lo tocca. I pezzi sono in proporzione
// allo schermo, così si vedono dal divano, e la festa dura di più che sul telefono.
function festaGrande(palette) {
  const W = Math.min(1280, window.innerWidth);
  const H = Math.round(W * window.innerHeight / window.innerWidth);
  const tela = h('canvas', { class: 'snow snow--tela', width: W, height: H, 'aria-hidden': 'true' });
  const c = tela.getContext && tela.getContext('2d');
  if (!c) return;
  document.body.append(tela);
  const u = H / 100; // un centesimo dell'altezza
  const caso = (a, b) => a + Math.random() * (b - a);
  const colori = palette || ['#FFFFFF'];
  const pezzi = Array.from({ length: palette ? 90 : 70 }, (_, i) => ({
    x: Math.random() * W, y: caso(-H * 1.1, -u * 3), v: caso(26, 46) * u, s: palette ? caso(1.5, 2.7) * u : caso(.6, 1.5) * u,
    g: Math.random() * 7, vg: caso(-4, 4), f: Math.random() * 7, vf: caso(3, 8), o: Math.random() * 7, amp: caso(1, 4) * u, tondo: !palette || i % 4 === 0, k: colori[i % colori.length],
  }));
  const DURA = 7000;
  let prima = 0; let inizio = 0;
  const passo = (t) => {
    if (!tela.isConnected) return;
    if (!inizio) { inizio = t; prima = t; }
    const dt = Math.min(.1, (t - prima) / 1000); prima = t;
    const eta = t - inizio;
    if (eta > DURA) { tela.remove(); return; }
    c.clearRect(0, 0, W, H);
    c.globalAlpha = Math.min(1, (DURA - eta) / 900);
    for (const p of pezzi) {
      p.y += p.v * dt; p.g += p.vg * dt; p.f += p.vf * dt;
      if (p.y > H + p.s * 2) { p.y = -p.s * 2; p.x = Math.random() * W; }
      if (p.y < -p.s * 2) continue;
      c.setTransform(1, 0, 0, 1, p.x + Math.sin(p.o + eta / 700) * p.amp, p.y);
      c.fillStyle = p.k;
      if (p.tondo) { if (palette) c.scale(1, Math.cos(p.f)); c.beginPath(); c.arc(0, 0, p.s * (palette ? .6 : 1), 0, 6.3); c.fill(); continue; }
      c.rotate(p.g); c.scale(1, Math.cos(p.f)); // il foglietto si gira mentre cade
      c.fillRect(-p.s / 2, -p.s * .8, p.s, p.s * 1.6);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// Conto alla rovescia: l'app aggiorna tutti gli elementi .countdown ogni quarto di secondo.
export function countdown(leftMs, cls = '') {
  const el = h('span', { class: 'countdown ' + cls, role: 'timer', 'aria-live': 'off' });
  el.dataset.deadline = String(Date.now() + Math.max(0, leftMs));
  el.textContent = fmtLeft(leftMs);
  return el;
}
export function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
}
export function tickCountdowns() {
  const now = Date.now();
  document.querySelectorAll('.countdown[data-deadline]').forEach((el) => {
    const left = Number(el.dataset.deadline) - now;
    const txt = fmtLeft(left);
    if (el.textContent !== txt) el.textContent = txt;
    el.classList.toggle('is-low', left < 10500);
  });
}

// Divide i giocatori in due squadre a caso, equilibrate.
export function splitTeams(ids) {
  const mixed = shuffle(ids);
  const half = Math.ceil(mixed.length / 2);
  return { A: mixed.slice(0, half), B: mixed.slice(half) };
}
export const TEAM_NAMES = { A: 'Squadra Sole', B: 'Squadra Luna' };

// Messaggio grande al centro dello schermo ("Colpito!", "Centro per Betty!"):
// sta sopra a tutto, non sposta niente, sparisce da solo e lo legge anche il lettore di schermo.
let flashLayer = null;
let flashTimer = null;
let flashAt = 0;
export const lastFlashAt = () => flashAt;
export function flash(msg, opts = {}) {
  if (!msg) return;
  flashAt = Date.now();
  // Le rivelazioni (chi è l'impostore, chi esce) arrivano dopo un rullo di tamburi.
  if ((opts.tone === 'impostore') && !opts.now) {
    play('drum');
    buzz([20, 60, 20, 60, 20]);
    setTimeout(() => flash(msg, { ...opts, now: true, quiet: true }), 1100);
    return;
  }
  if (!flashLayer) {
    flashLayer = h('div', { class: 'flash', 'aria-live': 'polite', 'aria-atomic': 'true' });
    document.body.append(flashLayer);
  }
  clearTimeout(flashTimer);
  const tone = opts.tone || 'info';
  if (!opts.quiet) play({ big: 'win', bad: 'bad', hit: 'boom', calm: 'coin' }[tone] || (tone.startsWith('timbro') ? tone : 'snap'), tone.startsWith('timbro') && !reduced() ? 0.16 : 0); // il colpo suona quando il timbro tocca
  else play('win');
  if (!opts.quiet) buzz({ big: [30, 40, 30], bad: [80, 50, 200], hit: [120, 60, 120], impostore: [60, 40, 60] }[tone] || 20);
  flashLayer.replaceChildren(h('div', { class: 'flash__box is-' + (opts.tone || 'info') + (opts.side ? ' flash__box--side' : '') + (tone.startsWith('timbro') ? ' timbro' : '') },
    h('strong', null, msg.text), msg.sub ? h('span', null, msg.sub) : null));
  flashLayer.classList.remove('is-on');
  void flashLayer.offsetWidth; // riparte l'animazione anche se il messaggio arriva subito dopo un altro
  flashLayer.classList.add('is-on');
  flashTimer = setTimeout(() => flashLayer.classList.remove('is-on'), opts.ms || 2200);
}

// Risposta tolta: il timbro non deve restare a dire una cosa che non vale più.
export function viaTimbro() {
  if (flashLayer && flashLayer.querySelector('.timbro')) flashLayer.classList.remove('is-on');
}

// Giusto o sbagliato, detto con il corpo e non solo a parole.
// Sbagliato: il telefono dà uno scossone, i bordi si accendono di rosso, vibra due volte.
// Giusto: cade un timbro tondo con la spunta, i bordi si accendono di verde, vibra leggero.
// Non copre niente (non si tocca), dura meno di un secondo e non ripete lo stesso segnale
// se arriva due volte di fila (l'errore che torna dal tavolo e quello del gioco).
const fxLast = { ok: 0, ko: 0 };
let fxLive = null;
export function feedback(kind, opts = {}) {
  if (typeof document === 'undefined' || (kind !== 'ok' && kind !== 'ko')) return;
  const now = Date.now();
  if (now - fxLast[kind] < 800) return;
  fxLast[kind] = now;
  const ok = kind === 'ok';
  buzz(ok ? [16, 50, 16] : [45, 40, 45]);
  play(ok ? 'yes' : 'no');
  // lo scossone va al contenitore che resta (il contenuto dentro si ridisegna a ogni mossa)
  document.querySelectorAll('.pwrap').forEach((w) => {
    const box = w.parentElement;
    if (!box) return;
    box.classList.remove('fx-shake', 'fx-pop');
    void box.offsetWidth;
    box.classList.add(ok ? 'fx-pop' : 'fx-shake');
    setTimeout(() => box.classList.remove('fx-shake', 'fx-pop'), 600);
  });
  const layer = h('div', { class: 'fx fx--' + kind, 'aria-hidden': 'true' },
    ok ? h('span', { class: 'fx__stamp', html: '<svg viewBox="0 0 48 48" width="56%" height="56%"><path d="M12 25.5l8 8L36.5 15" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>' }) : null);
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1100);
  // il lettore di schermo sente il giusto (lo sbagliato ha già il suo messaggio scritto)
  if (ok) {
    if (!fxLive) { fxLive = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }); document.body.append(fxLive); }
    fxLive.textContent = '';
    setTimeout(() => { fxLive.textContent = opts.msg || 'Giusto!'; }, 60);
  }
}

// Schermata di attesa sul telefono: chi sta giocando, in grande, al centro dello schermo.
export function waitFor(p, title, sub, extra) {
  return h('div', { class: 'wait' },
    p ? token(p, { size: 'xl' }) : null,
    h('p', { class: 'wait__title' }, title),
    sub ? h('p', { class: 'wait__sub' }, sub) : null,
    extra || null);
}
