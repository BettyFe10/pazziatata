// Rete di Pazziatata, su Firebase Realtime Database.
//
// Il telefono madre (host) tiene lo stato del gioco. Firebase fa solo da
// cassetta della posta tra il tavolo e i telefoni, quindi funziona su
// qualsiasi rete (Wi-Fi diverse, dati mobili).
//
// Ogni telefono entra in Firebase con un'identità anonima (nessun dato
// personale: è solo un numero a caso che resta su quel telefono). Le regole
// usano quell'identità per fare in modo che:
//   - solo chi ha aperto la stanza (il proprietario) legga i messaggi dei giocatori;
//   - ogni telefono legga solo i messaggi indirizzati a lui;
//   - nessuno possa mandare mosse a nome di un altro.
//
// Struttura di una stanza (CODICE = 6 lettere):  r/<CODICE>/
//   k               chiave del gruppo (nessuno la può leggere)
//   o               identità del proprietario (la legge solo lui)
//   x/h/on          true finché il tavolo è collegato
//   x/p/<id>        presenza di ogni telefono
//   x/u/<msg>       messaggi dai telefoni al tavolo (li legge solo il proprietario)
//   x/d/<id>/<msg>  messaggi dal tavolo a un telefono (li legge solo quel telefono)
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
  await loadScript('../vendor/firebase/firebase-auth-compat.js');
  await loadScript('../vendor/firebase/firebase-database-compat.js');
  if (APP_CHECK_SITE_KEY) await loadScript('../vendor/firebase/firebase-app-check-compat.js');
  const fb = window.firebase;
  const app = fb.initializeApp(FIREBASE);
  if (APP_CHECK_SITE_KEY) app.appCheck().activate(APP_CHECK_SITE_KEY, true);
  // identità anonima: resta sul telefono, quindi ricaricando la pagina si è sempre "lo stesso"
  const auth = app.auth();
  const user = await new Promise((resolve) => { const off = auth.onAuthStateChanged((u) => { off(); resolve(u); }); });
  let uid = user && user.uid;
  if (!uid) {
    try {
      const cred = await auth.signInAnonymously();
      uid = cred.user.uid;
    } catch (err) {
      const e = new Error('accesso anonimo non riuscito');
      e.type = /operation-not-allowed|admin-restricted/.test(String(err && err.code)) ? 'auth-off' : 'network';
      throw e;
    }
  }
  const db = app.database();
  return {
    uid,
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

export function createHostNet(code, key, resume, { onReady, onConnect, onData, onClose, onError, onStatus }) {
  const room = `r/${code}`;
  const base = `${room}/x`;
  const conns = new Map();
  const offs = [];
  let dead = false;
  let bus = null;

  function conn(uid) {
    let c = conns.get(uid);
    if (!c) {
      c = { id: uid, send: (d) => { if (bus && !dead) bus.push(`${base}/d/${uid}`, { j: JSON.stringify(d) }).catch(() => {}); }, close() {} };
      conns.set(uid, c);
      onConnect && onConnect(c);
    }
    return c;
  }

  // Registra la stanza: chiave del gruppo + proprietario, in un colpo solo.
  // Se le regole rifiutano, si capisce perché: stanza nostra (si riprende),
  // stanza di qualcun altro (codice occupato) o chiave sbagliata.
  async function claim() {
    try {
      await bus.update({ [`${room}/k`]: key, [`${room}/o`]: bus.uid });
      return 'ok';
    } catch (err) {
      if (!isDenied(err)) return 'network';
    }
    try {
      const owner = await bus.get(`${room}/o`);
      if (owner === bus.uid) return 'ok';
    } catch (e) { /* non è nostra */ }
    try { await bus.get(`${base}/h`); return 'taken'; } catch (e) { /* la stanza non esiste */ }
    return 'key';
  }

  // (Ri)prende la stanza e dice ai telefoni che il tavolo c'è. Serve all'inizio, ma anche dopo:
  // se il tablet dorme, perde la rete o la stanza viene cancellata da un'altra scheda, il tavolo
  // continuava a mostrare "Stanza aperta" mentre i telefoni non entravano più.
  let fixing = null;
  let heal = () => {};
  function ensure() {
    if (fixing) return fixing;
    fixing = (async () => {
      const r = await claim();
      if (r !== 'ok') { if (r !== 'network') onError && onError({ type: r }); return false; }
      try { await bus.set(`${base}/h`, { on: true, at: Date.now() }); } catch (err) { return false; }
      bus.onDisconnectRemove(`${base}/h/on`);
      return true;
    })().finally(() => { fixing = null; });
    return fixing;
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
    let first = true;
    offs.push(bus.onConnected((ok) => {
      if (dead) return;
      if (first) { first = false; if (ok) return; }
      if (!ok) { onStatus && onStatus('offline'); return; }
      heal();
    }));
    // ogni 30 secondi: la stanza è ancora mia? (una lettura sola, costa niente)
    const health = setInterval(async () => {
      if (dead) return;
      let owner = null;
      try { owner = await bus.get(`${room}/o`); } catch (e) { owner = null; }
      if (owner !== bus.uid) heal();
    }, 30000);
    offs.push(() => clearInterval(health));
    // Le due "cassette" del tavolo: messaggi dai telefoni e presenze. Se la stanza sparisce,
    // Firebase annulla questi ascolti: dopo averla ripresa vanno riaperti, se no il tavolo è sordo.
    let ears = [];
    const listen = () => {
      ears.forEach((f) => f());
      ears = [
        bus.onChildAdded(`${base}/u`, (id, m) => {
          bus.remove(`${base}/u/${id}`).catch(() => {});
          if (!m || !m.f || typeof m.j !== 'string') return;
          let data;
          try { data = JSON.parse(m.j); } catch (e) { return; }
          onData && onData(conn(m.f), data);
        }, () => heal()),
        bus.onChildRemoved(`${base}/p`, (uid) => {
          const c = conns.get(uid);
          if (!c) return;
          conns.delete(uid);
          bus.remove(`${base}/d/${uid}`).catch(() => {});
          onClose && onClose(c);
        }, () => {}),
      ];
    };
    offs.push(() => ears.forEach((f) => f()));
    listen();
    let healT = null;
    heal = () => {
      if (dead || healT) return;
      onStatus && onStatus('offline');
      healT = setTimeout(async () => {
        healT = null;
        const fine = await ensure();
        if (dead) return;
        if (fine) listen();
        onStatus && onStatus(fine ? 'online' : 'offline');
        if (!fine) heal();
      }, 1500);
    };
    onReady && onReady();
  }).catch((err) => onError && onError({ type: (err && err.type) || 'network' }));

  return {
    destroy() { dead = true; offs.forEach((f) => f()); },
    // Chiude la stanza e cancella tutti i suoi dati, chiave e proprietario compresi.
    async closeRoom() {
      dead = true;
      offs.forEach((f) => f());
      if (bus) await bus.update({ [`${room}/x`]: null, [`${room}/k`]: null, [`${room}/o`]: null }).catch(() => {});
    },
  };
}

