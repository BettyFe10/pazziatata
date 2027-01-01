# La sala su schermo grande: niente barre di scorrimento, né della pagina né delle singole colonne,
# tutti i giochi e tutte le persone in vista, regole e opzioni di ogni gioco intere, pannello delle impostazioni.
#   python3 test/sala-tv.py [cartella per le foto]
from playwright.sync_api import sync_playwright
import sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/sala'; os.makedirs(OUT, exist_ok=True)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
MISURE = [(1920, 1080), (1920, 940), (1280, 720), (1280, 620), (960, 540), (2560, 1440), (3840, 2160)]
PC = [(1366, 650), (1440, 780), (1024, 768), (1180, 820), (1920, 950), (2560, 1080)]
bad = []; errs = []
def ok(c, m):
    if not c: bad.append(m); print('NO  ' + m, flush=True)
# elenco di cosa scorre o esce dallo schermo
M = """(() => { const o = [], W = innerWidth, H = innerHeight, d = document.documentElement;
  if (!d.classList.contains('sala')) o.push('sala grande spenta');
  if (d.classList.contains('sala--scorre')) o.push('ripiego: scorre');
  if (d.scrollHeight > H + 1) o.push('pagina +' + (d.scrollHeight - H));
  for (const e of document.querySelectorAll('.lobby, .lobby *, .prefs *')) { const s = getComputedStyle(e);
    if (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) o.push('scorre ' + (e.className || e.tagName)); }
  const fuori = (q) => { for (const e of document.querySelectorAll(q)) { const r = e.getBoundingClientRect(); if (!r.width) { o.push('nascosto ' + q); continue; } if (r.bottom > H + 1 || r.right > W + 1 || r.left < -1 || r.top < -1) o.push('fuori ' + q + ' ' + e.textContent.slice(0, 20)); } };
  for (const q of ['.pick', '.roster__item', '.gamecard', '.actions--start', '.opts', '.qr svg', '.prefs-apri', '.prefs__in']) fuori(q);
  for (const p of document.querySelectorAll('.pick')) { const b = p.getBoundingClientRect(), n = p.querySelector('.pick__min').getBoundingClientRect(), t = p.querySelector('.pick__name'); if (n.bottom > b.bottom + 4 || t.scrollWidth > t.clientWidth + 1) o.push('tagliato ' + t.textContent); }
  for (const ps of document.querySelectorAll('.panel')) { const k = [...ps.children].filter((e) => e.getBoundingClientRect().height); for (let i = 1; i < k.length; i++) if (k[i].getBoundingClientRect().top < k[i - 1].getBoundingClientRect().bottom - 1) o.push('sovrapposti ' + k[i - 1].className + '/' + k[i].className); }
  const q = document.querySelector('.qr svg').getBoundingClientRect(), t = document.querySelector('.ticket').getBoundingClientRect();
  if (Math.abs((q.left + q.right) - (t.left + t.right)) > 4) o.push('QR non centrato'); if (q.height < H * .13) o.push('QR piccolo ' + Math.round(q.height));
  return o; })()"""
