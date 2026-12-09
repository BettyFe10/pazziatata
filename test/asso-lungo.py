from playwright.sync_api import sync_playwright
import time, json, random, sys
B='http://localhost:8765/'
errs=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
with sync_playwright() as p:
    br=p.chromium.launch()
    for n in [2,3,5]:
        code=('ASSO'+'XYZ'[[2,3,5].index(n)]+'Q')
        ctx=br.new_context()
        h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860})
        h.on('console', lambda m,n=n: m.type=='error' and errs.append(f'{n} host: '+m.text[:300]))
        h.on('pageerror', lambda e,n=n: errs.append(f'{n} host PE: '+str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i in range(n):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844})
            pg.on('console', lambda m,i=i,n=n: m.type=='error' and errs.append(f'{n} p{i}: '+m.text[:300]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',f'G{i}'); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=asso]'); time.sleep(.2); h.locator('button:has-text("Inizia Asso")').click(); time.sleep(.6)
        for step in range(250):
            g=S(h,code)['gs']
            if g['phase']=='fine': break
            for pg in pl:
                try:
                    bs=[b for b in pg.locator('.phone-stage button:not([disabled])').all() if b.is_visible()]
                    if bs: random.choice(bs).click(timeout=600)
                except Exception: pass
            try:
                hb=h.locator('.stage .actions .btn--primary')
                if hb.count(): hb.first.click(timeout=600)
            except Exception: pass
            if 'inceppato' in h.locator('#app').inner_text() or any('inceppato' in pg.locator('#app').inner_text() for pg in pl):
                print('INCEPPATO al passo', step, json.dumps({k:g[k] for k in ['phase','seq','pos','hand','log']})[:900]); break
            time.sleep(.1)
        print(n, 'giocatori, fase', S(h,code)['gs']['phase'])
        ctx.close()
    print('ERR', errs[:6]); br.close()