// Cancella le stanze aperte in passato da questo telefono e non chiuse.
export async function sweepRooms(codes) {
  if (!codes.length || !netReady()) return;
  try {
    const bus = await getBus();
    await Promise.all(codes.map((c) => bus.update({ [`r/${c}/x`]: null, [`r/${c}/k`]: null, [`r/${c}/o`]: null }).catch(() => {})));
  } catch (e) { /* si riproverà la prossima volta */ }
}

/* ---------------- GIOCATORE ---------------- */

export function createClientNet(code, { onOpen, onData, onStatus }) {
  const base = `r/${code}/x`;
  const offs = [];
  let bus = null;
  let me = null;
  let hostOn = false;
  let stopped = false;
  let hostOff = null;
  let inboxOff = null;
  let retry = null;
  const status = (s) => onStatus && onStatus(s);

  function announce() {
    bus.set(`${base}/p/${me}`, true).then(() => bus.onDisconnectRemove(`${base}/p/${me}`)).catch(() => {});
  }

  // Ascolta se il tavolo è collegato. Se la stanza non esiste (ancora) le regole
  // rifiutano la lettura: si riprova ogni pochi secondi, così si entra appena apre.
  function watchHost() {
    if (stopped) return;
    if (hostOff) hostOff();
    hostOff = bus.onValue(`${base}/h/on`, (on) => {
      const was = hostOn;
      hostOn = on === true;
      if (hostOn) {
        if (!was) { announce(); watchInbox(); }
        status('online');
        if (!was) onOpen && onOpen();
      } else {
        status(was ? 'host-away' : 'no-room');
      }
    }, () => {
      const was = hostOn;
      hostOn = false;
      status(was ? 'host-away' : 'no-room');
      clearTimeout(retry);
      retry = setTimeout(watchHost, 3000);
    });
  }

  function watchInbox() {
    if (stopped) return;
    if (inboxOff) inboxOff();
    inboxOff = bus.onChildAdded(`${base}/d/${me}`, (id, m) => {
      bus.remove(`${base}/d/${me}/${id}`).catch(() => {});
      if (!m || typeof m.j !== 'string') return;
      try { onData && onData(JSON.parse(m.j)); } catch (e) { /* messaggio rovinato: ignora */ }
    }, () => {});
  }

  status('connecting');
  getBus().then((b) => {
    bus = b;
    me = b.uid;
    if (stopped) return;
    offs.push(bus.onConnected((ok) => {
      if (!ok) { status('offline'); return; }
      // Di ritorno dallo stand-by o da un'altra app: ci si ripresenta al tavolo, che rimanda la schermata.
      if (hostOn) { announce(); status('online'); onOpen && onOpen(); }
    }));
    watchHost();
  }).catch((err) => status(err && err.type === 'auth-off' ? 'auth-off' : 'error'));

  return {
    send(d) {
      if (!bus || stopped) return;
      bus.push(`${base}/u`, { f: me, j: JSON.stringify(d) }).catch(() => {});
    },
    destroy() {
      stopped = true;
      clearTimeout(retry);
      offs.forEach((f) => f());
      if (hostOff) hostOff();
      if (inboxOff) inboxOff();
      if (bus && me) bus.remove(`${base}/p/${me}`).catch(() => {});
    },
  };
}

