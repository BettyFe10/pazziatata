// Rete di Pazziatata.
// Il telefono madre (host) tiene lo stato. I giocatori parlano solo con lui.
// Tre trasporti con la stessa interfaccia:
//  - "peer": collegamento diretto tra telefoni con PeerJS. Nessun account, ma con
//            reti diverse (per esempio Wi-Fi e dati mobili) a volte non passa.
//  - "supa": canale in tempo reale di Supabase. Passa sempre da un server, quindi
//            funziona anche su reti diverse. Si attiva compilando js/config.js.
//  - "local": BroadcastChannel, per provare tutto in più schede (?net=local).
//             Con ?net=supamock prova il trasporto Supabase senza server.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const PREFIX = 'salagiochi-v1-';

export function netMode() {
  const p = new URLSearchParams(location.search).get('net');
  if (p === 'local') return 'local';
  if (p === 'supamock') return 'supa';
  if (p === 'peer') return 'peer';
  return SUPABASE_URL && SUPABASE_ANON_KEY ? 'supa' : 'peer';
}

export function netLabel() {
  return { peer: 'collegamento diretto', supa: 'via server', local: 'prova locale' }[netMode()];
}

/* ---------------- HOST ---------------- */

export function createHostNet(code, handlers) {
  const m = netMode();
  if (m === 'local') return localHost(code, handlers);
  if (m === 'supa') return supaHost(code, handlers);
  return peerHost(code, handlers);
}

function peerHost(code, { onReady, onConnect, onData, onClose, onError }) {
  const peer = new window.Peer(PREFIX + code, { debug: 1 });
  let dead = false;

  peer.on('open', () => onReady && onReady());
  peer.on('connection', (conn) => {
    const c = {
      id: conn.connectionId,
      send: (d) => { try { if (conn.open) conn.send(d); } catch (e) { /* ignora */ } },
      close: () => conn.close(),
    };
    conn.on('open', () => onConnect && onConnect(c));
    conn.on('data', (d) => onData && onData(c, d));
    conn.on('close', () => onClose && onClose(c));
    conn.on('error', () => onClose && onClose(c));
  });
  peer.on('disconnected', () => {
    if (!dead) setTimeout(() => { try { peer.reconnect(); } catch (e) { /* */ } }, 1200);
  });
  peer.on('error', (err) => onError && onError(err));

  return { destroy() { dead = true; peer.destroy(); } };
}

function localHost(code, { onReady, onConnect, onData, onClose }) {
  const ch = new BroadcastChannel(PREFIX + code);
  const conns = new Map();
  ch.onmessage = (ev) => {
    const m = ev.data;
    if (!m || m.to !== 'host') return;
    let c = conns.get(m.from);
    if (m.kind === 'hello') {
      if (!c) {
        c = { id: m.from, send: (d) => ch.postMessage({ to: m.from, from: 'host', kind: 'data', data: d }), close() {} };
        conns.set(m.from, c);
      }
      ch.postMessage({ to: m.from, from: 'host', kind: 'welcome' });
      onConnect && onConnect(c);
      return;
    }
    if (m.kind === 'bye' && c) { conns.delete(m.from); onClose && onClose(c); return; }
    if (m.kind === 'data' && c) onData && onData(c, m.data);
  };
  ch.postMessage({ to: '*', from: 'host', kind: 'host-up' });
  setTimeout(() => onReady && onReady(), 0);
  return { destroy() { ch.close(); } };
}

/* ---- Supabase Realtime ----
   Un canale per stanza. Tutti i messaggi viaggiano in broadcast:
   - eventi "c2h": dai giocatori al tavolo
   - eventi "h2c": dal tavolo ai giocatori, con il destinatario in "to"
   Ogni telefono scarta i messaggi non suoi. Il tavolo si accorge di chi è
   sparito perché ogni giocatore manda un segnale ogni 5 secondi. */

