import { AVATAR, validAv, h, button, token, playerChip, renderInto, toast, snow, tickCountdowns, TOKEN_COLORS, flash, viaTimbro, feedback, lastFlashAt,
} from './ui.js';
import { createHostNet, createClientNet, netReady, cleanKey, sweepRooms } from './net.js';
import qrcode from '../vendor/qrcode.mjs';
import { icona } from './icone.js';
import { snapshot, rebuild, MAX as MAX_TAVOLO } from './tavolino.js';
import { scarto, applica, firma } from './scarto.js';
import { figli } from './morfo.js';
import { controllaVersione, versioneBox } from './aggiorna.js';
import { adattaTavolo, avvisoScorri, salaGrande } from './adatta.js';
import { padTavolo, padTelefono } from './pad.js';
import { setRole, soundOn, setSound, buzzOn, setBuzz, play, buzz } from './sfx.js';
import impostore from './games/impostore.js';
import doppia from './games/doppia.js';
import bugiardi from './games/bugiardi.js';
import onda from './games/onda.js';
import vietato from './games/vietato.js';
import chidinoi from './games/chidinoi.js';
import obbligo from './games/obbligo.js';
import dueverita from './games/dueverita.js';
import escape from './games/escape.js';
import sincronia from './games/sincronia.js';
import maledizione from './games/maledizione.js';
import codice from './games/codice.js';
import navale from './games/navale.js';
import tombola from './games/tombola.js';
import cinque from './games/cinque.js';
import mimo from './games/mimo.js';
import storie from './games/storie.js';
import patata from './games/patata.js';
import ncc from './games/ncc.js';
import spicchi from './games/spicchi.js';
import botta from './games/botta.js';
import perfido from './games/perfido.js';
import asso from './games/asso.js';
import settemezzo from './games/settemezzo.js';
import briscola from './games/briscola.js';
import conquista from './games/conquista.js';
import lupi from './games/lupi.js';
import scarabocchi from './games/scarabocchi.js';
import mercante from './games/mercante.js';
import { setInkSource, getInk, inkBuffer, inkChanged, paint } from './ink.js';

const GAMES = [tombola, mercante, scarabocchi, spicchi, botta, perfido, cinque, settemezzo, asso, briscola, escape, storie, ncc, lupi, impostore, mimo, patata, doppia, bugiardi, onda, vietato, chidinoi, obbligo, dueverita, sincronia, maledizione, conquista, codice, navale];
const G = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const GROUPS = [['Anche in due', GAMES.filter((g) => g.duo)], ['In tanti', GAMES.filter((g) => !g.duo)]];
// filtro della sala: "in due" sono i giochi che funzionano in due; "in gruppo" quelli che rendono in tanti
const FILTRI = [['tutti', 'Tutti'], ['due', 'In due'], ['gruppo', 'In gruppo']];
const FILTRO = { tutti: () => true, due: (g) => !!g.duo, gruppo: (g) => !g.coppia && g.max >= 6 };
const MAX_PLAYERS = 20;
// Fasi di fine gioco: lì nevica.
// (per l'escape room nevica solo se si esce, non quando scade il tempo)
const FINALE = { impostore: 'fine', doppia: 'fine', bugiardi: 'classifica', onda: (x) => (x.modo === 'insieme' ? x.phase === 'fine' : x.phase === 'vittoria'), vietato: 'vittoria', dueverita: 'classifica', escape: (x) => x.phase === 'fine' && x.result !== 'perso', tombola: 'fine', cinque: 'fine', storie: 'fine', mimo: 'vittoria', patata: 'fine', ncc: 'fine', asso: 'fine', settemezzo: 'fine', briscola: 'fine', lupi: 'fine', spicchi: 'fine', botta: 'fine', perfido: 'fine', scarabocchi: 'fine', mercante: 'fine', maledizione: 'fine', conquista: 'fine' };
const isFinale = (gameId, st) => {
  const f = gameId && FINALE[gameId];
  if (!f || !st) return false;
  return typeof f === 'function' ? f(st) : f === st.phase;
};
const HOST_PID = 'H';
// Carte vostre: scritte da chi tiene il tavolo, restano solo su questo dispositivo (mai nel database).
const CV_KEY = 'pazz-carte-vostre';
const CV_TIPI = { obbligo: [['verita', 'Verità'], ['obbligo', 'Obbligo']], chidinoi: [['domande', 'Chi di noi è più probabile che...']] };
function carteVostre() {
  try {
    const raw = JSON.parse(localStorage.getItem(CV_KEY) || '{}');
    const out = {};
    for (const gid of Object.keys(CV_TIPI)) {
      out[gid] = {};
      for (const [k] of CV_TIPI[gid]) out[gid][k] = Array.isArray(raw[gid] && raw[gid][k]) ? raw[gid][k].filter((x) => typeof x === 'string').map((x) => x.slice(0, 140)).slice(0, 150) : [];
    }
    return out;
  } catch { return { obbligo: { verita: [], obbligo: [] }, chidinoi: { domande: [] } }; }
}
function salvaCarte(cv) { try { localStorage.setItem(CV_KEY, JSON.stringify(cv)); } catch { /* niente */ } }

const AWAY_GRACE = 10 * 60 * 1000;
const REAZIONI = ['😂', '😱', '🔥', '👏', '🤔', '😏'];
let rawSend = null;
let apriPad = null; // solo sul telefono di chi gioca: il telefono come mouse della TV
let changeAv = null; // solo sul telefono di chi gioca // invio diretto al tavolo dal telefono, per chiedere di riprendere un posto

// Atmosfere: cambiano colori e decorazioni della sala, e la festa di fine gioco.
const MOODS = [
  { id: 'classica', name: 'Classica', hint: 'Il blu di sempre' },
  { id: 'natale', name: 'Natale', hint: 'Lucine e neve' },
  { id: 'capodanno', name: 'Capodanno', hint: 'Oro e mezzanotte' },
  { id: 'festa', name: 'Festa in casa', hint: 'Coriandoli' },
];
const MOOD_IDS = MOODS.map((m) => m.id);
const MOOD_GREET = {
  natale: 'Stasera si gioca sotto l\'albero.',
  capodanno: 'Si gioca fino a mezzanotte.',
  festa: 'La festa è qui.',
};
function seasonMood() {
  const d = new Date();
  const m = d.getMonth();
  const day = d.getDate();
  if ((m === 11 && day >= 27) || (m === 0 && day <= 2)) return 'capodanno';
  if ((m === 11 && day >= 1) || (m === 0 && day <= 6)) return 'natale';
  return 'classica';
}
function setMood(id) {
  document.documentElement.dataset.mood = MOOD_IDS.includes(id) ? id : 'classica';
}

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

// Modalità leggera: televisori, chiavette TV e dispositivi con poca memoria crollano sotto animazioni e ombre.
// Si attiva da sola su questi, oppure a mano con ?leggero=1 nell'indirizzo (resta ricordata).
(() => {
  const ua = navigator.userAgent || '';
  const tv = /SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|BRAVIA|AFT[A-Z]|Android TV|GoogleTV|CrKey|HbbTV|Roku|PhilipsTV|Silk/i.test(ua);
  const poca = navigator.deviceMemory && navigator.deviceMemory <= 2;
  if (tv) document.documentElement.classList.add('tv');
  let manuale = null;
  try {
    if (params.has('leggero')) localStorage.setItem('pazz-leggero', params.get('leggero') === '0' ? '0' : '1');
    manuale = localStorage.getItem('pazz-leggero');
  } catch { /* niente */ }
  if (manuale === '1' || (manuale !== '0' && (tv || poca))) document.documentElement.classList.add('lite');
})();

/* ---------- utilità ---------- */

const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* spazio pieno o privato */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } },
};
// prima di aprire una stanza vale l'ultima atmosfera scelta, o quella del periodo
setMood(MOOD_IDS.includes(store.get('sgx-mood')) ? store.get('sgx-mood') : seasonMood());

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
const cleanName = (n) => (typeof n === 'string' ? n : '').replace(/\s+/g, ' ').trim().slice(0, 14);
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function pageUrl(query) {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  const net = new URLSearchParams(location.search).get('net');
  if (net) u.searchParams.set('net', net);
  return u.toString();
}

function setTheme(id) {
  document.body.dataset.theme = id || 'lobby';
  // la barra del browser prende il colore del gioco (chiaro o scuro)
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) requestAnimationFrame(() => { meta.content = getComputedStyle(document.body).backgroundColor; });
}

// Annuncia ai lettori di schermo il titolo della schermata quando cambia.
let lastSaid = '';
function announce(root) {
  const live = document.getElementById('announce');
  const head = root.querySelector('h1, h2');
  const txt = head ? head.textContent.trim() : '';
  if (live && txt && txt !== lastSaid) { lastSaid = txt; live.textContent = txt; }
}

// Timer visibili: aggiornati ovunque ogni quarto di secondo.
setInterval(tickCountdowns, 250);

let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* non supportato */ }
}

/* ---------- avvio ---------- */

controllaVersione();
avvisoScorri();
window.addEventListener('resize', () => { if (params.has('host')) adattaTavolo(app); });
if (params.has('host')) startHost(cleanCode(params.get('host')));
else if (params.has('r')) startPlayer(cleanCode(params.get('r')));
else home();

/* ---------- chiave del gruppo ---------- */
// Serve solo al telefono madre per aprire le stanze. Si scrive una volta e resta
// su quel telefono: non finisce nel QR, nel link né sui telefoni dei giocatori.
function groupKey() {
  const fromUrl = cleanKey(params.get('k'));
  if (fromUrl) {
    store.set('sgx-key', fromUrl);
    // la si toglie subito dall'indirizzo, così non resta nella cronologia
    const u = new URL(location.href);
    u.searchParams.delete('k');
    history.replaceState(null, '', u.toString());
    return fromUrl;
  }
  return cleanKey(store.get('sgx-key', ''));
}

function notConfigured() {
  setTheme('lobby');
  renderInto(app, () => h('main', { class: 'home' }, h('div', { class: 'home__inner' },
    h('h1', { class: 'display' }, 'Rete da configurare'),
    h('p', { class: 'lead' }, 'Manca la configurazione di Firebase in js/config.js. I passaggi sono nel README del progetto.'))));
}

function keyForm({ title, text, error, onDone }) {
  // Campo nascosto con i pallini: se il telefono madre è una TV, gli altri vedono lo schermo.
  const input = h('input', { class: 'field field--secret', id: 'gkey', type: 'password', maxlength: '40', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: 'La vostra chiave', 'aria-describedby': 'gkey-help' });
  const eye = h('button', { type: 'button', class: 'eye', 'aria-label': 'Mostra la chiave', 'aria-pressed': 'false', 'aria-controls': 'gkey',
    html: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path class="eye__open" d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle class="eye__open" cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path class="eye__slash" d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' });
  eye.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(show));
    eye.setAttribute('aria-label', show ? 'Nascondi la chiave' : 'Mostra la chiave');
    eye.classList.toggle('is-on', show);
    input.focus();
  });
  const go = (e) => {
    e.preventDefault();
    const k = cleanKey(input.value);
    if (!k) { toast('Scrivi la chiave del gruppo.'); return; }
    store.set('sgx-key', k);
    onDone(k);
  };
  renderInto(app, () => h('main', { class: 'home' }, h('form', { class: 'home__inner home__inner--narrow', onSubmit: go },
    h('h1', { class: 'display' }, title),
    h('p', { class: 'lead', id: 'gkey-help' }, text),
    error ? h('p', { class: 'alert', role: 'alert' }, error) : null,
    h('label', { class: 'labeled', for: 'gkey' }, h('span', null, 'Chiave del gruppo')),
    h('div', { class: 'secret-field' }, input, eye),
    h('div', { class: 'actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Continua')))));
  setTimeout(() => input.focus(), 50);
}

/* ================= HOME ================= */

