from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'; CODE='CARTEV'
errs=[]
def S(h): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{CODE}')"))
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context(color_scheme='dark')
    h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append(str(e)))
    h.goto(B+f'?host={CODE}&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca']):
        pg=ctx.new_page(); pg.goto(B+f'?r={CODE}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
    h.bring_to_front(); h.click('.pick[data-game=obbligo]'); time.sleep(.3)
    h.locator('.cv .opts__sum').click(); time.sleep(.2)
    for t,k in [('Racconta della gita a Sorrento','verita'),('<b>Imita</b> Gabriele','obbligo')]:
        h.select_option('.cv__form select', k); h.fill('.cv__form input', t); h.click('.cv__form button[type=submit]'); time.sleep(.2)
    print('salvate:', h.evaluate("localStorage.getItem('pazz-carte-vostre')"))
    h.screenshot(path='cv.png')
    h.locator('button:has-text("Inizia Obbligo")').click(); time.sleep(.6)
    g=S(h)['gs']; print('nel mazzo del gioco:', g['mine'])
    # le carte vostre non viaggiano verso i telefoni
    print('nelle viste?', 'Sorrento' in pl[0].evaluate("document.body.innerText"))
    print('ERR', errs); br.close()