let sbClient = null;
async function getSupabase() {
  if (sbClient) return sbClient;
  const p = new URLSearchParams(location.search).get('net');
  if (p === 'supamock') { sbClient = mockSupabase(); return sbClient; }
  if (!window.supabase) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('../vendor/supabase.js', import.meta.url).href;
      s.onload = resolve;
      s.onerror = () => reject(new Error('supabase non caricato'));
      document.head.append(s);
    });
  }
  sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 30 } },
  });
  return sbClient;
}

function supaHost(code, { onReady, onConnect, onData, onClose, onError }) {
  const conns = new Map();
  let ch = null;
  let dead = false;
  let sweep = null;

  const out = (payload) => { if (ch) ch.send({ type: 'broadcast', event: 'h2c', payload }); };

  getSupabase().then((sb) => {
    if (dead) return;
    ch = sb.channel(PREFIX + code, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'c2h' }, ({ payload: m }) => {
      if (!m || !m.from) return;
      let c = conns.get(m.from);
      if (m.kind === 'hello') {
        if (!c) {
          c = { id: m.from, seen: Date.now(), send: (d) => out({ to: m.from, kind: 'data', data: d }), close() {} };
          conns.set(m.from, c);
        }
        c.seen = Date.now();
        out({ to: m.from, kind: 'welcome' });
        onConnect && onConnect(c);
        return;
      }
      if (!c) { out({ to: m.from, kind: 'who' }); return; } // il tavolo non lo conosce: si ripresenti
      c.seen = Date.now();
      if (m.kind === 'ping') out({ to: m.from, kind: 'pong' });
      if (m.kind === 'data') onData && onData(c, m.data);
      if (m.kind === 'bye') { conns.delete(m.from); onClose && onClose(c); }
    });
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') { out({ to: '*', kind: 'host-up' }); onReady && onReady(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onError && onError({ type: 'network' });
    });
    sweep = setInterval(() => {
      const now = Date.now();
      for (const [id, c] of conns) if (now - c.seen > 16000) { conns.delete(id); onClose && onClose(c); }
    }, 4000);
  }).catch(() => onError && onError({ type: 'network' }));

  return {
    destroy() { dead = true; clearInterval(sweep); if (ch && sbClient) sbClient.removeChannel(ch); },
  };
}

/* ---------------- GIOCATORE ---------------- */

export function createClientNet(code, handlers) {
  const m = netMode();
  if (m === 'local') return localClient(code, handlers);
  if (m === 'supa') return supaClient(code, handlers);
  return peerClient(code, handlers);
}

function peerClient(code, { onOpen, onData, onStatus }) {
  let peer = null;
  let conn = null;
  let stopped = false;
  let retryTimer = null;
  const status = (s) => onStatus && onStatus(s);

  function connect() {
    if (stopped) return;
    status('connecting');
    if (!peer || peer.destroyed) {
      peer = new window.Peer({ debug: 1 });
      peer.on('open', openConn);
      peer.on('disconnected', () => { if (!stopped) { try { peer.reconnect(); } catch (e) { /* */ } } });
      peer.on('error', (err) => {
        status(err && err.type === 'peer-unavailable' ? 'no-room' : 'error');
        scheduleRetry();
      });
    } else if (peer.open) {
      openConn();
    }
  }

  function openConn() {
    if (stopped) return;
    if (conn) { try { conn.close(); } catch (e) { /* */ } }
    conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => { status('online'); onOpen && onOpen(); });
    conn.on('data', (d) => onData && onData(d));
    conn.on('close', () => { status('offline'); scheduleRetry(); });
    conn.on('error', () => { status('offline'); scheduleRetry(); });
  }

  function scheduleRetry() {
    if (stopped || retryTimer) return;
    retryTimer = setTimeout(() => { retryTimer = null; if (!conn || !conn.open) connect(); }, 2000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (!conn || !conn.open)) connect();
  });

  connect();
  return {
    send(d) { if (conn && conn.open) conn.send(d); },
    destroy() { stopped = true; if (peer) peer.destroy(); },
  };
}

