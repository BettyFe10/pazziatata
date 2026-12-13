# Due verità e una bugia sulla TV: le frasi stanno sotto il nome di chi le ha scritte, non sopra.
# (La lista delle frasi usava la stessa classe della richiesta "riprendi il posto", che sta fissa in alto.)
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
bad=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context()
    h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900})
    h.goto(B+'?host=DUEVER&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca']):
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.goto(B+f'?r=DUEVER&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
    h.bring_to_front(); h.click('.pick[data-game=dueverita]'); time.sleep(.2); h.locator('button:has-text("Inizia Due verità")').click(); time.sleep(.6)
    for k,pg in enumerate(pl):
        for i in range(3): pg.fill(f'#dv-{i}', f'Frase {i} di {k}, abbastanza lunga da andare a capo sulla televisione di casa')
        pg.click('button[type=submit]'); time.sleep(.3)
    h.bring_to_front(); time.sleep(.3)
    st=json.loads(h.evaluate("localStorage.getItem('sgx-host-DUEVER')"))['gs']
    if st['phase']=='scrivi':
        h.locator('button:has-text("Si comincia")').click(); time.sleep(.6); st=json.loads(h.evaluate("localStorage.getItem('sgx-host-DUEVER')"))['gs']
    ok(st['phase']=='indovina', 'si indovina')
    for pg in pl:
        b=pg.locator('.options .btn')
        if b.count(): b.first.click(); time.sleep(.3)
    time.sleep(.6)
    st=json.loads(h.evaluate("localStorage.getItem('sgx-host-DUEVER')"))['gs']
    if st['phase']!='svela': h.locator('button:has-text("Svela adesso")').click(); time.sleep(.6)
    pos=h.evaluate("getComputedStyle(document.querySelector('ol.claims')).position")
    who=h.evaluate("document.querySelector('.who').getBoundingClientRect().bottom"); top=h.evaluate("document.querySelector('ol.claims').getBoundingClientRect().top")
    ok(pos!='fixed' and top>=who-1, f'le frasi stanno sotto il nome (posizione {pos}, nome finisce a {int(who)}, frasi da {int(top)})')
    h.screenshot(path='/tmp/dbg/dueverita_svela.png')
    print('PROBLEMI',bad); br.close()
