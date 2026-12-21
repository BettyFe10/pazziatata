# La stanza "vecchia": il tavolo (per esempio un tablet) resta aperto, ma la stanza viene cancellata
# dal database da un'altra scheda dello stesso dispositivo (pulizia delle stanze vecchie) o si perde.
# Prima il tavolo continuava a dire "Stanza aperta" e gli amici non entravano più.
# Adesso il tavolo se ne accorge entro mezzo minuto, si riprende la stanza e i telefoni entrano.
#   python3 test/stanza-vecchia.py
from playwright.sync_api import sync_playwright
import time, sys

B = 'http://localhost:8765/'
bad = []
def ok(c, m):
    print(('OK  ' if c else 'NO  ') + m, flush=True)
    if not c: bad.append(m)

with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = br.new_context()
    errs = []
    h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
    h.on('pageerror', lambda e: errs.append(str(e)[:150]))
    h.goto(B + '?host=VECCHI&net=local&k=amici'); time.sleep(.8)
    a = ctx.new_page(); a.goto(B + '?r=VECCHI&net=local&slot=0'); a.fill('#pname', 'Anna'); a.click('button[type=submit]'); time.sleep(.6)
    ok(h.locator('text=Anna').count() > 0, 'il primo telefono entra')
    # un'altra scheda cancella la stanza, come faceva la pulizia delle stanze vecchie
    # (stessa identità del tavolo: sullo stesso dispositivo le schede condividono l'identità Firebase)
    h.evaluate("import('./js/net.js').then((m) => m.sweepRooms(['VECCHI']))"); time.sleep(.8)
    ok(h.evaluate("!JSON.parse(localStorage.getItem('pazziatata-mockdb') || '{}').r?.VECCHI?.k"), 'la stanza è stata davvero cancellata (prova valida)')
    b = ctx.new_page(); b.goto(B + '?r=VECCHI&net=local&slot=1'); b.fill('#pname', 'Bruno'); b.click('button[type=submit]')
    b.wait_for_timeout(1500)
    print('    subito dopo la cancellazione il telefono dice:', b.locator('h1').first.inner_text() if b.locator('h1').count() else '?')
    h.wait_for_timeout(1000)
    # entro 35 secondi il tavolo si deve riprendere la stanza e Bruno entrare da solo
    entrato = False
    for _ in range(40):
        h.wait_for_timeout(1000)
        if h.locator('text=Bruno').count(): entrato = True; break
    ok(entrato, 'dopo la cancellazione il tavolo si riprende la stanza e il nuovo telefono entra da solo')
    ok(h.locator('.bar__status.is-online').count() > 0 or not h.locator('.bar__status.is-error').count(), 'il tavolo torna a dire "Stanza aperta"')
    a.wait_for_timeout(1500)
    ok(a.locator('.pbar__status.is-online').count() > 0 or a.locator('.pbar').count() > 0, 'il primo telefono è ancora dentro')
    ok(not errs, 'nessun errore nel tavolo' + ('' if not errs else ' - ' + errs[0]))
    br.close()
print(f'\n{len(bad)} cose da guardare' if bad else '\nTUTTO OK')
sys.exit(1 if bad else 0)
