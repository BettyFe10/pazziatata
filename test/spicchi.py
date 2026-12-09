# Spicchi: partita vera con 3 telefoni, chiaro e scuro, fino alla fine.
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
        code=('SPIC'+scheme[:2]).upper()
        ctx=br.new_context(color_scheme=scheme)
        h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append('h '+str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca']):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append('p '+str(e)))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=spicchi]'); time.sleep(.2)
        h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)"); h.select_option('#st-tempo','15'); h.select_option('#st-max','12')
        h.locator('button:has-text("Inizia La laurea")').click(); time.sleep(1)
        h.screenshot(path=f'sp_{scheme}_ruota.png')
        seen=set()
        for step in range(400):
            g=S(h,code)['gs']; ph=g['phase']
            if ph=='domanda' and 'domanda' not in seen:
                seen.add('domanda'); time.sleep(.3); h.screenshot(path=f'sp_{scheme}_domanda.png'); pl[0].screenshot(path=f'sp_{scheme}_domanda_p.png')
                txt=pl[1].evaluate("document.body.innerHTML")
                ok('correct' not in json.dumps(g.get('answers')) , 'nessuna risposta giusta trapelata')
            if ph=='svela' and 'svela' not in seen:
                seen.add('svela'); time.sleep(.4); h.screenshot(path=f'sp_{scheme}_svela.png'); pl[0].screenshot(path=f'sp_{scheme}_svela_p.png')
            if ph=='fine':
                time.sleep(.6); h.screenshot(path=f'sp_{scheme}_fine.png'); pl[0].screenshot(path=f'sp_{scheme}_fine_p.png'); break
            if ph=='domanda':
                for pg in pl:
                    b=pg.locator('.qbtn:not([disabled])')
                    try:
                        if b.count(): b.nth(random.randint(0,b.count()-1)).click(timeout=800)
                    except Exception: pass
            if ph=='svela':
                try: h.locator('.stage .actions .btn--primary').click(timeout=1000)
                except Exception: pass
            time.sleep(.25)
        g=S(h,code)['gs']
        ok(g['phase']=='fine', f'{scheme}: partita arrivata alla fine dopo {g["n"]} domande')
        h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='Torna alla sala')b.click()})"); time.sleep(.6)
        ok(sum((S(h,code).get('serata') or {}).values())>0, f'{scheme}: la serata ha preso i punti')
        ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
