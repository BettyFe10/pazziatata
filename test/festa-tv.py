# La festa di fine partita si vede sulla TV (anche in modalità leggera) come sui telefoni: i pezzi cadono,
# sono abbastanza grandi, coprono tutto lo schermo e poi spariscono da soli.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/festa'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
# quanta tela è colorata, in quanti dei 12 riquadri dello schermo, e un'impronta per vedere se si muove
M = """(() => { const t = document.querySelector('canvas.snow'); if (!t) return null; const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data; let n = 0, h = 0; const q = new Set();
  for (let y = 0; y < t.height; y += 2) for (let x = 0; x < t.width; x += 2) if (d[(y * t.width + x) * 4 + 3] > 120) { n++; h = (h * 31 + x * 7 + y) % 1e9; q.add(Math.floor(x / t.width * 4) + ',' + Math.floor(y / t.height * 3)); }
  const r = t.getBoundingClientRect(); return { pct: n / (t.width * t.height / 4) * 100, h, q: q.size, pieno: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, scorre: document.documentElement.scrollHeight - innerHeight }; })()"""
with sync_playwright() as p:
    br = p.chromium.launch()
    for nome, ua, W, H, mood in (('TV', TV, 1920, 1080, 'capodanno'), ('TV piccola', TV, 960, 540, 'festa'), ('TV 4K', TV, 3840, 2160, 'natale'), ('computer', None, 1366, 700, 'capodanno')):
        c = br.new_context(user_agent=ua) if ua else br.new_context(); errs = []; code = 'FEST' + chr(65 + W % 7) + chr(65 + H % 11)
        h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e)[:150])); h.set_viewport_size({'width': W, 'height': H}); h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500); tel = []
        for i in range(3):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:150])); q.set_viewport_size({'width': 390, 'height': 844}); q.add_init_script("Object.defineProperty(navigator, 'userAgent', { get: () => 'iPhone' })"); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'P{i}'); q.click('button[type=submit]'); q.wait_for_timeout(250); tel.append(q)
        h.bring_to_front(); h.click('.prefs-apri'); h.click(f'.mood[data-mood-swatch={mood}]'); h.click('.prefs__x'); h.click('.pick[data-game=conquista]'); h.wait_for_timeout(100); h.locator('.actions--start button').first.click(); h.wait_for_timeout(500)
        for q in tel: q.click('button:has-text("Piazzale a caso")'); q.wait_for_timeout(200); q.click('button:has-text("Sono pronto")'); q.wait_for_timeout(250)
        # partita a un passo dalla fine: chi è di turno ha già tutto, gli manca solo di passare
        h.evaluate("k => { const s = JSON.parse(localStorage[k]), g = s.gs; g.own = g.own.map((x, i) => i < 30 ? g.turn : g.ids.find((y) => y !== g.turn)); g.obj[g.turn] = 1; g.step = 'sposta'; localStorage[k] = JSON.stringify(s); }", f'sgx-host-{code}'); h.reload(); h.wait_for_timeout(1800)
        q = next((x for x in tel if x.locator('button:has-text("passo il turno"), button:has-text("Passa il turno")').count()), None); ok(q is not None, f'{nome}: ultima mossa pronta')
        if not q: c.close(); continue
        q.locator('.cq-riga').first.click(); q.wait_for_timeout(80); q.locator('.cq-riga').first.click(); q.wait_for_timeout(80); q.locator('.cq-quante > .btn').click(); h.wait_for_function("document.querySelector('.snow')", timeout=5000)
        ok(q.locator('.snow .flake').count() > 40 or q.wait_for_selector('.snow .flake', timeout=3000, state='attached') is not None, f'{nome}: sul telefono restano come prima')
        h.wait_for_timeout(2300); a = h.evaluate(M); h.screenshot(path=f'{OUT}/{nome.replace(" ", "-")}.png'); h.wait_for_timeout(300); b = h.evaluate(M)
        ok(bool(a and b) and a['h'] != b['h'], f'{nome}: cadono davvero'); ok(bool(a) and a['pct'] > (.25 if mood == 'natale' else .8) and a['q'] >= 9 and a['pieno'], f'{nome}: si vedono su tutto lo schermo {a}'); ok(bool(a) and a['scorre'] <= 1, f'{nome}: niente da scorrere')
        h.wait_for_timeout(6500); ok(h.locator('.snow').count() == 0, f'{nome}: poi spariscono'); ok(not errs, f'{nome}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
