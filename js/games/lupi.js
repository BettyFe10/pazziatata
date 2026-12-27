import { h, button, token, playerChip, shuffle, holdCard, voteList, waitFor, voteBars, perRivincita } from '../ui.js';

// Lupi: il paese contro i lupi mannari nascosti tra i giocatori. La TV fa da narratore.
export const RUOLI = {
  lupo: { name: 'Lupo', team: 'lupi', goal: 'Di notte, d\'accordo con gli altri lupi, scegli chi sbranare. Di giorno fingi di essere un villico.' },
  // id rimasto "veggente" per le partite salvate; al tavolo lo chiamiamo Stregone
  veggente: { name: 'Stregone', team: 'paese', goal: 'Ogni notte fai una domanda su un giocatore: è un lupo? La risposta è solo sì o no. Aiuta il paese senza farti scoprire.' },
  prostituta: { name: 'Prostituta', team: 'paese', goal: 'Ogni notte vai a dormire da qualcuno: chi scegli è al sicuro dai lupi, e se i lupi vengono a cercare te non ti trovano. Ma se vai a dormire da un lupo, non torni più.' },
  ospite: { name: 'Ospite segreto', team: 'paese', goal: 'Ogni notte vai a dormire da qualcuno: chi scegli è al sicuro dai lupi, e se i lupi vengono a cercare te non ti trovano. Ma se vai a dormire da un lupo, non torni più.' },
  guardia: { name: 'Guardia', team: 'paese', goal: 'Ogni notte proteggi una persona dai lupi, anche te stesso. Non la stessa per due notti di fila.' },
  paesano: { name: 'Villico', team: 'paese', goal: 'Di giorno discuti e vota per cacciare i lupi.' },
};

const alive = (gs) => gs.order.filter((id) => gs.alive[id]);
// la Prostituta (o l'Ospite segreto, stesso ruolo con un nome da famiglia)
const VISITA = ['prostituta', 'ospite'];
const wolves = (gs) => alive(gs).filter((id) => gs.role[id] === 'lupo');

function plurality(votes, rnd = Math.random) {
  const c = {};
  Object.values(votes).forEach((t) => { if (t) c[t] = (c[t] || 0) + 1; });
  const max = Math.max(0, ...Object.values(c));
  const top = Object.keys(c).filter((t) => c[t] === max);
  return { top, max, counts: c };
}

function checkEnd(gs) {
  const w = wolves(gs).length;
  const others = alive(gs).length - w;
  if (w === 0) { gs.phase = 'fine'; gs.winner = 'paese'; return true; }
  if (w >= others) { gs.phase = 'fine'; gs.winner = 'lupi'; return true; }
  return false;
}

function startNight(gs) {
  gs.day += 1;
  gs.phase = 'notte';
  gs.night = { wolf: {}, seer: null, guard: null, visit: null, fake: {} };
}

function nightReady(gs) {
  const n = gs.night;
  const ws = wolves(gs);
  const agreed = ws.length > 0 && ws.every((id) => n.wolf[id]) && new Set(ws.map((id) => n.wolf[id])).size === 1;
  const seerOk = !alive(gs).some((id) => gs.role[id] === 'veggente') || n.seer !== null;
  const guardOk = !alive(gs).some((id) => gs.role[id] === 'guardia') || n.guard !== null;
  const visitOk = !alive(gs).some((id) => VISITA.includes(gs.role[id])) || n.visit !== null;
  const fakeOk = alive(gs).filter((id) => gs.role[id] === 'paesano').every((id) => n.fake[id]);
  return agreed && seerOk && guardOk && visitOk && fakeOk;
}

// Chi muore stanotte. I lupi scelgono una vittima:
// - se la Guardia la protegge, o la Prostituta è andata a dormire da lei, si salva;
// - se cercano la Prostituta ma lei dorme da un altro, non la trovano;
// - se la Prostituta è andata a dormire da un lupo, muore lei (anche se i lupi hanno scelto un altro).
function endNight(gs) {
  const n = gs.night;
  const { top } = plurality(n.wolf);
  const target = top.length ? top[Math.floor(Math.random() * top.length)] : null;
  const visitor = alive(gs).find((id) => VISITA.includes(gs.role[id])) || null;
  const away = visitor && n.visit && n.visit !== visitor;
  const dead = [];
  let saved = false;
  if (target) {
    if (n.guard === target || (n.visit && n.visit === target) || (target === visitor && away)) saved = true;
    else dead.push(target);
  }
  if (visitor && n.visit && gs.role[n.visit] === 'lupo' && !dead.includes(visitor)) dead.push(visitor);
  gs.lastGuard = n.guard;
  gs.dawn = { target: dead[0] || null, dead, saved };
  dead.forEach((id) => { gs.alive[id] = false; });
  gs.phase = 'alba';
  checkEnd(gs);
}

