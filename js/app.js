import { h, button, token, playerChip, renderInto, toast, snow, tickCountdowns, TOKEN_COLORS } from './ui.js';
import { createHostNet, createClientNet, netLabel } from './net.js';
import qrcode from '../vendor/qrcode.mjs';
import impostore from './games/impostore.js';
import doppia from './games/doppia.js';
import bugiardi from './games/bugiardi.js';
import onda from './games/onda.js';
import vietato from './games/vietato.js';
import chidinoi from './games/chidinoi.js';
import obbligo from './games/obbligo.js';
import dueverita from './games/dueverita.js';

const GAMES = [impostore, doppia, bugiardi, onda, vietato, chidinoi, obbligo, dueverita];
const G = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const MAX_PLAYERS = 16;
// Fasi di fine gioco: lì nevica.
const FINALE = { impostore: 'fine', doppia: 'fine', bugiardi: 'classifica', onda: 'vittoria', vietato: 'vittoria', dueverita: 'classifica' };
const isFinale = (gameId, phase) => !!gameId && FINALE[gameId] === phase;
const HOST_PID = 'H';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

/* ---------- utilità ---------- */

const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* spazio pieno o privato */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* */ } },
};

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
const cleanCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const cleanName = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14);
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

if (params.has('host')) startHost(cleanCode(params.get('host')));
else if (params.has('r')) startPlayer(cleanCode(params.get('r')));
else home();

/* ================= HOME ================= */

