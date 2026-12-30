# Il caso peggiore: 20 persone nella stessa stanza, per ogni gioco che arriva a 20.
# Controlla: sala e partita stanno nello schermo della TV (1920x1080 e 1280x720) senza scorrere,
# nessun errore nelle pagine, nessun telefono più largo dello schermo (iPhone SE, 320 px),
# e con "Giochiamo a distanza" la copia del tavolo arriva ai telefoni (sotto il limite dei messaggi).
#   python3 test/venti.py [cartella] [giochi separati da virgola] [larghezze: 1920,1280]
from playwright.sync_api import sync_playwright
import time, random, sys, json

B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/venti'
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else None
SIZES = [(1920, 1080), (1280, 720)] if len(sys.argv) <= 3 else [(int(w), 1080 if w == '1920' else 720) for w in sys.argv[3].split(',')]
N = 20
import os, subprocess
os.makedirs(OUT, exist_ok=True)
games = json.loads(subprocess.check_output(['node', '-e', """
const fs=require('fs');const files=fs.readdirSync('js/games').filter(f=>f.endsWith('.js'));
Promise.all(files.map(f=>import('./js/games/'+f))).then(ms=>console.log(JSON.stringify(ms.map(m=>m.default).filter(g=>g&&g.max>=20).map(g=>[g.id,g.name]))))
"""]).decode())
if ONLY: games = [g for g in games if g[0] in ONLY]
bad = []
def ok(c, m):
    print(('OK  ' if c else 'NO  ') + m, flush=True)
    if not c: bad.append(m)

with sync_playwright() as p:
    br = p.chromium.launch()
    for W, H in SIZES:
        for gid, name in games:
            code = ''.join(c for c in ('V' + gid.upper() + 'QQQQQ') if c.isalpha())[:5] + ('A' if W == 1920 else 'B')
            ctx = br.new_context()
            errs = []
            h = ctx.new_page(); h.set_viewport_size({'width': W, 'height': H})
            h.on('pageerror', lambda e: errs.append('tavolo: ' + str(e)[:140]))
            h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
            pl = []
            for i in range(N):
                pg = ctx.new_page(); pg.set_viewport_size({'width': 320, 'height': 568} if i == 0 else {'width': 390, 'height': 844})
                pg.on('pageerror', lambda e, i=i: errs.append(f'telefono {i}: ' + str(e)[:140]))
                pg.goto(B + f'?r={code}&net=local&slot={i}')
                pg.fill('#pname', f'Giocatrice{i:02d}'); pg.click('button[type=submit]'); time.sleep(.08); pl.append(pg)
            time.sleep(1.2); h.bring_to_front(); time.sleep(.3)
            n = h.evaluate("document.querySelectorAll('.board .token, .lobby .token, .roster .token').length")
            over = h.evaluate("document.documentElement.scrollHeight - innerHeight")
            ok(over <= 2, f'{W} {gid}: sala con {N} giocatori sta nello schermo ({over}px)')
            if W == 1920 and gid == games[0][0]: h.screenshot(path=f'{OUT}/sala-{W}.png')
            # metà dei giochi a distanza: la copia del tavolo deve arrivare
            remote = (sum(map(ord, gid)) % 2 == 0)
            if remote:
                h.locator('.prefs-apri').click(); h.locator('button.switch--wide').click(); time.sleep(.3); h.locator('.prefs__x').click()
            h.click(f'.pick[data-game={gid}]'); time.sleep(.2)
            h.locator(f'button:has-text("Inizia {name}")').first.click(); time.sleep(1.0)
            for step in range(40):
                pg = random.choice(pl + [h])
                try:
                    b = pg.locator('#app button:visible:not([disabled])')
                    c = b.count()
                    if c: b.nth(random.randrange(c)).click(timeout=600)
                    inp = pg.locator('#app input[type=text]:visible, #app textarea:visible')
                    if inp.count() and random.random() < .3: inp.first.fill('prova'); inp.first.press('Enter')
                except Exception: pass
                time.sleep(.08)
            time.sleep(.8)
            h.bring_to_front(); time.sleep(.3)
            over = h.evaluate("document.documentElement.scrollHeight - innerHeight")
            ok(over <= 2, f'{W} {gid}: partita a {N} sta nello schermo della TV ({over}px)')
            h.screenshot(path=f'{OUT}/{gid}-{W}.png')
            # telefono più stretto: niente più largo dello schermo
            wide = pl[0].evaluate("document.documentElement.scrollWidth - innerWidth")
            ok(wide <= 1, f'{W} {gid}: iPhone SE non va oltre lo schermo ({wide}px)')
            if W == 1920: pl[0].screenshot(path=f'{OUT}/{gid}-se.png', full_page=True)
            if remote:
                got = pl[3].evaluate("(() => { const f = document.querySelector('.miniboard__frame'); return f ? f.innerHTML.length : -1; })()")
                ok(got > 200, f'{W} {gid}: a distanza la copia del tavolo arriva ai telefoni ({got} caratteri)')
            ok(not errs, f'{W} {gid}: nessun errore nelle pagine' + ('' if not errs else ' - ' + errs[0]))
            ctx.close()
    br.close()
print(f'\n{len(bad)} cose da guardare' if bad else '\nTUTTO OK')
sys.exit(1 if bad else 0)