export default {
  id: 'lupi',
  name: 'Lupi',
  blurb: 'Tra voi si nascondono dei lupi. Di notte colpiscono, di giorno il paese vota chi cacciare.',
  min: 5,
  max: 20,
  rules: [
    'Ognuno riceve in segreto un ruolo sul telefono: lupo, stregone, prostituta (o guardia) oppure villico. I lupi sanno chi sono gli altri lupi.',
    'Di notte tutti guardano il telefono e toccano qualcosa, così nessuno capisce chi fa cosa. I lupi scelgono la vittima. Lo stregone chiede di un giocatore se è un lupo e riceve solo sì o no.',
    'La prostituta va a dormire da qualcuno: quella persona è al sicuro dai lupi, e se i lupi cercano lei non la trovano a casa. Se però va a dormire da un lupo, muore.',
    'All\'alba la TV dice chi è stato sbranato. Poi si discute ad alta voce e si vota dal telefono chi cacciare dal paese. Chi è fuori non parla più.',
    'Il paese vince se caccia tutti i lupi. I lupi vincono quando sono tanti quanti i villici rimasti.',
  ],
  // nella serata in famiglia la stessa carta si chiama Ospite segreto
  rulesFamiglia: [
    'Ognuno riceve in segreto un ruolo sul telefono: lupo, stregone, ospite segreto (o guardia) oppure villico. I lupi sanno chi sono gli altri lupi.',
    'Di notte tutti guardano il telefono e toccano qualcosa, così nessuno capisce chi fa cosa. I lupi scelgono la vittima. Lo stregone chiede di un giocatore se è un lupo e riceve solo sì o no.',
    'L\'ospite segreto va a dormire da qualcuno: quella persona è al sicuro dai lupi, e se i lupi cercano lui non lo trovano a casa. Se però va a dormire da un lupo, non torna più.',
    'All\'alba la TV dice chi è uscito di scena. Poi si discute ad alta voce e si vota dal telefono chi cacciare dal paese. Chi è fuori non parla più.',
    'Il paese vince se caccia tutti i lupi. I lupi vincono quando sono tanti quanti i villici rimasti.',
  ],
  settings: [
    { key: 'lupi', label: 'Quanti lupi', def: 'auto', options: [['auto', 'Giusti per il numero di giocatori'], ['1', '1'], ['2', '2'], ['3', '3']] },
    { key: 'notte', label: 'Chi salva di notte', def: 'prostituta', adult: ['prostituta'], options: [['prostituta', 'La Prostituta: salva chi va a trovare, ma se va dal lupo muore'], ['ospite', 'L\'Ospite segreto: salva chi va a trovare, ma se va dal lupo non torna'], ['guardia', 'La Guardia: protegge qualcuno'], ['no', 'Nessuno']] },
    { key: 'svela', label: 'Chi esce mostra il ruolo', def: 'si', options: [['si', 'Sì'], ['no', 'No, resta un mistero fino alla fine']] },
  ],

  setup(ids, s) {
    const n = ids.length;
    const nw = s.lupi === 'auto' || !s.lupi ? (n <= 6 ? 1 : n <= 10 ? 2 : 3) : Math.min(Number(s.lupi), Math.floor((n - 1) / 2));
    const extra = ['prostituta', 'ospite', 'guardia'].includes(s.notte) ? s.notte : null;
    const deck = [...Array(nw).fill('lupo'), 'veggente', ...(extra ? [extra] : [])];
    while (deck.length < n) deck.push('paesano');
    const roles = shuffle(deck);
    const order = shuffle(ids);
    return {
      ids, s, order, uid: Math.random().toString(36).slice(2, 8),
      role: Object.fromEntries(order.map((id, i) => [id, roles[i]])),
      alive: Object.fromEntries(ids.map((id) => [id, true])),
      seen: {}, // pid veggente -> [{ id, lupo }]
      ready: {},
      day: 0, phase: 'ruoli', night: null, dawn: null, votes: {}, lastGuard: null, exiled: null, history: [],
      reveal: s.svela !== 'no',
    };
  },

  action(gs, pid, a) {
    if (!gs.ids.includes(pid)) return;
    if (gs.phase === 'ruoli' && a.type === 'ready') { gs.ready[pid] = true; return; }
    if (!gs.alive[pid]) return;
    const live = alive(gs);
    if (gs.phase === 'notte' && a.day === gs.day && typeof a.t === 'string' && live.includes(a.t)) {
      const r = gs.role[pid];
      if (a.type === 'wolf' && r === 'lupo' && gs.role[a.t] !== 'lupo') gs.night.wolf[pid] = a.t;
      if (a.type === 'seer' && r === 'veggente' && gs.night.seer === null && a.t !== pid) {
        gs.night.seer = a.t;
        (gs.seen[pid] || (gs.seen[pid] = [])).push({ id: a.t, lupo: gs.role[a.t] === 'lupo', day: gs.day });
      }
      if (a.type === 'guard' && r === 'guardia' && gs.night.guard === null && a.t !== gs.lastGuard) gs.night.guard = a.t;
      if (a.type === 'visit' && VISITA.includes(r) && gs.night.visit === null && a.t !== pid) gs.night.visit = a.t;
      if (a.type === 'fake' && r === 'paesano') gs.night.fake[pid] = a.t;
      if (nightReady(gs)) endNight(gs);
      return;
    }
    if (gs.phase === 'voto' && a.type === 'vote' && a.day === gs.day && typeof a.t === 'string' && live.includes(a.t) && a.t !== pid) {
      gs.votes[pid] = a.t;
      if (live.every((id) => gs.votes[id])) this.host(gs, { type: 'count', day: gs.day });
    }
  },

  host(gs, a, ctx) {
    if (a.type === 'night' && (gs.phase === 'ruoli' || gs.phase === 'esito')) startNight(gs);
    if (a.type === 'dawn' && gs.phase === 'notte' && a.day === gs.day) endNight(gs);
    if (a.type === 'vote' && gs.phase === 'alba' && a.day === gs.day) { gs.phase = 'voto'; gs.votes = {}; }
    if (a.type === 'count' && gs.phase === 'voto' && a.day === gs.day) {
      const { top, counts } = plurality(gs.votes);
      gs.exiled = top.length === 1 ? top[0] : null;
      gs.tally = counts;
      if (gs.exiled) gs.alive[gs.exiled] = false;
      gs.history.push({ day: gs.day, night: gs.dawn ? (gs.dawn.dead || [gs.dawn.target]).filter(Boolean) : [], exiled: gs.exiled });
      gs.phase = 'esito';
      checkEnd(gs);
    }
    if (a.type === 'again' && gs.phase === 'fine') Object.assign(gs, this.setup(perRivincita(gs, ctx, this.min), gs.s));
  },

  // Il momento della verità, grande sul tavolo: chi è stato preso stanotte, chi caccia il paese.
  boardFlash(gs, ctx) {
    const n = (id) => (ctx.P[id] ? ctx.P[id].name : '?');
    if (gs.phase === 'alba' && gs.dawn) {
      const dead = gs.dawn.dead || (gs.dawn.target ? [gs.dawn.target] : []);
      return dead.length
        ? { k: 'a' + gs.day, text: dead.length === 1 ? `Stanotte è morto ${n(dead[0])}` : `Stanotte sono morti ${dead.map(n).join(' e ')}`, tone: 'hit' }
        : { k: 'a' + gs.day, text: 'Stanotte nessuno è morto', sub: gs.dawn.saved ? 'qualcuno ha vegliato' : '', tone: 'calm' };
    }
    if (gs.phase === 'esito') {
      return gs.exiled ? { k: 'e' + gs.day, text: `Fuori ${n(gs.exiled)}`, sub: gs.reveal ? `era ${RUOLI[gs.role[gs.exiled]].name.toLowerCase()}` : '', tone: 'impostore' }
        : { k: 'e' + gs.day, text: 'Pareggio', sub: 'oggi non esce nessuno', tone: 'calm' };
    }
    return null;
  },

  view(gs, pid) {
    if (!gs.ids.includes(pid)) return null;
    const r = gs.role[pid];
    const live = alive(gs);
    const v = {
      phase: gs.phase, day: gs.day, role: r, roleName: RUOLI[r].name, goal: RUOLI[r].goal,
      amAlive: !!gs.alive[pid], alive: live, ready: !!gs.ready[pid],
      mates: r === 'lupo' ? gs.order.filter((id) => gs.role[id] === 'lupo' && id !== pid) : [],
    };
    if (gs.phase === 'notte' && gs.alive[pid]) {
      if (r === 'lupo') { v.wolfVotes = gs.night.wolf; v.targets = live.filter((id) => gs.role[id] !== 'lupo'); }
      if (r === 'veggente') { v.done = gs.night.seer !== null; v.targets = live.filter((id) => id !== pid); }
      if (r === 'guardia') { v.done = gs.night.guard !== null; v.targets = live.filter((id) => id !== gs.lastGuard); v.lastGuard = gs.lastGuard; }
      if (VISITA.includes(r)) { v.done = gs.night.visit !== null; v.visit = gs.night.visit; v.targets = live.filter((id) => id !== pid); }
      if (r === 'paesano') { v.done = !!gs.night.fake[pid]; v.targets = live.filter((id) => id !== pid); }
    }
    if (r === 'veggente') v.seen = gs.seen[pid] || [];
    if (gs.phase === 'alba' || gs.phase === 'voto' || gs.phase === 'esito') v.dawn = gs.dawn;
    if (gs.phase === 'voto') { v.myVote = gs.votes[pid] || null; v.voted = Object.keys(gs.votes).length; }
    if (gs.phase === 'esito') { v.exiled = gs.exiled; v.tally = gs.tally; }
    if (gs.reveal || gs.phase === 'fine') v.outRoles = Object.fromEntries(gs.order.filter((id) => !gs.alive[id]).map((id) => [id, gs.role[id]]));
    if (gs.phase === 'fine') { v.winner = gs.winner; v.allRoles = gs.role; }
    return v;
  },

  board(gs, ctx) {
    const P = ctx.P;
    const live = alive(gs);
    const people = h('ul', { class: 'village' }, gs.order.filter((id) => P[id]).map((id) => h('li', { class: 'villager' + (gs.alive[id] ? '' : ' is-dead') },
      token(P[id], { size: 'lg' }), h('span', null, P[id].name),
      !gs.alive[id] && (gs.reveal || gs.phase === 'fine') ? h('small', null, RUOLI[gs.role[id]].name) : !gs.alive[id] ? h('small', null, 'fuori') : null,
      gs.phase === 'fine' && gs.alive[id] ? h('small', null, RUOLI[gs.role[id]].name) : null)));
    const name = (id) => (id && P[id] ? P[id].name : '?');
    if (gs.phase === 'ruoli') {
      const ready = gs.ids.filter((id) => gs.ready[id]).length;
      return h('section', { class: 'stage stage--lupi' },
        h('h1', { class: 'display' }, 'Ognuno guardi il suo ruolo'),
        h('p', { class: 'lead' }, `Sul telefono, coperto con la mano. Pronti: ${ready} di ${gs.ids.length}.`),
        people,
        h('div', { class: 'actions' }, button('Scende la notte', () => ctx.act({ type: 'night' }), { kind: 'primary' })));
    }
    if (gs.phase === 'notte') {
      return h('section', { class: 'stage stage--lupi stage--notte' },
        h('div', { class: 'moon', 'aria-hidden': 'true' }),
        h('h1', { class: 'display display--huge' }, `Notte ${gs.day}`),
        h('p', { class: 'lead' }, 'Il paese dorme. Tutti guardano il telefono e toccano qualcosa, in silenzio. Chi ha un compito lo fa adesso.'),
        h('div', { class: 'actions' }, button('Fai sorgere il sole', () => ctx.act({ type: 'dawn', day: gs.day }), { kind: 'ghost' }),
          h('p', { class: 'note' }, 'Il sole sorge da solo quando tutti hanno finito. Usa il tasto solo se qualcuno si è bloccato.')));
    }
    if (gs.phase === 'alba') {
      const d = gs.dawn;
      const dead = d.dead || (d.target ? [d.target] : []);
      return h('section', { class: 'stage stage--lupi' },
        h('p', { class: 'kicker' }, `Alba del giorno ${gs.day}`),
        h('h1', { class: 'display' }, dead.length === 0 ? 'Stanotte non è morto nessuno' : dead.length === 1 ? `Stanotte è morto ${name(dead[0])}` : `Stanotte sono morti ${dead.map(name).join(' e ')}`),
        dead.length && gs.reveal ? h('p', { class: 'lead' }, dead.map((id) => `${name(id)} era: ${RUOLI[gs.role[id]].name}.`).join(' ')) : null,
        !dead.length && d.saved ? h('p', { class: 'lead' }, 'Qualcuno è stato salvato.') : null,
        h('p', { class: 'lead' }, 'Adesso discutete: chi sono i lupi? Quando siete pronti, si vota.'),
        people,
        h('div', { class: 'actions' }, button('Si vota', () => ctx.act({ type: 'vote', day: gs.day }), { kind: 'primary' })));
    }
    if (gs.phase === 'voto') {
      return h('section', { class: 'stage stage--lupi' },
        h('h1', { class: 'display' }, 'Chi cacciamo dal paese?'),
        h('p', { class: 'lead' }, `Votate dal telefono. Hanno votato ${Object.keys(gs.votes).length} di ${live.length}.`),
        people,
        h('div', { class: 'actions' }, button('Conta i voti adesso', () => ctx.act({ type: 'count', day: gs.day }), { kind: 'ghost' })));
    }
    if (gs.phase === 'esito') {
      const tally = Object.entries(gs.tally || {}).sort((a, b) => b[1] - a[1]);
      return h('section', { class: 'stage stage--lupi' },
        h('h1', { class: 'display' }, gs.exiled ? `Il paese caccia ${name(gs.exiled)}` : 'Pareggio: oggi non esce nessuno'),
        gs.exiled && gs.reveal ? h('p', { class: 'lead' }, `Era: ${RUOLI[gs.role[gs.exiled]].name}.`) : null,
        voteBars(tally.filter(([id]) => P[id]), P, { total: Object.values(gs.alive).filter(Boolean).length + (gs.exiled ? 1 : 0), key: 'lupi-e' + gs.uid + gs.day }),
        h('div', { class: 'actions' }, button('Scende la notte', () => ctx.act({ type: 'night' }), { kind: 'primary' })));
    }
    return h('section', { class: 'stage stage--lupi' },
      h('h1', { class: 'display display--huge' }, gs.winner === 'lupi' ? 'Vincono i lupi' : 'Vince il paese'),
      h('p', { class: 'lead' }, `Lupi: ${gs.order.filter((id) => gs.role[id] === 'lupo').map(name).join(', ')}.`),
      people,
      h('div', { class: 'actions' }, button('Nuova partita', () => ctx.act({ type: 'again' }), { kind: 'primary' }), button('Torna alla sala', () => ctx.toLobby(), { kind: 'ghost' })));
  },

  phone(v, send, ctx) {
    const P = ctx.P;
    const roleCard = holdCard({
      label: 'Tieni premuto per vedere il tuo ruolo',
      back: h('span', { class: 'lrole lrole--' + v.role }, h('strong', null, v.roleName), h('span', null, v.goal),
        v.mates.length ? h('span', null, `Gli altri lupi: ${v.mates.map((id) => P[id].name).join(', ')}.`) : null),
    });
    if (v.phase === 'fine') {
      const mine = RUOLI[v.role].team === v.winner;
      return h('div', { class: 'phone-stage phone-stage--mid' }, h('h2', { class: 'phone-title' }, mine ? 'Avete vinto!' : 'Avete perso'), h('p', { class: 'hint' }, `Eri: ${v.roleName}.`));
    }
    if (!v.amAlive) return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(null, 'Sei fuori dal paese', 'Da adesso non puoi parlare né aiutare. Goditi lo spettacolo.'));
    if (v.phase === 'ruoli') {
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, 'Il tuo ruolo'), roleCard,
        h('div', { class: 'phone-actions' }, v.ready ? h('p', { class: 'hint' }, 'Fatto. Aspetta la notte.') : button('Ho visto', () => send({ type: 'ready' }), { kind: 'primary' })));
    }
    if (v.phase === 'notte') {
      const pick = (type, title, sub, targets, mine) => h('div', { class: 'phone-stage lnight' },
        h('h2', { class: 'phone-title' }, title), sub ? h('p', { class: 'hint' }, sub) : null,
        voteList(targets, mine, (t) => send({ type, t, day: v.day }), P));
      if (v.role === 'lupo') {
        const mine = v.wolfVotes[ctx.me] || null;
        const others = v.mates.filter((id) => v.wolfVotes[id]).map((id) => `${P[id].name} vuole ${P[v.wolfVotes[id]].name}`);
        return pick('wolf', 'Chi sbranate stanotte?', others.length ? others.join('. ') + '. Dovete scegliere la stessa persona.' : (v.mates.length ? 'Mettetevi d\'accordo: dovete scegliere la stessa persona.' : null), v.targets, mine);
      }
      if (v.role === 'veggente') {
        const last = v.seen[v.seen.length - 1];
        if (v.done && last) return h('div', { class: 'phone-stage phone-stage--mid lnight' }, waitFor(P[last.id], last.lupo ? `Sì: ${P[last.id].name} è un lupo` : `No: ${P[last.id].name} non è un lupo`, 'Tienilo per te, e usalo bene di giorno.'));
        return pick('seer', 'Su chi fai la tua domanda?', '"È un lupo?" La risposta sarà solo sì o no.', v.targets, null);
      }
      if (v.role === 'prostituta' || v.role === 'ospite') {
        if (v.done) return h('div', { class: 'phone-stage phone-stage--mid lnight' }, waitFor(P[v.visit], `Stanotte dormi da ${P[v.visit] ? P[v.visit].name : '?'}`, 'Domattina si vedrà. Ora chiudi gli occhi.'));
        return pick('visit', 'Da chi vai a dormire stanotte?', 'Chi scegli è al sicuro dai lupi. Ma se scegli un lupo, non torni a casa.', v.targets, null);
      }
      if (v.role === 'guardia') {
        if (v.done) return h('div', { class: 'phone-stage phone-stage--mid lnight' }, waitFor(null, 'Fatto', 'Hai protetto qualcuno. Ora chiudi gli occhi.'));
        return pick('guard', 'Chi proteggi stanotte?', v.lastGuard ? `Non puoi proteggere ${P[v.lastGuard].name} due notti di fila.` : 'Puoi proteggere anche te stesso.', v.targets, null);
      }
      if (v.done) return h('div', { class: 'phone-stage phone-stage--mid lnight' }, waitFor(null, 'Dormi', 'Resta con gli occhi sul telefono finché non sorge il sole.'));
      return pick('fake', 'Chi ti sembra più sospetto?', 'Tocca un nome: serve a non far capire a nessuno chi ha un compito stanotte.', v.targets, null);
    }
    if (v.phase === 'voto') {
      if (v.myVote) return h('div', { class: 'phone-stage phone-stage--mid' }, waitFor(P[v.myVote], `Hai votato ${P[v.myVote].name}`, 'Puoi cambiare idea finché non si contano i voti.', h('div', { class: 'phone-actions' }, voteList(v.alive.filter((id) => id !== ctx.me), v.myVote, (t) => send({ type: 'vote', t, day: v.day }), P))));
      return h('div', { class: 'phone-stage' }, h('h2', { class: 'phone-title' }, 'Chi cacciamo?'), voteList(v.alive.filter((id) => id !== ctx.me), null, (t) => send({ type: 'vote', t, day: v.day }), P));
    }
    // alba ed esito: si discute
    const seen = v.role === 'veggente' && v.seen.length ? h('details', { class: 'rules' }, h('summary', null, 'Le tue risposte'), h('ul', { class: 'rules-list' }, v.seen.map((x) => h('li', null, `Notte ${x.day}, ${P[x.id] ? P[x.id].name : '?'}: ${x.lupo ? 'sì, è un lupo' : 'no, non è un lupo'}`)))) : null;
    // se lo stregone è l'ultimo a scegliere la notte finisce subito: la risposta resta qui, coperta, per tutto il giorno
    const last = v.role === 'veggente' ? v.seen.find((x) => x.day === v.day) : null;
    const answer = last ? holdCard({
      label: 'Tieni premuto per la risposta di stanotte',
      back: h('span', { class: 'lrole lrole--veggente' }, h('strong', null, last.lupo ? 'Sì' : 'No'), h('span', null, last.lupo ? `${P[last.id] ? P[last.id].name : '?'} è un lupo.` : `${P[last.id] ? P[last.id].name : '?'} non è un lupo.`)),
    }) : null;
    return h('div', { class: 'phone-stage' },
      h('h2', { class: 'phone-title' }, v.phase === 'alba' ? 'Si discute' : 'Si torna a dormire tra poco'),
      h('p', { class: 'hint hint--big' }, 'Parlate ad alta voce: chi sono i lupi?'),
      answer, roleCard, seen);
  },
};
