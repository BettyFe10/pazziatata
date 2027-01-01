// Storie al buio: contenuti completi, niente doppioni, nere mai in famiglia, storie già uscite in coda.
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
const { STORIE } = await import('../js/content/storie.js'); const g = (await import('../js/games/storie.js')).default;
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) bad++; };
ok(STORIE.length === 70 && STORIE.filter((s) => s.nera).length === 40, '70 storie, 40 nere');
ok(new Set(STORIE.map((s) => s.t)).size === 70 && new Set(STORIE.map((s) => s.scena)).size === 70, 'nessun doppione');
const strane = STORIE.filter((s) => !['facile', 'difficile'].includes(s.lv) || typeof s.morte !== 'boolean' || s.aiuti.length !== 3 || new Set(s.aiuti).size !== 3 || s.aiuti.some((a) => a.length > 95) || s.scena.length > 210 || s.sol.length > 420 || /[\u2013\u2014]|  /.test(JSON.stringify(s)));
ok(!strane.length, 'testi completi e di lunghezza giusta ' + strane.map((s) => `${s.t} ${s.scena.length}/${s.sol.length}`));
const ids = ['a', 'b', 'c']; const base = { lv: 'tutte', morti: 'si', rounds: '5' };
const tutte = (s) => { const gs = g.setup(ids, s); return [gs.story, ...gs.deck].map((i) => STORIE[i]); };
ok(tutte({ ...base, tono: 'tranquille' }).every((s) => !s.nera) && tutte({ ...base }).every((s) => !s.nera), 'in famiglia, o con opzioni vecchie, nessuna nera');
ok(tutte({ ...base, tono: 'nere' }).length === 40 && tutte({ ...base, tono: 'mix' }).length === 70, 'nere: 40, mescolate: 70');
const t = g.settings.find((x) => x.key === 'tono'); ok(t.adult.includes('nere') && t.adult.includes('mix') && t.options[0][0] === 'tranquille' && !t.adult.includes('tranquille'), 'la serata in famiglia cade sulle tranquille');
for (const tono of ['tranquille', 'nere', 'mix']) for (const lv of ['facile', 'difficile', 'tutte']) for (const morti of ['si', 'no']) { const d = tutte({ tono, lv, morti, rounds: '8' }); if (!d.length || d.some((s) => !s) || (morti === 'no' && d.some((s) => s.morte))) ok(false, `mazzo sbagliato ${tono} ${lv} ${morti}`); }
ok(true, 'ogni combinazione di opzioni ha le sue storie, e senza morti vuol dire senza morti');
mem['pazz-storie-uscite'] = '[]'; const viste = []; for (let k = 0; k < 8; k++) { const gs = g.setup(ids, { ...base, tono: 'nere' }); viste.push(gs.story); for (let r = 0; r < 4; r++) { g.action(gs, gs.keeper, { type: 'giveup', r: gs.round }); g.host(gs, { type: 'next', r: gs.round }, {}); viste.push(gs.story); } }
ok(viste.length === 40 && new Set(viste).size === 40, 'otto partite da cinque: quaranta storie diverse');
mem['pazz-storie-uscite'] = 'rotto{'; ok(!!STORIE[g.setup(ids, { ...base, tono: 'nere' }).story], 'memoria rovinata: si gioca lo stesso');
{ const gs = g.setup(ids, { ...base, tono: 'nere' }); const k = gs.keeper; const R = (v) => g.action(gs, k, { type: 'ans', v, n: gs.asked, r: gs.round });
  R('si'); R('no'); R('no'); R('nc'); g.action(gs, k, { type: 'ans', v: 'si', n: 0, r: 0 }); const c = () => [gs.si, gs.no, gs.nc, gs.asked].join();
  ok(c() === '1,2,1,4', 'conta sì, no e non c\'entra; il doppio tocco non vale'); g.action(gs, ids.find((x) => x !== k), { type: 'undo', n: 4, r: 0 }); ok(c() === '1,2,1,4', 'solo il custode corregge');
  g.action(gs, k, { type: 'undo', n: 4, r: 0 }); g.action(gs, k, { type: 'undo', n: 4, r: 0 }); ok(c() === '1,2,0,3', 'toglie l\'ultima; il doppio tocco non ne toglie due'); ok(g.boardFlash(gs) === null, 'togliendo non ricompare il timbro di quella prima');
  { const z = JSON.parse(JSON.stringify(gs)); const U = () => g.action(z, k, { type: 'undo', n: z.asked, r: 0 }); U(); U(); U(); U(); ok([z.si, z.no, z.nc, z.asked].join() === '0,0,0,0' && z.lastAns === null, 'si tolgono tutte, una alla volta, mai sotto zero'); g.action(z, k, { type: 'ans', v: 'no', n: 0, r: 0 }); ok(z.no === 1 && g.boardFlash(z).text === 'No', 'e si riparte a contare'); }
  { const z = JSON.parse(JSON.stringify(gs)); delete z.ris; z.lastAns = { v: 'no', n: 3 }; g.action(z, k, { type: 'undo', n: 3, r: 0 }); ok(z.no === 1 && z.asked === 2, 'partita cominciata prima dell\'aggiornamento: si corregge lo stesso'); }
  ok(JSON.stringify(g.view(gs, k).conta) === '{"si":1,"no":2,"nc":0}', 'il conto arriva ai telefoni');
  g.action(gs, k, { type: 'giveup', r: 0 }); ok(gs.log[0].si === 1 && gs.log[0].no === 2, 'e resta nel riepilogo finale'); }
console.log(bad ? 'PROBLEMI ' + bad : 'TUTTO OK'); process.exit(bad ? 1 : 0);
