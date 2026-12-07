// Rete di Pazziatata, su Firebase Realtime Database.
//
// Il telefono madre (host) tiene lo stato del gioco. Firebase fa solo da
// cassetta della posta tra il tavolo e i telefoni, quindi funziona su
// qualsiasi rete (Wi-Fi diverse, dati mobili).
//
// Struttura dei dati di una stanza:  g/<chiave del gruppo>/r/<CODICE>/
//   h/on            true finché il tavolo è collegato
//   p/<telefono>    presenza di ogni telefono, sparisce quando si scollega
//   u/<id>          messaggi dai telefoni al tavolo (il tavolo li cancella appena letti)
//   d/<telefono>/<id>  messaggi dal tavolo a un telefono (il telefono li cancella appena letti)
// Ogni messaggio è JSON in un campo "j": Firebase non conserva liste vuote
// né valori null, così i dati arrivano identici a come sono partiti.
//
// Per provare senza Firebase: ?net=local usa un finto database dentro il
// browser, condiviso tra le schede.

import { FIREBASE, APP_CHECK_SITE_KEY } from './config.js';

const useMock = () => new URLSearchParams(location.search).get('net') === 'local';

export function netReady() {
  return useMock() || !!(FIREBASE.apiKey && FIREBASE.databaseURL);
}

export function cleanKey(k) {
  return String(k || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '').slice(0, 40);
}

/* ---------------- bus: le poche operazioni che servono ---------------- */

let busPromise = null;
function getBus() {
  if (!busPromise) busPromise = useMock() ? Promise.resolve(mockBus()) : firebaseBus();
  return busPromise;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL(src, import.meta.url).href;
    s.onload = resolve;
    s.onerror = () => reject(new Error('script non caricato: ' + src));
    document.head.append(s);
  });
}

async function firebaseBus() {
  await loadScript('../vendor/firebase/firebase-app-compat.js');
  await loadScript('../vendor/firebase/firebase-database-compat.js');
  if (APP_CHECK_SITE_KEY) await loadScript('../vendor/firebase/firebase-app-check-compat.js');
  const fb = window.firebase;
  const app = fb.initializeApp(FIREBASE);
  if (APP_CHECK_SITE_KEY) app.appCheck().activate(APP_CHECK_SITE_KEY, true);
  const db = app.database();
  return {
    set: (path, v) => db.ref(path).set(v),
    push: (path, v) => db.ref(path).push(v),
    remove: (path) => db.ref(path).remove(),
    onChildAdded(path, cb, onErr) {
      const ref = db.ref(path);
      const fn = (snap) => cb(snap.key, snap.val());
      ref.on('child_added', fn, onErr);
      return () => ref.off('child_added', fn);
    },
    onChildRemoved(path, cb, onErr) {
      const ref = db.ref(path);
      const fn = (snap) => cb(snap.key, snap.val());
      ref.on('child_removed', fn, onErr);
      return () => ref.off('child_removed', fn);
    },
    onValue(path, cb, onErr) {
      const ref = db.ref(path);
      const fn = (snap) => cb(snap.val());
      ref.on('value', fn, onErr);
      return () => ref.off('value', fn);
    },
    onDisconnectRemove: (path) => db.ref(path).onDisconnect().remove(),
    onConnected(cb) {
      const ref = db.ref('.info/connected');
      const fn = (snap) => cb(snap.val() === true);
      ref.on('value', fn);
      return () => ref.off('value', fn);
    },
  };
}

const isDenied = (err) => !!err && /permission/i.test(String(err.code || err.message || err));

/* ---------------- HOST ---------------- */

