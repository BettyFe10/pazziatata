# Il telefono come mouse della TV: codice sulla TV, codici sbagliati, un telefono solo, cursore, tocco, menu delle opzioni,
# scrittura, scorrimento, ripresa dopo la ricarica, dati falsi, quanto traffico fa. La partita si avvia e si chiude solo dal telefono.
from playwright.sync_api import sync_playwright
import json, sys, os, time
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mouse'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
with sync_playwright() as p:
    br = p.chromium.launch()
    for W, H, code in ((1920, 1080, 'MOUSEA'), (960, 540, 'MOUSEB')):
        c = br.new_context(user_agent=TV); errs = []; h = c.new_page(); h.on('pageerror', lambda e: errs.append('TV ' + str(e)[:200])); h.set_viewport_size({'width': W, 'height': H}); h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500); tel = []
        for i in range(3):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append('tel ' + str(e)[:200])); q.set_viewport_size({'width': 390, 'height': 844} if i else {'width': 320, 'height': 568}); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Anna{i}'); q.click('button[type=submit]'); q.wait_for_timeout(300); tel.append(q)
        a, b = tel[0], tel[1]; S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))
        cod = lambda: h.inner_text('.padcod strong')
        a.click('.pbar__tv'); a.wait_for_selector('.pad__cod'); ok(len(cod()) == 4, f'{W}: la TV mostra il codice'); h.screenshot(path=f'{OUT}/codice-{W}.png')
        b.click('.pbar__tv'); b.wait_for_timeout(400); ok(b.locator('.pad').count() == 0, f'{W}: mentre uno chiede, un altro aspetta')
        giusto = cod(); sbagliato = '1000' if giusto != '1000' else '1001'
        a.fill('.pad__cod', sbagliato); a.wait_for_timeout(400); ok(a.locator('.pad__tela').count() == 0 and not S().get('pad'), f'{W}: codice sbagliato rifiutato')
        a.fill('.pad__cod', giusto); a.wait_for_selector('.pad__tela'); ok(h.locator('.padcod').count() == 0 and bool(S().get('pad')), f'{W}: codice giusto, comanda lui'); a.screenshot(path=f'{OUT}/pad-{W}.png')
        ok(a.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f'{W}: il pad sta nel telefono')
        pos = lambda: h.evaluate("(() => { const m = /translate\\(([-\\d.]+)px, ([-\\d.]+)px/.exec(document.querySelector('.padcur').style.transform); return m ? [+m[1], +m[2]] : [0, 0]; })()")
        box = a.locator('.pad__tela').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        def trascina(dx, dy, passi=8):
            a.mouse.move(cx, cy); a.mouse.down()
            for k in range(1, passi + 1): a.mouse.move(cx + dx * k / passi, cy + dy * k / passi); a.wait_for_timeout(16)
            a.mouse.up(); a.wait_for_timeout(420)
        def vai(sel, idx=0):
            # come una persona: guarda dov'è il cursore e corregge
            for _ in range(40):
                bb = h.locator(sel).nth(idx).bounding_box(); x, y = pos(); ex, ey = bb['x'] + bb['width'] / 2 - x, bb['y'] + bb['height'] / 2 - y
                if abs(ex) < min(bb['width'] / 2, 30) and abs(ey) < bb['height'] / 2 - 1: return True
                k = 380 / W; lim = lambda v: max(-90, min(90, v))
                trascina(lim(ex * k * .8) + (7 if ex > 0 else -7), lim(ey * k * .8) + (3 if ey > 0 else -3), 10)
            return False
        tocca = lambda: (a.mouse.click(cx, cy), a.wait_for_timeout(450))
        p0 = pos(); trascina(60, -40); p1 = pos(); ok(p1[0] > p0[0] + 30 and p1[1] < p0[1] - 15, f'{W}: il cursore segue il dito {p0} {p1}')
        ok(vai('.pick[data-game=tombola]'), f'{W}: si arriva su un gioco'); ok(h.locator('.pick[data-game=tombola].pad-su').count() == 1, f'{W}: il tasto sotto si illumina'); h.screenshot(path=f'{OUT}/cursore-{W}.png')
        tocca(); ok(S()['selected'] == 'tombola', f'{W}: un tocco lo sceglie')
        vai('.panel--via .opts summary'); a.click('.pad__clic'); a.wait_for_timeout(400); ok(h.locator('.opts[open]').count() == 1, f'{W}: il tasto Premi apre le opzioni')
        vai('.panel--via select'); tocca(); ok(h.locator('.padmenu__b').count() >= 2, f'{W}: la tendina diventa un elenco grande')
        prima = json.dumps(S()['settings']); n = h.evaluate("[...document.querySelectorAll('.padmenu__b')].findIndex(e => !e.classList.contains('is-on'))"); vai('.padmenu__b', n); tocca(); ok(json.dumps(S()['settings']) != prima and h.locator('.padmenu').count() == 0, f'{W}: opzione cambiata')
        vai('.prefs-apri'); tocca(); ok(h.locator('.prefs').count() == 1, f'{W}: si aprono le impostazioni')
        vai('.prefs input[data-keep=host-name]'); tocca(); a.wait_for_timeout(200); ok(a.locator('.pad form input').count() == 1, f'{W}: per scrivere si apre la tastiera del telefono')
        a.fill('.pad form input', 'Zia Pina'); a.wait_for_timeout(500); ok(h.input_value('.prefs input[data-keep=host-name]') == 'Zia Pina', f'{W}: il testo compare sulla TV'); a.click('.pad form button[type=submit]'); a.wait_for_timeout(500); ok(any(x['name'] == 'Zia Pina' for x in S()['players']), f'{W}: e viene inviato')
        box = a.locator('.pad__tela').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        vai('.prefs__x'); tocca(); ok(h.locator('.prefs').count() == 0, f'{W}: chiuse')
        # chi non comanda non può fare niente, nemmeno mandando i messaggi a mano
        falsi = """async (cod) => { const m = await import('./js/net.js'); const bus = await m._testBus(); for (const j of [{ t: 'pad', k: 'c', x: 0, y: 0 }, { t: 'pad', k: 'm', x: 1e9, y: 'x' }, { t: 'pad', k: 'txt', v: { a: 1 }, fine: true }, { t: 'pad' }, { t: 'pad', k: 'codice', c: '0000' }]) await bus.push(`r/${cod}/x/u`, { f: bus.uid, j: JSON.stringify(j) }); }"""
        s0 = json.dumps(S()['settings']) + S()['selected']; b.evaluate(falsi, code); b.wait_for_timeout(500); ok(json.dumps(S()['settings']) + S()['selected'] == s0 and h.locator('.padcod').count() == 0, f'{W}: chi non comanda non tocca niente')
        x0 = pos(); a.evaluate(falsi, code); a.wait_for_timeout(500); x1 = pos(); ok(0 <= x1[0] <= W and 0 <= x1[1] <= H, f'{W}: numeri assurdi, il cursore resta sullo schermo {x1}')
        # partita avviata e chiusa solo dal telefono
        if not a.locator('.pad__tela').count(): a.click('.pbar__tv'); a.wait_for_selector('.pad__tela')
        if h.locator('.prefs, .padmenu').count(): h.keyboard.press('Escape')
        vai('.actions--start button'); tocca(); h.wait_for_timeout(300); ok(S()['gameId'] is not None, f'{W}: partita avviata dal telefono')
        a.reload(); a.wait_for_timeout(1500); a.click('.pbar__tv'); a.wait_for_timeout(500); ok(a.locator('.pad__tela').count() == 1, f'{W}: dopo la ricarica non richiede il codice')
        box = a.locator('.pad__tela').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        for _ in range(2): vai('.bar__right button:has-text("Torna alla sala"), .bar__right button:has-text("Sicuro")'); tocca()
        ok(S()['gameId'] is None, f'{W}: e si torna alla sala')
        # quanti messaggi in due secondi di dito in movimento
        a.evaluate("window.__n = 0; const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'pazziatata-mockdb') window.__n++; return o.call(this, k, v); }; 0")
        a.mouse.move(cx, cy); a.mouse.down(); t0 = time.time()
        for k in range(120): a.mouse.move(cx + (k % 40) * 2 - 40, cy); a.wait_for_timeout(16)
        a.mouse.up(); n = a.evaluate('window.__n') / (time.time() - t0); a.wait_for_timeout(1000); ok(0 < n < 16, f'{W}: traffico contenuto ({n:.0f} messaggi al secondo)'); n = a.evaluate('window.__n'); a.wait_for_timeout(1500); ok(a.evaluate('window.__n') == n, f'{W}: fermo non manda niente')
        # un altro telefono prende il comando
        b.click('.pbar__tv'); b.wait_for_selector('.pad__cod'); b.fill('.pad__cod', cod()); b.wait_for_selector('.pad__tela'); a.wait_for_timeout(400); ok(a.locator('.pad').count() == 0, f'{W}: comanda uno solo, il primo lo sa')
        b.click('.pad__top button'); b.wait_for_timeout(300); ok(b.locator('.pad').count() == 0 and h.locator('.padcur.is-on').count() == 0, f'{W}: chiuso il pad, il cursore sparisce')
        # tre codici sbagliati
        d = tel[2]; d.click('.pbar__tv'); d.wait_for_selector('.pad__cod')
        for _ in range(3):
            if d.locator('.pad__cod').count(): d.fill('.pad__cod', '1000' if cod() != '1000' else '1001'); d.wait_for_timeout(350)
        ok(d.locator('.pad').count() == 0 and h.locator('.padcod').count() == 0, f'{W}: dopo tre errori si ferma'); d.click('.pbar__tv'); d.wait_for_timeout(400); ok(h.locator('.padcod').count() == 0, f'{W}: e per un minuto non può richiederlo')
        ok(not errs, f'{W}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
