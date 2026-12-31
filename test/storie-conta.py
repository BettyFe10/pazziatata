# Storie al buio nel browser: il conto dei sì e dei no su TV e telefoni, la correzione, il riepilogo; in famiglia mai le nere.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/storie'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch()
    for modo in ('amici', 'famiglia'):
        c = br.new_context(); errs = []; code = 'STOR' + modo[:2].upper(); h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e)[:150])); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + f'?host={code}&net=local&k=amici&scegli=1'); h.wait_for_timeout(500)
        h.locator(f'button:has-text("{"amici" if modo == "amici" else "famiglia"}")').first.click(); h.wait_for_timeout(300); tel = []
        for i in range(3):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:150])); q.set_viewport_size([{'width': 320, 'height': 568}, {'width': 390, 'height': 844}, {'width': 393, 'height': 727}][i]); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Anna{i}'); q.click('button[type=submit]'); q.wait_for_timeout(300); tel.append(q)
        S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))['gs']
        h.bring_to_front(); h.click('.pick[data-game=storie]'); h.wait_for_timeout(150); opz = h.inner_text('.panel--via'); ok(('Nere' in h.evaluate("document.querySelector('.panel--via .opts').textContent")) == (modo == 'amici'), f'{modo}: opzione nere solo tra amici')
        h.locator('.actions--start button').first.click(); h.wait_for_timeout(500)
        nere = h.evaluate("async () => (await import('./js/content/storie.js')).STORIE.map(s => !!s.nera)"); gs = S(); ok(all(nere[i] == (modo == 'amici') for i in [gs['story']] + gs['deck']), f'{modo}: mazzo giusto ({len(gs["deck"]) + 1} storie)')
        k = next(q for q in tel if q.locator('.ans--si').count())
        for b in ('si', 'no', 'no', 'nc', 'no'): k.click(f'.ans--{b}'); k.wait_for_timeout(250)
        conta = lambda q: [int(x) for x in q.locator('.conta strong').all_inner_texts()]
        ok(conta(h) == [1, 3, 1] and conta(k) == [1, 3, 1], f'{modo}: conto su TV e telefono {conta(h)}'); k.click('button:has-text("Ho sbagliato")'); k.wait_for_timeout(300); ok(conta(h) == [1, 2, 1] and k.locator('button:has-text("Ho sbagliato")').count() == 0, f'{modo}: ultima risposta corretta')
        ok(k.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'{modo}: telefono non più largo'); k.screenshot(path=f'{OUT}/tel-{modo}.png', full_page=True)
        for W, H in ((1920, 1080), (1280, 620), (960, 540)):
            h.set_viewport_size({'width': W, 'height': H}); h.wait_for_timeout(350); ok(h.evaluate('document.documentElement.scrollHeight - innerHeight') <= 1, f'{modo} {W}: niente da scorrere')
            if W == 1920: h.screenshot(path=f'{OUT}/tv-{modo}.png')
        h.set_viewport_size({'width': 1920, 'height': 1080}); k.locator('.pickp').first.click(); h.wait_for_timeout(400); ok(conta(h) == [1, 2, 1], f'{modo}: il conto resta con la verità'); h.screenshot(path=f'{OUT}/verita-{modo}.png')
        ok(not errs, f'{modo}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
