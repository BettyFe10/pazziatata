// Lupi con le regole di casa: Stregone (sì o no) e Prostituta (salva chi va a trovare, muore se va dal lupo).
//   node test/lupi-regole.mjs
import g from '../js/games/lupi.js';

let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('NO  ' + m); } };
const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

// partita con ruoli decisi a mano
function partita(roles, notte = 'prostituta') {
  const gs = g.setup(ids, { lupi: '1', notte, svela: 'si' });
  ids.forEach((id, i) => { gs.role[id] = roles[i]; });
  g.host(gs, { type: 'night' });
  return gs;
}
const ROLES = ['lupo', 'veggente', 'prostituta', 'paesano', 'paesano', 'paesano']; // a lupo, b stregone, c prostituta
function notte(gs, { lupo, domanda = 'd', visita }) {
  const day = gs.day;
  g.action(gs, 'a', { type: 'wolf', t: lupo, day });
  g.action(gs, 'b', { type: 'seer', t: domanda, day });
  if (gs.alive.c && gs.role.c === 'prostituta') g.action(gs, 'c', { type: 'visit', t: visita, day });
  for (const p of ['d', 'e', 'f']) if (gs.alive[p]) g.action(gs, p, { type: 'fake', t: 'a', day });
}

// i ruoli ci sono davvero
{
  const gs = g.setup(ids, { lupi: '1', notte: 'prostituta', svela: 'si' });
  const r = Object.values(gs.role);
  ok(r.filter((x) => x === 'lupo').length === 1 && r.includes('veggente') && r.includes('prostituta') && !r.includes('guardia'), 'ruoli di casa non distribuiti: ' + r.join(','));
  const gf = g.setup(ids, { lupi: '1', notte: 'ospite', svela: 'si' });
  ok(Object.values(gf.role).includes('ospite'), 'in famiglia manca l\'Ospite segreto');
  ok(g.setup(['a', 'b', 'c', 'd', 'e'], { lupi: 'auto', notte: 'prostituta' }).role && true, 'a 5 giocatori non parte');
}
// la notte non finisce finché la prostituta non ha scelto
{
  const gs = partita(ROLES);
  const day = gs.day;
  g.action(gs, 'a', { type: 'wolf', t: 'd', day });
  g.action(gs, 'b', { type: 'seer', t: 'd', day });
  for (const p of ['d', 'e', 'f']) g.action(gs, p, { type: 'fake', t: 'a', day });
  ok(gs.phase === 'notte', 'il sole sorge senza aspettare la prostituta');
  ok(g.action(gs, 'c', { type: 'visit', t: 'c', day }) === undefined && gs.night.visit === null, 'la prostituta dorme da sé stessa');
  g.action(gs, 'c', { type: 'visit', t: 'e', day });
  ok(gs.phase === 'alba', 'dopo la scelta della prostituta il sole non sorge');
  ok(!gs.alive.d && gs.alive.c && gs.dawn.dead.length === 1, 'la vittima dei lupi non muore');
}
// salva chi va a trovare
{
  const gs = partita(ROLES);
  notte(gs, { lupo: 'd', visita: 'd' });
  ok(gs.alive.d && gs.dawn.dead.length === 0 && gs.dawn.saved, 'chi dorme con la prostituta non è salvo');
}
// i lupi cercano lei ma è fuori casa
{
  const gs = partita(ROLES);
  notte(gs, { lupo: 'c', visita: 'e' });
  ok(gs.alive.c && gs.dawn.dead.length === 0, 'la prostituta fuori casa viene sbranata lo stesso');
}
// va a dormire dal lupo: muore lei, e chi i lupi hanno scelto muore comunque
{
  const gs = partita(ROLES);
  notte(gs, { lupo: 'd', visita: 'a' });
  ok(!gs.alive.c && !gs.alive.d && gs.dawn.dead.length === 2, 'dormire dal lupo non uccide la prostituta (morti: ' + gs.dawn.dead.join(',') + ')');
}
// va dal lupo e i lupi cercano proprio lei: muore una volta sola
{
  const gs = partita(ROLES);
  notte(gs, { lupo: 'c', visita: 'a' });
  ok(!gs.alive.c && gs.dawn.dead.length === 1, 'la prostituta muore due volte o per niente');
}
// lo stregone riceve solo sì o no, e il telefono lo dice così
{
  const gs = partita(ROLES);
  notte(gs, { lupo: 'd', domanda: 'a', visita: 'e' });
  const v = g.view(gs, 'b');
  ok(v.seen.length === 1 && v.seen[0].lupo === true && Object.keys(v.seen[0]).sort().join() === 'day,id,lupo', 'la risposta dello stregone dice più di sì o no');
  ok(g.view(gs, 'd').seen === undefined, 'un paesano vede le risposte dello stregone');
  ok(g.view(gs, 'c').roleName === 'Prostituta' && g.view(gs, 'b').roleName === 'Stregone', 'nomi dei ruoli sbagliati');
}
// fine partita: i lupi vincono quando sono tanti quanti gli altri
{
  const gs = partita(['lupo', 'veggente', 'prostituta', 'paesano', 'paesano', 'paesano']);
  notte(gs, { lupo: 'd', visita: 'a' }); // muoiono c e d: restano a, b, e, f
  ok(gs.phase === 'alba', 'finisce troppo presto');
  ok(g.view(gs, 'e').dawn.dead.length === 2, 'il telefono non sa dei due morti');
}

console.log(bad ? `${bad} problemi` : 'Lupi: regole di casa a posto');
process.exit(bad ? 1 : 0);
