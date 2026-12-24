# Lupi giocato dai telefoni con i ruoli di casa: lupi, villici, Stregone (domanda "è un lupo?", solo sì o no)
# e Prostituta (salva chi va a trovare, ma se va da un lupo muore). In famiglia la stessa carta si chiama "Ospite segreto".
#   python3 test/lupi.py [cartella]
from playwright.sync_api import sync_playwright
import json, os, sys, time

B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/lupi'
os.makedirs(OUT, exist_ok=True)
bad = []
def ok(c, m):
    print(('OK  ' if c else 'NO  ') + m, flush=True)
    if not c: bad.append(m)

NOMI = ['Betty', 'Federica', 'Luca', 'Gabriella', 'Domenico', 'Antonietta']

def partita(br, p, scheme, k, code):
    ctx = br.new_context(**p.devices['iPhone SE'], color_scheme=scheme)
    errs = []
    h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
    h.on('pageerror', lambda e: errs.append(str(e)[:150]))
    if k == 'famiglia':
        h.goto(B + f'?host={code}&net=local&k=amici&scegli=1'); time.sleep(.5)
        h.locator('.pubblico-card--famiglia').click(); time.sleep(.4)
    else:
        h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
    tel = []
    for i, n in enumerate(NOMI):
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        pg.goto(B + f'?r={code}&net=local&slot={i}'); time.sleep(.25)
        if pg.locator('#pname').count(): pg.fill('#pname', n); pg.locator('button[type=submit]').first.click(); time.sleep(.15)
        tel.append(pg)
    h.click('.pick[data-game=lupi]'); time.sleep(.5)
    lobby = h.inner_text('body') + ' '.join(x.inner_text('body') for x in tel)
    h.locator('button:has-text("Inizia Lupi")').first.click(); time.sleep(.8)
    st = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))
    S = st(); ids = [pp['id'] for pp in S['players']]; name = {pp['id']: pp['name'] for pp in S['players']}
    pg_of = {ids[i]: tel[i] for i in range(len(ids))}
    return ctx, h, st, name, pg_of, errs, lobby

def tocca(pg, nome):
    pg.locator(f'.vote:has-text("{nome}")').first.click(); pg.wait_for_timeout(200)

def notte(h, st, name, pg_of, scelte):
    """scelte: {'wolf': target, 'seer': target, 'visit': target}; gli altri toccano il primo nome."""
    gs = st()['gs']
    role = gs['role']
    for pid, pg in pg_of.items():
        if not gs['alive'][pid]: continue
        r = role[pid]
        if r == 'lupo': tocca(pg, name[scelte['wolf']])
        elif r == 'veggente': tocca(pg, name[scelte['seer']])
        elif r in ('prostituta', 'ospite'): tocca(pg, name[scelte['visit']])
        else: pg.locator('.vote').first.click(); pg.wait_for_timeout(150)
    h.wait_for_timeout(600)