export function createHostNet(code, key, { onReady, onConnect, onData, onClose, onError }) {
  const base = `g/${key}/r/${code}`;
  const conns = new Map();
  const offs = [];
  let dead = false;
  let bus = null;

  function conn(cid) {
    let c = conns.get(cid);
    if (!c) {
      c = { id: cid, send: (d) => { if (bus && !dead) bus.push(`${base}/d/${cid}`, { j: JSON.stringify(d) }).catch(() => {}); }, close() {} };
      conns.set(cid, c);
      onConnect && onConnect(c);
    }
    return c;
  }

  getBus().then(async (b) => {
    bus = b;
    if (dead) return;
    // La prova della chiave: se le regole rifiutano, la chiave è sbagliata.
    try {
      await bus.set(`${base}/h`, { on: true, at: Date.now() });
    } catch (err) {
      onError && onError({ type: isDenied(err) ? 'key' : 'network' });
      return;
    }
    bus.onDisconnectRemove(`${base}/h/on`);
    offs.push(bus.onConnected((ok) => {
      if (ok && !dead) { bus.set(`${base}/h/on`, true).catch(() => {}); bus.onDisconnectRemove(`${base}/h/on`); }
    }));
    offs.push(bus.onChildAdded(`${base}/u`, (id, m) => {
      bus.remove(`${base}/u/${id}`).catch(() => {});
      if (!m || !m.f || typeof m.j !== 'string') return;
      let data;
      try { data = JSON.parse(m.j); } catch (e) { return; }
      onData && onData(conn(m.f), data);
    }));
    offs.push(bus.onChildRemoved(`${base}/p`, (cid) => {
      const c = conns.get(cid);
      if (!c) return;
      conns.delete(cid);
      bus.remove(`${base}/d/${cid}`).catch(() => {});
      onClose && onClose(c);
    }));
    onReady && onReady();
  }).catch(() => onError && onError({ type: 'network' }));

  return {
    destroy() { dead = true; offs.forEach((f) => f()); },
    // Chiude la stanza e cancella tutti i suoi dati.
    async closeRoom() {
      dead = true;
      offs.forEach((f) => f());
      if (bus) await bus.remove(base).catch(() => {});
    },
  };
}

// Cancella le stanze aperte in passato da questo telefono e non chiuse.
export async function sweepRooms(key, codes) {
  if (!codes.length || !netReady()) return;
  const bus = await getBus();
  await Promise.all(codes.map((c) => bus.remove(`g/${key}/r/${c}`).catch(() => {})));
}

/* ---------------- GIOCATORE ---------------- */

export function createClientNet(code, key, { onOpen, onData, onStatus }) {
  const base = `g/${key}/r/${code}`;
  const cid = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  const offs = [];
  let bus = null;
  let hostOn = false;
  let stopped = false;
  const status = (s) => onStatus && onStatus(s);

  status('connecting');
  getBus().then((b) => {
    bus = b;
    if (stopped) return;
    const announce = () => {
      bus.set(`${base}/p/${cid}`, true).catch(() => {});
      bus.onDisconnectRemove(`${base}/p/${cid}`);
    };
    offs.push(bus.onConnected((ok) => {
      if (!ok) { status('offline'); return; }
      announce();
      if (hostOn) status('online');
    }));
    offs.push(bus.onChildAdded(`${base}/d/${cid}`, (id, m) => {
      bus.remove(`${base}/d/${cid}/${id}`).catch(() => {});
      if (!m || typeof m.j !== 'string') return;
      try { onData && onData(JSON.parse(m.j)); } catch (e) { /* messaggio rovinato: ignora */ }
    }));
    offs.push(bus.onValue(`${base}/h/on`, (on) => {
      const was = hostOn;
      hostOn = on === true;
      if (hostOn) {
        status('online');
        // ogni volta che il tavolo (ri)compare, ci si ripresenta
        if (!was) onOpen && onOpen();
      } else {
        status(was ? 'offline' : 'no-room');
      }
    }, (err) => status(isDenied(err) ? 'bad-key' : 'error')));
  }).catch(() => status('error'));

  return {
    send(d) { if (bus && !stopped) bus.push(`${base}/u`, { f: cid, j: JSON.stringify(d) }).catch(() => {}); },
    destroy() {
      stopped = true;
      offs.forEach((f) => f());
      if (bus) bus.remove(`${base}/p/${cid}`).catch(() => {});
    },
  };
}

/* ---------------- finto Firebase per le prove ----------------
   Un albero JSON in localStorage, condiviso tra le schede dello stesso browser.
   Riproduce solo quello che usa questo file: set, push, remove, child_added,
   child_removed, value, onDisconnect. La chiave "sbagliata" viene rifiutata,
   per provare la schermata di errore. */

