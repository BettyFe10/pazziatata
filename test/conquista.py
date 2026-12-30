# Conquista nel browser: partita guidata su più schermi. Piazzare dalla mappa e dall'elenco, ricominciare, attaccare,
# entrare, spostare, passare; obiettivo segreto mai sulla TV; TV senza scorrere; telefono spento a metà turno; copia a distanza.
from playwright.sync_api import sync_playwright
import sys, os, json
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/conquista'; os.makedirs(OUT, exist_ok=True)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch()
    for n, code in ((3, 'CQTREE'), (6, 'CQSEII'), (8, 'CQOTTO')):
        c = br.new_context(user_agent=TV); errs = []; h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e)[:200])); h.set_viewport_size({'width': 1920, 'height': 1080})
        h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(400); tel = []
        for i in range(n):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:200])); q.set_viewport_size([{'width': 320, 'height': 568}, {'width': 390, 'height': 844}, {'width': 393, 'height': 727}][i % 3])
            q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Mariantoniet{i}'); q.click('button[type=submit]'); q.wait_for_timeout(200); tel.append(q)
        S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))
        h.bring_to_front(); h.click('.prefs-apri'); h.click('.switch--wide'); h.click('.prefs__x'); h.click('.pick[data-game=conquista]'); h.wait_for_timeout(150); h.locator('.actions--start button').first.click(); h.wait_for_timeout(700)
        gioca = [q for q in tel if q.locator('.cq-tel').count()]; ok(len(gioca) == min(n, 6), f'in {n} ne giocano {len(gioca)}')
        if n > 6: ok(all('prossimo giro' in q.inner_text('#app') for q in tel if q not in gioca), 'gli altri sanno che guardano')
        q = gioca[0]; largo = lambda q: q.evaluate("document.documentElement.scrollWidth - innerWidth")
        tot = int(q.inner_text('.phone-title').split()[0]); q.locator('.cq-t.is-si').first.dispatch_event('click'); q.wait_for_timeout(250); ok(int(q.inner_text('.phone-title').split()[0]) == tot - 3, 'si piazza toccando la mappa')
        q.locator('.cq-riga').first.click(); q.wait_for_timeout(250); ok(int(q.inner_text('.phone-title').split()[0]) == tot - 6, "e toccando l'elenco")
        q.click('button:has-text("Ricomincia")'); q.wait_for_timeout(250); ok(int(q.inner_text('.phone-title').split()[0]) == tot, 'Ricomincia le ridà tutte')
        for q in gioca: q.click('button:has-text("Piazzale a caso")'); q.wait_for_timeout(200); q.click('button:has-text("Sono pronto")'); q.wait_for_timeout(200)
        ok(S()['gs']['phase'] == 'gioco', 'tutti pronti: si parte'); spento = False
        for turno in range(8):
            gs = S()['gs']
            if gs['phase'] != 'gioco': break
            q = next((x for x in gioca if not x.is_closed() and not x.evaluate("/Tocca a |Sei fuori/.test(document.querySelector('.phone-title').textContent)")), None)
            if not q: ok(False, 'nessun telefono di turno'); break
            q.wait_for_timeout(1500); q.click('button:has-text("Piazzale a caso")'); q.wait_for_timeout(200)
            if turno == 1 and not spento:
                spento = True; q.reload(); q.wait_for_timeout(1500)
                ok(q.locator('button:has-text("Vai ai combattimenti")').count() == 1, 'telefono ricaricato: riprende dal suo turno')
            q.click('button:has-text("Vai ai combattimenti")'); q.wait_for_timeout(250)
            for k in range(4):
                if S()['gs']['phase'] != 'gioco': break
                if q.locator('h2:has-text("Hai preso")').count(): q.click('.cq-passo__t') if q.locator('.cq-passo__t:not([disabled])').count() else None; q.locator('.cq-quante > .btn').click(); q.wait_for_timeout(250); continue
                if not q.locator('h2:has-text("Da dove attacchi")').count(): break
                q.locator('.cq-riga').first.click(); q.wait_for_timeout(80); q.locator('.cq-riga').first.click(); q.wait_for_timeout(80)
                ok(largo(q) <= 0, f'telefono non più largo ({largo(q)})') if largo(q) > 0 else None
                f = q.locator('button:has-text("Fino in fondo")'); (f if f.count() else q.locator('button:has-text("Attacca con")')).first.click(); q.wait_for_timeout(300)
                if q.locator('button:has-text("Cambia bersaglio")').count(): q.click('button:has-text("Cambia bersaglio")'); q.click('button:has-text("Cambia partenza")')
            if S()['gs']['phase'] != 'gioco': break
            if q.locator('.cq-quante').count(): q.locator('.cq-quante > .btn').click(); q.wait_for_timeout(200)
            b = q.locator('button:has-text("Ho finito di attaccare"), button:has-text("Vai allo spostamento")')
            if b.count(): b.first.click(); q.wait_for_timeout(250)
            if turno % 2 == 0 and q.locator('.cq-riga').count(): q.locator('.cq-riga').first.click(); q.wait_for_timeout(80); q.locator('.cq-riga').first.click(); q.wait_for_timeout(80); q.locator('.cq-quante > .btn').click()
            else: q.locator('button:has-text("passo il turno"), button:has-text("Passa il turno")').first.click()
            q.wait_for_timeout(300); ok(S()['gs']['tn'] == gs['tn'] + 1 or S()['gs']['phase'] == 'fine', f'turno {turno + 1} finito')
        h.bring_to_front()
        for W, H in ((1920, 1080), (1920, 940), (1280, 720), (1280, 620), (960, 540), (3840, 2160)):
            h.set_viewport_size({'width': W, 'height': H}); h.wait_for_timeout(400)
            r = h.evaluate("(() => { const m = document.querySelector('.cq-mappa').getBoundingClientRect(), l = document.querySelector('.cq-lato').getBoundingClientRect(); return [document.documentElement.scrollHeight - innerHeight, Math.round(m.bottom - innerHeight), Math.round(l.bottom - innerHeight), Math.round(m.width), +(document.querySelector('.board__main').dataset.scala || 1)]; })()")
            ok(r[0] <= 1 and r[1] <= 1 and r[2] <= 1, f'TV {W}x{H} in {n}: tutto in vista {r}'); h.screenshot(path=f'{OUT}/tv-{n}-{W}.png')
        t = h.inner_text('#app'); ok(not any(x in t for x in ('Conquista 24', 'Conquista 18', 'Conquista tutta', 'Elimina tutte')) or S()['gs']['phase'] == 'fine', 'nessun obiettivo segreto sulla TV')
        altri = [x for x in tel if x.locator('.rb-tabs__b').count()]
        if altri:
            altri[1].locator('.rb-tabs__b').last.click(); altri[1].wait_for_timeout(400); d = altri[1].evaluate("[...document.querySelectorAll('.miniboard__frame .cq-t')].filter(e => (e.getAttribute('d') || '').length > 40).length")
            ok(d == 42, f'a distanza la mappa si ridisegna sul telefono ({d} territori)'); altri[1].screenshot(path=f'{OUT}/distanza-{n}.png')
        else: ok(False, 'a distanza: mancano le linguette')
        for i, q in enumerate(gioca[:3]): q.screenshot(path=f'{OUT}/tel-{n}-{i}.png', full_page=True); ok(largo(q) <= 0, f'telefono {i} non più largo dello schermo')
        ok(not errs, f'nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
