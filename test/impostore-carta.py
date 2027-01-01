# Impostore nel browser: la carta dell'impostore con l'indizio su tre telefoni, gli altri non lo vedono, la TV lo dice solo alla fine.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/impostore'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch()
    for giro, (w, hh) in enumerate([(320, 568), (390, 844), (393, 727)]):
        c = br.new_context(); errs = []; code = 'IMPCA' + 'ABC'[giro]; h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e)[:150])); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500); tel = []
        for i in range(3):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:150])); q.set_viewport_size({'width': w, 'height': hh}); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Anna{i}'); q.click('button[type=submit]'); q.wait_for_timeout(300); tel.append(q)
        h.bring_to_front(); h.click('.pick[data-game=impostore]'); h.wait_for_timeout(150); h.locator('.actions--start button').first.click(); h.wait_for_timeout(600)
        S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))['gs']; gs = S(); imp = [q for q in tel if q.locator('.secret__clue').count()]
        ok(len(imp) == 1 and imp[0].locator('.secret__clue strong').text_content() == gs['clue'], f'{w}: solo l\'impostore ha l\'indizio ({gs["word"]}: {gs["clue"]})'); q = imp[0]
        ok(gs['word'] not in h.inner_text('#app') and gs['clue'] not in h.inner_text('#app'), f'{w}: la TV non dice né parola né indizio')
        q.bring_to_front(); q.wait_for_timeout(1500); b = q.locator('.hold').bounding_box(); q.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); q.mouse.down(); q.wait_for_timeout(500); q.screenshot(path=f'{OUT}/carta-{w}.png')
        ok(q.evaluate("(() => { const k = document.querySelector('.hold').getBoundingClientRect(); return [...document.querySelectorAll('.secret > *')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= k.top - 1 && r.bottom <= k.bottom + 1 && r.left >= k.left - 1 && r.right <= k.right + 1; }); })()"), f'{w}: tutto dentro la carta'); q.mouse.up()
        h.click('button:has-text("Iniziamo")'); h.wait_for_timeout(450); h.click('button:has-text("Si vota")'); h.wait_for_timeout(300)
        for x in tel: x.bring_to_front(); x.wait_for_timeout(300); x.locator('.phone-stage button').first.click(); x.wait_for_timeout(400)
        if S()['phase'] == 'ultima': q.locator('.options button').first.click(); q.wait_for_timeout(300)
        h.wait_for_timeout(300); ok(S()['phase'] == 'fine' and f'indizio: {gs["clue"]}' in h.inner_text('#app'), f'{w}: alla fine la TV mostra l\'indizio'); ok(not errs, f'{w}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
