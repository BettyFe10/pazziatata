from playwright.sync_api import sync_playwright
import time, json, random
B='http://localhost:8765/'
errs=[]; bad=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
with sync_playwright() as p:
    br=p.chromium.launch()
    for scheme in ['dark','light']:
        code=('BOTT'+scheme[:2]).upper()
        ctx=br.new_context(color_scheme=scheme)
        h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900})
        h.on('console', lambda m: m.type=='error' and errs.append('h '+m.text[:200]))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca']):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('console', lambda m: m.type=='error' and errs.append('p '+m.text[:200]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=botta]'); time.sleep(.2)
        h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)"); h.select_option('#st-goal','5')
        h.locator('button:has-text("Inizia Botta")').click(); time.sleep(.8)
        shot=set()
        for step in range(200):
            st=S(h,code); g=st['gs']; ph=g['phase']
            ids={x['id']:i for i,x in enumerate(st['players'])}
            J=pl[ids[g['judge']]] if g.get('judge') in ids else None
            if ph not in shot:
                shot.add(ph); time.sleep(.3); h.screenshot(path=f'bo_{scheme}_{ph}.png')
                if J: J.screenshot(path=f'bo_{scheme}_{ph}_giudice.png')
                if g.get('target') in ids: pl[ids[g['target']]].screenshot(path=f'bo_{scheme}_{ph}_risponde.png')
            if ph=='fine': break
            try:
                if ph=='carta': J.locator('.phone-actions .btn--primary').click(timeout=1000)
                elif ph in ('tempo','verdetto'):
                    if ph=='tempo' and 'tempo' not in shot: pass
                    J.locator('.phone-actions--two .btn').nth(random.randint(0,1)).click(timeout=1000)
            except Exception as e: pass
            time.sleep(.3)
        g=S(h,code)['gs']
        ok(g['phase']=='fine', f'{scheme}: partita finita, vince {g.get("winner")} con {g["pts"]}')
        ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
