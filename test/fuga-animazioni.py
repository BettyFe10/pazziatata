# Fuga e segnali di giusto/sbagliato, provati come in una serata vera.
# Un tavolo e due telefoni (iPhone 13). Per ogni storia scelta si gioca il Difficile fino in fondo:
#  - una risposta sbagliata deve far tremare e accendere di rosso TUTTI i telefoni della squadra;
#  - la risposta giusta deve far cadere il timbro verde su tutti i telefoni e il lampo "Aperto!" sulla TV;
#  - ogni enigma si fotografa sul telefono, così si guardano i tipi nuovi (simboli, mappa, posti, bilancia).
# Le risposte giuste si leggono dallo stato del tavolo (localStorage), come farebbe chi ha la soluzione.
#   python3 test/fuga-animazioni.py [cartella] [storie separate da virgola]
from playwright.sync_api import sync_playwright
import json, os, sys, time

B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fuga-fx'
STORIE = sys.argv[2].split(',') if len(sys.argv) > 2 else ['museo', 'scienziato']
os.makedirs(OUT, exist_ok=True)

SPIA = """(() => { window.__fx = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) {
  if (n.classList && n.classList.contains('fx')) window.__fx.push(n.classList.contains('fx--ok') ? 'ok' : 'ko'); } })
  .observe(document.body, { childList: true }); })()"""
problemi = []
tipi_visti = set()

with sync_playwright() as p:
    br = p.chromium.launch()
    for storia in STORIE:
        code = ('F' + storia.upper() + 'QWERTY')[:5] + 'K'
        # la rete "local" passa dentro lo stesso browser: tavolo e telefoni stanno nello stesso contesto
        ctx = br.new_context(**p.devices['iPhone 13'])
        h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
        errs = []
        h.on('pageerror', lambda e: errs.append('tavolo: ' + str(e)[:160]))
        h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.6)
        key = 'sgx-host-' + code
        h.click('.pick[data-game=escape]'); time.sleep(.4)  # salva lo stato del tavolo
        h.evaluate(f"""(() => {{ const s = JSON.parse(localStorage.getItem('{key}')); s.settings = {{ escape: {{ storia: '{storia}', livello: 'difficile', squadre: 'una' }} }}; localStorage.setItem('{key}', JSON.stringify(s)); }})()""")
        h.reload(); time.sleep(.6)
        tel = []
        for i in range(2):
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, i=i: errs.append(f'telefono {i}: ' + str(e)[:160]))
            pg.goto(B + f'?r={code}&net=local&slot={i}'); time.sleep(.3)
            if pg.locator('#pname').count():
                pg.fill('#pname', ['Betty', 'Federica'][i]); pg.locator('button[type=submit]').first.click(); time.sleep(.3)
            tel.append(pg)
        h.click('.pick[data-game=escape]'); time.sleep(.3)
        h.screenshot(path=f'{OUT}/{storia}-sala.png')
        h.locator('button:has-text("Inizia Fuga")').first.click(timeout=5000); time.sleep(.6)
        h.locator('button:has-text("Iniziamo")').first.click(); time.sleep(.8)
        h.evaluate("""(() => { window.__flash = []; new MutationObserver(() => { const b = document.querySelector('.flash.is-on .flash__box strong'); if (b) window.__flash.push(b.textContent); })
          .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); })()""")
        for pg in tel: pg.evaluate(SPIA)

        def stato():
            return json.loads(h.evaluate(f"localStorage.getItem('{key}')"))['gs']

        def scrivi(pg, testo):
            pg.fill('#esc-ans', testo); pg.locator('.esc-answer button[type=submit]').click()

        gs = stato()
        totale = len(gs['run'])
        for k in range(totale):
            z = gs['run'][gs['prog']['A']]
            tipi_visti.add(z['type'])
            tel[0].screenshot(path=f"{OUT}/{storia}-{k + 1}-{z['type']}.png", full_page=True)
            # sbagliata: tremano tutti e due
            for pg in tel: pg.evaluate('window.__fx = []')
            scrivi(tel[k % 2], 'zzzz' if z['numeric'] is None else '0')
            h.wait_for_timeout(700)
            for j, pg in enumerate(tel):
                fx = pg.evaluate('window.__fx')
                if 'ko' not in fx: problemi.append(f'{storia} enigma {k + 1} ({z["type"]}): telefono {j} non segnala lo sbagliato ({fx})')
            h.wait_for_timeout(900)
            # giusta: timbro su tutti, lampo sulla TV
            for pg in tel: pg.evaluate('window.__fx = []')
            scrivi(tel[(k + 1) % 2], z['shown'])
            h.wait_for_timeout(900)
            for j, pg in enumerate(tel):
                fx = pg.evaluate('window.__fx')
                if 'ok' not in fx: problemi.append(f'{storia} enigma {k + 1} ({z["type"]}): telefono {j} non segnala il giusto ({fx})')
            if k < totale - 1:
                fl = h.evaluate('window.__flash')
                if not any('Aperto' in x for x in fl): problemi.append(f'{storia} enigma {k + 1}: niente "Aperto!" sulla TV ({fl})')
                h.evaluate('window.__flash = []')
            gs = stato()
            if gs['prog']['A'] != k + 1: problemi.append(f'{storia} enigma {k + 1}: la risposta giusta "{z["shown"]}" non è passata'); break
            h.wait_for_timeout(500)
        if stato()['phase'] != 'fine': problemi.append(f'{storia}: la partita non arriva alla fine')
        h.screenshot(path=f'{OUT}/{storia}-tv-fine.png')
        problemi += errs
        ctx.close()
    br.close()

print('tipi visti:', sorted(tipi_visti))
print('\n'.join(problemi) if problemi else 'TUTTO OK')
sys.exit(1 if problemi else 0)
