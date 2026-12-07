// Rete di Pazziatata, su Firebase Realtime Database.
//
// Il telefono madre (host) tiene lo stato del gioco. Firebase fa solo da
// cassetta della posta tra il tavolo e i telefoni, quindi funziona su
// qualsiasi rete (Wi-Fi diverse, dati mobili).
//
// Struttura dei dati di una stanza (CODICE = 6 lettere):  r/<CODICE>/
//   k               la chiave del gruppo, scritta una volta dal telefono madre.
//                   Nessuno la può leggere: serve solo alle regole per dire
//                   "questa stanza l'ha aperta qualcuno del gruppo".
//   x/h/on          true finché il tavolo è collegato
//   x/p/<telefono>  presenza di ogni telefono, sparisce quando si scollega
//   x/u/<id>        messaggi dai telefoni al tavolo (il tavolo li cancella appena letti)
//   x/d/<telefono>/<id>  messaggi dal tavolo a un telefono (cancellati appena letti)
// I giocatori conoscono solo il codice della stanza, mai la chiave del gruppo.
// Ogni messaggio è JSON in un campo "j": Firebase non conserva liste vuote
// né valori null, così i dati arrivano identici a come sono partiti.
//
// Per provare senza Firebase: ?net=local usa un finto database dentro il
// browser, condiviso tra le schede, che imita anche le regole.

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
    update: (obj) => db.ref().update(obj),
    get: (path) => db.ref(path).get().then((snap) => snap.val()),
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