with sync_playwright() as p:
    br = p.chromium.launch()
    for nome, ua, misure in (('TV', TV, MISURE), ('computer', None, PC)):
        for n in (0, 8, 20):
            c = br.new_context(user_agent=ua) if ua else br.new_context()
            h = c.new_page(); h.on('pageerror', lambda e: errs.append(str(e)[:150])); h.set_viewport_size({'width': 1920, 'height': 1080})
            code = 'SAL' + ('T' if ua else 'P') + 'ABC'[n // 8] + 'Q'; h.goto(B + f'?host={code}&net=local&k=amici'); h.wait_for_timeout(500)
            for i in range(n):
                q = c.new_page(); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Mariantoniet{i:02d}'); q.click('button[type=submit]'); q.wait_for_timeout(170)
            h.bring_to_front(); h.wait_for_timeout(400)
            if n == 20:  # classifica della serata piena: anche il pannello deve starci
                h.evaluate(f"(() => {{ const k = 'sgx-host-{code}', s = JSON.parse(localStorage[k]); s.serata = Object.fromEntries(s.players.map((p, i) => [p.id, i + 10])); localStorage[k] = JSON.stringify(s); }})()"); h.reload(); h.wait_for_timeout(1800)
            ok(h.locator('.roster__item').count() == n, f'{nome} {n}: tutti seduti')
            for W, H in misure:
                h.set_viewport_size({'width': W, 'height': H}); h.wait_for_timeout(250); chi = f'{nome} {W}x{H} in {n}'
                r = h.evaluate(M); ok(not r, f'{chi}: {r[:4]}')
                fs = h.evaluate("getComputedStyle(document.documentElement).fontSize"); print(chi, 'rem', fs, flush=True)
                h.screenshot(path=f'{OUT}/{nome}-{n}-{W}x{H}.png')
                if n == 8:
                    for gid in h.evaluate("[...document.querySelectorAll('.pick')].map(e => e.dataset.game)"):
                        h.evaluate(f"document.querySelector('.pick[data-game={gid}]').click()"); h.wait_for_timeout(40)
                        r = h.evaluate(M); ok(not r, f'{chi} {gid}: {r[:4]}')
                        for k in range(h.locator('.panel--via details').count()):
                            h.evaluate(f"document.querySelectorAll('.panel--via details')[{k}].querySelector('summary').click()"); h.wait_for_timeout(70)
                            r = h.evaluate(M); ok(not r, f'{chi} {gid} pannello {k} aperto: {r[:4]}')
                            if W == 1280 and H == 620: h.screenshot(path=f'{OUT}/opz-{gid}-{k}.png')
                            h.evaluate("document.querySelectorAll('.panel--via details[open] summary').forEach(e => e.click())"); h.wait_for_timeout(50)
                    h.evaluate("document.querySelector('.pick[data-game=impostore]').click()")
                h.click('.prefs-apri'); h.wait_for_timeout(100)
                r = h.evaluate(M); ok(not r, f'{chi} impostazioni: {r[:4]}'); h.screenshot(path=f'{OUT}/imp-{nome}-{n}-{W}x{H}.png')
                h.keyboard.press('Escape'); h.wait_for_timeout(60); ok(h.locator('.prefs').count() == 0, f'{chi}: Esc chiude')
            if n == 8:
                # il pannello funziona: atmosfera, distanza, serata; poi si gioca e si torna
                h.set_viewport_size({'width': 1920, 'height': 1080}); h.click('.prefs-apri'); h.click('.mood[data-mood-swatch=classica]')
                ok(h.locator('.prefs').count() == 1 and h.evaluate("document.documentElement.dataset.mood") == 'classica', f'{nome}: atmosfera cambiata')
                h.click('.switch--wide'); ok(h.locator('.switch--wide').get_attribute('aria-pressed') == 'true', f'{nome}: a distanza'); h.click('.switch--wide'); h.click('.prefs__x')
                h.locator('button:has-text("Inizia Impostore")').first.click(); h.wait_for_timeout(500)
                ok(not h.evaluate("document.documentElement.classList.contains('sala') || !!document.documentElement.style.fontSize"), f'{nome}: in partita la sala si spegne')
                h.set_viewport_size({'width': 800, 'height': 1100}); h.wait_for_timeout(200)
                h.locator('button:has-text("Torna alla sala")').click(); h.wait_for_timeout(350); h.locator('button:has-text("Sicuro")').click(); h.wait_for_timeout(300)
                ok(h.locator('.tabs:visible').count() == 1 and h.locator('.closeroom').count() == 1, f'{nome}: in verticale tornano le tappe')
            c.close()
    ok(not errs, f'errori: {errs[:3]}'); br.close()
print('PROBLEMI', len(bad)) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
