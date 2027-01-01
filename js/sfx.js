// Suoni e vibrazioni, generati al volo con WebAudio: nessun file da scaricare.
// Il tavolo suona, i telefoni vibrano. Entrambe le cose si possono spegnere e la scelta resta salvata.

let ctx = null;
let master = null;
const KEY_SOUND = 'pazz-suono';
const KEY_BUZZ = 'pazz-vibra';
const reduced = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function read(key, def) {
  if (typeof localStorage === 'undefined') return def;
  try { const v = localStorage.getItem(key); return v === null ? def : v === '1'; } catch { return def; }
}
function write(key, on) { try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* niente */ } }

// Di base: suono acceso sul tavolo, spento sui telefoni (in gruppo diventerebbe un concerto).
let role = 'phone';
export function setRole(r) { role = r; }
export function soundOn() { return read(KEY_SOUND, role === 'host'); }
export function setSound(on) { write(KEY_SOUND, on); if (on) unlock(); }
export function buzzOn() { return read(KEY_BUZZ, true); }
export function setBuzz(on) { write(KEY_BUZZ, on); }

function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.32;
  master.connect(ctx.destination);
}
// Il browser lascia suonare solo dopo un primo tocco.
const BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';
if (BROWSER) ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { if (soundOn()) unlock(); }, { passive: true }));

// Ogni tasto risponde al tocco: un colpetto sul telefono, un clic leggero sul tavolo.
if (BROWSER) document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button:not([disabled]), .pick, [role="button"]');
  if (!b) return;
  buzz(8);
  play('tap');
}, { capture: true, passive: true });

export function buzz(pattern) {
  if (typeof navigator === 'undefined' || !navigator.vibrate || !buzzOn()) return;
  try { navigator.vibrate(pattern); } catch { /* niente */ }
}

function tone(freq, t0, dur, { type = 'sine', vol = 1, to = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(t0, dur, { vol = 1, hp = 1200, trem = 0 } = {}) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (trem ? 0.55 + 0.45 * Math.sin((i / ctx.sampleRate) * trem * Math.PI * 2) : 1);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

// Il timbro: il colpo sul tavolo (secco e basso, si sente anche dalle casse piccole di una TV), poi il verdetto.
function colpo(t) {
  noise(t, 0.045, { hp: 900, vol: 1 });
  noise(t, 0.16, { hp: 90, vol: 0.6 });
  tone(190, t, 0.16, { to: 70, vol: 1 });
  tone(95, t, 0.24, { to: 48, vol: 0.7 });
}

const SOUNDS = {
  tap: (t) => tone(660, t, 0.05, { type: 'triangle', vol: 0.25 }),
  snap: (t) => noise(t, 0.05, { hp: 2400, vol: 0.9 }),
  coin: (t) => { tone(1200, t, 0.08, { to: 800, vol: 0.5 }); tone(1600, t + 0.06, 0.12, { to: 1200, vol: 0.35 }); },
  turn: (t) => { tone(523, t, 0.1, { type: 'triangle', vol: 0.5 }); tone(784, t + 0.09, 0.16, { type: 'triangle', vol: 0.5 }); },
  win: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.22, { type: 'square', vol: 0.16 })),
  bad: (t) => { tone(330, t, 0.18, { type: 'sawtooth', vol: 0.18, to: 220 }); tone(220, t + 0.16, 0.3, { type: 'sawtooth', vol: 0.18, to: 140 }); },
  boom: (t) => { noise(t, 0.6, { hp: 60, vol: 1 }); tone(90, t, 0.5, { to: 40, vol: 0.8 }); },
  drum: (t) => noise(t, 1.1, { hp: 300, vol: 0.5, trem: 18 }),
  tick: (t) => tone(1800, t, 0.03, { type: 'square', vol: 0.12 }),
  yes: (t) => { tone(784, t, 0.09, { type: 'triangle', vol: 0.4 }); tone(1175, t + 0.08, 0.16, { type: 'triangle', vol: 0.4 }); },
  no: (t) => { tone(208, t, 0.09, { type: 'square', vol: 0.12 }); tone(196, t + 0.12, 0.14, { type: 'square', vol: 0.12 }); },
};

Object.assign(SOUNDS, {
  'timbro-si': (t) => { colpo(t); tone(659, t + 0.17, 0.12, { type: 'triangle', vol: 0.5 }); tone(988, t + 0.27, 0.3, { type: 'triangle', vol: 0.5 }); },
  'timbro-no': (t) => { colpo(t); tone(247, t + 0.17, 0.14, { type: 'square', vol: 0.16 }); tone(165, t + 0.31, 0.34, { type: 'square', vol: 0.16 }); },
  'timbro-nc': (t) => { colpo(t); tone(392, t + 0.19, 0.28, { type: 'triangle', vol: 0.45, to: 330 }); },
});

export function play(name, delay = 0) {
  if (typeof window === 'undefined') return;
  if (!soundOn() || !SOUNDS[name]) return;
  unlock();
  if (!ctx || ctx.state !== 'running') return;
  SOUNDS[name](ctx.currentTime + 0.01 + delay);
}

export { reduced };
