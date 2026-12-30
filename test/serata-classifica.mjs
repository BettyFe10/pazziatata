// controlla che ogni gioco con un vincitore dia punti alla serata
import fs from 'fs';
const src = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const fn = src.slice(src.indexOf('function classifica(gid, gs) {'), src.indexOf('// Una stanza aperta in due schede'));
const classifica = new Function(fn + '; return classifica;')();
const games = ['tombola','spicchi','botta','perfido','cinque','settemezzo','asso','briscola','escape','storie','ncc','lupi','impostore','mimo','patata','doppia','bugiardi','onda','vietato','chidinoi','obbligo','dueverita','sincronia','codice','navale','maledizione','conquista'];
for (const id of games) {
  const g = (await import(new URL('../js/games/' + id + '.js', import.meta.url))).default;
  const ids = ['a','b','c','d','e'].slice(0, Math.max(g.min || 2, 3)).slice(0, g.max || 5);
  let gs; try { gs = g.setup(ids, Object.fromEntries((g.settings||[]).map(s=>[s.key,s.def])), { activeIds: () => ids, mine: () => ({}), P: {} }); } catch (e) { console.log(id, 'setup errore', e.message); continue; }
  // simula un vincitore se il gioco ha campi noti
  if (gs.score && !Array.isArray(gs.score)) gs.score[ids[0]] = 99;
  if (gs.pts && gs.pts[ids[0]] !== undefined) gs.pts[ids[0]] = 99;
  if (gs.pts && gs.pts.A !== undefined) gs.pts.A = 99;
  const r = classifica(id, gs);
  console.log(id.padEnd(11), r.length ? 'primo: ' + JSON.stringify(r[0]) : 'NESSUN PUNTO');
}
