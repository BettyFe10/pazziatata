# Le faccine mandate dai telefoni si vedono sul tavolo, anche sulla TV in modalità leggera.
from playwright.sync_api import sync_playwright
B = 'http://localhost:8765/'
bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m); c or bad.append(m)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
VIS = "[...document.querySelectorAll('.reaction')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return s.display !== 'none' && +s.opacity > .5 && r.width > 20 && r.top >= 0 && r.bottom <= innerHeight; }).length"
with sync_playwright() as p:
    br = p.chromium.launch()
    for nome, ua, code in (('TV Samsung', TV, 'REAZTV'), ('computer', None, 'REAZPC')):
        c = br.new_context(user_agent=ua) if ua else br.new_context(); errs = []
        h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e))); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500)
        ok(h.evaluate("document.documentElement.classList.contains('lite')") == bool(ua), f'{nome}: modalità leggera come previsto')
        ps = []
        for i in range(8):
            q = c.new_page(); q.set_viewport_size({'width': 390, 'height': 844}); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'P{i}'); q.click('button[type=submit]'); q.wait_for_timeout(200); ps.append(q)
        h.click('.pick[data-game=chidinoi]'); h.wait_for_timeout(200); h.locator('button:has-text("Inizia Chi di noi")').first.click(); h.wait_for_timeout(700)
        def manda(q):
            f = q.locator('.reacts-fab__b')
            if f.count() and not q.locator('.reacts-fab.is-open').count(): f.click()
            q.locator('.reacts__b:visible').first.click()
        manda(ps[0]); visto = 0
        for _ in range(12):
            h.wait_for_timeout(120); visto = max(visto, h.evaluate(VIS))
        ok(visto == 1, f'{nome}: la faccina si vede sul tavolo ({visto})')
        h.wait_for_timeout(2600); ok(h.locator('.reaction').count() == 0, f'{nome}: poi sparisce')
        for q in ps: q.evaluate("(() => { const f = document.querySelector('.reacts-fab__b'); if (f && !document.querySelector('.reacts-fab.is-open')) f.click(); document.querySelector('.reacts__b').click(); })()")
        h.wait_for_timeout(500); n = h.evaluate(VIS); tot = h.locator('.reaction').count()
        ok(tot >= 4 and (not ua or tot <= 6), f'{nome}: otto insieme, sul tavolo {tot} ({n} visibili)')
        h.screenshot(path=f'/tmp/reaz-{code}.png'); ok(not errs, f'{nome}: nessun errore'); c.close()
    print('PROBLEMI', bad); br.close()
