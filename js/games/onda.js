// Onda: un indizio, una lancetta, la stessa lunghezza d'onda.
// Due modi nello stesso gioco: a squadre (da 4 in su) o tutti insieme contro il proprio record
// (anche in 2 o 3). Le due regole stanno in onda/squadre.js e onda/insieme.js; qui si sceglie quale.
import squadre from './onda/squadre.js';
import insieme from './onda/insieme.js';

const MODI = { squadre, insieme };
const of = (gs) => (gs && gs.modo === 'insieme' ? insieme : squadre);
const ofView = (v) => (v && v.modo === 'insieme' ? insieme : squadre);

export default {
  id: 'onda',
  name: 'Onda',
  blurb: 'Un indizio, una lancetta, la stessa lunghezza d\'onda. A squadre, oppure tutti insieme anche in due.',
  min: 2,
  max: 20,
  duo: true,
  rules: [
    'A turno uno di voi vede sul telefono dove sta il bersaglio, tra due estremi come "freddo" e "caldo", e dà un indizio che stia in quel punto: per esempio "il tè" a tre quarti verso caldo.',
    'Gli altri muovono la lancetta dai telefoni e confermano. Centro pieno 4 punti, vicino 3, abbastanza vicino 2.',
    'A squadre (da 4 giocatori): gli avversari scommettono se il bersaglio è più a sinistra o più a destra, e se indovinano prendono un punto. Vince chi arriva a 10.',
    'Tutti insieme (anche in 2 o 3): si gioca un numero di round e si prova a battere il vostro record.',
  ],
  settings: [
    { key: 'modo', label: 'Come si gioca', def: 'squadre', options: [['squadre', 'A squadre (da 4 in su)'], ['insieme', 'Tutti insieme, contro il record']] },
    { key: 'rounds', label: 'Round (tutti insieme)', def: '8', options: [['6', '6'], ['8', '8'], ['12', '12']] },
  ],

  // sotto i 4 giocatori le squadre non si possono fare: si gioca tutti insieme
  setup(ids, s = {}, ctx) {
    const modo = s.modo === 'insieme' || ids.length < 4 ? 'insieme' : 'squadre';
    const gs = MODI[modo].setup(ids, s, ctx);
    gs.modo = modo;
    return gs;
  },
  action(gs, pid, a, ctx) { const g = of(gs); return g.action.call(g, gs, pid, a, ctx); },
  host(gs, a, ctx) { const g = of(gs); const r = g.host.call(g, gs, a, ctx); return r; },
  tick(gs, now) { const g = of(gs); return g.tick ? g.tick.call(g, gs, now) : false; },
  stuck(gs) { const g = of(gs); return g.stuck ? g.stuck.call(g, gs) : null; },
  skipTurn(gs, ctx) { const g = of(gs); if (g.skipTurn) g.skipTurn.call(g, gs, ctx); },
  boardFlash(gs, ctx) { const g = of(gs); return g.boardFlash ? g.boardFlash.call(g, gs, ctx) : null; },
  view(gs, pid, ctx) {
    const g = of(gs);
    const v = g.view.call(g, gs, pid, ctx);
    return v ? { ...v, modo: gs.modo || 'squadre' } : v;
  },
  board(gs, ctx) { const g = of(gs); return g.board.call(g, gs, ctx); },
  phone(v, send, ctx) { const g = ofView(v); return g.phone.call(g, v, send, ctx); },
  patchPhone(root, v, prev) {
    const g = ofView(v);
    if (!prev || (prev.modo || 'squadre') !== (v.modo || 'squadre')) return false;
    return g.patchPhone ? g.patchPhone.call(g, root, v, prev) : false;
  },
};