/* ---------------- finto Firebase per le prove ----------------
   Un albero JSON in localStorage, condiviso tra le schede dello stesso browser.
   Ogni scheda ha la sua identità (come un telefono diverso). Riproduce le
   stesse regole di firebase-rules.json, così i test verificano anche quelle.
   Chiave valida: qualsiasi tranne "sbagliata". */

function mockBus() {
  const KEY = 'pazziatata-mockdb';
  let uid = sessionStorage.getItem('pazziatata-mock-uid');
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 12); sessionStorage.setItem('pazziatata-mock-uid', uid); }
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  // Per le prove: simula il telefono in stand-by (il server toglie la presenza) e il ritorno.
  const connCbs = [];
  window.__mockStandby = () => { onDisc.forEach((x) => writeMany([[x, null]])); connCbs.forEach((cb) => cb(false)); };
  window.__mockRitorno = () => connCbs.forEach((cb) => cb(true));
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
  const has = (x) => x !== undefined && x !== null;

  // Stesse condizioni delle regole vere (firebase-rules.json).
  function canWrite(old, neu, p, v) {
    const m = /^r\/([A-Z]{6})\/(.*)$/.exec(p);
    if (!m) return false;
    const R = `r/${m[1]}`;
    const rest = m[2];
    const owner = getAt(old, `${R}/o`);
    const isOwner = owner === uid;
    const kOld = getAt(old, `${R}/k`);
    if (rest === 'k') {
      if (!has(kOld)) return typeof v === 'string' && v !== 'sbagliata' && v.length <= 40 && getAt(neu, `${R}/o`) === uid;
      return v === null && isOwner;
    }
    if (rest === 'o') {
      if (!has(owner)) return v === uid && has(getAt(neu, `${R}/k`));
      return v === null && isOwner;
    }
    if (rest === 'x') return v === null && isOwner;
    let q;
    if (/^x\/h(\/.*)?$/.test(rest)) return isOwner;
    if ((q = /^x\/p\/([^/]+)$/.exec(rest))) return q[1] === uid && (v === true ? has(kOld) : v === null);
    if (/^x\/u\/([^/]+)$/.test(rest)) {
      if (v === null) return isOwner;
      return has(kOld) && !has(getAt(old, `${R}/${rest}`)) && !!v && v.f === uid && typeof v.j === 'string' && v.j.length <= 4000;
    }
    if (/^x\/d\/([^/]+)$/.test(rest)) return v === null && isOwner;
    if ((q = /^x\/d\/([^/]+)\/([^/]+)$/.exec(rest))) {
      if (v === null) return isOwner || q[1] === uid;
      return isOwner && typeof v.j === 'string' && v.j.length <= 50000;
    }
    return false;
  }
  function canRead(p) {
    const tree = load();
    const m = /^r\/([A-Z]{6})\/(.*)$/.exec(p);
    if (!m) return false;
    const R = `r/${m[1]}`;
    const rest = m[2];
    const isOwner = getAt(tree, `${R}/o`) === uid;
    if (rest === 'o') return isOwner;
    if (/^x\/h(\/.*)?$/.test(rest)) return has(getAt(tree, `${R}/k`));
    if (/^x\/(u|p)(\/.*)?$/.test(rest)) return isOwner;
    const d = /^x\/d\/([^/]+)(\/.*)?$/.exec(rest);
    if (d) return d[1] === uid;
    return false;
  }

  const listeners = [];
  function notify() {
    const tree = load();
    for (const l of listeners.slice()) {
      if (!canRead(l.path)) {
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
      const old = load();
      const neu = JSON.parse(JSON.stringify(old));
      for (const [p, v] of entries) setAt(neu, p, v);
      for (const [p, v] of entries) if (!canWrite(old, neu, p, v)) throw { code: 'PERMISSION_DENIED' };
      localStorage.setItem(KEY, JSON.stringify(neu));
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
    if (!canRead(path)) { setTimeout(() => onErr && onErr({ code: 'PERMISSION_DENIED' }), 0); return () => {}; }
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
    uid,
    set: (p, v) => writeMany([[p, v]]),
    update: (obj) => writeMany(Object.entries(obj)),
    get(p) {
      if (!canRead(p)) return Promise.reject({ code: 'PERMISSION_DENIED' });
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
    onConnected(cb) { connCbs.push(cb); setTimeout(() => cb(true), 0); return () => {}; },
  };
}

// Solo per le prove automatiche (test/): dà accesso diretto al database finto.
export const _testBus = () => (useMock() ? getBus() : Promise.reject(new Error('solo con ?net=local')));
