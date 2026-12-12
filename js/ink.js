// Il disegno in diretta: i tratti viaggiano a pezzetti, non dentro le viste.
// Sul tavolo la fonte è lo stato del gioco, sul telefono un buffer che si riempie con i messaggi "ink".
// Chi deve ridisegnare ascolta l'evento "pazz-ink".

let source = () => ({ key: null, items: [] });
export function setInkSource(fn) { source = fn; }
export function getInk() { return source(); }
export function inkChanged() {
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('pazz-ink'));
}

// Buffer del telefono: accetta solo pezzi in ordine; se ne manca uno aspetta il reinvio completo.
export function inkBuffer() {
  const buf = { key: null, items: [] };
  return {
    get: () => buf,
    take(d) {
      if (!d || typeof d.k !== 'string' || !Array.isArray(d.items) || !Number.isInteger(d.from)) return;
      if (d.k !== buf.key) { if (d.from !== 0) return; buf.key = d.k; buf.items = []; }
      if (d.from > buf.items.length) return;
      buf.items.length = d.from;
      for (const x of d.items) if (typeof x === 'string' && x.length <= 4000) buf.items.push(x);
      inkChanged();
    },
  };
}

// Disegna una lista di pezzi su un canvas 1000 x 750.
export const COLORI = ['#1B1714', '#E03A2F', '#F2A41C', '#2E8B57', '#1F6FD1', '#8E3FAF', '#8B5A2B', '#FFF8EA'];
export const SPESSORI = [5, 12, 28];
export const SFONDO = '#FFF8EA';
const SEG = /^(\d{1,5}):([0-7]):([0-2]):(\d{1,3}(?:,\d{1,3})*)$/;

export function parseInk(items) {
  let strokes = [];
  for (const it of items) {
    if (it === 'C') { strokes = []; continue; }
    if (it.startsWith('U:')) { const s = Number(it.slice(2)); strokes = strokes.filter((x) => x.s !== s); continue; }
    const m = SEG.exec(it);
    if (!m) continue;
    const n = m[4].split(',').map(Number);
    const pts = [];
    for (let i = 0; i + 1 < n.length; i += 2) pts.push([Math.min(999, n[i]), Math.min(749, n[i + 1])]);
    if (pts.length) strokes.push({ s: Number(m[1]), c: Number(m[2]), w: Number(m[3]), pts });
  }
  return strokes;
}

// Ridisegna solo i pezzi nuovi quando si può: su una TV lenta rifare tutto il foglio a ogni tratto pesa.
// Se arriva un Annulla o un Cancella, o la lista è un'altra, si ridipinge da capo.
export function paint(canvas, items) {
  if (!canvas || !canvas.getContext) return;
  const g = canvas.getContext('2d');
  if (!g) return;
  const done = canvas.__ink;
  if (done && done.ref === items && done.n <= items.length) {
    const fresh = items.slice(done.n);
    if (!fresh.some((x) => x === 'C' || x.startsWith('U:'))) {
      drawStrokes(g, canvas, parseInk(fresh));
      canvas.__ink = { ref: items, n: items.length };
      return;
    }
  }
  canvas.__ink = { ref: items, n: items.length };
  g.fillStyle = SFONDO;
  g.fillRect(0, 0, canvas.width, canvas.height);
  drawStrokes(g, canvas, parseInk(items));
}

function drawStrokes(g, canvas, strokes) {
  const kx = canvas.width / 1000;
  const ky = canvas.height / 750;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const st of strokes) {
    g.strokeStyle = COLORI[st.c];
    g.fillStyle = COLORI[st.c];
    g.lineWidth = SPESSORI[st.w] * kx;
    if (st.pts.length === 1) {
      g.beginPath();
      g.arc(st.pts[0][0] * kx, st.pts[0][1] * ky, (SPESSORI[st.w] * kx) / 2, 0, Math.PI * 2);
      g.fill();
      continue;
    }
    g.beginPath();
    g.moveTo(st.pts[0][0] * kx, st.pts[0][1] * ky);
    for (let i = 1; i < st.pts.length; i++) g.lineTo(st.pts[i][0] * kx, st.pts[i][1] * ky);
    g.stroke();
  }
}

export function validSeg(x) {
  return typeof x === 'string' && x.length <= 3600 && (x === 'C' || /^U:\d{1,5}$/.test(x) || SEG.test(x));
}
