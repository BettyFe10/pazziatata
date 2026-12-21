# Maledizione giocata dai telefoni come in una serata: chi ha la bambola lancia quello che può,
# poi qualcuno preme "Beccato!", il maledetto nega e il gruppo vota.
# Controlla che i punti si muovano come dicono le regole e fotografa le schermate.
#   python3 test/maledizione.py [cartella]
from playwright.sync_api import sync_playwright
import json, os, sys, time

B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/maledizione'
os.makedirs(OUT, exist_ok=True)
bad = []
def ok(c, m):
    print(('OK  ' if c else 'NO  ') + m, flush=True)
    if not c: bad.append(m)

with sync_playwright() as p:
    br = p.chromium.launch()
    for scheme in ['light', 'dark']:
        ctx = br.new_context(**p.devices['iPhone 13'], color_scheme=scheme)
        errs = []
        h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
        h.on('pageerror', lambda e: errs.append(str(e)[:150]))
        code = 'MALED' + ('L' if scheme == 'light' else 'D')
        h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
        key = 'sgx-host-' + code
        tel = {}
        for i, nome in enumerate(['Betty', 'Federica', 'Luca', 'Gabriella']):
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
            pg.goto(B + f'?r={code}&net=local&slot={i}'); time.sleep(.25)
            pg.fill('#pname', nome); pg.locator('button[type=submit]').first.click(); time.sleep(.2)
            tel[nome] = pg
        h.click('.pick[data-game=maledizione]'); time.sleep(.3)
        h.locator('button:has-text("Inizia Maledizione")').first.click(); time.sleep(.8)
        st = lambda: json.loads(h.evaluate(f"localStorage.getItem('{key}')"))
        S = st()
        pid_of = {p['name']: p['id'] for p in S['players']}
        name_of = {v: k for k, v in pid_of.items()}
        lanciate = 0
        for giro in range(12):
            gs = st()['gs']
            holder = tel[name_of[gs['turn']]]
            holder.wait_for_timeout(300)
            if giro == 0: holder.screenshot(path=f'{OUT}/{scheme}-turno.png', full_page=True)
            # rilancia una volta i dadi che non servono, al primo turno
            if giro == 0 and holder.locator('.mal-die-b').count():
                holder.locator('.mal-die-b').nth(0).click(); holder.locator('.mal-die-b').nth(1).click()
                holder.locator('button:has-text("Rilancia")').first.click(); holder.wait_for_timeout(300)
                ok(st()['gs']['rerolled'], f'{scheme}: il rilancio dal telefono funziona')
            go = holder.locator('.mal-card.is-ok button:has-text("Lancia")')
            if go.count():
                before = st()['gs']['pts'][gs['turn']]
                go.first.click(); holder.wait_for_timeout(150)
                if lanciate == 0: holder.screenshot(path=f'{OUT}/{scheme}-bersaglio.png', full_page=True)
                holder.locator('.mal-target:not([disabled])').first.click(); holder.wait_for_timeout(400)
                after = st()['gs']['pts'][gs['turn']]
                ok(after > before, f'{scheme}: lanciare dà punti ({before} -> {after})')
                lanciate += 1
                if lanciate == 1:
                    vittima = [c for c in st()['gs']['curses'] if c['by'] != 'teschio'][-1]['target']
                    tel[name_of[vittima]].wait_for_timeout(200)
                    tel[name_of[vittima]].screenshot(path=f'{OUT}/{scheme}-maledetto.png', full_page=True)
                if lanciate == 2: break
            # passa la bambola (pulsante da tenere premuto)
            pb = holder.locator('button:has-text("Passa la bambola")')
            pb.scroll_into_view_if_needed(); holder.wait_for_timeout(100)
            box = pb.bounding_box()
            holder.evaluate("window.__rr = 0; window.__mo && window.__mo.disconnect(); window.__mo = new MutationObserver(() => window.__rr++); window.__mo.observe(document.querySelector('#app'), { childList: true, subtree: true })")
            holder.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); holder.mouse.down(); holder.wait_for_timeout(900); holder.mouse.up()
            holder.wait_for_timeout(300)
            rr = holder.evaluate('window.__rr')
            if st()['gs']['tn'] == gs['tn']:
                print('   (durante la pressione la pagina è cambiata', rr, 'volte; bottone', box, ')')
                print('   sopra il bottone:', holder.evaluate(f"(() => {{ const e = document.elementFromPoint({box['x'] + box['width'] / 2}, {box['y'] + box['height'] / 2}); return e ? e.outerHTML.slice(0, 160) : null; }})()"))
                holder.screenshot(path=f'{OUT}/{scheme}-pressione.png')
            ok(st()['gs']['turn'] != gs['turn'] or st()['gs']['tn'] != gs['tn'], f'{scheme}: la bambola passa')
        ok(lanciate >= 1, f'{scheme}: almeno una maledizione lanciata in 12 turni')
        # Beccato!
        gs = st()['gs']
        c = [x for x in gs['curses'] if x['by'] != 'teschio'][0]
        vittima = c['target']
        accusatore = next(n for n in tel if pid_of[n] != vittima)
        pa = tel[accusatore]
        pa.locator('button:has-text("Beccato!")').first.click(); pa.wait_for_timeout(150)
        if pa.locator('.mal-target:has-text("' + name_of[vittima] + '")').count() and not pa.locator('.mal-target--curse').count():
            pa.locator('.mal-target:has-text("' + name_of[vittima] + '")').first.click(); pa.wait_for_timeout(150)
        pa.screenshot(path=f'{OUT}/{scheme}-beccato.png', full_page=True)
        pa.locator('.mal-target--curse').first.click(); pa.wait_for_timeout(400)
        ok(st()['gs']['accusa'] is not None, f'{scheme}: il "Beccato!" parte')
        pv = tel[name_of[vittima]]
        pv.wait_for_timeout(200); pv.screenshot(path=f'{OUT}/{scheme}-conferma.png', full_page=True)
        pv.locator('button:has-text("No, non è vero")').click(); pv.wait_for_timeout(300)
        h.wait_for_timeout(200); h.screenshot(path=f'{OUT}/{scheme}-tv-voto.png')
        p0 = st()['gs']['pts']
        for n, pg in tel.items():
            if pid_of[n] == vittima: continue
            pg.wait_for_timeout(100)
            if n == accusatore: pg.screenshot(path=f'{OUT}/{scheme}-voto.png', full_page=True)
            pg.locator('button:has-text("Sì, ha sgarrato")').click(); pg.wait_for_timeout(200)
        gs2 = st()['gs']
        ok(gs2['accusa'] is None, f'{scheme}: il voto si chiude quando votano tutti')
        ok(gs2['pts'][pid_of[accusatore]] == p0[pid_of[accusatore]] + 1, f'{scheme}: chi becca prende un punto')
        ok(gs2['pts'][vittima] == max(0, p0[vittima] - 1), f'{scheme}: chi è beccato perde un punto')
        ok(not any(x['u'] == c['u'] for x in gs2['curses']), f'{scheme}: la maledizione rotta sparisce')
        h.wait_for_timeout(300); h.screenshot(path=f'{OUT}/{scheme}-tv.png')
        ok(h.evaluate("document.documentElement.scrollHeight - innerHeight") <= 2, f'{scheme}: la TV non scorre')
        for n, pg in tel.items():
            ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f'{scheme}: il telefono di {n} non va oltre lo schermo')
        ok(not errs, f'{scheme}: nessun errore nelle pagine' + ('' if not errs else ' - ' + errs[0]))
        ctx.close()
    br.close()
print(f'\n{len(bad)} cose da guardare' if bad else '\nTUTTO OK')
sys.exit(1 if bad else 0)
