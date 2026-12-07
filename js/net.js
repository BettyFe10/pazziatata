// Rete di Pazziatata.
// Il telefono madre (host) tiene lo stato. I giocatori parlano solo con lui.
// Due trasporti con la stessa interfaccia:
//  - "peer": WebRTC tramite PeerJS (default, nessun account da creare)
//  - "local": BroadcastChannel, per provare tutto in più schede dello stesso browser (?net=local)

const PREFIX = 'salagiochi-v1-';

export function netMode() {
  const p = new URLSearchParams(location.search);
  return p.get('net') === 'local' ? 'local' : 'peer';
}

/* ---------------- HOST ---------------- */

export function createHostNet(code, handlers) {
  return netMode() === 'local' ? localHost(code, handlers) : peerHost(code, handlers);
}

function peerHost(code, { onReady, onConnect, onData, onClose, onError }) {
  // global Peer da vendor/peerjs.min.js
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
    // perso il collegamento al server di incontro: riprova
    if (!dead) setTimeout(() => { try { peer.reconnect(); } catch (e) { /* */ } }, 1200);
  });
  peer.on('error', (err) => onError && onError(err));

  return {
    destroy() { dead = true; peer.destroy(); },
  };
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
  // al riavvio dell'host i client si ripresentano
  ch.postMessage({ to: '*', from: 'host', kind: 'host-up' });
  setTimeout(() => onReady && onReady(), 0);
  return { destroy() { ch.close(); } };
}

/* ---------------- GIOCATORE ---------------- */

export function createClientNet(code, handlers) {
  return netMode() === 'local' ? localClient(code, handlers) : peerClient(code, handlers);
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

  // il telefono torna in primo piano: ricollega subito se serve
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
