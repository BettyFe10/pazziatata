# Maledizione giocata dai telefoni come in una serata, con le regole di Vudù:
# pulsante "Lancia i dadi" con i dadi che rotolano (telefono e TV), rilancio che brucia un dado,
# pescata che ne brucia due, lancio di una maledizione, bambola passata con il riepilogo sulla TV,
# interruzione tenendo premuto. Fotografa le schermate in chiaro e in scuro.
#   python3 test/maledizione.py [cartella] [video]   (con "video" registra anche i filmati)
from playwright.sync_api import sync_playwright
import json, os, sys, time

B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/maledizione'
VIDEO = len(sys.argv) > 2 and sys.argv[2] == 'video'
os.makedirs(OUT, exist_ok=True)
bad = []
def ok(c, m):
    print(('OK  ' if c else 'NO  ') + m, flush=True)
    if not c: bad.append(m)

def tieni(pg, testo):
    b = pg.locator(f'button:has-text("{testo}")').first
    b.scroll_into_view_if_needed(); pg.wait_for_timeout(120)
    box = b.bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(1000); pg.mouse.up()
    pg.wait_for_timeout(300)

with sync_playwright() as p:
    br = p.chromium.launch()
    for scheme in ['light', 'dark']:
        opts = dict(**p.devices['iPhone 13'], color_scheme=scheme)
        if VIDEO and scheme == 'dark': opts['record_video_dir'] = OUT + '/video'; opts['record_video_size'] = {'width': 390, 'height': 844}
        ctx = br.new_context(**opts)
        errs = []
        h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
        h.on('pageerror', lambda e: errs.append(str(e)[:150]))
        code = 'VUDU' + ('LA' if scheme == 'light' else 'DA')
        h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
        key = 'sgx-host-' + code
        tel = {}
        for i, nome in enumerate(['Betty', 'Federica', 'Luca']):
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
            pg.goto(B + f'?r={code}&net=local&slot={i}'); time.sleep(.3)
            if pg.locator('#pname').count(): pg.fill('#pname', nome); pg.locator('button[type=submit]').first.click(); time.sleep(.2)
            tel[nome] = pg
        h.click('.pick[data-game=maledizione]'); time.sleep(.3)
        h.locator('button:has-text("Inizia Maledizione")').first.click(); time.sleep(.8)
        st = lambda: json.loads(h.evaluate(f"localStorage.getItem('{key}')"))
        S = st(); pid_of = {pp['name']: pp['id'] for pp in S['players']}; name_of = {v: k for k, v in pid_of.items()}
        gs = st()['gs']
        hold = tel[name_of[gs['turn']]]
        hold.bring_to_front(); hold.wait_for_timeout(300)
        hold.screenshot(path=f'{OUT}/{scheme}-1-pronto.png', full_page=True)
        ok(hold.locator('button:has-text("Lancia i dadi")').count() == 1, f'{scheme}: chi ha la bambola vede "Lancia i dadi"')
        spy = "window.__roll = 0; new MutationObserver(() => { if (document.querySelector('.mal-die.is-rolling')) window.__roll++; }).observe(document.body, { subtree: true, childList: true, attributes: true })"
        hold.evaluate(spy); h.evaluate(spy)
        hold.locator('button:has-text("Lancia i dadi")').click()
        hold.wait_for_timeout(250); hold.screenshot(path=f'{OUT}/{scheme}-2-rotolano.png')
        hold.wait_for_timeout(900)
        ok(hold.evaluate('window.__roll') > 0, f'{scheme}: sul telefono i dadi rotolano')
        ok(h.evaluate('window.__roll') > 0, f'{scheme}: sulla TV i dadi rotolano')
        gs = st()['gs']
        ok(gs['step'] == 'azioni' and len(gs['dice']) == 5, f'{scheme}: dopo il lancio ci sono 5 dadi')
        hold.screenshot(path=f'{OUT}/{scheme}-3-dadi.png', full_page=True)
        h.screenshot(path=f'{OUT}/{scheme}-tv-dadi.png')
        # rilancio: scelgo due dadi, uno brucia
        hold.locator('.mal-die-b').nth(0).click(); hold.wait_for_timeout(80)
        hold.locator('.mal-die-b').nth(1).click(); hold.wait_for_timeout(80)
        hold.locator('button:has-text("Rilancia: bruci 1 dado")').click(); hold.wait_for_timeout(1100)
        gs = st()['gs']
        ok(sum(gs['burned']) == 1 and gs['rollN'] == 2, f'{scheme}: il rilancio brucia un dado')
        hold.screenshot(path=f'{OUT}/{scheme}-4-bruciato.png', full_page=True)
        # pesca una maledizione bruciando due dadi
        n0 = len(gs['hands'][gs['turn']])
        hold.locator('button:has-text("Pesca una maledizione")').click(); hold.wait_for_timeout(500)
        gs = st()['gs']
        ok(sum(gs['burned']) == 3 and len(gs['hands'][gs['turn']]) == n0 + 1, f'{scheme}: pescare brucia due dadi e dà una carta')
        # turni finché qualcuno lancia una maledizione
        lanciata = None
        for giro in range(30):
            gs = st()['gs']
            hold = tel[name_of[gs['turn']]]
            if gs['step'] == 'pronto':
                hold.locator('button:has-text("Lancia i dadi")').click(); hold.wait_for_timeout(900)
            go = hold.locator('.mal-card.is-ok button:has-text("Lancia")')
            if go.count():
                go.first.click(); hold.wait_for_timeout(150)
                hold.screenshot(path=f'{OUT}/{scheme}-5-bersaglio.png', full_page=True)
                before = st()['gs']['pts'][gs['turn']]
                hold.locator('.mal-target:not([disabled])').first.click(); hold.wait_for_timeout(400)
                g2 = st()['gs']
                ok(g2['pts'][gs['turn']] > before and g2['bersaglio'], f'{scheme}: lanciare dà punti e la carta bersaglio')
                lanciata = [c for c in g2['curses'] if not c.get('perm')][-1]
                lanciata_d = h.evaluate("(id) => import('./js/content/maledizioni.js').then((m) => m.MALEDIZIONI.find((x) => x.id === id).d)", lanciata['id'])
                break
            if hold.locator('button:has-text("Pesca una maledizione"):not([disabled])').count():
                hold.locator('button:has-text("Pesca una maledizione")').click(); hold.wait_for_timeout(300)
                continue
            tieni(hold, 'Passa la bambola')
        ok(lanciata is not None, f'{scheme}: in 30 mosse qualcuno lancia una maledizione')
        if lanciata:
            vittima = tel[name_of[lanciata['target']]]
            vittima.wait_for_timeout(200); vittima.screenshot(path=f'{OUT}/{scheme}-6-maledetto.png', full_page=True)
            ok('Ti hanno maledetto' in vittima.inner_text('body'), f'{scheme}: appena maledetta, la vittima legge la maledizione una volta')
            caster = tel[name_of[lanciata['by']]]
            tieni(caster, 'Passa la bambola')
            h.wait_for_timeout(300)
            rec = h.locator('.mal-recap').inner_text() if h.locator('.mal-recap').count() else ''
            ok('Turno di' in rec and name_of[lanciata['target']] in rec, f'{scheme}: dopo il passaggio la TV ricorda chi ha maledetto chi')
            h.screenshot(path=f'{OUT}/{scheme}-tv-riepilogo.png')
            ok(h.evaluate("document.documentElement.scrollHeight - innerHeight") <= 2, f'{scheme}: la TV non scorre')
            vt = vittima.inner_text('body')
            from json import loads
            ok(vittima.locator('details.mal-mine:not([open])').count() == 1 and not vittima.locator('.mal-mine .mal-curse__d').first.is_visible(), f'{scheme}: la vittima ha le sue maledizioni tra le carte, chiuse')
            ok(lanciata_d in vittima.locator('.mal-mine').inner_text() if vittima.locator('details.mal-mine').evaluate('d => (d.open = true, true)') else False, f'{scheme}: aprendo le sue carte la vittima rilegge la maledizione')
            vittima.locator('details.mal-mine').evaluate('d => d.open = false')
            # si gioca finché la vittima arriva al momento della maledizione: solo dopo si chiede "L'ha fatto?"
            quando = 'passa' if lanciata_d.startswith('Prima di passare') else 'lancio' if lanciata_d.startswith('Prima di lanciare') else 'sempre'
            if quando != 'sempre':
                for giro in range(6):
                    gs = st()['gs']
                    cur = tel[name_of[gs['turn']]]
                    ok(not cur.locator('.mal-must').count(), f'{scheme}: nessun promemoria a chi ha la bambola')
                    if gs['step'] == 'pronto': cur.locator('button:has-text("Lancia i dadi")').click(); cur.wait_for_timeout(1000)
                    if gs['turn'] == lanciata['target'] and quando == 'lancio': break
                    tieni(cur, 'Passa la bambola')
                    if gs['turn'] == lanciata['target']: break
                h.wait_for_timeout(300)
                ask = h.locator('.mal-ask').inner_text() if h.locator('.mal-ask').count() else ''
                ok("L'ha fatto?" in ask and name_of[lanciata['target']] in ask, f'{scheme}: dopo il momento giusto la TV chiede "L\'ha fatto?"')
                h.screenshot(path=f'{OUT}/{scheme}-tv-lha-fatto.png')
                ok(caster.locator('.mal-ask--phone').count() == 1, f'{scheme}: la domanda arriva sul telefono di chi l\'ha lanciata')
                caster.screenshot(path=f'{OUT}/{scheme}-8-lha-fatto.png', full_page=True)
            p0 = st()['gs']['pts'][lanciata['by']]
            caster.screenshot(path=f'{OUT}/{scheme}-7-interrompi.png', full_page=True)
            tieni(caster, 'nterrotta!')
            g3 = st()['gs']
            ok(g3['pts'][lanciata['by']] > p0 and not any(c['u'] == lanciata['u'] for c in g3['curses']), f'{scheme}: "Interrotta!" dà i punti e toglie la maledizione')
        for n, pg in tel.items():
            ok(pg.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1, f'{scheme}: il telefono di {n} non va oltre lo schermo')
        ok(not errs, f'{scheme}: nessun errore nelle pagine' + ('' if not errs else ' - ' + errs[0]))
        ctx.close()
    br.close()
print(f'\n{len(bad)} cose da guardare' if bad else '\nTUTTO OK')
sys.exit(1 if bad else 0)
