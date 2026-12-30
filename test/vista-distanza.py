# A distanza: linguette Il mio telefono / Il tavolo sul telefono, viste affiancate su tablet e computer.
import time, sys
from playwright.sync_api import sync_playwright
B = 'http://localhost:8765/'
bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m); c or bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch()
    for gid, title, n in [('tombola', 'Tombola', 3), ('mercante', 'Mercante', 3), ('briscola', 'Briscola', 2), ('conquista', 'Conquista', 3), ('scarabocchi', 'Scarabocchi', 3), ('navale', 'Battaglia navale', 2), ('perfido', 'Perfido', 3), ('impostore', 'Impostore', 3)]:
        c = br.new_context(color_scheme='dark'); errs = []
        code = ('VD' + gid[:4]).upper()
        h = c.new_page(); h.set_viewport_size({'width': 1280, 'height': 720}); h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
        sizes = [(390, 844), (1024, 768), (320, 568)][:max(n, 2)] + [(390, 844)] * max(0, n - 3)
        ps = []
        for i in range(n):
            w, hh = sizes[i]
            q = c.new_page(); q.set_viewport_size({'width': w, 'height': hh}); q.on('pageerror', lambda e: errs.append(str(e)))
            q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'P{i}'); q.click('button[type=submit]'); time.sleep(.3); ps.append(q)
        h.bring_to_front(); h.locator('.prefs-apri').click(); h.wait_for_timeout(100); h.locator('button:has-text("Giochiamo a distanza")').click(); h.locator('.prefs__x').click(); time.sleep(.3)
        h.click(f'.pick[data-game={gid}]'); time.sleep(.3); h.locator(f'button:has-text("Inizia {title}")').first.click(); time.sleep(1.5)
        t = ps[0]
        ok(t.locator('.rb-tabs__b').count() == 2, f'{gid}: telefono con le due linguette')
        ok(not t.locator('.miniboard').is_visible() and t.locator('.pbody').is_visible(), f'{gid}: si parte dal proprio telefono')
        t.locator('.rb-tabs__b:has-text("Il tavolo")').click(); time.sleep(.4)
        ok(t.locator('.miniboard').is_visible() and not t.locator('.pbody').is_visible(), f'{gid}: "Il tavolo" mostra il tavolo')
        t.screenshot(path=f'/tmp/vd_{gid}_tavolo.png')
        ok(t.locator('.rb-tabs__b').first.bounding_box()['height'] >= 44, f'{gid}: linguette grandi da toccare')
        ok(all(q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 1 for q in ps), f'{gid}: nessuna pagina più larga dello schermo')
        if n > 1:
            tab = ps[1]
            ok(tab.locator('.pwrap--split').count() == 1 and tab.locator('.rb-tabs').count() == 0, f'{gid}: tablet con tavolo e telefono affiancati')
            ok(tab.locator('.miniboard').is_visible() and tab.locator('.pbody').is_visible(), f'{gid}: tablet vede entrambe le viste')
            tab.screenshot(path=f'/tmp/vd_{gid}_tablet.png')
            # il tablet ruotato stretto torna alle linguette
            tab.set_viewport_size({'width': 700, 'height': 1000}); time.sleep(.4)
            ok(tab.locator('.rb-tabs').count() == 1, f'{gid}: girando il tablet in verticale tornano le linguette')
        ok(t.locator('.miniboard button, .miniboard script').count() == 0, f'{gid}: niente tasti nel tavolo copiato')
        ok(not errs, f'{gid}: nessun errore {errs[:1]}')
        c.close()
    print('PROBLEMI', bad); br.close()
