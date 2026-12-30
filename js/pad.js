// Il telefono come mouse della TV.
// Una pagina non può muovere il cursore vero: il tavolo ne disegna uno suo e preme i propri tasti al posto del telecomando.
// Comanda un telefono solo. Per diventarlo bisogna leggere il codice che compare sulla TV: chi non è nella stanza non lo vede.
// Il movimento parte al massimo 14 volte al secondo e solo mentre il dito si muove: fermo non costa niente.
import { h, button, toast } from './ui.js';

const TOCCABILI = 'button, a[href], summary, select, input, textarea, [role="button"], [role="radio"]';
const PASSO = 70;
const FRECCIA = '<svg viewBox="0 0 24 32" aria-hidden="true"><path d="M2 2v23l6.2-5.4L12.4 30l4.7-2-4.2-9.8H21z" fill="#FFFFFF" stroke="#140F2E" stroke-width="2.4" stroke-linejoin="round"/></svg>';

/* ---------- Lato tavolo ---------- */

export function padTavolo({ chi, salva }) {
  // chi(): il telefono che comanda adesso; salva(uid): lo cambia. Così resta valido anche se il tavolo si ricarica.
  let attesa = null;   // { uid, codice, prove, fine }
  let box = null;
  const errori = new Map(); // uid -> quando può riprovare
  let manda = null;    // risposta al telefono che comanda
  let cur = null;
  let x = 0; let y = 0; let mx = 0; let my = 0; // dov'è il cursore e dove deve arrivare
  let gira = 0; let riposo = null; let sotto = null; let campo = null; let menu = null;

  const nascondiCodice = () => { attesa = null; if (box) { box.remove(); box = null; } };
  function mostraCodice(uid, nome) {
    nascondiCodice();
    const n = new Uint16Array(1); crypto.getRandomValues(n);
    attesa = { uid, codice: String(1000 + (n[0] % 9000)), prove: 0, fine: Date.now() + 60000 };
    box = h('div', { class: 'padcod', role: 'status' }, h('p', null, `${nome} vuole usare il telefono come mouse`), h('strong', null, attesa.codice), h('p', { class: 'padcod__n' }, 'Scrivi questo codice sul telefono'));
    document.body.append(box);
    const questo = attesa;
    setTimeout(() => { if (attesa === questo) nascondiCodice(); }, 60000);
  }

  function mostra() {
    if (!cur) {
      cur = h('div', { class: 'padcur', 'aria-hidden': 'true', html: FRECCIA });
      x = mx = window.innerWidth / 2; y = my = window.innerHeight / 2;
    }
    if (!cur.isConnected) document.body.append(cur);
    cur.classList.add('is-on');
    clearTimeout(riposo);
    riposo = setTimeout(nascondi, 12000);
    // come un mouse vero: i tasti in alto che si erano fatti da parte tornano
    document.dispatchEvent(new Event('pointermove'));
  }
  function nascondi() { if (cur) cur.classList.remove('is-on'); segna(null); }

  const attivo = (e) => {
    const t = e && e.closest ? e.closest(TOCCABILI) : null;
    return t && !t.disabled && t.type !== 'password' ? t : null;
  };
  // Il tasto sotto la punta, o il più vicino: dal divano non si pretende la mira.
  function mira() {
    const qui = document.elementFromPoint(x, y);
    const t = attivo(qui);
    if (t) return { t, qui };
    const r = window.innerHeight * 0.022;
    for (const k of [0.5, 1]) for (let a = 0; a < 8; a++) {
      const v = attivo(document.elementFromPoint(x + Math.cos(a * Math.PI / 4) * r * k, y + Math.sin(a * Math.PI / 4) * r * k));
      if (v) return { t: v, qui };
    }
    return { t: null, qui };
  }
  function segna(t) {
    if (sotto === t && (!t || t.classList.contains('pad-su'))) return;
    if (sotto) sotto.classList.remove('pad-su');
    sotto = t;
    if (t) t.classList.add('pad-su');
  }
  function disegna() {
    gira = 0;
    if (!cur) return;
    x += (mx - x) * 0.42; y += (my - y) * 0.42;
    const fermo = Math.abs(mx - x) < 0.6 && Math.abs(my - y) < 0.6;
    if (fermo) { x = mx; y = my; }
    cur.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    segna(mira().t);
    if (!fermo) gira = requestAnimationFrame(disegna);
  }
  const muovi = () => { mostra(); if (!gira) gira = requestAnimationFrame(disegna); };
  // il tavolo si ridisegna spesso: il tasto evidenziato va ritrovato
  setInterval(() => { if (cur && cur.classList.contains('is-on') && !gira) segna(mira().t); }, 300);

  const chiudiMenu = () => { if (menu) { menu.remove(); menu = null; } };
  function apriMenu(sel) {
    chiudiMenu();
    const chiave = sel.id ? '#' + CSS.escape(sel.id) : null;
    menu = h('div', { class: 'padmenu', role: 'dialog', 'aria-label': 'Scegli', onClick: (e) => { if (e.target === e.currentTarget) chiudiMenu(); } },
      h('div', { class: 'padmenu__in' }, [...sel.options].map((o) => h('button', { type: 'button', class: 'padmenu__b' + (o.selected ? ' is-on' : ''), onClick: () => {
        const vivo = sel.isConnected ? sel : chiave && document.querySelector(chiave);
        chiudiMenu();
        if (vivo) { vivo.value = o.value; vivo.dispatchEvent(new Event('change', { bubbles: true })); }
      } }, o.textContent))));
    document.body.append(menu);
  }

  // il campo di testo aperto: se il tavolo lo ha ridisegnato si ritrova dal suo nome
  const campoVivo = () => (campo && (campo.el.isConnected ? campo.el : campo.k && document.querySelector(`[data-keep="${CSS.escape(campo.k)}"]`))) || null;
  function apriCampo(el) {
    campo = { el, k: el.dataset.keep || null };
    el.focus({ preventScroll: true });
    if (manda) manda({ t: 'pad', k: 'campo', v: String(el.value || ''), max: el.maxLength > 0 ? Math.min(140, el.maxLength) : 140, nome: String(el.getAttribute('aria-label') || el.placeholder || 'Scrivi').slice(0, 60) });
  }

  function clic() {
    mostra();
    x = mx; y = my; cur.style.transform = `translate(${x}px, ${y}px)`;
    cur.classList.remove('is-clic'); void cur.offsetWidth; cur.classList.add('is-clic');
    const { t, qui } = mira();
    segna(null);
    if (!t) { if (qui) qui.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y })); return; }
    if (t.classList.contains('bar__full')) { if (manda) manda({ t: 'pad', k: 'no', msg: 'Lo schermo intero lo accetta solo il telecomando: è una regola del browser.' }); return; }
    if (t.tagName === 'SELECT') { apriMenu(t); return; }
    if (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !/^(button|submit|checkbox|radio)$/.test(t.type))) { apriCampo(t); return; }
    t.click();
  }
  function scorri(d) {
    let e = document.elementFromPoint(x, y);
    while (e && e !== document.body) {
      if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { e.scrollTop += d; return; }
      e = e.parentElement;
    }
    window.scrollBy(0, d);
  }

  const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);
  function dai(uid, rispondi) { manda = rispondi; rispondi({ t: 'pad', k: 'ok' }); mostra(); muovi(); }

  return {
    // d arriva da un telefono già seduto al tavolo; uid è la sua identità di rete, che non si può copiare
    ricevi(uid, nome, d, rispondi, avvisa) {
      if (d.k === 'apri') {
        if (chi() === uid) { dai(uid, rispondi); return; }
        if (Date.now() < (errori.get(uid) || 0)) { rispondi({ t: 'pad', k: 'no', msg: 'Troppi codici sbagliati. Riprova tra un minuto.', via: true }); return; }
        if (attesa && attesa.uid !== uid) { rispondi({ t: 'pad', k: 'no', msg: 'Lo sta chiedendo un altro telefono. Riprova tra poco.', via: true }); return; }
        if (!attesa) mostraCodice(uid, nome);
        rispondi({ t: 'pad', k: 'codice' });
        return;
      }
      if (d.k === 'annulla') { if (attesa && attesa.uid === uid) nascondiCodice(); return; }
      if (d.k === 'codice') {
        if (!attesa || attesa.uid !== uid || Date.now() > attesa.fine) { rispondi({ t: 'pad', k: 'no', msg: 'Codice scaduto. Chiedine un altro.', via: true }); return; }
        if (String(d.c) !== attesa.codice) {
          attesa.prove += 1;
          if (attesa.prove >= 3) { errori.set(uid, Date.now() + 60000); nascondiCodice(); rispondi({ t: 'pad', k: 'no', msg: 'Troppi codici sbagliati. Riprova tra un minuto.', via: true }); return; }
          rispondi({ t: 'pad', k: 'no', msg: 'Codice sbagliato: guarda la TV.' });
          return;
        }
        nascondiCodice();
        const prima = chi();
        if (prima && prima !== uid) avvisa(prima, { t: 'pad', k: 'perso' });
        salva(uid);
        dai(uid, rispondi);
        return;
      }
      if (chi() !== uid) { rispondi({ t: 'pad', k: 'perso' }); return; }
      manda = rispondi;
      if (d.k === 'm' || d.k === 'c') {
        const f = window.innerWidth / 380; // un telefono da un lato all'altro = tutta la TV
        mostra();
        mx = Math.max(0, Math.min(window.innerWidth - 2, mx + num(d.x, 600) * f));
        my = Math.max(0, Math.min(window.innerHeight - 2, my + num(d.y, 600) * f));
        if (d.k === 'c') clic(); else muovi();
      } else if (d.k === 's') { mostra(); scorri(num(d.y, 600) * window.innerHeight / 500); }
      else if (d.k === 'txt') {
        const el = campoVivo();
        if (!el || typeof d.v !== 'string') return;
        el.value = d.v.slice(0, el.maxLength > 0 ? el.maxLength : 140);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        if (d.fine) { campo = null; if (el.form && el.form.requestSubmit && el.value.trim()) el.form.requestSubmit(); else el.blur(); }
      } else if (d.k === 'chiudi') { nascondi(); chiudiMenu(); campo = null; }
    },
  };
}