export function createHostNet(code, key, resume, { onReady, onConnect, onData, onClose, onError }) {
  const room = `r/${code}`;
  const base = `${room}/x`;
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

  // Registra la stanza con la chiave del gruppo. Le regole accettano solo una chiave valida
  // e solo se la stanza non esiste già. Se viene rifiutata, capiamo perché.
  async function claim() {
    try {
      await bus.set(`${room}/k`, key);
      return 'ok';
    } catch (err) {
      if (!isDenied(err)) return 'network';
    }
    let exists = false;
    try { await bus.get(`${base}/h`); exists = true; } catch (e) { exists = false; }
    if (exists) return resume ? 'ok' : 'taken';
    return 'key';
  }

  getBus().then(async (b) => {
    bus = b;
    if (dead) return;
    const r = await claim();
    if (r !== 'ok') { onError && onError({ type: r }); return; }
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
    // Chiude la stanza e cancella tutti i suoi dati, chiave compresa.
    async closeRoom() {
      dead = true;
      offs.forEach((f) => f());
      if (bus) await bus.update({ [`${room}/x`]: null, [`${room}/k`]: null }).catch(() => {});
    },
  };
}

// Cancella le stanze aperte in passato da questo telefono e non chiuse.
export async function sweepRooms(codes) {
  if (!codes.length || !netReady()) return;
  const bus = await getBus();
  await Promise.all(codes.map((c) => bus.update({ [`r/${c}/x`]: null, [`r/${c}/k`]: null }).catch(() => {})));
}

/* ---------------- GIOCATORE ---------------- */

export function createClientNet(code, { onOpen, onData, onStatus }) {
  const base = `r/${code}/x`;
  const cid = 'c' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  const offs = [];
  let bus = null;
  let hostOn = false;
  let stopped = false;
  let hostOff = null;
  let retry = null;
  const status = (s) => onStatus && onStatus(s);

  // Ascolta se il tavolo è collegato. Se la stanza non esiste (ancora) le regole
  // rifiutano la lettura: si riprova ogni pochi secondi, così si entra appena apre.
  function watchHost() {
    if (stopped) return;
    if (hostOff) hostOff();
    hostOff = bus.onValue(`${base}/h/on`, (on) => {
      const was = hostOn;
      hostOn = on === true;
      if (hostOn) {
        status('online');
        if (!was) onOpen && onOpen();
      } else {
        status(was ? 'offline' : 'no-room');
      }
    }, () => {
      const was = hostOn;
      hostOn = false;
      status(was ? 'offline' : 'no-room');
      clearTimeout(retry);
      retry = setTimeout(() => { watchInbox(); watchHost(); }, 3000);
    });
  }

  let inboxOff = null;
  function watchInbox() {
    if (stopped) return;
    if (inboxOff) inboxOff();
    inboxOff = bus.onChildAdded(`${base}/d/${cid}`, (id, m) => {
      bus.remove(`${base}/d/${cid}/${id}`).catch(() => {});
      if (!m || typeof m.j !== 'string') return;
      try { onData && onData(JSON.parse(m.j)); } catch (e) { /* messaggio rovinato: ignora */ }
    }, () => {});
  }

  status('connecting');
  getBus().then((b) => {
    bus = b;
    if (stopped) return;
    offs.push(bus.onConnected((ok) => {
      if (!ok) { status('offline'); return; }
      bus.set(`${base}/p/${cid}`, true).then(() => bus.onDisconnectRemove(`${base}/p/${cid}`)).catch(() => {});
      if (hostOn) status('online');
    }));
    watchInbox();
    watchHost();
  }).catch(() => status('error'));

  return {
    send(d) {
      if (!bus || stopped) return;
      bus.set(`${base}/p/${cid}`, true).catch(() => {});
      bus.push(`${base}/u`, { f: cid, j: JSON.stringify(d) }).catch(() => {});
    },
    destroy() {
      stopped = true;
      clearTimeout(retry);
      offs.forEach((f) => f());
      if (hostOff) hostOff();
      if (inboxOff) inboxOff();
      if (bus) bus.remove(`${base}/p/${cid}`).catch(() => {});
    },
  };
}

/* ---------------- finto Firebase per le prove ----------------
   Un albero JSON in localStorage, condiviso tra le schede dello stesso browser.
   Riproduce quello che usa questo file e le regole principali:
   - la chiave della stanza si scrive solo se valida e se la stanza non esiste
     (sono valide tutte le chiavi tranne "sbagliata");
   - i dati di una stanza si leggono e si scrivono solo se la stanza esiste. */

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
    for (let i = stack.length - 1; i >= 0; i--) {
      const [parent, k] = stack[i];
      if (parent[k] && typeof parent[k] === 'object' && !Object.keys(parent[k]).length) delete parent[k];
    }
  }
  const roomOf = (p) => { const m = /^r\/([A-Z]{6})\/(k|x)(\/|$)/.exec(p); return m ? { code: m[1], part: m[2] } : null; };
  function allowed(tree, p, v) {
    const r = roomOf(p);
    if (!r) return false;
    const k = getAt(tree, `r/${r.code}/k`);
    if (r.part === 'k') {
      if (v === null) return true;
      return k === undefined && typeof v === 'string' && v !== 'sbagliata';
    }
    return k !== undefined || v === null;
  }
  const readable = (p) => { const r = roomOf(p); return !!r && r.part === 'x' && getAt(load(), `r/${r.code}/k`) !== undefined; };

  const listeners = [];
  function notify() {
    const tree = load();
    for (const l of listeners.slice()) {
      if (!readable(l.path)) {
        // come Firebase: se i permessi spariscono, l'ascolto viene annullato con un errore
        const i = listeners.indexOf(l);
        if (i >= 0) listeners.splice(i, 1);
        if (l.onErr) l.onErr({ code: 'PERMISSION_DENIED' });
        continue;
      }
      const cur = getAt(tree, l.path);
      if (l.type === 'value') {
        const s = JSON.stringify(cur === undefined ? null : cur);
        if (s !== l.prev) { l.prev = s; l.cb(cur === undefined ? null : cur); }
      } else {
        const obj = cur && typeof cur === 'object' ? cur : {};
        const keys = Object.keys(obj).sort();
        if (l.type === 'added') {
          for (const k of keys) if (!l.prev.has(k)) { l.prev.add(k); l.cb(k, obj[k]); }
          for (const k of [...l.prev]) if (!(k in obj)) l.prev.delete(k);
        } else {
          for (const k of [...l.prev]) if (!(k in obj)) l.cb(k, l.vals[k]);
          l.prev = new Set(keys);
          l.vals = { ...obj };
        }
      }
    }
  }
  window.addEventListener('storage', (e) => { if (e.key === KEY) notify(); });

  // Le schede scrivono a turno (Web Locks), altrimenti due scritture insieme si perderebbero.
  function writeMany(entries) {
    const apply = () => {
      const tree = load();
      // come un update di Firebase: si controllano tutte le scritture prima di applicarle
      const probe = JSON.parse(JSON.stringify(tree));
      for (const [p, v] of entries) {
        if (!allowed(probe, p, v)) throw { code: 'PERMISSION_DENIED' };
        setAt(probe, p, v);
      }
      localStorage.setItem(KEY, JSON.stringify(probe));
      setTimeout(notify, 0);
    };
    if (navigator.locks) return navigator.locks.request(KEY, apply);
    try { apply(); return Promise.resolve(); } catch (e) { return Promise.reject(e); }
  }
  let seq = 0;
  const onDisc = new Set();
  window.addEventListener('pagehide', () => {
    const tree = load();
    onDisc.forEach((p) => setAt(tree, p, null));
    localStorage.setItem(KEY, JSON.stringify(tree));
  });
  function listen(type, path, cb, onErr) {
    const l = { type, path, cb, onErr, prev: type === 'value' ? undefined : new Set(), vals: {} };
    if (!readable(path)) { setTimeout(() => onErr && onErr({ code: 'PERMISSION_DENIED' }), 0); return () => {}; }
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
    set: (p, v) => writeMany([[p, v]]),
    update: (obj) => writeMany(Object.entries(obj)),
    get(p) {
      if (!readable(p)) return Promise.reject({ code: 'PERMISSION_DENIED' });
      const v = getAt(load(), p);
      return Promise.resolve(v === undefined ? null : v);
    },
    push(p, v) {
      const id = Date.now().toString(36).padStart(9, '0') + (seq++).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 6);
      return writeMany([[`${p}/${id}`, v]]);
    },
    remove: (p) => writeMany([[p, null]]),
    onChildAdded: (p, cb, e) => listen('added', p, cb, e),
    onChildRemoved: (p, cb, e) => listen('removed', p, cb, e),
    onValue: (p, cb, e) => listen('value', p, cb, e),
    onDisconnectRemove(p) { onDisc.add(p); return Promise.resolve(); },
    onConnected(cb) { setTimeout(() => cb(true), 0); return () => {}; },
  };
}
