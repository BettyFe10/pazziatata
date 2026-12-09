# Memoria del tavolo durante una lunga partita di Asso: non deve crescere senza fine.
from playwright.sync_api import sync_playwright
import time, json, random
B='http://localhost:8765/'; code='MEMORI'
def S(h): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))
with sync_playwright() as p:
    br=p.chromium.launch(args=['--enable-precise-memory-info','--js-flags=--expose-gc']); ctx=br.new_context()
    h=ctx.new_page(); h.set_viewport_size({'width':1920,'height':1080}); h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i in range(6):
        pg=ctx.new_page(); pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',f'G{i}'); pg.click('button[type=submit]'); time.sleep(.2); pl.append(pg)
    h.bring_to_front(); h.click('.pick[data-game=asso]'); time.sleep(.2)
    h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)"); h.select_option('#st-vite','5')
    h.locator('button:has-text("Inizia Asso")').click(); time.sleep(.5)
    samples=[]
    for step in range(400):
        g=S(h)
        if g['gs']['phase']=='fine':
            h.locator('.stage .actions .btn--primary').first.click(); time.sleep(.3)
        for pg in pl:
            try:
                bs=pg.locator('.phone-stage button:not([disabled])')
                if bs.count(): bs.nth(random.randint(0,bs.count()-1)).click(timeout=500)
            except Exception: pass
        try:
            hb=h.locator('.stage .actions .btn--primary')
            if hb.count() and g['gs']['phase']=='scopri': hb.first.click(timeout=500)
        except Exception: pass
        if step%50==0:
            h.evaluate("window.gc && gc()")
            m=h.evaluate("[performance.memory.usedJSHeapSize/1e6, document.getElementsByTagName('*').length]")
            samples.append((step, round(m[0],1), m[1])); print(samples[-1])
        time.sleep(.05)
    br.close()