/* ---------- Lato telefono ---------- */

export function padTelefono(manda) {
  let foglio = null; let tela = null; let stato = '';
  let dx = 0; let dy = 0; let sy = 0; let ultimo = 0; let t = null;
  const invia = (d) => manda({ t: 'pad', ...d });
  const r1 = (n) => Math.round(n * 10) / 10;

  function svuota() {
    clearTimeout(t); t = null; ultimo = Date.now();
    if (dx || dy) { invia({ k: 'm', x: r1(dx), y: r1(dy) }); dx = dy = 0; }
    if (sy) { invia({ k: 's', y: r1(sy) }); sy = 0; }
  }
  const presto = () => { if (!t) t = setTimeout(svuota, Math.max(0, PASSO - (Date.now() - ultimo))); };
  function clic() {
    clearTimeout(t); t = null; ultimo = Date.now();
    invia({ k: 'c', x: r1(dx), y: r1(dy) }); dx = dy = 0;
    if (navigator.vibrate) navigator.vibrate(12);
  }

  function chiudi(silenzio) {
    if (!foglio) return;
    clearTimeout(t); t = null; dx = dy = sy = 0;
    if (!silenzio) invia({ k: stato === 'codice' || stato === 'attesa' ? 'annulla' : 'chiudi' });
    foglio.remove(); foglio = null; stato = '';
    document.documentElement.classList.remove('pad-aperto');
  }
  function corpo(...kids) {
    if (!foglio) {
      foglio = h('div', { class: 'pad', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Mouse della TV' });
      document.body.append(foglio);
      document.documentElement.classList.add('pad-aperto');
    }
    foglio.replaceChildren(h('header', { class: 'pad__top' }, h('h2', null, 'Mouse della TV'), button('Chiudi', () => chiudi(), { kind: 'ghost' })), ...kids.filter(Boolean));
  }

  function chiediCodice() {
    stato = 'codice';
    const inp = h('input', { class: 'field pad__cod', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', autocomplete: 'off', 'aria-label': 'Codice di quattro cifre', enterkeyhint: 'go' });
    const go = (e) => { if (e) e.preventDefault(); const c = inp.value.replace(/\D/g, ''); if (c.length === 4) { invia({ k: 'codice', c }); inp.value = ''; } };
    inp.addEventListener('input', () => { if (inp.value.replace(/\D/g, '').length === 4) go(); });
    corpo(h('form', { class: 'pad__chiedi', onSubmit: go }, h('p', null, 'Sulla TV è comparso un codice di quattro cifre. Scrivilo qui.'), inp, h('p', { class: 'pad__nota' }, 'Serve una volta sola: da quel momento comanda solo questo telefono.')));
    setTimeout(() => inp.focus(), 60);
  }

  function apriTappeto() {
    stato = 'ok';
    tela = h('div', { class: 'pad__tela', role: 'application', 'aria-label': 'Tappetino: trascina il dito per muovere il cursore, tocca per premere' },
      h('p', null, 'Trascina per muovere'), h('p', null, 'Tocca per premere'), h('p', null, 'Due dita per scorrere'));
    const dita = new Map(); let mosso = 0; let giu = 0; let piu = false;
    tela.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { tela.setPointerCapture(e.pointerId); } catch { /* niente */ }
      if (!dita.size) { mosso = 0; giu = Date.now(); piu = false; }
      dita.set(e.pointerId, { x: e.clientX, y: e.clientY, q: e.timeStamp });
      if (dita.size > 1) piu = true;
      tela.classList.add('is-giu');
    });
    tela.addEventListener('pointermove', (e) => {
      const d = dita.get(e.pointerId);
      if (!d) return;
      const ax = e.clientX - d.x; const ay = e.clientY - d.y;
      const ms = Math.max(4, e.timeStamp - d.q);
      dita.set(e.pointerId, { x: e.clientX, y: e.clientY, q: e.timeStamp });
      mosso += Math.hypot(ax, ay);
      if (mosso < 5) return; // il tremolio di un tocco non sposta il cursore
      if (dita.size > 1) sy -= ay;
      else if (!piu) {
        // piano = preciso, veloce = lontano
        const g = Math.min(2.2, 0.55 + Math.hypot(ax, ay) / ms * 0.9);
        dx += ax * g; dy += ay * g;
      }
      presto();
    });
    const su = (e) => {
      if (!dita.delete(e.pointerId) || dita.size) return;
      tela.classList.remove('is-giu');
      if (e.type === 'pointerup' && !piu && mosso < 9 && Date.now() - giu < 450) clic();
    };
    tela.addEventListener('pointerup', su); tela.addEventListener('pointercancel', su);
    tela.addEventListener('contextmenu', (e) => e.preventDefault());
    corpo(tela, button('Premi', clic, { kind: 'primary', class: 'pad__clic' }));
  }

  function scrivi(d) {
    stato = 'campo';
    const inp = h('input', { class: 'field', maxlength: String(d.max || 140), autocomplete: 'off', enterkeyhint: 'done', 'aria-label': d.nome });
    inp.value = d.v || '';
    let q = null;
    const go = (e) => { e.preventDefault(); clearTimeout(q); invia({ k: 'txt', v: inp.value, fine: true }); apriTappeto(); };
    inp.addEventListener('input', () => { clearTimeout(q); q = setTimeout(() => invia({ k: 'txt', v: inp.value }), 250); });
    corpo(h('form', { class: 'pad__chiedi', onSubmit: go }, h('p', null, d.nome), inp, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Fatto'), button('Annulla', () => { clearTimeout(q); apriTappeto(); }, { kind: 'ghost' })));
    setTimeout(() => inp.focus(), 60);
  }

  return {
    apri() { corpo(h('p', { class: 'pad__nota' }, 'Un attimo…')); stato = 'attesa'; invia({ k: 'apri' }); },
    chiudi,
    ricevi(d) {
      if (d.k === 'perso') { if (foglio) { chiudi(true); toast('Adesso comanda un altro telefono.'); } return; }
      if (!foglio) return;
      if (d.k === 'ok' && stato !== 'ok') apriTappeto();
      if (d.k === 'codice' && stato !== 'codice') chiediCodice();
      if (d.k === 'campo') scrivi(d);
      if (d.k === 'no') { toast(String(d.msg || 'Non si può.').slice(0, 140)); if (d.via) chiudi(true); }
    },
  };
}
