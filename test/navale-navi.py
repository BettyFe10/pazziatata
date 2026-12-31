# Battaglia navale: le navi si trascinano col dito e si girano con un tocco, su iPhone SE, iPhone 13 e Pixel 5. Poi si gioca.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/navi'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
FL = [[0, 1, 2, 3], [16, 17, 18], [32, 33, 34], [48, 49], [52, 53]]
with sync_playwright() as p:
    br = p.chromium.launch()
    for dev in ('iPhone SE', 'iPhone 13', 'Pixel 5'):
        c = br.new_context(**p.devices[dev]); errs = []; code = 'NAVI' + dev[-1].upper().replace('3', 'A').replace('5', 'B').replace('E', 'C') + 'Q'
        h = c.new_page(); h.on('pageerror', lambda e: errs.append('TV ' + str(e)[:200])); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500); tel = []
        for i in range(2):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:200])); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Anna{i}'); q.click('button[type=submit]'); q.wait_for_timeout(300); tel.append(q)
        h.bring_to_front(); h.evaluate("document.querySelector('.pick[data-game=navale]').click()"); h.wait_for_timeout(150); h.locator('.actions--start button').first.click(); h.wait_for_timeout(500)
        h.evaluate("([k, f]) => { const s = JSON.parse(localStorage[k]); for (const t of 'AB') s.gs.fleets[t] = f.map((cells) => ({ cells, len: cells.length })); localStorage[k] = JSON.stringify(s); }", [f'sgx-host-{code}', FL]); h.reload(); h.wait_for_timeout(1600)
        q = tel[0]; q.bring_to_front(); q.wait_for_selector('.cant'); S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))['gs']
        cdp = c.new_cdp_session(q)
        def cas(n): b = q.locator('.cant').bounding_box(); return b['x'] + (n % 8 + .5) * b['width'] / 8, b['y'] + (n // 8 + .5) * b['height'] / 8
        def dito(a, z=None, foto=None):
            x, y = cas(a); T = lambda k, pts: cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': pts}); T('touchStart', [{'x': x, 'y': y}]); q.wait_for_timeout(40)
            if z is not None:
                u, w = cas(z)
                for k in range(1, 9): T('touchMove', [{'x': x + (u - x) * k / 8, 'y': y + (w - y) * k / 8}]); q.wait_for_timeout(20)
                if foto: q.screenshot(path=foto)
            T('touchEnd', []); q.wait_for_timeout(450)
        q.locator('.cant').scroll_into_view_if_needed(); sc = q.evaluate('scrollY')
        mie = lambda: [n['cells'] for n in S()['fleets'][sq]]
        sq = 'A'; a0 = json.dumps(S()['fleets']); dito(1, 5); f1 = S()['fleets']; sq = 'A' if f1['A'][0]['cells'] != FL[0] else 'B'
        ok(mie()[0] == [4, 5, 6, 7], f'{dev}: trascinata col dito {mie()[0]}'); ok(f1['B' if sq == 'A' else 'A'][0]['cells'] == FL[0], f'{dev}: le navi dell\'altro non si muovono'); ok(q.evaluate('scrollY') == sc, f'{dev}: la pagina non scorre mentre si trascina')
        dito(5, 13, f'{OUT}/rosso-{dev}.png'.replace(' ', '-')); ok(mie()[0] == [12, 13, 14, 15] or mie()[0] == [4, 5, 6, 7], f'{dev}: seconda mossa regolare')
        s0 = mie(); dito(s0[3][0], 33, f'{OUT}/no-{dev}.png'.replace(' ', '-')); ok(mie() == s0, f'{dev}: sopra un\'altra nave torna al suo posto')
        dito(52); ok(mie()[4][1] - mie()[4][0] == 8 and 52 in mie()[4], f'{dev}: un tocco la gira {mie()[4]}')
        dito(mie()[4][0], 63); x = mie()[4]; ok(max(x) < 64, f'{dev}: ai bordi resta nel mare {x}')
        q.screenshot(path=f'{OUT}/mare-{dev}.png'.replace(' ', '-'))
        ok(q.evaluate("(() => { const r = document.querySelector('.cant').getBoundingClientRect(); return Math.abs(r.width - r.height) < 2 && document.documentElement.scrollWidth <= innerWidth; })()"), f'{dev}: mare quadrato, niente fuori dallo schermo')
        ok(q.evaluate("(() => { scrollTo(0, 0); const b = [...document.querySelectorAll('.phone-actions button')].at(-1).getBoundingClientRect(); return b.bottom <= innerHeight; })()"), f'{dev}: mare e tasto Pronti nella stessa schermata')
        q.click('button:has-text("Pronti")'); q.wait_for_timeout(300); q.click('button:has-text("Cambio ancora")'); q.wait_for_timeout(300); ok(q.locator('.cant').count() == 1, f'{dev}: si può ripensarci')
        q.locator('.cant__n').first.focus(); prima = mie()[0]; q.keyboard.press('Enter'); q.wait_for_timeout(350); ok(mie()[0] != prima or q.locator('.toast.is-on').count() == 1, f'{dev}: funziona anche da tastiera')
        fl = mie()
        for z in tel: z.bring_to_front(); z.click('button:has-text("Pronti")'); z.wait_for_timeout(350)
        ok(S()['phase'] == 'gioco' and [n['cells'] for n in S()['fleets'][sq]] == fl, f'{dev}: si gioca con le navi messe a mano')
        for z in tel:
            if z.locator('.sea__fire').count(): z.locator('.sea__fire').first.click(); z.wait_for_timeout(300); break
        ok(sum(len(v) for v in S()['shots'].values()) == 1, f'{dev}: primo colpo'); ok(not errs, f'{dev}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
