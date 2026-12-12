// Versioni: ogni tanto si chiede al sito qual è l'ultima versione pubblicata.
// Se è più nuova di quella che sta girando, compare un avviso con un tasto.
// Il tasto riscarica davvero tutti i file (la cache dei browser, specie sulle TV, tiene
// le copie vecchie anche dopo un ricarico) e poi ricarica la pagina: la partita è salvata
// sul dispositivo e riprende da dov'era. Non si aggiorna mai da solo, a metà di un gioco.
import { h } from './ui.js';
import { VERSIONE } from './version.js';

export const versioneTesto = () => `Versione ${VERSIONE.n} del ${VERSIONE.data}`;

// Il "svuota la cache" a mano: una pagina non può cancellare la cache del browser,
// ma può chiedere di nuovo tutti i suoi file al sito, scavalcando le copie vecchie.
export async function svuotaERicarica(btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Scarico…'; }
  const j = await leggi();
  await riscarica(j ? j.files : ['index.html', 'style.css', 'js/app.js']);
  location.reload();
}
export function versioneBox() {
  const b = h('button', { type: 'button', class: 'versione__b', onClick: () => svuotaERicarica(b) }, 'Svuota la cache e ricarica');
  return h('p', { class: 'versione' }, h('span', null, versioneTesto()), b);
}

let ultima = null;
let avviso = null;

async function leggi() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && Number.isInteger(j.n) ? j : null;
  } catch { return null; }
}

async function riscarica(files) {
  const lista = (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && /^[\w./-]+$/.test(f) && !f.includes('..') && !f.startsWith('/'));
  // una richiesta "reload" sostituisce la copia in cache con quella del sito
  lista.push(location.pathname + location.search);
  await Promise.all(lista.map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
}

function mostra(j) {
  if (avviso) return;
  const btn = h('button', { type: 'button', class: 'btn btn--primary aggiorna__b', onClick: async () => {
    btn.disabled = true;
    btn.textContent = 'Scarico…';
    await riscarica(j.files);
    location.reload();
  } }, 'Aggiorna');
  avviso = h('div', { class: 'aggiorna', role: 'status' },
    h('p', null, h('strong', null, `Versione ${j.n} disponibile.`), ' ', h('span', null, `Hai la ${VERSIONE.n}. La partita resta dov'era.`)),
    btn,
    h('button', { type: 'button', class: 'aggiorna__x', 'aria-label': 'Più tardi', onClick: () => { avviso.remove(); avviso = null; ultima = j.n; } }, '×'));
  document.body.append(avviso);
}

async function controlla() {
  const j = await leggi();
  if (!j || j.n <= VERSIONE.n || j.n === ultima) return;
  mostra(j);
}

export function controllaVersione() {
  if (typeof fetch === 'undefined' || /[?&]net=local/.test(location.search) && !/[?&]versione=1/.test(location.search)) return;
  setTimeout(controlla, 4000);
  setInterval(controlla, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controlla(); });
}