function home() {
  setTheme('lobby');
  const last = store.get('sgx-lasthost');
  const codeInput = h('input', { class: 'field field--code', maxlength: '6', placeholder: 'ABCDEF', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Codice della stanza' });
  codeInput.addEventListener('input', () => { codeInput.value = cleanCode(codeInput.value); });
  const join = (e) => {
    e.preventDefault();
    const c = cleanCode(codeInput.value);
    if (c.length !== 6) { toast('Il codice ha sei lettere.'); return; }
    location.href = pageUrl({ r: c });
  };
  const open = () => { location.href = pageUrl({ host: newCode() }); };

  renderInto(app, () => h('main', { class: 'home' },
    h('div', { class: 'home__inner' },
      h('h1', { class: 'logo', 'aria-label': 'Pazziatata' },
        [...'Pazziatata'].map((ch, i) => h('span', {
          class: 'logo__l' + (ch === 'z' ? ' logo__l--tk' : ''),
          'aria-hidden': 'true',
          style: { '--i': i, '--tk': ch === 'z' ? TOKEN_COLORS[i === 2 ? 0 : 2].bg : null, '--tk-ink': ch === 'z' ? TOKEN_COLORS[i === 2 ? 0 : 2].fg : null },
        }, ch))),
      h('p', { class: 'lead' }, 'Un telefono fa da tavolo. Gli altri entrano dal QR e ognuno gioca dal suo.'),
      h('div', { class: 'home__actions' },
        button('Apri una stanza', open, { kind: 'primary' }),
        last ? button(`Riprendi la stanza ${last}`, () => { location.href = pageUrl({ host: last }); }, { kind: 'ghost' }) : null,
      ),
      h('form', { class: 'home__join', onSubmit: join },
        h('label', { class: 'small-title', for: 'code' }, 'Hai già un codice?'),
        h('div', { class: 'inline' }, Object.assign(codeInput, { id: 'code' }), h('button', { class: 'btn btn--dark', type: 'submit' }, 'Entra')),
      ),
      versioneBox(),
    )));
}

/* ================= HOST: il telefono madre ================= */

function startHost(code) {
  if (code.length !== 6) { location.href = pageUrl({}); return; }
  if (!netReady()) { notConfigured(); return; }
  const gkey = groupKey();
  if (!gkey) {
    keyForm({
      title: 'Chiave del gruppo',
      text: 'Serve per aprire le stanze, così il gioco resta tra voi. Si scrive una volta sola e resta solo su questo telefono: chi entra con il QR non la vede e non la deve sapere.',
      onDone: () => location.reload(),
    });
    return;
  }
  const KEY = 'sgx-host-' + code;
  setRole('host');

  // stanze aperte in passato da questo telefono e mai chiuse: si cancellano dopo 12 ore
  const mine = store.get('sgx-myrooms', []).filter((r) => r && r.code);
  const resume = mine.some((r) => r.code === code);
  const stale = mine.filter((r) => r.code !== code && Date.now() - r.at > 12 * 3600 * 1000);
  sweepRooms(stale.map((r) => r.code));
  store.set('sgx-myrooms', [...mine.filter((r) => r.code !== code && !stale.includes(r)), { code, at: Date.now() }]);
  store.set('sgx-lasthost', code);
  // finché il tavolo è aperto la stanza resta "giovane": così aprendo un'altra stanza dopo 12 ore
  // questa non viene cancellata come vecchia mentre gli amici provano a entrare
  setInterval(() => {
    const rs = store.get('sgx-myrooms', []).filter((r) => r && r.code);
    store.set('sgx-myrooms', [...rs.filter((r) => r.code !== code), { code, at: Date.now() }]);
  }, 5 * 60 * 1000);

  let optsOpen = false; // il pannello delle opzioni resta come l'hai lasciato
  const S = store.get(KEY) || { code, players: [], gameId: null, gs: null, selected: 'impostore', settings: {} };
  // nei test sul computer (rete finta) la scelta della serata si salta, a meno di chiederla con &scegli=1
  if (!S.pubblico && params.get('net') === 'local' && !params.has('scegli')) S.pubblico = 'amici';
  if (!G[S.selected]) S.selected = 'tombola';
  if (S.gameId && !G[S.gameId]) { S.gameId = null; S.gs = null; }
  if (!MOOD_IDS.includes(S.mood)) S.mood = MOOD_IDS.includes(store.get('sgx-mood')) ? store.get('sgx-mood') : seasonMood();
  setMood(S.mood);
  let tab = 'invita';
  let filtro = 'tutti';
  // Sala su schermo grande: quello che si tocca una volta a serata sta in un pannello a parte.
  let prefs = false;
  const apriPrefs = (si) => {
    prefs = si; renderBoard();
    const b = app.querySelector(si ? '.prefs__x' : '.prefs-apri'); if (b) b.focus({ preventScroll: true });
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && prefs) apriPrefs(false); });
  let eraGrande = salaGrande();
  window.addEventListener('resize', () => { if (salaGrande() !== eraGrande) { eraGrande = !eraGrande; if (!S.gameId) renderBoard(); } });
  S.players.forEach((p) => { if (p.id !== HOST_PID && p.connected) { p.connected = false; p.awayAt = Date.now(); } });

  const conns = new Map();   // pid -> conn
  const connPid = new Map(); // conn.id -> pid
  let netState = 'connecting';
  let yieldedHost = false;
  let net = null;
  let confirmClose = false;
  let sheetOpen = false;
  let sheetPrev = { view: null };
  let confirmExit = false;
  let exitTimer = null;

  const sheet = h('div', { class: 'sheet', hidden: true, role: 'dialog', 'aria-label': 'Il tuo telefono' });
  document.body.append(sheet);

  const save = () => store.set(KEY, S);
  const live = () => S.players.filter((p) => !p.removed);
  const P = () => Object.fromEntries(S.players.map((p) => [p.id, { id: p.id, name: p.name, color: p.color, av: p.av, connected: p.connected, removed: !!p.removed }]));

  const ctx = () => ({
    P: P(),
    act: hostAct,
    toLobby,
    // Chi ha il telefono in stand-by o è passato un attimo su un'altra app resta seduto al tavolo:
    // per dieci minuti conta come presente (entra nelle nuove partite, tiene il posto e i punti).
    // Chi esce davvero lo toglie chi tiene il tavolo, con la x.
    activeIds: () => live().filter((p) => p.connected || Date.now() - (p.awayAt || 0) < AWAY_GRACE).map((p) => p.id),
    mine: (gid) => carteVostre()[gid] || {},
    // Solo chi è collegato in questo momento: serve per non aspettare all'infinito chi non c'è.
    onlineIds: () => live().filter((p) => p.connected).map((p) => p.id),
  });

  // Serata in famiglia: le opzioni 18+ non si vedono e non si possono usare, anche se erano state scelte prima.
  const famiglia = () => S.pubblico === 'famiglia';
  const rulesOf = (g) => (famiglia() && g.rulesFamiglia ? g.rulesFamiglia : g.rules);
  const optionsFor = (st) => (famiglia() && st.adult ? st.options.filter(([v]) => !st.adult.includes(v)) : st.options);
  function settingsFor(id) {
    const g = G[id];
    const s = {};
    for (const st of g.settings || []) {
      let v = (S.settings[id] && S.settings[id][st.key]) || st.def;
      if (!st.options.some(([o]) => o === v)) v = st.def; // un valore che non è tra le opzioni (vecchio o manomesso) non arriva al gioco
      if (famiglia() && st.adult && st.adult.includes(v)) v = (optionsFor(st)[0] || [st.def])[0];
      s[st.key] = v;
    }
    return s;
  }

  function viewFor(pid) {
    const base = { code: S.code, me: pid, P: P(), gameId: S.gameId, mood: S.mood, famiglia: famiglia(), remote: !!S.remote, seats: S.players.filter((p) => !p.removed && !p.connected && p.id !== pid && p.id !== HOST_PID).map((p) => p.id) };
    if (!S.gameId) return { ...base, screen: 'lobby', selected: S.selected, serata: serataRows().slice(0, 5) };
    return { ...base, screen: 'game', view: G[S.gameId].view(S.gs, pid, ctx()) };
  }

  // A ogni mossa la schermata si rimanda solo ai telefoni per cui è cambiata davvero:
  // con 20 giocatori il traffico (e il tetto mensile gratuito) cala di molto. Chi ha appena
  // mosso la riceve sempre, anche identica, così il suo telefono si rimette a posto;
  // chi rientra riparte da zero.
  const viewSent = new Map();
  let viewForce = null;
  function pushViews() {
    for (const p of live()) {
      if (p.id === HOST_PID) continue;
      const c = conns.get(p.id);
      if (!c) continue;
      const v = viewFor(p.id);
      const key = JSON.stringify(v);
      if (viewSent.get(p.id) === key && p.id !== viewForce) continue;
      viewSent.set(p.id, key);
      c.send({ t: 'view', v });
    }
    viewForce = null;
    if (sheetOpen) renderSheet();
  }

  function commit() { if (yieldedHost) return; save(); renderBoard(); pushViews(); pushInk(); pushBoard(); }

  // Il disegno in diretta (Scarabocchi): ogni telefono riceve solo i pezzi che non ha ancora.
  // Chi rientra riparte da zero e riceve tutto.
  const inkSent = new Map();
  const curInk = () => (S.gameId && G[S.gameId].stream && S.gs ? G[S.gameId].stream(S.gs) : null) || { key: null, items: [] };
  setInkSource(curInk);
  function pushInk() {
    const st = curInk();
    if (!st.key) { inkSent.clear(); return; }
    for (const p of live()) {
      if (p.id === HOST_PID) continue;
      const c = conns.get(p.id);
      if (!c) continue;
      const was = inkSent.get(p.id);
      let from = was && was.key === st.key ? was.n : 0;
      if (from > st.items.length) from = 0;
      while (from < st.items.length || (from === 0 && !(was && was.key === st.key))) {
        const items = [];
        let size = 0;
        for (let i = from; i < st.items.length && size + st.items[i].length < 30000; i++) { items.push(st.items[i]); size += st.items[i].length + 3; }
        c.send({ t: 'ink', k: st.key, from, items });
        from += items.length;
        if (!items.length) break;
      }
      inkSent.set(p.id, { key: st.key, n: from });
    }
  }
  // un tratto non cambia il resto della partita: si salva ogni tanto, si spedisce subito, si ridipinge solo il foglio
  let inkSaveT = null;
  function commitInk() {
    if (yieldedHost) return;
    clearTimeout(inkSaveT);
    inkSaveT = setTimeout(save, 1500);
    pushInk();
    inkChanged();
  }

  // A distanza: dopo ogni cambio il tavolo manda a tutti una copia di ciò che mostra (niente di privato).
  // A ogni telefono il tavolo intero una volta sola, poi solo quello che cambia.
  const boardSent = new Map(); // pid -> { html, f, n }
  const boardPatch = new Set(); // telefoni che capiscono gli scarti (dopo un aggiornamento può restarne uno vecchio)
  let boardT = null;
  function pushBoard() {
    if (!S.remote || !S.gameId) { boardSent.clear(); return; }
    clearTimeout(boardT);
    boardT = setTimeout(() => {
      if (!S.remote || !S.gameId) return;
      const html = snapshot(app);
      const bf = G[S.gameId].boardFlash ? G[S.gameId].boardFlash(S.gs, ctx()) : null;
      const f = bf ? { k: S.gameId + ':' + bf.k, text: String(bf.text || ''), sub: String(bf.sub || ''), tone: bf.tone } : null;
      const fs = JSON.stringify(f);
      const fatti = new Map(); // quasi tutti partono dallo stesso tavolo: lo scarto si calcola una volta
      for (const p of live()) {
        if (p.id === HOST_PID) continue;
        const c = conns.get(p.id);
        if (!c) continue;
        const was = boardSent.get(p.id);
        if (was && was.html === html && was.f === fs) continue;
        const n = was ? was.n + 1 : 1;
        boardSent.set(p.id, { html, f: fs, n });
        const msg = { t: 'board', n, o: Date.now(), f };
        if (was && was.html && html && boardPatch.has(p.id)) {
          if (!fatti.has(was.html)) {
            const d = scarto(was.html, html);
            fatti.set(was.html, JSON.stringify(d).length < html.length * .7 ? d : null);
          }
          const d = fatti.get(was.html);
          if (d) { c.send({ ...msg, p: d, c: firma(html) }); continue; }
        }
        c.send({ ...msg, h: html });
      }
    }, 120);
  }

  // Una mossa che manda in errore un gioco (un bug, o un telefono che manda roba strana apposta)
  // non deve lasciare la partita a metà: si torna allo stato di prima e si va avanti come se niente fosse.
  function safely(fn) {
    let before = null;
    try { before = JSON.stringify(S.gs); } catch (e) { before = null; }
    try { return { ok: true, res: fn() }; } catch (e) {
      console.warn('mossa ignorata:', e && e.message);
      if (before !== null) { try { S.gs = JSON.parse(before); } catch (er) { /* niente */ } }
      return { ok: false };
    }
  }

  function hostAct(a) {
    if (!S.gameId) return;
    if (a && a.type === 'again') serata(); // la rivincita chiude la partita precedente: il podio prende i punti
    safely(() => G[S.gameId].host(S.gs, a, ctx()));
    commit();
  }

  function playerAct(pid, a) {
    if (!S.gameId || !a || typeof a !== 'object') return;
    if (a.type === 'ink') { try { G[S.gameId].action(S.gs, pid, a, ctx()); } catch (e) { return; } commitInk(); return; }
    const done = safely(() => G[S.gameId].action(S.gs, pid, a, ctx()));
    if (!done.ok) return;
    const res = done.res;
    if (res && res.error) {
      // fx: è una mossa rifiutata dal gioco, il telefono dà lo scossone
      if (pid === HOST_PID) { toast(res.error); feedback('ko'); }
      else { const c = conns.get(pid); if (c) c.send({ t: 'error', msg: res.error, fx: 1 }); }
    }
    viewForce = pid;
    commit();
  }

  // Il pannello delle carte vostre: si scrive, si sceglie il tipo, si toglie con la x.
  let cvOpen = false;
  // Sulla sala grande si apre un pannello alla volta e la scheda del gioco gli fa posto.
  function unoAperto(d) {
    const via = d.closest('.panel--via');
    if (!via || !salaGrande()) return;
    if (d.open) via.querySelectorAll('details[open]').forEach((x) => { if (x !== d) x.open = false; });
    via.classList.toggle('is-aperto', !!via.querySelector('details[open]'));
    adattaTavolo(app);
  }
  function carteBox(gid) {
    const cv = carteVostre();
    const tipi = CV_TIPI[gid];
    const tot = tipi.reduce((n, [k]) => n + cv[gid][k].length, 0);
    const input = h('input', { class: 'field', maxlength: '140', 'data-keep': 'cv-' + gid, placeholder: gid === 'chidinoi' ? '...balli sul tavolo a un matrimonio' : 'Scrivi la carta', 'aria-label': 'Testo della carta' });
    const tipo = tipi.length > 1 ? h('select', { class: 'field field--select', 'aria-label': 'Tipo di carta' }, tipi.map(([k, l]) => h('option', { value: k }, l))) : null;
    const add = (e) => {
      e.preventDefault();
      const t = input.value.replace(/\s+/g, ' ').trim();
      if (t.length < 3) return;
      const k = tipo ? tipo.value : tipi[0][0];
      const now = carteVostre();
      if (now[gid][k].length >= 150) { toast('Massimo 150 carte per tipo.'); return; }
      now[gid][k].push(t);
      salvaCarte(now);
      input.value = '';
      renderBoard();
    };
    const del = (k, i) => { const now = carteVostre(); now[gid][k].splice(i, 1); salvaCarte(now); renderBoard(); };
    return h('details', { class: 'opts cv', open: cvOpen ? true : null, onToggle: (e) => { cvOpen = e.currentTarget.open; unoAperto(e.currentTarget); } },
      h('summary', { class: 'opts__sum' }, h('span', { class: 'opts__t' }, 'Carte vostre'), h('span', { class: 'opts__now' }, tot ? `${tot} nel mazzo` : 'scrivete le vostre')),
      h('div', { class: 'cv__body' },
        h('p', { class: 'note' }, 'Si mescolano a quelle del gioco. Restano solo su questo dispositivo.'),
        h('form', { class: 'cv__form', onSubmit: add }, tipo, input, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Aggiungi')),
        tot ? h('ul', { class: 'cv__list' }, tipi.flatMap(([k, l]) => cv[gid][k].map((t, i) => h('li', null,
          tipi.length > 1 ? h('span', { class: 'cv__tag' }, l) : null, h('span', { class: 'cv__t' }, t),
          h('button', { type: 'button', class: 'cv__x', 'aria-label': 'Togli: ' + t, onClick: () => del(k, i) }, '×'))))) : null));
  }

  function serataRows() {
    return Object.entries(S.serata || {}).filter(([id, n]) => n > 0 && S.players.some((p) => p.id === id && !p.removed)).sort((a, b) => b[1] - a[1]);
  }
  function serataBox() {
    const rows = serataRows();
    if (!rows.length) return null;
    const PP = P();
    return h('section', { class: 'serata', 'aria-labelledby': 'serata-t' },
      h('h2', { class: 'small-title', id: 'serata-t' }, 'La serata'),
      h('ol', { class: 'serata__list' }, rows.map(([id, n], i) => h('li', { class: 'serata__row' + (i === 0 ? ' is-first' : '') },
        h('span', { class: 'serata__pos' }, String(rows.findIndex((r) => r[1] === n) + 1)), playerChip(PP[id]), h('strong', { class: 'serata__pts' }, `${n} punt${n === 1 ? 'o' : 'i'}`)))),
      button(confirmReset ? 'Sicuro? Tocca ancora' : 'Azzera la serata', () => {
        if (!confirmReset) { confirmReset = true; renderBoard(); setTimeout(() => { confirmReset = false; renderBoard(); }, 3000); return; }
        confirmReset = false; S.serata = {}; commit();
      }, { kind: 'ghost', class: 'serata__reset' }));
  }
  let confirmReset = false;

  // Serata a punti: a fine partita il podio prende punti che valgono per tutta la sera.
  // Primo 3, secondo 2, terzo 1; a pari merito si prendono gli stessi punti. Nei giochi a squadre vince la squadra.
  function serata() {
    // I punti della serata si danno quando si lascia una partita finita: tornando in sala o con la rivincita.
    // Così i giochi a più round (Impostore, Doppia Domanda...) contano una volta sola, con la classifica finale.
    if (!S.gameId || !S.gs) return;
    const gs = S.gs;
    const fin = FINALE[S.gameId];
    const end = typeof fin === 'function' ? (gs.phase === 'fine' || fin(gs)) : fin ? gs.phase === fin : ['fine', 'vittoria', 'classifica'].includes(gs.phase);
    if (!end) return;
    const podio = classifica(S.gameId, gs).filter((grp) => grp.length);
    if (!podio.length || (gs.ids || []).length < 2) return;
    S.serata = S.serata || {};
    const premi = podio.length === 1 ? [3] : [3, 2, 1];
    const detti = [];
    podio.slice(0, premi.length).forEach((grp, i) => grp.forEach((id) => {
      if (!S.players.some((p) => p.id === id)) return;
      S.serata[id] = (S.serata[id] || 0) + premi[i];
      if (i === 0) detti.push(id);
    }));
    const nomi = detti.map((id) => (S.players.find((p) => p.id === id) || {}).name).filter(Boolean);
    if (nomi.length) setTimeout(() => toast(`Serata: +3 a ${nomi.join(', ')}`), 1600);
  }

  // "Scegliete voi": la sala fa girare i giochi adatti a quanti siete e si ferma su uno.
  let pescando = false;
  function pescaGioco() {
    if (pescando) return;
    const n = ctx().activeIds().length;
    const ok = GAMES.filter((g) => n >= g.min && n <= (g.max || 99) && g.id !== S.selected);
    const pool = ok.length ? ok : GAMES.filter((g) => g.id !== S.selected);
    const scelto = pool[Math.floor(Math.random() * pool.length)];
    const giri = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 12;
    pescando = true;
    let i = 0;
    const step = () => {
      document.querySelectorAll('.pick.is-spin').forEach((el) => el.classList.remove('is-spin'));
      if (i >= giri) {
        pescando = false;
        S.selected = scelto.id;
        if (window.matchMedia('(max-width: 999px)').matches) tab = 'via';
        commit();
        play('win');
        const el = document.querySelector(`.pick[data-game="${scelto.id}"]`);
        if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      const g = pool[Math.floor(Math.random() * pool.length)];
      const el = document.querySelector(`.pick[data-game="${g.id}"]`);
      if (el) el.classList.add('is-spin');
      play('tick');
      i += 1;
      setTimeout(step, 70 + i * 12);
    };
    step();
  }

  // Reazioni dai telefoni: una faccina vola sul tavolo con il gettone di chi l'ha mandata.
  // Solo dalla lista fissa e al massimo una ogni secondo e mezzo per giocatore.
  const lastReact = new Map();
  function react(pid, e) {
    const i = Number(e);
    if (!Number.isInteger(i) || i < 0 || i >= REAZIONI.length) return;
    const p = S.players.find((x) => x.id === pid && !x.removed);
    if (!p || !S.gameId) return;
    const now = Date.now();
    if (now - (lastReact.get(pid) || 0) < 1500) return;
    lastReact.set(pid, now);
    const el = h('div', { class: 'reaction', 'aria-hidden': 'true', style: { '--x': (8 + Math.random() * 84).toFixed(1) + 'vw', '--r': (Math.random() * 24 - 12).toFixed(1) + 'deg' } },
      h('span', { class: 'reaction__e' }, REAZIONI[i]), token(p, { size: 'sm' }));
    // sulla TV al massimo sei per volta: in quindici che toccano insieme si affaticherebbe
    if (document.documentElement.classList.contains('lite')) { const su = document.querySelectorAll('.reaction'); if (su.length >= 6) su[0].remove(); }
    document.body.append(el);
    play('tap');
    setTimeout(() => el.remove(), 2600);
  }

  function safeBoard() {
    try {
      // Il tavolo disegna da una copia dello stato: i tasti ricordano quello che c'era a schermo
      // quando sono stati disegnati, così un doppio tocco non fa due mosse.
      return G[S.gameId].board(JSON.parse(JSON.stringify(S.gs)), ctx());
    } catch (err) {
      console.error(err);
      return h('section', { class: 'stage' },
        h('h1', { class: 'display' }, 'Qualcosa si è inceppato'),
        h('p', { class: 'lead' }, String(err && err.message || err).slice(0, 160)),
        h('div', { class: 'actions' }, button('Ricarica', () => location.reload(), { kind: 'primary' }), button('Torna alla sala', () => toLobby(), { kind: 'ghost' })));
    }
  }

  function toLobby() { serata(); clearTimeout(exitTimer); tab = 'gioco'; S.gameId = null; S.gs = null; confirmExit = false; commit(); }

  function startGame() {
    const g = G[S.selected];
    const ids = ctx().activeIds();
    const min = g.minFor ? g.minFor(settingsFor(g.id)) : g.min;
    if (ids.length < min) { toast(`Per ${g.name} così servono almeno ${min} giocatori.`); return; }
    S.gameId = g.id;
    S.gs = g.setup(ids, settingsFor(g.id), ctx());
    S.gameN = (S.gameN || 0) + 1;
    commit();
  }

  function nextColor() {
    const used = new Set(live().map((p) => p.color));
    for (let i = 0; i < TOKEN_COLORS.length; i++) if (!used.has(i)) return i;
    return live().length % TOKEN_COLORS.length;
  }

  function uniqueName(name, selfId) {
    let n = name || 'Giocatore';
    const taken = (x) => live().some((p) => p.id !== selfId && p.name.toLowerCase() === x.toLowerCase());
    if (!taken(n)) return n;
    for (let i = 2; i < 50; i++) if (!taken(`${n} ${i}`)) return `${n} ${i}`;
    return n + ' ' + rid().slice(0, 2);
  }

  function addOrReturn(pid, name, av) {
    let p = S.players.find((x) => x.id === pid);
    if (p && p.removed) return { error: 'removed' };
    const a = validAv(av);
    if (!p) {
      if (live().length >= MAX_PLAYERS) return { error: 'full' };
      p = { id: pid, name: uniqueName(cleanName(name)), color: nextColor(), connected: true };
      if (a !== null) p.av = a;
      S.players.push(p);
    } else {
      if (a !== null) p.av = a; else if (av === -1) delete p.av;
      p.connected = true;
      const n = cleanName(name);
      if (n && n !== p.name) p.name = uniqueName(n, p.id);
    }
    return { p };
  }

  // Rientro da un altro telefono: chi tiene il tavolo deve dire di sì.
  const claimConns = new Map(); // posto richiesto -> collegamento del nuovo telefono
  function askSeat(from, conn, target) {
    const t = S.players.find((x) => x.id === target);
    if (!t || t.removed || t.connected || target === from || target === HOST_PID) { conn.send({ t: 'error', msg: 'Questo posto non si può riprendere adesso.' }); return; }
    S.claims = (S.claims || []).filter((c) => c.target !== target && c.from !== from);
    S.claims.push({ target, from, uid: conn.id });
    claimConns.set(target, conn);
    conn.send({ t: 'error', msg: `Richiesta inviata: deve confermare chi tiene il tavolo.` });
    commit();
  }
  function answerSeat(target, ok) {
    const c = (S.claims || []).find((x) => x.target === target);
    S.claims = (S.claims || []).filter((x) => x.target !== target);
    const conn = claimConns.get(target);
    claimConns.delete(target);
    if (!c || !conn) { commit(); return; }
    if (!ok) { conn.send({ t: 'error', msg: 'Chi tiene il tavolo ha detto di no.' }); commit(); return; }
    const t = S.players.find((x) => x.id === target);
    if (!t || t.removed) { commit(); return; }
    // il nuovo telefono prende il vecchio posto; il posto provvisorio sparisce
    if (c.from) {
      const tmp = S.players.find((x) => x.id === c.from);
      if (tmp && !(S.gs && S.gs.ids && S.gs.ids.includes(c.from))) S.players = S.players.filter((x) => x.id !== c.from);
      else if (tmp) { tmp.removed = true; tmp.connected = false; }
      conns.delete(c.from);
    }
    S.own[target] = c.uid;
    connPid.set(conn.id, target);
    conns.set(target, conn);
    t.connected = true;
    // il telefono nuovo non ha ancora ricevuto niente: gli si rimanda tutto, anche se la schermata è uguale a prima
    viewSent.delete(target);
    boardSent.delete(target);
    inkSent.delete(target);
    conn.send({ t: 'seat', pid: target });
    commit();
  }
  function claimsBar() {
    const list = (S.claims || []).filter((c) => S.players.some((p) => p.id === c.target));
    if (!list.length) return null;
    return h('div', { class: 'seatclaims', role: 'alert' }, list.map((c) => {
      const t = S.players.find((p) => p.id === c.target);
      return h('div', { class: 'seatclaims__item' },
        token(t, { size: 'sm' }),
        h('p', null, c.from ? `Un altro telefono vuole riprendere il posto di ${t.name}. È davvero ${t.name}?` : `${t.name} vuole rientrare, ma il telefono non viene riconosciuto. È davvero ${t.name}?`),
        button('Sì, è lui', () => answerSeat(c.target, true), { kind: 'primary' }),
        button('No', () => answerSeat(c.target, false), { kind: 'dark' }));
    }));
  }

  function removePlayer(pid) {
    const p = S.players.find((x) => x.id === pid);
    if (!p) return;
    p.removed = true;
    p.connected = false;
    const c = conns.get(pid);
    if (c) { c.send({ t: 'removed' }); conns.delete(pid); }
    if (pid === HOST_PID) { sheetOpen = false; sheet.hidden = true; }
    commit();
  }

  // Il telefono come mouse: S.pad è l'identità di rete dell'unico telefono che comanda.
  const pad = padTavolo({ chi: () => S.pad || null, salva: (uid) => { S.pad = uid; store.set(KEY, S); } });

  /* ---- rete ---- */
  function connectNet() {
    netState = 'connecting';
    singleTab('h-' + code, () => { yieldedHost = true; window.onbeforeunload = null; if (net && net.destroy) net.destroy(); net = null; yielded(app); });
    net = createHostNet(code, gkey, resume, {
      onReady() { netState = 'online'; renderBoard(); },
      // il tavolo dice la verità sulla sua connessione: se cade, lo si vede in grande
      onStatus(st) { const was = netState; netState = st === 'online' ? 'online' : 'error'; if (was !== netState) renderBoard(); },
      onConnect() { /* aspetta il messaggio join */ },
      onData(conn, d) {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'join') {
          const pid = String(d.pid || '').slice(0, 40);
          // solo lettere minuscole e cifre, e mai nomi interni di JavaScript come "constructor"
          if (!/^[a-z0-9]{6,40}$/.test(pid) || pid in Object.prototype) return;
          // un posto appartiene al telefono che l'ha preso: nessuno può entrare al posto di un altro
          // copiandone il codice. Da un altro telefono si rientra solo con il sì di chi tiene il tavolo.
          if (!S.own) S.own = {};
          if (S.own[pid] && S.own[pid] !== conn.id) {
            // stesso posto, telefono che il gioco non riconosce più (succede se il browser
            // cancella i suoi dati mentre il telefono è bloccato): se il posto è libero, decide il tavolo
            const was = S.players.find((x) => x.id === pid);
            if (was && !was.removed && !was.connected && pid !== HOST_PID) {
              S.claims = (S.claims || []).filter((c) => c.target !== pid);
              S.claims.push({ target: pid, from: null, uid: conn.id });
              claimConns.set(pid, conn);
              conn.send({ t: 'seat-wait' });
              commit();
            } else conn.send({ t: 'seat-taken' });
            return;
          }
          const r = addOrReturn(pid, d.name, d.av);
          if (r.error) { conn.send({ t: r.error }); return; }
          const old = conns.get(pid);
          if (old && old.id !== conn.id) connPid.delete(old.id);
          S.own[pid] = conn.id;
          conns.set(pid, conn);
          connPid.set(conn.id, pid);
          inkSent.delete(pid);
          viewSent.delete(pid);
          boardSent.delete(pid); // a lui il tavolo intero, agli altri niente
          if (d.bd) boardPatch.add(pid); else boardPatch.delete(pid);
          commit();
          return;
        }
        const pid = connPid.get(conn.id);
        if (!pid) { conn.send({ t: 'rejoin' }); return; }
        if (d.t === 'claim') { askSeat(pid, conn, String(d.target || '')); return; }
        if (d.t === 'tavolo') { boardSent.delete(pid); pushBoard(); return; }
        if (d.t === 'act') playerAct(pid, d.a);
        if (d.t === 'react') react(pid, d.e);
        if (d.t === 'pad') { const p = S.players.find((q) => q.id === pid); pad.ricevi(conn.id, p ? p.name : '?', d, (m) => conn.send(m), (uid, m) => { const c = [...conns.values()].find((q) => q.id === uid); if (c) c.send(m); }); }
        if (d.t === 'leave') removePlayer(pid);
      },
      onClose(conn) {
        const pid = connPid.get(conn.id);
        if (!pid) return;
        connPid.delete(conn.id);
        if (conns.get(pid) === conn) {
          conns.delete(pid);
          const p = S.players.find((x) => x.id === pid);
          if (p) { p.connected = false; p.awayAt = Date.now(); }
          commit();
        }
      },
      onError(err) {
        if (err && err.type === 'key') {
          store.del('sgx-key');
          keyForm({
            title: 'Chiave non valida',
            text: 'Questa chiave non apre stanze. Controlla di averla scritta giusta. Se sei sicura che lo sia, il blocco può venire da App Check: vedi il README.',
            error: 'La chiave del gruppo non è stata accettata.',
            onDone: () => location.reload(),
          });
          return;
        }
        if (err && err.type === 'auth-off') {
          setTheme('lobby');
          renderInto(app, () => h('main', { class: 'home' }, h('div', { class: 'home__inner home__inner--narrow' },
            h('h1', { class: 'display' }, 'Manca un interruttore'),
            h('p', { class: 'lead' }, 'In Firebase va attivato l\'accesso anonimo: Authentication > Metodo di accesso > Anonimo > Attiva. I passaggi sono nel README.'))));
          return;
        }
        if (err && err.type === 'taken') {
          // codice già usato da un'altra stanza aperta: se ne prende un altro
          store.set('sgx-myrooms', store.get('sgx-myrooms', []).filter((r) => r.code !== code));
          store.del(KEY);
          window.onbeforeunload = null;
          location.replace(pageUrl({ host: newCode() }));
          return;
        }
        netState = 'error';
        renderBoard();
        setTimeout(() => { if (netState === 'error') { try { net.destroy(); } catch (e) { /* */ } connectNet(); } }, 4000);
      },
    });
  }

  async function closeRoom() {
    if (!confirmClose) {
      confirmClose = true;
      renderBoard();
      setTimeout(() => { confirmClose = false; renderBoard(); }, 3000);
      return;
    }
    for (const c of conns.values()) c.send({ t: 'closed' });
    await new Promise((r) => setTimeout(r, 300));
    if (net) await net.closeRoom();
    store.del(KEY);
    store.del('sgx-lasthost');
    store.set('sgx-myrooms', store.get('sgx-myrooms', []).filter((r) => r.code !== code));
    window.onbeforeunload = null;
    location.href = pageUrl({});
  }

  /* ---- schermo principale ---- */
  function header() {
    const g = S.gameId ? G[S.gameId] : null;
    const hostIn = live().some((p) => p.id === HOST_PID);
    const dot = { online: 'Stanza aperta', connecting: 'Mi collego…', error: 'Connessione persa: i telefoni non possono entrare. Riprovo da solo' }[netState];
    return h('header', { class: 'bar' },
      h('div', { class: 'bar__left' },
        h('span', { class: 'bar__brand' }, g ? g.name : 'Pazziatata'),
        h('span', { class: 'bar__status is-' + netState }, h('span', { class: 'dot', 'aria-hidden': 'true' }), `${dot}, stanza ${S.code}`),
      ),
      h('div', { class: 'bar__right' },
        stuckBtn(),
        h('button', { type: 'button', class: 'btn btn--ghost bar__sound', 'aria-pressed': soundOn() ? 'true' : 'false', 'aria-label': 'Suoni', title: soundOn() ? 'Suoni accesi' : 'Suoni spenti', onClick: () => { setSound(!soundOn()); renderBoard(); },
          html: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>${soundOn() ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>` }),
        miniQr(),
        document.fullscreenEnabled && !document.fullscreenElement ? button('Schermo intero', () => { document.documentElement.requestFullscreen().then(renderBoard).catch(() => {}); }, { kind: 'ghost', class: 'bar__full' }) : null,
        g && hostIn && wide() && S.dock === false ? button('Mostra il mio gioco', () => { S.dock = true; commit(); }, { kind: 'dark' }) : null,
        g && hostIn && !wide() ? button('Il mio telefono', () => { sheetOpen = true; renderSheet(); }, { kind: 'dark' }) : null,
        g ? button(confirmExit ? 'Sicuro? Tocca ancora' : 'Torna alla sala', () => {
          clearTimeout(exitTimer);
          if (confirmExit) { toLobby(); return; }
          confirmExit = true;
          renderBoard();
          exitTimer = setTimeout(() => { confirmExit = false; renderBoard(); }, 3000);
        }, { kind: 'ghost' }) : null,
      ),
    );
  }

  // Se il gioco aspetta qualcuno che si è scollegato, il tavolo può passare oltre.
  function stuckBtn() {
    const g = S.gameId && G[S.gameId];
    if (!g || !g.stuck || !g.skipTurn || !S.gs) return null;
    const who = g.stuck(S.gs, ctx());
    const p = who && S.players.find((x) => x.id === who);
    if (!p || p.connected) return null;
    return button(`Salta ${p.name}, è uscito`, () => { g.skipTurn(S.gs, ctx()); commit(); }, { kind: 'dark', class: 'bar__stuck' });
  }

  function scoreStrip() {
    if (!S.gs || !S.gs.score) return null;
    const Pm = P();
    const ids = Object.keys(S.gs.score).filter((id) => Pm[id]).sort((a, b) => S.gs.score[b] - S.gs.score[a]);
    if (!ids.length) return null;
    return h('footer', { class: 'scores' + (ids.length > 8 ? ' scores--tanti' : ''), 'aria-label': 'Punteggi' }, ids.map((id) => playerChip(Pm[id], { after: String(S.gs.score[id]) })));
  }

  let qrCache = null;
  function qrSvg() {
    if (!qrCache) {
      const qr = qrcode(0, 'M');
      qr.addData(pageUrl({ r: S.code }));
      qr.make();
      qrCache = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    }
    return qrCache;
  }
  // Durante il gioco il QR resta sempre in un angolo: chi arriva tardi entra senza fermare nessuno.
  let qrBig = false;
  function miniQr() {
    if (!S.gameId) return null;
    return h('button', { type: 'button', class: 'miniqr', 'aria-label': `Fai entrare qualcuno: codice ${S.code.split('').join(' ')}`, onClick: () => { qrBig = true; renderBoard(); } },
      h('span', { class: 'miniqr__img', html: qrSvg() }), h('span', { class: 'miniqr__code' }, 'Entra', h('br'), S.code));
  }
  function bigQr() {
    if (!qrBig) return null;
    return h('div', { class: 'qrbig', role: 'dialog', 'aria-label': 'Codice per entrare', onClick: () => { qrBig = false; renderBoard(); } },
      h('div', { class: 'ticket qrbig__ticket' },
        h('p', { class: 'ticket__top' }, 'Inquadra e entra'),
        h('div', { class: 'qr', html: qrSvg() }),
        h('p', { class: 'ticket__code' }, S.code),
        h('p', { class: 'note' }, 'Chi entra adesso gioca dal prossimo giro. Tocca per chiudere.')));
  }

  // All'ingresso si decide che serata è: tra amici (tutto il mazzo) o in famiglia (niente carte 18+).
  function sceltaPubblico() {
    const scegli = (v) => { S.pubblico = v; commit(); };
    return h('section', { class: 'stage stage--center pubblico-scelta' },
      h('h1', { class: 'display' }, 'Che serata è?'),
      h('p', { class: 'lead' }, 'Vale per tutti i giochi. Si può cambiare dalla sala.'),
      h('div', { class: 'pubblico-scelta__due' },
        h('button', { type: 'button', class: 'pubblico-card pubblico-card--amici', onClick: () => scegli('amici') },
          h('strong', null, 'Serata tra amici'),
          h('span', null, 'Tutto il mazzo: carte cattive, spinte e domande scomode. Solo maggiorenni.')),
        h('button', { type: 'button', class: 'pubblico-card pubblico-card--famiglia', onClick: () => scegli('famiglia') },
          h('strong', null, 'Serata in famiglia'),
          h('span', null, 'Niente carte 18+. Si gioca con tutti, nonna e nipoti compresi.'))));
  }
  const pubblicoBox = () => h('div', { class: 'pubblico' },
    h('p', null, h('strong', null, famiglia() ? 'Serata in famiglia' : 'Serata tra amici'), ' ', h('span', null, famiglia() ? 'Niente carte 18+.' : 'Anche le carte 18+.')),
    button('Cambia', () => { prefs = false; S.pubblico = null; commit(); }, { kind: 'ghost' }));

  function lobby() {
    if (!S.pubblico) return sceltaPubblico();
    const qr = { createSvgTag: () => qrSvg() };
    const players = live();
    const g = G[S.selected];
    const ready = ctx().activeIds().length; // chi è in stand-by da poco conta come seduto
    const gmin = g.minFor ? g.minFor(settingsFor(g.id)) : g.min;
    const hostIn = players.some((p) => p.id === HOST_PID);

    const hostName = h('input', { class: 'field', 'data-keep': 'host-name', maxlength: '14', placeholder: 'Il tuo nome', autocomplete: 'off' });
    const joinHost = (e) => {
      e.preventDefault();
      const n = cleanName(hostName.value);
      if (!n) { toast('Scrivi il tuo nome.'); return; }
      const ex = S.players.find((p) => p.id === HOST_PID);
      if (ex) { ex.removed = false; ex.connected = true; ex.name = uniqueName(n, HOST_PID); ex.color = nextColor(); }
      else S.players.push({ id: HOST_PID, name: uniqueName(n), color: nextColor(), connected: true });
      commit();
    };

    const copy = async () => {
      try { await navigator.clipboard.writeText(url); toast('Link copiato.'); } catch (e) { toast(url); }
    };

    const grande = salaGrande();
    const narrow = () => !grande && window.matchMedia('(max-width: 999px)').matches;
    const go = (t) => { tab = t; renderBoard(); window.scrollTo({ top: 0 }); };
    const canStart = ready >= gmin;
    const why = canStart ? `${ready} al tavolo` : `Servono ${gmin} giocatori, ora ${ready}`;
    const greet = MOOD_GREET[S.mood];

    const tabs = h('nav', { class: 'tabs', 'aria-label': 'Preparazione' }, [
      ['invita', 'Invita', String(players.length)],
      ['gioco', 'Gioco', null],
      ['via', 'Si parte', null],
    ].map(([id, label, badge]) => h('button', { type: 'button', class: 'tabs__b' + (tab === id ? ' is-on' : ''), 'aria-current': tab === id ? 'step' : null, onClick: () => go(id) },
      h('span', null, label), badge !== null ? h('span', { class: 'tabs__n', 'aria-label': `${badge} giocatori` }, badge) : null)));

    const moodPick = h('div', { class: 'moods', role: 'radiogroup', 'aria-labelledby': 'mood-t' }, MOODS.map((m) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': S.mood === m.id ? 'true' : 'false', class: 'mood' + (S.mood === m.id ? ' is-on' : ''), 'data-mood-swatch': m.id,
      onClick: () => { S.mood = m.id; store.set('sgx-mood', m.id); setMood(m.id); commit(); },
    }, h('span', { class: 'mood__sw', 'aria-hidden': 'true' }), h('span', { class: 'mood__name' }, m.name), h('span', { class: 'mood__hint' }, m.hint))));

    const saluto = greet ? h('p', { class: 'greet' }, greet) : null;
    const copia = button('Copia il link', copy, { kind: 'ghost' });
    const biglietto = h('div', { class: 'ticket' },
      h('p', { class: 'ticket__top' }, 'Inquadra e entra'),
      h('div', { class: 'qr', html: qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }),
      h('p', { class: 'ticket__code', 'aria-label': 'Codice stanza ' + S.code.split('').join(' ') }, S.code),
      grande ? null : h('p', { class: 'note' }, 'Oppure apri questa pagina e scrivi il codice.'),
      grande ? null : copia);
    const seduti = [
      h('h2', { class: 'small-title' }, players.length ? `Al tavolo: ${players.length}` : 'Ancora nessuno al tavolo'),
      players.length
        ? h('ul', { class: 'roster' }, players.map((p) => h('li', { class: 'roster__item' },
          playerChip(p, { after: p.id === HOST_PID ? 'da qui' : (p.connected ? null : 'fuori') }),
          h('button', { class: 'roster__x', type: 'button', 'aria-label': `Togli ${p.name}`, onClick: () => removePlayer(p.id) }, '×'))))
        : h('p', { class: 'note' }, 'Fate inquadrare il QR. I nomi compaiono qui.'),
    ];
    const daQui = hostIn ? null : [
      h('form', { class: 'inline inline--host', onSubmit: joinHost },
        hostName, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Gioco anch\'io da qui')),
      h('p', { class: 'note' }, 'Su un computer il tuo gioco compare accanto al tavolo.'),
    ];
    const atmosfera = [h('h2', { class: 'small-title', id: 'mood-t' }, 'Atmosfera'), moodPick];
    const distanza = [
      h('button', { type: 'button', class: 'switch switch--wide', 'aria-pressed': S.remote ? 'true' : 'false', onClick: () => { S.remote = !S.remote; boardSent.clear(); commit(); } },
        h('span', { class: 'switch__track', 'aria-hidden': 'true' }), 'Giochiamo a distanza'),
      h('p', { class: 'note' }, S.remote ? 'Ogni telefono vede anche il tavolo, per chi gioca da casa sua.' : 'Accendilo se non siete tutti davanti alla stessa TV.'),
    ];
    const chiudi = button(confirmClose ? 'Sicuro? Tocca ancora' : 'Chiudi la stanza', closeRoom, { kind: 'ghost', class: 'closeroom' });

    const primo = grande ? serataRows()[0] : null;
    const invita = grande
      ? h('div', { class: 'panel panel--invita', 'data-panel': 'invita' }, saluto, biglietto, seduti,
        h('button', { type: 'button', class: 'prefs-apri', 'aria-haspopup': 'dialog', onClick: () => apriPrefs(true) },
          h('strong', null, 'Impostazioni della serata'),
          h('span', null, (famiglia() ? 'In famiglia' : 'Tra amici') + (S.remote ? ', a distanza' : '') + (primo ? `. In testa ${P()[primo[0]].name}` : ''))))
      : h('div', { class: 'panel panel--invita', 'data-panel': 'invita' },
        saluto, pubblicoBox(), biglietto, seduti, daQui, serataBox(), atmosfera, distanza, chiudi, versioneBox());

    const pannello = grande && prefs ? h('div', { class: 'prefs', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'prefs-t', onClick: (e) => { if (e.target === e.currentTarget) apriPrefs(false); } },
      h('div', { class: 'prefs__in' },
        h('div', { class: 'prefs__top' }, h('h2', { class: 'panel__title', id: 'prefs-t' }, 'Impostazioni della serata'),
          button('Fatto', () => apriPrefs(false), { kind: 'primary', class: 'prefs__x' })),
        h('div', { class: 'prefs__col' }, pubblicoBox(), atmosfera, distanza),
        h('div', { class: 'prefs__col' }, daQui, h('div', { class: 'prefs__fine' }, copia, chiudi), versioneBox()),
        serataBox())) : null;

    const gioco = h('div', { class: 'panel panel--gioco', 'data-panel': 'gioco' },
      h('div', { class: 'panel__head' }, h('h2', { class: 'panel__title' }, 'Scegli il gioco'),
        button('Scegliete voi', pescaGioco, { kind: 'dark', class: 'pesca' })),
      h('div', { class: 'filters', role: 'group', 'aria-label': 'Filtra i giochi' }, FILTRI.map(([id, label]) => h('button', {
        type: 'button', class: 'filter' + (filtro === id ? ' is-on' : ''), 'aria-pressed': filtro === id ? 'true' : 'false',
        onClick: () => { filtro = id; renderBoard(); },
      }, label, h('span', { class: 'filter__n' }, String(GAMES.filter(FILTRO[id]).length))))),
      h('div', { class: 'giochi' }, (filtro === 'tutti' ? GROUPS : [[FILTRI.find((f) => f[0] === filtro)[1], GAMES.filter(FILTRO[filtro])]]).map(([title, list], gi) => [h('p', { class: 'picker__group', id: 'pg-' + gi }, title), h('div', { class: 'picker', role: 'radiogroup', 'aria-labelledby': 'pg-' + gi }, list.map((x) => h('button', {
        type: 'button', role: 'radio', 'aria-checked': x.id === S.selected ? 'true' : 'false',
        class: 'pick' + (x.id === S.selected ? ' is-on' : ''), 'data-game': x.id, 'data-theme': x.id,
        onClick: () => { S.selected = x.id; if (narrow()) tab = 'via'; commit(); },
      }, icona(x.id), h('strong', { class: 'pick__name' }, x.name), h('span', { class: 'pick__blurb' }, x.blurb), h('span', { class: 'pick__min' }, h('span', { class: 'sr-only' }, 'Giocatori: '), x.min === (x.max || 99) ? String(x.min) : `${x.min}-${x.max || '+'}`, h('span', { class: 'sr-only' }, '.')))))])),
    );

    const via = h('div', { class: 'panel panel--via' + (((g.settings || []).length && optsOpen) || (CV_TIPI[g.id] && cvOpen) ? ' is-aperto' : ''), 'data-panel': 'via' },
      h('div', { class: 'gamecard', 'data-theme': g.id },
        h('p', { class: 'gamecard__k' }, 'Si gioca a'),
        h('h2', { class: 'gamecard__name' }, g.name),
        h('p', { class: 'gamecard__blurb' }, g.blurb),
        h('ol', { class: 'gamecard__rules' }, rulesOf(g).map((r) => h('li', null, r))),
        button('Cambia gioco', () => go('gioco'), { kind: 'ghost', class: 'gamecard__change' })),
      h('div', { class: 'actions actions--start' },
        button(canStart ? `Inizia ${g.name}` : `Serve ancora ${gmin - ready} ${gmin - ready === 1 ? 'giocatore' : 'giocatori'}`, startGame, { kind: 'primary', disabled: !canStart }),
        canStart && g.max && ready > g.max ? h('p', { class: 'note' }, g.id === 'briscola' || g.id === 'conquista' ? `Siete in ${ready}: giocano in ${g.max}, estratti a sorte, gli altri guardano.` : `Pensato per massimo ${g.max} giocatori: in ${ready} si parte lo stesso, ma i turni si allungano.`) : null,
        canStart ? null : h('p', { class: 'note' }, `Servono almeno ${gmin} giocatori al tavolo. Adesso: ${ready}.`)),
      (g.settings || []).length ? (() => {
        const cur = settingsFor(g.id);
        const label = (st) => (st.options.find(([v]) => v === cur[st.key]) || [null, ''])[1];
        return h('details', { class: 'opts', open: optsOpen ? true : null, onToggle: (e) => { optsOpen = e.currentTarget.open; unoAperto(e.currentTarget); } },
          h('summary', { class: 'opts__sum' }, h('span', { class: 'opts__t' }, 'Opzioni'), h('span', { class: 'opts__now' }, g.settings.map(label).join(', '))),
          h('div', { class: 'settings' }, g.settings.map((st) => {
            const sel = h('select', { class: 'field field--select', id: 'st-' + st.key, onChange: (e) => {
                const val = e.target.value;
                S.settings[g.id] = { ...(S.settings[g.id] || {}), [st.key]: val }; commit();
              } },
              optionsFor(st).map(([v, l]) => h('option', { value: v, selected: cur[st.key] === v ? true : null }, l)));
            return h('label', { class: 'setting', for: 'st-' + st.key }, h('span', null, st.label), sel);
          })));
      })() : null,
      CV_TIPI[g.id] ? carteBox(g.id) : null,
    );

    const dock = h('div', { class: 'dock' },
      h('div', { class: 'dock__info' }, h('strong', null, g.name), h('span', null, why)),
      tab === 'invita'
        ? button('Scegli il gioco', () => go('gioco'), { kind: 'dark' })
        : button('Inizia', startGame, { kind: 'primary', disabled: !canStart }));

    return h('section', { class: 'lobby', 'data-tab': tab }, tabs, h('div', { class: 'lobby__panels' }, invita, gioco, via), dock, pannello);
  }

  let lastFinale = null;
  let boardFlashK;
  // Su un computer, chi tiene il tavolo e gioca vede il suo gioco accanto al tavolo, senza aprire niente.
  const wide = () => window.matchMedia('(min-width: 1100px)').matches;
  const docked = () => !!S.gameId && live().some((p) => p.id === HOST_PID) && wide() && S.dock !== false;
  function renderBoard() {
    if (yieldedHost) return;
    if (S.gameId) prefs = false;
    setTheme(S.gameId || 'lobby');
    const dk = docked();
    document.body.classList.toggle('has-dock', dk);
    sheet.classList.toggle('sheet--dock', dk);
    const mode = dk ? 'dock' : 'over';
    if (sheet.dataset.mode !== mode) {
      // si passa dal pannello accanto al foglio a scomparsa o viceversa: si ridisegna da capo
      if (sheet.dataset.mode === 'dock') sheetOpen = false;
      sheet.replaceChildren();
      sheetPrev = { view: null, noFlash: dk };
      sheet.dataset.mode = mode;
      if (!sheetOpen) sheet.hidden = true;
    }
    if (dk) sheetOpen = true;
    const fin = S.gs && isFinale(S.gameId, S.gs) ? `${S.gameId}:${S.gs.round || 0}:${S.gs.word || S.gs.pair || ''}` : null;
    if (fin && fin !== lastFinale) snow();
    lastFinale = fin;
    const bf = S.gameId && G[S.gameId].boardFlash ? G[S.gameId].boardFlash(S.gs, ctx()) : null;
    const bk = bf ? S.gameId + ':' + bf.k : null;
    if (bk && boardFlashK !== undefined && bk !== boardFlashK) flash(bf, { tone: bf.tone, side: bf.side });
    if (!bk) viaTimbro();
    boardFlashK = bk;
    renderInto(app, () => h('div', { class: 'board' },
      header(),
      claimsBar(),
      bigQr(),
      h('main', { class: 'board__main' }, h('div', { class: 'fit' }, S.gameId ? safeBoard() : lobby())),
      S.gameId ? scoreStrip() : null,
    ), true);
    adattaTavolo(app);
    if (dk) renderSheet();
  }

  function renderSheet() {
    if (!sheetOpen) { sheet.hidden = true; return; }
    sheet.hidden = false;
    sheet.dataset.theme = S.gameId || 'lobby';
    const v = viewFor(HOST_PID);
    let body = sheet.querySelector('.sheet__body');
    if (!body) {
      const isDock = sheet.dataset.mode === 'dock';
      renderInto(sheet, () => h('div', { class: 'sheet__panel' },
        h('div', { class: 'sheet__top' },
          h('span', { class: 'small-title' }, isDock ? 'Il tuo gioco' : 'Solo per i tuoi occhi'),
          isDock
            ? button('Nascondi', () => { S.dock = false; commit(); }, { kind: 'dark' })
            : button('Chiudi', () => { sheetOpen = false; sheet.hidden = true; sheetPrev = { view: null }; sheet.replaceChildren(); }, { kind: 'dark' })),
        h('div', { class: 'sheet__body phone' })));
      body = sheet.querySelector('.sheet__body');
    }
    renderPhone(body, v, sheetPrev, (a) => playerAct(HOST_PID, a), 'online');
  }

  setInterval(() => {
    if (S.gameId && G[S.gameId].tick) { const t = safely(() => G[S.gameId].tick(S.gs, Date.now())); if (t.ok && t.res) commit(); }
  }, 250);

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  // Durante il gioco i tasti in alto si fanno da parte dopo qualche secondo: resta solo il QR per entrare.
  // Basta muovere il mouse, toccare lo schermo o usare la tastiera per farli tornare.
  let idleT = null;
  const wake = () => {
    document.body.classList.remove('is-idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => { if (S.gameId && !document.querySelector('.bar__right:focus-within')) document.body.classList.add('is-idle'); }, 4000);
  };
  ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach((ev) => document.addEventListener(ev, wake, { passive: true }));
  wake();
  document.addEventListener('fullscreenchange', () => renderBoard());
  window.matchMedia('(min-width: 1100px)').addEventListener('change', () => renderBoard());
  window.onbeforeunload = (e) => { if (live().length) { e.preventDefault(); e.returnValue = ''; } };
  keepAwake();
  renderBoard();
  connectNet();
}

/* ================= GIOCATORE ================= */

function startPlayer(code) {
  if (code.length !== 6) { location.href = pageUrl({}); return; }
  setTheme('lobby');
  // "slot" serve solo per provare più giocatori nello stesso browser
  const slot = params.get('slot') ? '-' + params.get('slot') : '';
  const pidKey = 'sgx-pid-' + code + slot;
  let pid = store.get(pidKey);
  if (!pid) { pid = rid(); store.set(pidKey, pid); }
  let name = store.get('sgx-name' + slot);
  const myAv = () => { const a = store.get('sgx-av' + slot); return validAv(a) === null ? -1 : a; };
  // dalla sala si può cambiare faccina: il tavolo riconosce il telefono e aggiorna il gettone
  changeAv = (i) => { store.set('sgx-av' + slot, i); if (net) net.send({ t: 'join', pid, name, av: i }); };
  let status = 'connecting';
  let connectSince = 0; // da quando il telefono prova a entrare senza riuscirci
  let slowT = null;
  let stopped = false; // un'altra scheda ha preso il posto
  let lastView = null;
  const prev = { view: null };
  let net = null;

  const shell = h('div', { class: 'phone phone--client' });
  app.replaceChildren(shell);

  function waiting(title, text, extra) {
    renderInto(shell, () => h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, title), h('p', { class: 'lead' }, text), extra || null));
  }

  function askName() {
    const input = h('input', { class: 'field', id: 'pname', maxlength: '14', placeholder: 'Il tuo nome', autocomplete: 'nickname', value: name || '', enterkeyhint: 'go' });
    const picker = avatarPicker(myAv(), (i) => store.set('sgx-av' + slot, i));
    const go = (e) => {
      e.preventDefault();
      const n = cleanName(input.value);
      if (!n) { toast('Scrivi un nome, anche solo un soprannome.'); return; }
      name = n;
      store.set('sgx-name' + slot, n);
      connect();
    };
    renderInto(shell, () => h('form', { class: 'phone-stage phone-stage--center', onSubmit: go },
      h('p', { class: 'kicker' }, `Stanza ${code}`),
      h('h1', { class: 'display' }, 'Come ti chiamano?'),
      h('label', { class: 'labeled', for: 'pname' }, h('span', null, 'Nome'), input),
      picker,
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Entra'),
    ));
    setTimeout(() => input.focus(), 50);
  }

  function send(a) { if (net) net.send({ t: 'act', a }); }
  const ink = inkBuffer();
  setInkSource(ink.get);

  // A distanza: il telefono mostra anche il tavolo. Su un telefono si passa da una vista all'altra
  // con due linguette; su tablet e computer (o telefono in orizzontale largo) stanno affiancati.
  let boardHtml = '';
  let boardN = 0;
  let boardSeen = '';
  let boardFlashK = null;
  let boardAsk = 0;
  let rbTab = 'tel';
  let phoneSig = '';
  let phoneSeenSig = '';
  let wasMineRB = false;
  // affiancati solo se c'è posto davvero: un telefono in orizzontale è largo ma basso, e lì si usano le linguette
  const SPLIT = window.matchMedia('(min-width: 820px) and (min-height: 500px)');
  const ritardi = [];
  function gotBoard(d) {
    // l'orologio del telefono può essere avanti o indietro: conta la consegna più veloce tra le ultime
    if (Number.isFinite(d.o)) { ritardi.push(Date.now() - d.o); if (ritardi.length > 8) ritardi.shift(); }
    let html = typeof d.h === 'string' ? d.h : '';
    if (d.p) {
      html = d.n === boardN + 1 ? applica(boardHtml, d.p, MAX_TAVOLO) : null;
      if (html === null || firma(html) !== d.c) {
        // manca un pezzo: si tiene il tavolo che c'è e si chiede quello intero
        if (Date.now() - boardAsk > 1500) { boardAsk = Date.now(); rawSend({ t: 'tavolo' }); }
        return;
      }
    }
    boardN = d.n || 0;
    boardHtml = html;
    const f = d.f && typeof d.f.k === 'string' ? d.f : null;
    // chi ha appena risposto lo sa già: il timbro non gli copre i tasti
    const suo = f && String(f.tone).startsWith('timbro') && lastView && lastView.view && lastView.view.keeper;
    if (!f) viaTimbro();
    if (f && !suo && f.k !== boardFlashK && boardFlashK !== null && Date.now() - lastFlashAt() > 1500) flash({ text: f.text, sub: f.sub }, { tone: f.tone, side: true });
    boardFlashK = f ? f.k : '';
    attachBoard();
  }
  function fitBoard(frame) {
    const inner = frame.querySelector('.miniboard__in');
    if (!inner) return;
    const w = frame.clientWidth - 20; // meno il bordo interno
    if (w <= 0) return;
    // stretto (telefono in verticale, tablet affiancato): tutto in colonna. Largo: come in TV, ma senza rimpicciolire troppo.
    const base = w < 620 ? 460 : w < 960 ? 900 : 1280;
    inner.parentNode.parentNode.classList.toggle('miniboard--stretto', base === 460);
    inner.style.width = base + 'px';
    inner.style.zoom = String(Math.min(1, Math.max(0.24, w / base)));
  }
  // Il foglio di Scarabocchi: il disegno arriva già al telefono a pezzetti, qui gli si dà solo un foglio.
  let foglio = null;
  function mettiFoglio(inner) {
    const carta = inner.querySelector('.sk-paper');
    if (!carta) return;
    if (!foglio) foglio = h('canvas', { class: 'sk-canvas sk-live', width: '1000', height: '750', role: 'img', 'aria-label': 'Il disegno' });
    if (foglio.parentNode !== carta) carta.replaceChildren(foglio);
    paint(foglio, getInk().items);
  }
  function attachBoard() {
    const wrap = shell.querySelector('.pwrap');
    let board = shell.querySelector('.miniboard');
    let tabs = shell.querySelector('.rb-tabs');
    const on = wrap && lastView && lastView.remote && lastView.screen === 'game' && boardHtml;
    const nuovo = on && (!board || board._html !== boardHtml) ? rebuild(boardHtml, ritardi.length ? Math.min(...ritardi) : 0) : null;
    if (!on || (!board && !nuovo)) {
      if (board) board.remove();
      if (tabs) tabs.remove();
      if (wrap) wrap.classList.remove('pwrap--split', 'is-tavolo', 'pwrap--rb');
      return;
    }
    const split = SPLIT.matches;
    if (split) rbTab = 'tel';
    if (rbTab === 'tavolo') boardSeen = boardHtml;
    else if (!split && !boardSeen) boardSeen = boardHtml;
    if (rbTab === 'tel') phoneSeenSig = phoneSig;
    wrap.classList.add('pwrap--rb');
    wrap.classList.toggle('pwrap--split', split);
    wrap.classList.toggle('is-tavolo', !split && rbTab === 'tavolo');

    if (!board) {
      board = h('section', { class: 'miniboard', 'aria-label': 'Il tavolo' },
        h('p', { class: 'miniboard__sum' }, 'Il tavolo'),
        h('div', { class: 'miniboard__frame' }, h('div', { class: 'miniboard__in' })),
        h('p', { class: 'miniboard__hint' }, 'Gira il telefono in orizzontale per vederlo più grande.'));
      wrap.querySelector('.pbody').after(board);
    }
    const inner = board.querySelector('.miniboard__in');
    if (nuovo) {
      // solo quello che è cambiato: niente lampi, e chi sta leggendo in basso non viene riportato su
      const scena = document.createElement('div');
      scena.append(nuovo);
      figli(inner, scena);
      board._html = boardHtml;
    }
    mettiFoglio(inner);

    if (split) { if (tabs) tabs.remove(); } else {
      if (!tabs) {
        const tab = (id, label) => h('button', {
          type: 'button', role: 'tab', class: 'rb-tabs__b', 'data-tab': id,
          onClick: () => { if (rbTab === id) return; rbTab = id; attachBoard(); window.scrollTo(0, 0); },
        }, label, h('span', { class: 'rb-tabs__dot' }, h('span', { class: 'sr-only' }, ', novità')));
        tabs = h('div', { class: 'rb-tabs', role: 'tablist', 'aria-label': 'Cosa guardare' }, tab('tel', 'Il mio telefono'), tab('tavolo', 'Il tavolo'));
        wrap.querySelector('.pbar').after(tabs);
      }
      const nov = { tel: rbTab !== 'tel' && phoneSig !== phoneSeenSig, tavolo: rbTab !== 'tavolo' && boardHtml !== boardSeen };
      tabs.querySelectorAll('.rb-tabs__b').forEach((b) => {
        const id = b.dataset.tab;
        b.classList.toggle('is-on', rbTab === id);
        b.setAttribute('aria-selected', rbTab === id ? 'true' : 'false');
        b.querySelector('.rb-tabs__dot').hidden = !nov[id];
      });
    }
    const frame = board.querySelector('.miniboard__frame');
    fitBoard(frame);
    requestAnimationFrame(() => fitBoard(frame));
  }
  SPLIT.addEventListener('change', () => attachBoard());
  window.addEventListener('resize', () => { const f = shell.querySelector('.miniboard__frame'); if (f) fitBoard(f); });

  function show() {
    if (stopped) return;
    if (lastView) {
      phoneSig = JSON.stringify(lastView.view || null);
      // quando tocca a te si torna da soli sul proprio telefono
      const turnNow = lastView.screen === 'game' && isMine(lastView);
      if (turnNow && !wasMineRB) rbTab = 'tel';
      wasMineRB = turnNow;
      renderPhone(shell, lastView, prev, send, status); attachBoard(); }
    else if (status === 'auth-off') waiting('Gioco non ancora pronto', 'Chi ha creato il gioco deve completare la configurazione di Firebase. Riprova più tardi.');
    else if (status === 'no-room') waiting('Stanza non trovata', `Nessuna stanza ${code} aperta in questo momento. Controlla il codice, oppure aspetta: entro da solo appena il tavolo è pronto.`);

    else {
      // Il servizio gratuito regge 100 telefoni in tutto, per tutte le stanze insieme: oltre, Firebase
      // non risponde e basta. Dopo 15 secondi si dice cosa può essere successo, invece di girare a vuoto.
      if (!connectSince) connectSince = Date.now();
      clearTimeout(slowT);
      if (status === 'connecting' && Date.now() - connectSince > 15000) {
        waiting('Non riesco a entrare', `La stanza ${code} non risponde. Se la rete del telefono va, può darsi che stasera Pazziatata sia piena: il servizio gratuito regge al massimo circa 100 telefoni collegati in tutto. Riprovo da solo, tu aspetta un paio di minuti.`);
      } else {
        waiting('Mi collego', `Entro nella stanza ${code}…`);
        slowT = setTimeout(() => { if (status === 'connecting' && !lastView) show(); }, 15500);
      }
      return;
    }
    connectSince = 0;
  }

  // Quando il tavolo sparisce (telefono bloccato, computer in pausa) lo si dice chiaro, non con una scritta piccola.
  let pauseTimer = null;
  const pauseEl = h('div', { class: 'pause', role: 'status', 'aria-live': 'polite', hidden: true });
  document.body.append(pauseEl);
  function pauseBanner(s) {
    clearTimeout(pauseTimer);
    if (s === 'online' || !lastView) { pauseEl.hidden = true; return; }
    // aspetta qualche secondo: un singhiozzo della rete non merita l'avviso
    pauseTimer = setTimeout(() => {
      renderInto(pauseEl, () => h('div', { class: 'pause__box' },
        h('strong', null, s === 'host-away' ? 'Il tavolo è in pausa' : 'Sei senza rete'),
        h('p', null, s === 'host-away'
          ? 'Chi tiene il tavolo deve tornare su Pazziatata, con lo schermo acceso. La partita riprende da sola da dove era.'
          : 'Controlla il Wi-Fi o i dati. Appena torna la rete rientri da solo, senza perdere niente.')));
      pauseEl.hidden = false;
    }, 3000);
  }

  function connect() {
    if (!netReady()) { notConfigured(); return; }
    status = 'connecting';
    show();
    rawSend = (d) => { if (net) net.send(d); };
    const pad = padTelefono((d) => rawSend(d));
    apriPad = () => pad.apri();
    singleTab('p-' + code + slot, () => { stopped = true; if (net) net.destroy(); net = null; yielded(shell); });
    net = createClientNet(code, {
      onOpen() { net.send({ t: 'join', pid, name, av: myAv(), bd: 1 }); },
      onStatus(s) {
        const was = status;
        status = s;
        if (was !== s) {
          pauseBanner(s);
          const bar = shell.querySelector('.pbar__status');
          if (bar && lastView) { bar.className = 'pbar__status is-' + s; bar.lastChild.textContent = s === 'online' ? code : 'Riconnessione…'; }
          else show();
        }
      },
      onData(d) {
        if (!d) return;
        if (d.t === 'view') { lastView = d.v; setMood(d.v.mood); setTheme(d.v.gameId || 'lobby'); show(); }
        if (d.t === 'board') gotBoard(d);
        if (d.t === 'ink') ink.take(d);
        if (d.t === 'pad') pad.ricevi(d);
        if (d.t === 'closed' || d.t === 'removed') pad.chiudi(true);
        if (d.t === 'error') { toast(d.msg); if (d.fx) feedback('ko'); }
        if (d.t === 'rejoin') net.send({ t: 'join', pid, name, av: myAv(), bd: 1 });
        if (d.t === 'seat' && /^[a-z0-9]{6,40}$/.test(String(d.pid))) { pid = d.pid; store.set(pidKey, pid); toast('Bentornato al tuo posto.'); }
        if (d.t === 'seat-wait') waiting('Un attimo', 'Il telefono è stato fuori per un po\': chi tiene il tavolo deve confermare che sei tu. Poi riprendi da dove eri.');
        if (d.t === 'seat-taken') { net.destroy(); store.del(pidKey); waiting('Questo posto è già occupato', 'Ricarica la pagina per entrare come nuovo giocatore: da lì potrai chiedere di riprendere il tuo posto.', button('Ricarica', () => location.reload(), { kind: 'primary' })); }
        if (d.t === 'closed') {
          net.destroy();
          lastView = null;
          waiting('Stanza chiusa', 'Chi teneva il telefono madre ha chiuso la stanza. Grazie per aver giocato.');
        }
        if (d.t === 'full') { net.destroy(); waiting('Stanza piena', `Ci sono già ${MAX_PLAYERS} giocatori. Aspetta il prossimo giro.`); }
        if (d.t === 'removed') {
          net.destroy();
          store.del(pidKey);
          lastView = null;
          waiting('Sei fuori dal tavolo', 'Chi tiene il telefono madre ti ha tolto.', button('Rientra', () => location.reload(), { kind: 'primary' }));
        }
      },
    });
  }

  if (!name) askName();
  else connect();
}

/* ================= vista telefono (condivisa) ================= */

// A distanza la schermata del telefono cambia, ma il tavolo e le linguette restano dove sono.
function tieniTavolo(root, nuovo) {
  const wrap = root.firstElementChild;
  if (!wrap || !wrap.classList.contains('pwrap--rb') || !wrap.querySelector('.miniboard')) { root.replaceChildren(); return nuovo; }
  while (wrap.nextSibling) wrap.nextSibling.remove();
  for (const c of ['pbar', 'pbody']) wrap.querySelector(':scope > .' + c).replaceWith(nuovo.querySelector(':scope > .' + c));
  return null;
}

function renderPhone(root, v, prev, send, status) {
  if (v.screen === 'game' && prev.view && prev.view.screen === 'game' && prev.view.gameId === v.gameId && v.view && prev.view.view) {
    const g = G[v.gameId];
    if (g && g.patchPhone && g.patchPhone(root, v.view, prev.view.view)) { phoneFlash(v, prev); phoneFx(v, prev); prev.view = v; return; }
  }
  phoneFlash(v, prev);
  phoneFx(v, prev);
  yourTurn(v, prev);
  const wasFinale = prev.view && prev.view.view && isFinale(prev.view.gameId, prev.view.view);
  if (v.view && isFinale(v.gameId, v.view) && !wasFinale) snow();
  prev.view = v;
  const me = v.P[v.me];
  root.dataset.theme = v.gameId || 'lobby';
  renderInto(root, () => h('div', { class: 'pwrap' },
    h('header', { class: 'pbar' },
      me ? playerChip(me) : null,
      apriPad ? h('button', { type: 'button', class: 'pbar__tv', 'aria-label': 'Usa il telefono come mouse della TV', onClick: () => apriPad(), html: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M20 11V5.5H3v11h7"/><path d="M7 20h3"/><path d="M13 11v9.5l2.6-2.3 1.7 3.6"/><path d="M13 11l7 6.6-3.6.4"/></svg>' }) : null,
      h('span', { class: 'pbar__status is-' + (status || 'online') }, h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', null, status === 'online' || !status ? v.code : 'Riconnessione…')),
    ),
    h('main', { class: 'pbody' }, phoneBody(v, send)),
  ), v.remote && v.screen === 'game' ? tieniTavolo : false);
  addReactions(root, v);
  announce(root);
}

// Le faccine: chi aspetta le ha in bella vista; durante il gioco c'è un bottone tondo in basso
// che le apre, così si può reagire in qualsiasi momento. Non c'è dove servirebbe tutto lo schermo
// (il foglio di chi disegna in Scarabocchi).
function addReactions(root, v) {
  if (v.screen !== 'game' || !rawSend) return;
  const row = (onSent) => h('div', { class: 'reacts', role: 'group', 'aria-label': 'Reagisci sul tavolo' },
    REAZIONI.map((e, i) => h('button', { type: 'button', class: 'reacts__b', 'aria-label': 'Reazione ' + e, onClick: (ev) => {
      rawSend({ t: 'react', e: i });
      const b = ev.currentTarget; b.classList.remove('is-sent'); void b.offsetWidth; b.classList.add('is-sent');
      if (onSent) setTimeout(onSent, 450);
    } }, e)));
  const w = root.querySelector('.wait');
  if (w) { if (!w.querySelector('.reacts')) w.append(row()); return; }
  if (root.querySelector('.reacts-fab') || root.querySelector('.sk-canvas--pad, .cant')) return;
  const fab = h('div', { class: 'reacts-fab' });
  const panel = row(() => { fab.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); });
  panel.classList.add('reacts--fab');
  const toggle = h('button', { type: 'button', class: 'reacts-fab__b', 'aria-label': 'Manda una faccina al tavolo', 'aria-expanded': 'false', onClick: () => {
    const open = fab.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  } }, '😂');
  fab.append(panel, toggle);
  root.append(fab);
}

// Quando tocca a te il telefono te lo dice forte: vibra, suona e si riempie di colore per un attimo.
function isMine(v) {
  const w = v.screen === 'game' && v.view;
  return !!(w && (w.myTurn || w.isTurn || (w.turn && w.turn === v.me)));
}
function yourTurn(v, prev) {
  const mine = isMine(v);
  const was = prev.mine;
  prev.mine = mine;
  if (!mine || was !== false) return;
  buzz([30, 40, 30]);
  play('turn');
  const me = v.P[v.me];
  const col = TOKEN_COLORS[(me && me.color) % TOKEN_COLORS.length] || TOKEN_COLORS[0];
  const el = h('div', { class: 'turnflood', 'aria-hidden': 'true', style: { '--tk': col.bg, '--tk-ink': col.fg } }, h('strong', null, 'Tocca a te'));
  document.body.append(el);
  setTimeout(() => el.remove(), 1300);
}

// Gli eventi importanti del gioco (un colpo, un premio) compaiono grandi al centro.
// Al primo disegno non si mostra niente: chi rientra non deve rivedere l'ultimo messaggio.
function phoneFlash(v, prev) {
  const f = v.screen === 'game' && v.view && v.view.flash;
  const k = f ? v.gameId + ':' + f.k : null;
  if (k && prev.flashK !== undefined && k !== prev.flashK && !prev.noFlash) flash(f, { tone: f.tone });
  prev.flashK = k;
}

// Giusto o sbagliato deciso dal gioco (la risposta della squadra, il voto svelato): view.fx = { k, kind: 'ok'|'ko', msg }.
// Scatta solo quando la chiave cambia, mai alla prima schermata: chi ricarica la pagina non rivede il timbro.
function phoneFx(v, prev) {
  const f = v.screen === 'game' && v.view && v.view.fx;
  const k = f ? v.gameId + ':' + f.k : null;
  if (k && prev.fxK !== undefined && k !== prev.fxK) feedback(f.kind, { msg: f.msg });
  prev.fxK = k;
}

// Chi era già al tavolo con un altro telefono (o un altro browser) può chiedere di riprendere il suo posto.
function seatOffer(v) {
  const seats = (v.seats || []).filter((id) => v.P[id]);
  if (!seats.length || !rawSend) return null;
  return h('div', { class: 'seats' },
    h('p', { class: 'small-title' }, 'Eri già al tavolo con un altro telefono? Tocca il tuo nome'),
    h('div', { class: 'tokens tokens--pick' }, seats.map((id) => h('button', { type: 'button', class: 'pickp', onClick: () => rawSend({ t: 'claim', target: id }) }, token(v.P[id], { size: 'sm' }), h('span', null, v.P[id].name)))));
}

function phoneBody(v, send) {
  if (v.screen === 'lobby') {
    const g = G[v.selected];
    if (!g) return staleBody();
    const all = Object.values(v.P).filter((p) => !p.removed);
    const me = v.P[v.me];
    return h('div', { class: 'phone-stage plobby' },
      h('div', { class: 'plobby__me' },
        changeAv ? h('button', { type: 'button', class: 'plobby__av', 'aria-label': 'Cambia gettone', onClick: (e) => {
          const host = e.currentTarget.closest('.plobby');
          const old = host.querySelector('.avfield');
          if (old) { old.remove(); return; }
          host.querySelector('.plobby__me').after(avatarPicker(validAv(me.av) === null ? -1 : me.av, (i) => changeAv(i)));
        } }, token(me, { size: 'lg' }), h('span', { class: 'plobby__avhint' }, 'cambia')) : token(me, { size: 'lg' }),
        h('div', null,
          h('h1', { class: 'plobby__hi' }, `Ci sei, ${me.name}.`),
          h('p', { class: 'plobby__sub' }, MOOD_GREET[v.mood] || 'Si parte dallo schermo principale.'))),
      h('div', { class: 'plobby__table' },
        h('p', { class: 'small-title' }, `Al tavolo: ${all.length}`),
        h('ul', { class: 'plobby__list' }, all.map((p) => h('li', { class: p.connected === false ? 'is-away' : '' }, token(p, { size: 'sm' }), h('span', null, p.id === v.me ? `${p.name} (tu)` : p.name))))),
      h('div', { class: 'next-game', 'data-theme': g.id },
        h('p', { class: 'next-game__k' }, 'Si gioca a'),
        h('h2', { class: 'next-game__name' }, g.name),
        h('p', { class: 'next-game__blurb' }, g.blurb),
        h('details', { class: 'next-game__rules', open: true }, h('summary', null, 'Come si gioca'),
          h('ol', { class: 'rules-list' }, (v.famiglia && g.rulesFamiglia ? g.rulesFamiglia : g.rules).map((r) => h('li', null, r))))),
      h('p', { class: 'plobby__wait' }, 'Si parte quando chi tiene il tavolo preme Inizia.'),
      seatOffer(v),
      Array.isArray(v.serata) && v.serata.length ? h('section', { class: 'serata serata--phone', 'aria-label': 'La serata' },
        h('h2', { class: 'small-title' }, 'La serata'),
        h('ol', { class: 'serata__list' }, v.serata.filter(([id]) => v.P[id]).map(([id, n], i) => h('li', { class: 'serata__row' + (id === v.me ? ' is-me' : '') },
          h('span', { class: 'serata__pos' }, String(i + 1)), playerChip(v.P[id]), h('strong', { class: 'serata__pts' }, String(Number(n) || 0)))))) : null,
      h('div', { class: 'plobby__prefs' },
        typeof navigator !== 'undefined' && navigator.vibrate ? toggle('Vibrazione', buzzOn, setBuzz) : null,
        toggle('Suoni', soundOn, setSound)),
      versioneBox(),
    );
  }
  if (!v.view) {
    return h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, 'Entri al prossimo giro'),
      h('p', { class: 'lead' }, 'Questo round è già partito. Guarda lo schermo e preparati.'),
      seatOffer(v));
  }
  if (!G[v.gameId]) return staleBody();
  try {
    return G[v.gameId].phone(v.view, send, { P: v.P, me: v.me });
  } catch (err) {
    console.error(err);
    return brokenBody(err);
  }
}

// Chi è arrivato dove, a fine partita: gruppi di giocatori dal primo in giù.
function classifica(gid, gs) {
  const ids = gs.ids || [];
  if (Array.isArray(gs.podio)) return gs.podio;
  const perNumero = (obj) => {
    const vals = [...new Set(ids.filter((id) => typeof obj[id] === 'number').map((id) => obj[id]))].sort((a, b) => b - a);
    return vals.map((v) => ids.filter((id) => obj[id] === v));
  };
  if (gid === 'lupi' && gs.winner && gs.role) return [ids.filter((id) => (gs.winner === 'lupi') === (gs.role[id] === 'lupo'))];
  if (gid === 'briscola') return gs.result && gs.teams && gs.teams[gs.result] ? [gs.teams[gs.result]] : [];
  if (gs.teams && gs.pts && gs.teams.A && gs.teams.B) {
    if (gs.pts.A === gs.pts.B) return [];
    return [gs.teams[gs.pts.A > gs.pts.B ? 'A' : 'B']];
  }
  if (typeof gs.winner === 'string' && ids.includes(gs.winner)) return [[gs.winner]];
  if (gs.score && typeof gs.score === 'object' && !Array.isArray(gs.score)) return perNumero(gs.score);
  if (gs.pts && typeof gs.pts === 'object' && ids.some((id) => typeof gs.pts[id] === 'number')) return perNumero(gs.pts);
  if (gs.total && typeof gs.total === 'object' && ids.some((id) => typeof gs.total[id] === 'number')) return perNumero(gs.total);
  if (gs.beans && typeof gs.beans === 'object') return perNumero(gs.beans);
  return [];
}

// Una stanza aperta in due schede dello stesso browser si pesta i piedi (stessa identità,
// messaggi divisi a metà). L'ultima scheda aperta vince, le altre si fermano e lo dicono.
function singleTab(key, onYield) {
  if (typeof BroadcastChannel === 'undefined') return;
  const me = Math.random().toString(36).slice(2);
  const ch = new BroadcastChannel('pazziatata-' + key);
  ch.onmessage = (e) => { if (e.data && e.data.t === 'presa' && e.data.id !== me) { ch.close(); onYield(); } };
  ch.postMessage({ t: 'presa', id: me });
}
function yielded(root) {
  renderInto(root, () => h('div', { class: 'phone-stage phone-stage--center' },
    h('h1', { class: 'display' }, 'Aperto in un\'altra scheda'),
    h('p', { class: 'lead' }, 'Questa stanza è aperta anche in un\'altra scheda di questo browser, e si gioca da lì. Se vuoi giocare da qui, tocca il tasto.'),
    h('div', { class: 'phone-actions' }, button('Gioca da questa scheda', () => location.reload(), { kind: 'primary' }))));
}

// Scelta della faccina: la prima casella tiene le iniziali.
function avatarPicker(cur, onPick) {
  let sel = cur;
  const wrap = h('div', { class: 'avpick', role: 'radiogroup', 'aria-label': 'Il tuo gettone' });
  const paint = () => wrap.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', Number(b.dataset.i) === sel ? 'true' : 'false'));
  [-1, ...AVATAR.map((_, i) => i)].forEach((i) => {
    wrap.append(h('button', { type: 'button', class: 'avpick__b' + (i === -1 ? ' avpick__b--abc' : ''), role: 'radio', 'data-i': String(i), 'aria-label': i === -1 ? 'Iniziali' : 'Faccina ' + AVATAR[i],
      onClick: () => { sel = i; paint(); onPick(i); } }, i === -1 ? 'Aa' : AVATAR[i]));
  });
  paint();
  return h('fieldset', { class: 'avfield' }, h('legend', null, 'Il tuo gettone'), wrap);
}

// Interruttore semplice: il testo dice lo stato, aria-pressed lo dice al lettore di schermo.
function toggle(label, get, set) {
  const b = h('button', { type: 'button', class: 'switch', 'aria-pressed': get() ? 'true' : 'false' }, h('span', { class: 'switch__track', 'aria-hidden': 'true' }), label);
  b.addEventListener('click', () => { set(!get()); b.setAttribute('aria-pressed', get() ? 'true' : 'false'); });
  return b;
}

// Il tavolo usa un gioco che questo telefono non conosce: ha in memoria una versione vecchia del sito.
function staleBody() {
  return h('div', { class: 'phone-stage phone-stage--center' },
    h('h1', { class: 'display' }, 'Serve aggiornare'),
    h('p', { class: 'lead' }, 'Il tavolo ha una versione più nuova di Pazziatata. Ricarica e rientri al tuo posto.'),
    h('div', { class: 'phone-actions' }, button('Ricarica', () => location.reload(), { kind: 'primary' })));
}

// Se un gioco si inceppa, meglio un messaggio chiaro che una pagina bianca.
function brokenBody(err) {
  return h('div', { class: 'phone-stage phone-stage--center' },
    h('h1', { class: 'display' }, 'Qualcosa si è inceppato'),
    h('p', { class: 'lead' }, 'Ricarica: rientri al tuo posto e la partita continua.'),
    h('p', { class: 'hint' }, String(err && err.message || err).slice(0, 160)),
    h('div', { class: 'phone-actions' }, button('Ricarica', () => location.reload(), { kind: 'primary' })));
}