function home() {
  setTheme('lobby');
  const last = store.get('sgx-lasthost');
  const codeInput = h('input', { class: 'field field--code', maxlength: '4', placeholder: 'ABCD', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Codice della stanza' });
  codeInput.addEventListener('input', () => { codeInput.value = cleanCode(codeInput.value); });
  const join = (e) => {
    e.preventDefault();
    const c = cleanCode(codeInput.value);
    if (c.length !== 4) { toast('Il codice ha quattro lettere.'); return; }
    location.href = pageUrl({ r: c });
  };
  const open = () => { location.href = pageUrl({ host: newCode() }); };

  renderInto(app, () => h('main', { class: 'home' },
    h('div', { class: 'home__inner' },
      h('div', { class: 'home__stack', 'aria-hidden': 'true' },
        [0, 2, 1, 4, 3].map((c, i) => h('span', { class: 'home__chip', style: { '--tk': TOKEN_COLORS[c].bg, '--i': i } }))),
      h('h1', { class: 'display display--home' }, 'Pazziatata'),
      h('p', { class: 'lead' }, 'Un telefono fa da tavolo. Gli altri entrano dal QR e ognuno gioca dal suo.'),
      h('div', { class: 'home__actions' },
        button('Apri una stanza', open, { kind: 'primary' }),
        last ? button(`Riprendi la stanza ${last}`, () => { location.href = pageUrl({ host: last }); }, { kind: 'ghost' }) : null,
      ),
      h('form', { class: 'home__join', onSubmit: join },
        h('label', { class: 'small-title', for: 'code' }, 'Hai già un codice?'),
        h('div', { class: 'inline' }, Object.assign(codeInput, { id: 'code' }), h('button', { class: 'btn btn--dark', type: 'submit' }, 'Entra')),
      ),
      h('ul', { class: 'home__games' }, GAMES.map((g) => h('li', { class: 'home__game', 'data-game': g.id, 'data-theme': g.id },
        h('strong', null, g.name), h('span', null, g.blurb)))),
    )));
}

/* ================= HOST: il telefono madre ================= */

function startHost(code) {
  if (code.length !== 4) { location.href = pageUrl({}); return; }
  const KEY = 'sgx-host-' + code;
  store.set('sgx-lasthost', code);

  const S = store.get(KEY) || { code, players: [], gameId: null, gs: null, selected: 'impostore', settings: {} };
  S.players.forEach((p) => { if (p.id !== HOST_PID) p.connected = false; });

  const conns = new Map();   // pid -> conn
  const connPid = new Map(); // conn.id -> pid
  let netState = 'connecting';
  let net = null;
  let attempts = 0;
  let sheetOpen = false;
  let sheetPrev = { view: null };
  let confirmExit = false;
  let exitTimer = null;

  const sheet = h('div', { class: 'sheet', hidden: true, role: 'dialog', 'aria-label': 'Il tuo telefono' });
  document.body.append(sheet);

  const save = () => store.set(KEY, S);
  const live = () => S.players.filter((p) => !p.removed);
  const P = () => Object.fromEntries(S.players.map((p) => [p.id, { id: p.id, name: p.name, color: p.color, connected: p.connected, removed: !!p.removed }]));

  const ctx = () => ({
    P: P(),
    act: hostAct,
    toLobby,
    activeIds: () => live().filter((p) => p.connected).map((p) => p.id),
  });

  function settingsFor(id) {
    const g = G[id];
    const s = {};
    for (const st of g.settings || []) s[st.key] = (S.settings[id] && S.settings[id][st.key]) || st.def;
    return s;
  }

  function viewFor(pid) {
    const base = { code: S.code, me: pid, P: P(), gameId: S.gameId };
    if (!S.gameId) return { ...base, screen: 'lobby', selected: S.selected };
    return { ...base, screen: 'game', view: G[S.gameId].view(S.gs, pid, ctx()) };
  }

  function pushViews() {
    for (const p of live()) {
      if (p.id === HOST_PID) continue;
      const c = conns.get(p.id);
      if (c) c.send({ t: 'view', v: viewFor(p.id) });
    }
    if (sheetOpen) renderSheet();
  }

  function commit() { save(); renderBoard(); pushViews(); }

  function hostAct(a) {
    if (!S.gameId) return;
    G[S.gameId].host(S.gs, a, ctx());
    commit();
  }

  function playerAct(pid, a) {
    if (!S.gameId || !a) return;
    const res = G[S.gameId].action(S.gs, pid, a, ctx());
    if (res && res.error) {
      if (pid === HOST_PID) toast(res.error);
      else { const c = conns.get(pid); if (c) c.send({ t: 'error', msg: res.error }); }
    }
    commit();
  }

  function toLobby() { clearTimeout(exitTimer); S.gameId = null; S.gs = null; confirmExit = false; commit(); }

  function startGame() {
    const g = G[S.selected];
    const ids = ctx().activeIds();
    if (ids.length < g.min) { toast(`Per ${g.name} servono almeno ${g.min} giocatori.`); return; }
    S.gameId = g.id;
    S.gs = g.setup(ids, settingsFor(g.id), ctx());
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

  function addOrReturn(pid, name) {
    let p = S.players.find((x) => x.id === pid);
    if (p && p.removed) return { error: 'removed' };
    if (!p) {
      if (live().length >= MAX_PLAYERS) return { error: 'full' };
      p = { id: pid, name: uniqueName(cleanName(name)), color: nextColor(), connected: true };
      S.players.push(p);
    } else {
      p.connected = true;
      const n = cleanName(name);
      if (n && n !== p.name) p.name = uniqueName(n, p.id);
    }
    return { p };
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

  /* ---- rete ---- */
  function connectNet() {
    netState = 'connecting';
    net = createHostNet(code, {
      onReady() { netState = 'online'; attempts = 0; renderBoard(); },
      onConnect() { /* aspetta il messaggio join */ },
      onData(conn, d) {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'join') {
          const pid = String(d.pid || '').slice(0, 40);
          if (!pid || pid === HOST_PID) return;
          const r = addOrReturn(pid, d.name);
          if (r.error) { conn.send({ t: r.error }); return; }
          const old = conns.get(pid);
          if (old && old.id !== conn.id) connPid.delete(old.id);
          conns.set(pid, conn);
          connPid.set(conn.id, pid);
          commit();
          return;
        }
        const pid = connPid.get(conn.id);
        if (!pid) return;
        if (d.t === 'act') playerAct(pid, d.a);
        if (d.t === 'leave') removePlayer(pid);
      },
      onClose(conn) {
        const pid = connPid.get(conn.id);
        if (!pid) return;
        connPid.delete(conn.id);
        if (conns.get(pid) === conn) {
          conns.delete(pid);
          const p = S.players.find((x) => x.id === pid);
          if (p) p.connected = false;
          commit();
        }
      },
      onError(err) {
        const type = err && err.type;
        if (type === 'unavailable-id' && attempts < 8) {
          // capita ricaricando la pagina: il server ricorda ancora la vecchia stanza per qualche secondo
          attempts += 1;
          netState = 'connecting';
          renderBoard();
          try { net.destroy(); } catch (e) { /* */ }
          setTimeout(connectNet, 2500);
          return;
        }
        netState = type === 'unavailable-id' ? 'taken' : 'error';
        renderBoard();
      },
    });
  }

  /* ---- schermo principale ---- */
  function header() {
    const g = S.gameId ? G[S.gameId] : null;
    const hostIn = live().some((p) => p.id === HOST_PID);
    const dot = { online: 'Stanza aperta', connecting: 'Mi collego…', error: 'Connessione persa', taken: 'Codice occupato' }[netState];
    return h('header', { class: 'bar' },
      h('div', { class: 'bar__left' },
        h('span', { class: 'bar__brand' }, g ? g.name : 'Pazziatata'),
        h('span', { class: 'bar__status is-' + netState }, h('span', { class: 'dot', 'aria-hidden': 'true' }), `${dot}, stanza ${S.code}, ${netLabel()}`),
      ),
      h('div', { class: 'bar__right' },
        g && hostIn ? button('Il mio telefono', () => { sheetOpen = true; renderSheet(); }, { kind: 'dark' }) : null,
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

  function scoreStrip() {
    if (!S.gs || !S.gs.score) return null;
    const Pm = P();
    const ids = Object.keys(S.gs.score).filter((id) => Pm[id]).sort((a, b) => S.gs.score[b] - S.gs.score[a]);
    if (!ids.length) return null;
    return h('footer', { class: 'scores', 'aria-label': 'Punteggi' }, ids.map((id) => playerChip(Pm[id], { after: String(S.gs.score[id]) })));
  }

  function lobby() {
    const url = pageUrl({ r: S.code });
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const players = live();
    const g = G[S.selected];
    const ready = players.filter((p) => p.connected).length;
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

    return h('section', { class: 'lobby' },
      h('div', { class: 'ticket' },
        h('p', { class: 'ticket__top' }, 'Inquadra e entra'),
        h('div', { class: 'qr', html: qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }),
        h('p', { class: 'ticket__code', 'aria-label': 'Codice stanza ' + S.code.split('').join(' ') }, S.code),
        h('p', { class: 'note' }, 'Oppure apri questa pagina e scrivi il codice.'),
        button('Copia il link', copy, { kind: 'ghost' }),
      ),
      h('div', { class: 'lobby__side' },
        h('h2', { class: 'small-title' }, players.length ? `Al tavolo: ${players.length}` : 'Ancora nessuno al tavolo'),
        players.length
          ? h('ul', { class: 'roster' }, players.map((p) => h('li', { class: 'roster__item' },
            playerChip(p, { after: p.id === HOST_PID ? 'da qui' : (p.connected ? null : 'fuori') }),
            h('button', { class: 'roster__x', type: 'button', 'aria-label': `Togli ${p.name}`, onClick: () => removePlayer(p.id) }, '×'))))
          : h('p', { class: 'note' }, 'Fate inquadrare il QR. I nomi compaiono qui.'),
        hostIn ? null : h('form', { class: 'inline inline--host', onSubmit: joinHost },
          hostName, h('button', { class: 'btn btn--dark', type: 'submit' }, 'Gioco anch\'io da qui')),

        h('h2', { class: 'small-title' }, 'Si gioca a'),
        h('div', { class: 'picker', role: 'radiogroup' }, GAMES.map((x) => h('button', {
          type: 'button', role: 'radio', 'aria-checked': x.id === S.selected ? 'true' : 'false',
          class: 'pick' + (x.id === S.selected ? ' is-on' : ''), 'data-game': x.id, 'data-theme': x.id,
          onClick: () => { S.selected = x.id; commit(); },
        }, h('strong', { class: 'pick__name' }, x.name), h('span', { class: 'pick__blurb' }, x.blurb), h('span', { class: 'pick__min' }, `da ${x.min} giocatori`)))),

        (g.settings || []).length ? h('div', { class: 'settings' }, g.settings.map((st) => {
          const sel = h('select', { class: 'field field--select', id: 'st-' + st.key, onChange: (e) => { S.settings[g.id] = { ...(S.settings[g.id] || {}), [st.key]: e.target.value }; save(); } },
            st.options.map(([v, l]) => h('option', { value: v, selected: settingsFor(g.id)[st.key] === v ? true : null }, l)));
          return h('label', { class: 'setting', for: 'st-' + st.key }, h('span', null, st.label), sel);
        })) : null,

        h('details', { class: 'rules' }, h('summary', null, `Come si gioca a ${g.name}`), h('ol', null, g.rules.map((r) => h('li', null, r)))),

        h('div', { class: 'actions' },
          button(`Inizia ${g.name}`, startGame, { kind: 'primary', disabled: ready < g.min }),
          ready < g.min ? h('p', { class: 'note' }, `Servono almeno ${g.min} giocatori collegati. Adesso: ${ready}.`) : null),
      ),
    );
  }

  let lastFinale = null;
  function renderBoard() {
    setTheme(S.gameId || 'lobby');
    const fin = S.gs && isFinale(S.gameId, S.gs.phase) ? `${S.gameId}:${S.gs.round || 0}:${S.gs.word || S.gs.pair || ''}` : null;
    if (fin && fin !== lastFinale) snow();
    lastFinale = fin;
    renderInto(app, () => h('div', { class: 'board' },
      header(),
      h('main', { class: 'board__main' }, S.gameId ? G[S.gameId].board(S.gs, ctx()) : lobby()),
      S.gameId ? scoreStrip() : null,
    ));
  }

  function renderSheet() {
    if (!sheetOpen) { sheet.hidden = true; return; }
    sheet.hidden = false;
    sheet.dataset.theme = S.gameId || 'lobby';
    const v = viewFor(HOST_PID);
    let body = sheet.querySelector('.sheet__body');
    if (!body) {
      renderInto(sheet, () => h('div', { class: 'sheet__panel' },
        h('div', { class: 'sheet__top' },
          h('span', { class: 'small-title' }, 'Solo per i tuoi occhi'),
          button('Chiudi', () => { sheetOpen = false; sheet.hidden = true; sheetPrev = { view: null }; sheet.replaceChildren(); }, { kind: 'dark' })),
        h('div', { class: 'sheet__body phone' })));
      body = sheet.querySelector('.sheet__body');
    }
    renderPhone(body, v, sheetPrev, (a) => playerAct(HOST_PID, a), 'online');
  }

  setInterval(() => {
    if (S.gameId && G[S.gameId].tick && G[S.gameId].tick(S.gs, Date.now())) commit();
  }, 250);

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  window.addEventListener('beforeunload', (e) => { if (live().length) { e.preventDefault(); e.returnValue = ''; } });
  keepAwake();
  renderBoard();
  connectNet();
}

/* ================= GIOCATORE ================= */

function startPlayer(code) {
  if (code.length !== 4) { location.href = pageUrl({}); return; }
  setTheme('lobby');
  // "slot" serve solo per provare più giocatori nello stesso browser
  const slot = params.get('slot') ? '-' + params.get('slot') : '';
  const pidKey = 'sgx-pid-' + code + slot;
  let pid = store.get(pidKey);
  if (!pid) { pid = rid(); store.set(pidKey, pid); }
  let name = store.get('sgx-name' + slot);
  let status = 'connecting';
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
    const input = h('input', { class: 'field', maxlength: '14', placeholder: 'Il tuo nome', autocomplete: 'nickname', value: name || '', 'aria-label': 'Il tuo nome', enterkeyhint: 'go' });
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
      input,
      h('button', { class: 'btn btn--primary', type: 'submit' }, 'Entra'),
    ));
    setTimeout(() => input.focus(), 50);
  }

  function send(a) { if (net) net.send({ t: 'act', a }); }

  function show() {
    if (lastView) renderPhone(shell, lastView, prev, send, status);
    else if (status === 'no-room') waiting('Stanza non trovata', `Nessuna stanza ${code} aperta. Controlla il codice: riprovo da solo ogni pochi secondi.`);
    else waiting('Mi collego', `Entro nella stanza ${code}…`);
  }

  function connect() {
    show();
    net = createClientNet(code, {
      onOpen() { net.send({ t: 'join', pid, name }); },
      onStatus(s) {
        const was = status;
        status = s;
        if (was !== s) {
          const bar = shell.querySelector('.pbar__status');
          if (bar && lastView) { bar.className = 'pbar__status is-' + s; bar.lastChild.textContent = s === 'online' ? code : 'Riconnessione…'; }
          else show();
        }
      },
      onData(d) {
        if (!d) return;
        if (d.t === 'view') { lastView = d.v; setTheme(d.v.gameId || 'lobby'); show(); }
        if (d.t === 'error') toast(d.msg);
        if (d.t === 'full') { net.destroy(); waiting('Stanza piena', 'Ci sono già 16 giocatori. Aspetta il prossimo giro.'); }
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

function renderPhone(root, v, prev, send, status) {
  if (v.screen === 'game' && prev.view && prev.view.screen === 'game' && prev.view.gameId === v.gameId && v.view && prev.view.view) {
    const g = G[v.gameId];
    if (g.patchPhone && g.patchPhone(root, v.view, prev.view.view)) { prev.view = v; return; }
  }
  const wasFinale = prev.view && prev.view.view && isFinale(prev.view.gameId, prev.view.view.phase);
  if (v.view && isFinale(v.gameId, v.view.phase) && !wasFinale) snow();
  prev.view = v;
  const me = v.P[v.me];
  root.dataset.theme = v.gameId || 'lobby';
  renderInto(root, () => h('div', { class: 'pwrap' },
    h('header', { class: 'pbar' },
      me ? playerChip(me) : null,
      h('span', { class: 'pbar__status is-' + (status || 'online') }, h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', null, status === 'online' || !status ? v.code : 'Riconnessione…')),
    ),
    h('main', { class: 'pbody' }, phoneBody(v, send)),
  ));
  announce(root);
}

function phoneBody(v, send) {
  if (v.screen === 'lobby') {
    const g = G[v.selected];
    const others = Object.values(v.P).filter((p) => !p.removed && p.id !== v.me);
    const me = v.P[v.me];
    return h('div', { class: 'phone-stage' },
      h('div', { class: 'spot' }, token(me, { size: 'xl' })),
      h('h1', { class: 'display' }, `Ci sei, ${me.name}.`),
      h('p', { class: 'lead' }, 'Si parte dallo schermo principale quando ci sono tutti.'),
      others.length ? h('div', { class: 'tokens tokens--tight' }, others.map((p) => token(p, { size: 'sm' }))) : null,
      h('div', { class: 'next-game', 'data-game': g.id },
        h('p', { class: 'kicker' }, 'Prossimo gioco'),
        h('h2', { class: 'phone-title' }, g.name),
        h('ol', { class: 'rules-list' }, g.rules.map((r) => h('li', null, r)))),
    );
  }
  if (!v.view) {
    return h('div', { class: 'phone-stage phone-stage--center' },
      h('h1', { class: 'display' }, 'Entri al prossimo giro'),
      h('p', { class: 'lead' }, 'Questo round è già partito. Guarda lo schermo e preparati.'));
  }
  return G[v.gameId].phone(v.view, send, { P: v.P, me: v.me });
}
