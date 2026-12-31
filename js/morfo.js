// Aggiornare la schermata senza buttarla: si costruisce quella nuova fuori scena e si riportano
// su quella vera solo le differenze. Così la TV ridipinge il numero che è cambiato, non tutto,
// e le animazioni già finite non ripartono.
// Le funzioni dei tasti stanno in el._ev (vedi h in ui.js) e passano dal nuovo al vecchio.

// Questi si sostituiscono sempre interi: hanno una memoria loro (testo scritto, disegno) o un timer addosso (_vivo).
const INTERI = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME']);
// Animazioni che partono una volta: se il contenuto cambia si rifà il pezzo, e l'animazione riparte.
const COLPO = ['is-new', 'is-shaking', 'is-fresh', 'is-spinning', 'carta--deal', 'carta--flip', 'vbars--reveal'];
const CHIAVI = ['id', 'data-game', 'data-k', 'data-i', 'data-z', 'data-panel', 'data-keep'];

const prima = (el) => (el.classList.length ? el.classList[0] : '');
const colpo = (el) => COLPO.some((c) => el.classList.contains(c));

function simili(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return false;
  if (a.nodeType !== 1) return true;
  return prima(a) === prima(b) && CHIAVI.every((k) => a.getAttribute(k) === b.getAttribute(k));
}

function attributi(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) { if (name !== 'class' || !a.classList.contains('pad-su')) a.removeAttribute(name); }
  for (const { name, value } of [...b.attributes]) {
    if (name === 'class') continue;
    if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
  // l'evidenziatura del mouse resta, e un'animazione in corso sullo stesso contenuto non si tronca
  const tieni = [...a.classList].filter((c) => !b.classList.contains(c) && (c === 'pad-su' || (COLPO.includes(c) && a.textContent === b.textContent)));
  const cls = [b.getAttribute('class') || '', ...tieni].filter(Boolean).join(' ');
  if ((a.getAttribute('class') || '') !== cls) a.setAttribute('class', cls);
}

function nodo(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return a; }
  if (INTERI.has(a.nodeName) || a._vivo || b._vivo || (colpo(a) && colpo(b) && a.textContent !== b.textContent)) { a.replaceWith(b); return b; }
  attributi(a, b);
  if (b._ev || a._ev) a._ascolta ? a._ascolta(b._ev || {}) : (b._ev && b._passa(a));
  figli(a, b);
  return a;
}

export function figli(vecchio, nuovo) {
  let cur = vecchio.firstChild;
  for (const n of [...nuovo.childNodes]) {
    let o = cur;
    // il pezzo può essere più avanti, se in mezzo ne è sparito qualcuno
    while (o && !simili(o, n)) o = o.nextSibling;
    if (!o) { vecchio.insertBefore(n, cur); continue; }
    while (cur !== o) { const via = cur; cur = cur.nextSibling; via.remove(); }
    cur = nodo(o, n).nextSibling;
  }
  while (cur) { const via = cur; cur = cur.nextSibling; via.remove(); }
}
