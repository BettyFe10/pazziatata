import g from '../js/games/vietato.js';
const gs = g.setup(['a','b','c','d'], { secs: '60', turns: '2' }, { activeIds: () => ['a','b','c','d'] });
g.action(gs, gs.giver, { type: 'go' });
const scaduta = gs.card;
g.tick(gs, Date.now() + 61000);
console.log(gs.phase, gs.log.map(l => l.kind), 'carta nuova diversa:', gs.card !== scaduta, 'ancora nel mazzo:', gs.deck.includes(scaduta));
g.host(gs, { type: 'next' }, { activeIds: () => ['a','b','c','d'] });
console.log('altra squadra vede la stessa?', gs.card === scaduta);
