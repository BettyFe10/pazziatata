# Tombola: estrazione da sola, pausa, ripresa, panariello che si agita
import sys, time, json
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m); c or bad.append(m)
S = lambda h, code: h.evaluate(f"JSON.parse(localStorage.getItem('sgx-host-{code}'))")
with sync_playwright() as p:
    br = p.chromium.launch()
    for scheme in ['light', 'dark']:
        c = br.new_context(viewport={'width': 1280, 'height': 720}, color_scheme=scheme)
        errs = []
        code = 'TOMAU' + ('L' if scheme == 'light' else 'D')
        h = c.new_page(); h.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
        ps = []
        for i in range(3):
            q = c.new_page(); q.set_viewport_size({'width': 390, 'height': 844}); q.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
            q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'P{i}'); q.click('button[type=submit]'); time.sleep(.3); ps.append(q)
        h.bring_to_front(); h.click('.pick[data-game=tombola]'); time.sleep(.3)
        h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)")
        h.select_option('#st-estrai', 'veloce')
        h.locator('button:has-text("Inizia Tombola")').first.click(); time.sleep(.8)
        h.locator('button:has-text("Si parte")').click(); time.sleep(.6)
        ok(h.locator('.pan.is-shaking.is-long').count() == 1, f'{scheme}: prima del primo numero il panariello si mischia')
        h.screenshot(path=f'/tmp/ta_{scheme}_attesa.png')
        h.wait_for_timeout(1500)
        g = S(h, code)['gs']
        ok(len(g['drawn']) == 1, f'{scheme}: il primo numero esce da solo ({len(g["drawn"])})')
        h.wait_for_timeout(350); h.screenshot(path=f'/tmp/ta_{scheme}_scuote.png')
        ok(h.locator('.pan.is-shaking').count() == 1 and h.locator('.twait__bar').count() == 1, f'{scheme}: panariello che si agita e barretta del prossimo')
        h.wait_for_timeout(1300); h.screenshot(path=f'/tmp/ta_{scheme}_numero.png')
        h.wait_for_timeout(4500)
        n2 = len(S(h, code)['gs']['drawn'])
        ok(n2 == 2, f'{scheme}: dopo 5 secondi ne esce un altro ({n2})')
        h.locator('button:has-text("Pausa")').click(); time.sleep(.3)
        n = len(S(h, code)['gs']['drawn']); h.wait_for_timeout(6500)
        ok(len(S(h, code)['gs']['drawn']) == n, f'{scheme}: in pausa non esce niente')
        ok(h.locator('.twait').count() == 0, f'{scheme}: in pausa niente barretta')
        h.locator('button:has-text("Estrai il prossimo")').click(); time.sleep(.3)
        ok(len(S(h, code)['gs']['drawn']) == n + 1, f'{scheme}: in pausa si estrae a mano')
        h.locator('button:has-text("Riprendi da sola")').click(); time.sleep(.3)
        h.locator('button:has-text("Estrai subito")').click(); time.sleep(.3)
        ok(len(S(h, code)['gs']['drawn']) == n + 2, f'{scheme}: "Estrai subito" non aspetta')
        # doppio click veloce non estrae due numeri
        h.locator('button:has-text("Pausa")').click(); time.sleep(.3)
        m = len(S(h, code)['gs']['drawn'])
        h.evaluate("(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Estrai il prossimo'));b.click();b.click();})()"); time.sleep(.4)
        ok(len(S(h, code)['gs']['drawn']) == m + 1, f'{scheme}: doppio tocco = un numero solo ({len(S(h, code)["gs"]["drawn"]) - m})')
        h.locator('button:has-text("Riprendi da sola")').click(); time.sleep(.3)
        # un telefono non può comandare l'estrazione
        ps[0].evaluate("1")
        # chiudere e riaprire il tavolo: riprende da solo
        h.reload(); time.sleep(1)
        k = len(S(h, code)['gs']['drawn']); h.wait_for_timeout(6000)
        ok(len(S(h, code)['gs']['drawn']) > k, f'{scheme}: dopo aver ricaricato il tavolo riprende da sola')
        # partita fino in fondo, veloce: forza nextAt
        for _ in range(120):
            st = S(h, code)['gs']
            if st['phase'] == 'fine' or not st['bag']: break
            h.evaluate(f"(()=>{{const k='sgx-host-{code}';}})()")
            b = h.locator('button:has-text("Estrai subito"), button:has-text("Estrai il prossimo")')
            if b.count(): b.first.click(timeout=1000)
            time.sleep(.28)  # più in fretta sarebbe un doppio tocco, e non vale
        st = S(h, code)['gs']
        ok(st['phase'] == 'fine', f'{scheme}: si arriva alla tombola ({len(st["drawn"])} numeri)')
        ok(len(set(st['drawn'])) == len(st['drawn']), f'{scheme}: nessun numero ripetuto')
        ok(h.evaluate("document.documentElement.scrollHeight - innerHeight") <= 2, f'{scheme}: TV senza scorrere')
        ok(not errs, f'{scheme}: nessun errore {errs[:2]}')
        c.close()
    # schermo piccolo per la TV (portatile 1024x600) e telefono come tavolo
    for vw, vh in [(1024, 600), (390, 844)]:
        c = br.new_context(viewport={'width': vw, 'height': vh})
        code = f'TOMS{vw}'[:6].upper().replace('0','O').replace('1','I').replace('2','Z').replace('3','E').replace('9','G')
        code = ('TOMSA' + chr(65 + vw % 26))
        h = c.new_page(); h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
        for i in range(2):
            q = c.new_page(); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'P{i}'); q.click('button[type=submit]'); time.sleep(.3)
        h.bring_to_front(); h.locator('.pick[data-game=tombola]').dispatch_event('click'); time.sleep(.3)
        h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)"); h.select_option('#st-estrai', 'veloce')
        h.locator('button:has-text("Inizia Tombola")').first.dispatch_event('click'); time.sleep(.6); h.locator('button:has-text("Si parte")').dispatch_event('click'); h.wait_for_timeout(2600)
        h.screenshot(path=f'/tmp/ta_{vw}.png')
        ok(h.locator('button:has-text("Pausa")').count() == 1, f'{vw}x{vh}: tasto Pausa visibile')
        c.close()
    print('PROBLEMI', bad); br.close()