with sync_playwright() as p:
    br = p.chromium.launch()
    for scheme in ['light', 'dark']:
        ctx, h, st, name, pg_of, errs, lobby = partita(br, p, scheme, 'amici', 'LUPIA' + scheme[0].upper())
        gs = st()['gs']; role = gs['role']
        by = lambda r: [i for i, x in role.items() if x == r]
        lupi, streg, pro, vill = by('lupo'), by('veggente'), by('prostituta'), by('paesano')
        ok(len(lupi) >= 1 and len(streg) == 1 and len(pro) == 1, f'{scheme}: carte distribuite: lupi, Stregone e Prostituta')
        pg = pg_of[pro[0]]
        b = pg.locator('.hold').first; box = b.bounding_box()
        pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(300)
        ok('Prostituta' in pg.locator('.hold__secret').inner_text(), f'{scheme}: la carta dice "Prostituta"')
        pg.screenshot(path=f'{OUT}/{scheme}-ruolo-prostituta.png'); pg.mouse.up()
        for x in pg_of.values():
            if x.locator('button:has-text("Ho visto")').count(): x.locator('button:has-text("Ho visto")').click(); x.wait_for_timeout(80)
        h.locator('button:has-text("Scende la notte")').click(); h.wait_for_timeout(500)
        # notte 1: i lupi vanno su un villico, la prostituta dorme da lui; lo stregone chiede di un lupo
        vittima = vill[0]
        pg_of[streg[0]].screenshot(path=f'{OUT}/{scheme}-stregone-domanda.png')
        ok('Su chi fai la tua domanda?' in pg_of[streg[0]].inner_text('body'), f'{scheme}: lo Stregone sceglie su chi fare la domanda')
        ok('Da chi vai a dormire stanotte?' in pg_of[pro[0]].inner_text('body'), f'{scheme}: la Prostituta sceglie da chi dormire')
        notte(h, st, name, pg_of, {'wolf': vittima, 'seer': lupi[0], 'visit': vittima})
        # quando tutti hanno scelto la notte finisce da sola; lo stregone ritrova la risposta coperta di giorno
        ok(st()['gs']['phase'] == 'alba', f'{scheme}: quando tutti hanno scelto, sorge il sole da solo')
        sp = pg_of[streg[0]]
        hc = sp.locator('.hold:has-text("risposta di stanotte")')
        ok(hc.count() == 1, f'{scheme}: di giorno lo Stregone ha la risposta coperta')
        if hc.count():
            box = hc.bounding_box(); sp.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); sp.mouse.down(); sp.wait_for_timeout(300)
            t = hc.locator('.hold__secret').inner_text()
            ok(t.startswith('Sì') and name[lupi[0]] in t, f'{scheme}: lo Stregone riceve solo "Sì" sul lupo')
            sp.screenshot(path=f'{OUT}/{scheme}-stregone-risposta.png'); sp.mouse.up()
        gs = st()['gs']
        ok(gs['phase'] == 'alba' and gs['alive'][vittima] and not gs['dawn']['dead'], f'{scheme}: notte 1, la Prostituta salva chi va a trovare')
        h.screenshot(path=f'{OUT}/{scheme}-tv-alba-salvo.png')
        # giorno: si caccia un villico qualunque (non decisivo)
        h.locator('button:has-text("Si vota")').click(); h.wait_for_timeout(300)
        bersaglio = vill[1] if len(vill) > 1 else vill[0]
        for pid, x in pg_of.items():
            if gs['alive'][pid] and pid != bersaglio: tocca(x, name[bersaglio])
        h.locator('button:has-text("Conta i voti adesso")').click(); h.wait_for_timeout(400)
        gs = st()['gs']
        if gs['phase'] == 'fine':
            ok(False, f'{scheme}: la partita finisce troppo presto per provare la notte 2')
        else:
            h.locator('button:has-text("Scende la notte")').click(); h.wait_for_timeout(500)
            # notte 2: la prostituta va da un lupo, i lupi vanno su un altro vivo
            gs = st()['gs']
            altro = [i for i in gs['order'] if gs['alive'][i] and role[i] not in ('lupo', 'prostituta')][0]
            notte(h, st, name, pg_of, {'wolf': altro, 'seer': lupi[0], 'visit': lupi[0]})
            gs = st()['gs']
            ok(not gs['alive'][pro[0]] and not gs['alive'][altro] and gs['alive'][lupi[0]], f'{scheme}: notte 2, la Prostituta va dal lupo e muore, e muore anche la vittima')
            txt = h.inner_text('body')
            ok(name[pro[0]] in txt and name[altro] in txt, f'{scheme}: la TV annuncia entrambi i morti')
            h.screenshot(path=f'{OUT}/{scheme}-tv-alba-due-morti.png')
        for n, x in pg_of.items():
            ok(x.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f'{scheme}: il telefono di {name[n]} non va oltre lo schermo')
        ok(not errs, f'{scheme}: nessun errore nelle pagine' + ('' if not errs else ' - ' + errs[0]))
        ctx.close()
    # in famiglia la carta non si chiama Prostituta
    ctx, h, st, name, pg_of, errs, lobby = partita(br, p, 'light', 'famiglia', 'LUPIFA')
    role = st()['gs']['role']
    ok('prostituta' not in role.values() and 'ospite' in role.values(), 'famiglia: al posto della Prostituta c\'è l\'Ospite segreto')
    ok('rostitut' not in lobby and 'Ospite segreto' in lobby or 'ospite segreto' in lobby, 'famiglia: regole e scelte della sala non nominano la Prostituta')
    ok(not any('Prostituta' in x.inner_text('body') for x in pg_of.values()) and 'Prostituta' not in h.inner_text('body'), 'famiglia: la parola "Prostituta" non compare da nessuna parte')
    ctx.close()
    br.close()
print(f'\n{len(bad)} cose da guardare' if bad else '\nTUTTO OK')
sys.exit(1 if bad else 0)
