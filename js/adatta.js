// Tutto in uno schermo.
// Sulla TV (e sul computer) il gioco non deve mai far scorrere la pagina: se il contenuto è più alto
// dello schermo, la parte centrale si rimpicciolisce quanto basta (mai sotto il 60%). Si usa una scala
// (transform) su un contenitore interno che intanto si allarga dello stesso tanto: così il gioco resta
// largo come lo schermo e serve meno riduzione. La sala su schermo grande ha un'impaginazione sua (html.sala):
// tutto cresce o cala in proporzione allo schermo e niente scorre, né la pagina né le colonne.
// Sul telefono scorrere è normale, ma bisogna saperlo: se sotto c'è altro, in basso compare "Scorri giù".

const MIN = 0.6;

function pulisci(m, f) {
  m.style.height = ''; m.style.overflow = ''; m.style.flex = '';
  f.style.transform = ''; f.style.width = ''; f.style.transformOrigin = '';
  m.classList.remove('is-fit');
}

// La sala grande vale su TV, computer e tablet in orizzontale. Alcune TV dichiarano solo 960x540 pixel:
// se sappiamo che è una TV vale anche lì, perché lo schermo vero è grande.
const eTv = () => document.documentElement.classList.contains('tv');
export function salaGrande() {
  const w = window.innerWidth, h = window.innerHeight;
  return (w >= 1000 && h >= 600) || (eTv() && w >= 900 && h >= 460);
}

function sforaSala(lobby) {
  const fondo = lobby.getBoundingClientRect().bottom + 1;
  const giochi = lobby.querySelectorAll('.pick');
  return [...[...lobby.querySelectorAll('.panel')].map((p) => p.lastElementChild), giochi[giochi.length - 1]]
    .some((e) => e && e.offsetParent && e.getBoundingClientRect().bottom > fondo + (e.matches('.is-on') ? 4 : 0));
}

function adattaSala(lobby) {
  const doc = document.documentElement;
  doc.classList.toggle('sala', !!lobby);
  doc.classList.remove('sala--scorre');
  if (!lobby) { doc.style.fontSize = ''; return; }
  const w = window.innerWidth, h = window.innerHeight;
  // 18px su 1920x1080, in proporzione altrove. Da vicino (computer, tablet) mai sotto i 13.
  const base = Math.max(eTv() ? 8 : 13, 18 * Math.min(w / 1920, h / 1080));
  const via = lobby.querySelector('.panel--via');
  const misura = (px, regole) => {
    doc.style.fontSize = px.toFixed(2) + 'px';
    via.style.setProperty('--regole', regole);
    lobby.style.setProperty('--sala-h', '0px');
    const top = lobby.getBoundingClientRect().top + window.scrollY;
    lobby.style.setProperty('--sala-h', Math.floor(h - top - px * 1.2) + 'px');
    return !sforaSala(lobby);
  };
  // prima si stringono le regole del gioco, poi (caso raro) tutta la sala
  for (const r of [1, 0.93, 0.86, 0.8]) if (misura(base, r)) return;
  for (const k of [0.94, 0.88, 0.82, 0.76]) if (misura(base * k, 0.86)) return;
  // schermo di forma impossibile: scorre la pagina intera, una barra sola
  misura(base, 1);
  doc.classList.add('sala--scorre');
}

export function adattaTavolo(root) {
  const m = root && root.querySelector('.board__main');
  const f = m && m.querySelector(':scope > .fit');
  if (!m || !f) return;
  pulisci(m, f);
  const lobby = f.querySelector('.lobby');
  adattaSala(lobby && salaGrande() ? lobby : null);
  if (lobby || window.innerWidth < 900 || window.innerHeight < 500) return;
  const doc = document.documentElement;
  const over = doc.scrollHeight - window.innerHeight;
  if (over <= 1) return;
  // spazio per il gioco: lo schermo meno quello che c'è sopra e sotto la parte centrale
  const mTop = m.getBoundingClientRect().top + window.scrollY;
  const below = doc.scrollHeight - (mTop + m.offsetHeight);
  const room = window.innerHeight - mTop - below;
  const cs = getComputedStyle(m);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const W = m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if (room < 100 || W < 100) return;
  let s = 1;
  for (let i = 0; i < 5; i++) {
    f.style.width = (W / s) + 'px';
    const tall = f.scrollHeight;
    const next = Math.max(MIN, Math.min(1, (room - padY) / tall));
    if (Math.abs(next - s) < 0.004) { s = next; break; }
    s = next;
  }
  if (s >= 0.999) { pulisci(m, f); return; }
  f.style.width = (W / s) + 'px';
  f.style.transformOrigin = 'top left';
  f.style.transform = `scale(${s})`;
  m.style.height = room + 'px';
  m.style.flex = '0 0 auto'; // con flex: 1 l'altezza verrebbe ignorata
  m.style.overflow = 'hidden';
  m.classList.add('is-fit');
  m.dataset.scala = s.toFixed(3);
}

let hint = null;
let raf = 0;
function controlla() {
  raf = 0;
  if (!hint) return;
  const doc = document.documentElement;
  const resto = doc.scrollHeight - window.innerHeight - window.scrollY;
  const vedi = window.innerWidth < 900 && resto > 80 && !document.querySelector('.sk-canvas--pad, .cant');
  hint.classList.toggle('is-on', vedi);
  hint.setAttribute('aria-hidden', vedi ? 'false' : 'true');
  hint.tabIndex = vedi ? 0 : -1;
}
export function avvisoScorri() {
  if (hint || typeof document === 'undefined') return;
  hint = document.createElement('button');
  hint.type = 'button';
  hint.className = 'scorri';
  hint.textContent = 'Scorri giù';
  hint.setAttribute('aria-hidden', 'true');
  hint.tabIndex = -1;
  hint.addEventListener('click', () => window.scrollBy({ top: Math.round(window.innerHeight * 0.7), behavior: 'smooth' }));
  document.body.append(hint);
  const pianifica = () => { if (!raf) raf = requestAnimationFrame(controlla); };
  window.addEventListener('scroll', pianifica, { passive: true });
  window.addEventListener('resize', pianifica);
  new MutationObserver(pianifica).observe(document.body, { childList: true, subtree: true });
  pianifica();
}
