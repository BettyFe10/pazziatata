// Pittogrammi dei giochi, disegnati a mano in SVG: tratto spesso e arrotondato, come i timbri.
// Tutti in un quadrato di 48 unità, colore del testo (currentColor).
const P = {
  mercante: '<rect x="8" y="12" width="18" height="26" rx="3" transform="rotate(-10 17 25)"/><rect x="22" y="10" width="18" height="26" rx="3" transform="rotate(8 31 23)"/><path d="M24 40c2 3 6 3 8 0"/>',
  scarabocchi: '<path d="M8 36c6-14 10-20 14-16s-6 14 0 14 8-18 14-18 2 10 6 10"/><path d="M33 8l7 7-16 16-8 1 1-8z"/>',
  spicchi: '<path d="M4 19l20-9 20 9-20 9z"/><path d="M12 23v9c0 3 5 6 12 6s12-3 12-6v-9"/><path d="M40 21v11"/><circle cx="40" cy="34" r="2" fill="currentColor"/>',
  botta: '<path d="M8 12h22v14H18l-7 6v-6H8z"/><path d="M36 18l4-6M38 24h6M36 30l4 6"/>',
  perfido: '<path d="M10 14c4-6 10-8 14-2 4-6 10-4 14 2"/><path d="M14 24c2 8 18 8 20 0"/><path d="M18 20h.5M30 20h.5"/><path d="M10 8l6 4M38 8l-6 4"/>',
  tombola: '<circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="8.5"/><path d="M21.5 20.5l3-2v11"/>',
  cinque: '<rect x="9" y="12" width="18" height="27" rx="2.5" transform="rotate(-10 18 25)"/><rect x="21" y="9" width="18" height="27" rx="2.5" transform="rotate(8 30 22)"/><circle cx="30" cy="22" r="4"/>',
  settemezzo: '<rect x="11" y="8" width="20" height="31" rx="2.5"/><path d="M16 16h9l-6 14"/><path d="M33 26l5 0M35.5 23.5v5" /><path d="M33 34l6-8"/>',
  asso: '<rect x="12" y="7" width="24" height="34" rx="3"/><path d="M18 33l6-17 6 17M20.5 27h7"/>',
  conquista: '<path d="M13 42V7"/><path d="M13 9c7-5 12 4 22-1v15c-10 5-15-4-22 1"/><path d="M7 42h13"/><path d="M27 33l5-3 5 3v9H27z"/>',
  briscola: '<rect x="6" y="14" width="18" height="27" rx="2.5" transform="rotate(-14 15 27)"/><rect x="24" y="14" width="18" height="27" rx="2.5" transform="rotate(14 33 27)"/><path d="M22 9l2-4 2 4"/>',
  escape: '<circle cx="17" cy="24" r="7.5"/><path d="M24.5 24H41M35 24v6M40 24v4"/>',
  storie: '<path d="M33 10a13 13 0 1 0 5 22 11 11 0 1 1-5-22z"/><path d="M18 21a4 4 0 1 1 5 4c-1 .6-1.5 1.4-1.5 2.5M21.5 32v.5"/>',
  ncc: '<path d="M12 36l3-9L31 11l6 6-16 16-9 3z"/><path d="M28 14l6 6"/><path d="M8 42h32"/>',
  obbligo: '<path d="M24 7c4 7 10 10 10 19a10 10 0 0 1-20 0c0-5 3-7 4-11 2 3 2 6 5 7 1-5 1-10 1-15z"/>',
  sincronia: '<path d="M10 18h22l-5-5M38 30H16l5 5"/>',
  maledizione: '<circle cx="24" cy="12" r="6.5"/><path d="M21 10.5l2 2M23 10.5l-2 2M25 10.5l2 2M27 10.5l-2 2"/><path d="M18 21h12l2.5 9-4.5 1v9h-3l-1-6-1 6h-3v-9l-4.5-1z"/><path d="M29 25l8-5"/><circle cx="38" cy="19.4" r="1.6" fill="currentColor"/><path d="M19 29l-7 3.5"/><circle cx="11" cy="33" r="1.6" fill="currentColor"/>',
  codice: '<rect x="11" y="21" width="26" height="19" rx="4"/><path d="M16 21v-5a8 8 0 0 1 16 0v5"/><path d="M24 28v5"/>',
  navale: '<path d="M24 8v28M14 16h20"/><path d="M10 28c2 8 8 12 14 12s12-4 14-12"/><circle cx="24" cy="8" r="2.5"/>',
  lupi: '<path d="M11 13l6 6h14l6-6v14c0 8-6 13-13 13s-13-5-13-13z"/><path d="M19 27h.5M28.5 27h.5M21 34l3 2 3-2"/>',
  impostore: '<path d="M8 17c5-4 11-4 16 0 5-4 11-4 16 0-1 10-6 15-11 15-3 0-4-3-5-3s-2 3-5 3c-5 0-10-5-11-15z"/><path d="M15 21h4M29 21h4"/>',
  mimo: '<path d="M17 25V12a3 3 0 0 1 6 0v11M23 22v-4a3 3 0 0 1 6 0v5M29 22a3 3 0 0 1 6 0v6c0 7-5 12-11 12-5 0-8-3-10-7l-3-6a2.5 2.5 0 0 1 4-3l3 4"/>',
  patata: '<ellipse cx="22" cy="28" rx="13" ry="10" transform="rotate(-18 22 28)"/><path d="M33 19c2-3 4-5 7-6"/><path d="M40 9l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  doppia: '<path d="M7 11h20v13H16l-6 5v-5H7z"/><path d="M21 28v6h11l6 5v-5h3V21H31"/>',
  bugiardi: '<circle cx="18" cy="22" r="10"/><path d="M27 21h14l-14 5"/><path d="M14 20h.5M18 28c2 1 4 1 5 0"/>',
  onda: '<path d="M6 30c5-8 9-8 12 0s7 8 12 0 9-8 12 0"/><path d="M24 30V12"/><path d="M19 16l5-5 5 5"/>',
  vietato: '<circle cx="24" cy="24" r="15"/><path d="M13.5 13.5l21 21"/>',
  chidinoi: '<path d="M10 30h14a4 4 0 0 0 0-8h-6l2-8a3 3 0 0 0-6-1l-4 11v6z"/><path d="M28 26h12M36 22l4 4-4 4"/>',
  dueverita: '<rect x="7" y="13" width="10" height="22" rx="2"/><rect x="19" y="13" width="10" height="22" rx="2"/><rect x="31" y="13" width="10" height="22" rx="2"/><path d="M9.5 24l2 2.5 3.5-5M21.5 24l2 2.5 3.5-5M33.5 21l5 6M38.5 21l-5 6"/>',
};

const NS = 'http://www.w3.org/2000/svg';
export function icona(id, cls = 'pick__icon') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${P[id] || '<circle cx="24" cy="24" r="14"/>'}</g>`;
  return svg;
}