function localClient(code, { onOpen, onData, onStatus }) {
  const ch = new BroadcastChannel(PREFIX + code);
  const me = 'c' + Math.random().toString(36).slice(2, 9);
  onStatus && onStatus('connecting');
  ch.onmessage = (ev) => {
    const m = ev.data;
    if (!m) return;
    if (m.kind === 'host-up') { ch.postMessage({ to: 'host', from: me, kind: 'hello' }); return; }
    if (m.to !== me) return;
    if (m.kind === 'welcome') { onStatus && onStatus('online'); onOpen && onOpen(); }
    if (m.kind === 'data') onData && onData(m.data);
  };
  ch.postMessage({ to: 'host', from: me, kind: 'hello' });
  window.addEventListener('pagehide', () => ch.postMessage({ to: 'host', from: me, kind: 'bye' }));
  return {
    send(d) { ch.postMessage({ to: 'host', from: me, kind: 'data', data: d }); },
    destroy() { ch.close(); },
  };
}

function supaClient(code, { onOpen, onData, onStatus }) {
  const me = 'c' + Math.random().toString(36).slice(2, 10);
  let ch = null;
  let online = false;
  let stopped = false;
  let lastPong = 0;
  let helloTimer = null;
  let pingTimer = null;
  let firstTry = Date.now();
  const status = (s) => onStatus && onStatus(s);
  const out = (m) => { if (ch) ch.send({ type: 'broadcast', event: 'c2h', payload: { ...m, from: me } }); };

  function hello() {
    if (online || stopped) return;
    out({ kind: 'hello' });
    if (Date.now() - firstTry > 7000) status('no-room');
  }

  function goOffline() {
    if (!online) return;
    online = false;
    firstTry = Date.now();
    status('offline');
  }

  status('connecting');
  getSupabase().then((sb) => {
    if (stopped) return;
    ch = sb.channel(PREFIX + code, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'h2c' }, ({ payload: m }) => {
      if (!m) return;
      if (m.to === '*' && m.kind === 'host-up') { online = false; hello(); return; }
      if (m.to !== me) return;
      lastPong = Date.now();
      if (m.kind === 'welcome') {
        const was = online;
        online = true;
        status('online');
        if (!was) onOpen && onOpen();
        return;
      }
      if (m.kind === 'who') { online = false; hello(); return; }
      if (m.kind === 'data') onData && onData(m.data);
    });
    ch.subscribe((st) => {
      if (st === 'SUBSCRIBED') { firstTry = Date.now(); hello(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') goOffline();
    });
    helloTimer = setInterval(hello, 2500);
    pingTimer = setInterval(() => {
      if (!online) return;
      out({ kind: 'ping' });
      if (Date.now() - lastPong > 14000) goOffline();
    }, 5000);
  }).catch(() => status('error'));

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { online = false; firstTry = Date.now(); hello(); }
  });
  window.addEventListener('pagehide', () => out({ kind: 'bye' }));

  return {
    send(d) { out({ kind: 'data', data: d }); },
    destroy() { stopped = true; clearInterval(helloTimer); clearInterval(pingTimer); if (ch && sbClient) sbClient.removeChannel(ch); },
  };
}

/* Finto Supabase per le prove: stessa forma dell'API usata sopra, sopra BroadcastChannel. */
function mockSupabase() {
  return {
    channel(name) {
      const bc = new BroadcastChannel('mock-' + name);
      const handlers = [];
      const api = {
        on(type, filter, cb) { handlers.push({ event: filter.event, cb }); return api; },
        subscribe(cb) {
          bc.onmessage = (ev) => { for (const hd of handlers) if (hd.event === ev.data.event) hd.cb({ payload: ev.data.payload }); };
          setTimeout(() => cb('SUBSCRIBED'), 30);
          return api;
        },
        send({ event, payload }) { bc.postMessage({ event, payload: JSON.parse(JSON.stringify(payload)) }); return Promise.resolve('ok'); },
        _close() { bc.close(); },
      };
      return api;
    },
    removeChannel(ch) { ch._close(); },
  };
}