function mockBus() {
  const KEY = 'pazziatata-mockdb';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const parts = (p) => p.split('/').filter(Boolean);
  const getAt = (tree, p) => parts(p).reduce((n, k) => (n && typeof n === 'object' ? n[k] : undefined), tree);
  function setAt(tree, p, v) {
    const ks = parts(p);
    const stack = [];
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) {
      if (!n[ks[i]] || typeof n[ks[i]] !== 'object') n[ks[i]] = {};
      stack.push([n, ks[i]]);
      n = n[ks[i]];
    }
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete n[last];
    else n[last] = JSON.parse(JSON.stringify(v));
    // come Firebase: i nodi vuoti spariscono
    for (let i = stack.length - 1; i >= 0; i--) {
      const [parent, k] = stack[i];
      if (parent[k] && typeof parent[k] === 'object' && !Object.keys(parent[k]).length) delete parent[k];
    }
  }
  const listeners = [];
  function notify() {
    const tree = load();
    for (const l of listeners.slice()) {
      const cur = getAt(tree, l.path);
      if (l.type === 'value') {
        const s = JSON.stringify(cur === undefined ? null : cur);
        if (s !== l.prev) { l.prev = s; l.cb(cur === undefined ? null : cur); }
      } else {
        const obj = cur && typeof cur === 'object' ? cur : {};
        const keys = Object.keys(obj).sort();
        if (l.type === 'added') for (const k of keys) if (!l.prev.has(k)) { l.prev.add(k); l.cb(k, obj[k]); }
        if (l.type === 'removed') for (const k of [...l.prev]) if (!(k in obj)) { l.cb(k, l.vals[k]); }
        if (l.type === 'added') for (const k of [...l.prev]) if (!(k in obj)) l.prev.delete(k);
        if (l.type === 'removed') { l.prev = new Set(keys); l.vals = { ...obj }; }
      }
    }
  }
  window.addEventListener('storage', (e) => { if (e.key === KEY) notify(); });
  const denied = (p) => /^g\/sbagliata\//.test(p);
  // Le schede scrivono a turno (Web Locks), altrimenti due scritture insieme si perderebbero.
  function write(p, v) {
    if (denied(p)) return Promise.reject({ code: 'PERMISSION_DENIED' });
    const apply = () => {
      const tree = load();
      setAt(tree, p, v);
      localStorage.setItem(KEY, JSON.stringify(tree));
      setTimeout(notify, 0);
    };
    if (navigator.locks) return navigator.locks.request(KEY, apply);
    apply();
    return Promise.resolve();
  }
  let seq = 0;
  const onDisc = new Set();
  window.addEventListener('pagehide', () => {
    const tree = load();
    onDisc.forEach((p) => setAt(tree, p, null));
    localStorage.setItem(KEY, JSON.stringify(tree));
  });
  function listen(type, path, cb, onErr) {
    if (denied(path)) { setTimeout(() => onErr && onErr({ code: 'PERMISSION_DENIED' }), 0); return () => {}; }
    const l = { type, path, cb, prev: type === 'value' ? undefined : new Set(), vals: {} };
    if (type === 'removed') {
      const cur = getAt(load(), path);
      const obj = cur && typeof cur === 'object' ? cur : {};
      l.prev = new Set(Object.keys(obj));
      l.vals = { ...obj };
    }
    listeners.push(l);
    setTimeout(notify, 0);
    return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
  }
  return {
    set: write,
    push(p, v) {
      const id = Date.now().toString(36).padStart(9, '0') + (seq++).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 6);
      return write(`${p}/${id}`, v);
    },
    remove: (p) => write(p, null),
    onChildAdded: (p, cb, e) => listen('added', p, cb, e),
    onChildRemoved: (p, cb, e) => listen('removed', p, cb, e),
    onValue: (p, cb, e) => listen('value', p, cb, e),
    onDisconnectRemove(p) { onDisc.add(p); return Promise.resolve(); },
    onConnected(cb) { setTimeout(() => cb(true), 0); return () => {}; },
  };
}
