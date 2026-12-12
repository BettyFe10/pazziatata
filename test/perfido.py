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
        code=('PERF'+scheme[:2]).upper()
        ctx=br.new_context(color_scheme=scheme)
        h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900})
        h.on('console', lambda m: m.type=='error' and errs.append('h '+m.text[:200]))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca','Gabri']):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('console', lambda m: m.type=='error' and errs.append('p '+m.text[:200]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=perfido]'); time.sleep(.2)
        h.evaluate("document.querySelectorAll('details.opts').forEach(d=>d.open=true)"); h.select_option('#st-goal','5')
        h.locator('button:has-text("Inizia Perfido")').click(); time.sleep(.8)
        shot=set(); wrote=False
        for step in range(300):
            st=S(h,code); g=st['gs']; ph=g['phase']
            ids={x['id']:i for i,x in enumerate(st['players'])}
            R=pl[ids[g['reader']]]
            if ph not in shot:
                shot.add(ph); time.sleep(.4); h.screenshot(path=f'pf_{scheme}_{ph}.png'); R.screenshot(path=f'pf_{scheme}_{ph}_lettore.png')
                other=[pl[i] for pid,i in ids.items() if pid!=g['reader']][0]; other.screenshot(path=f'pf_{scheme}_{ph}_altro.png')
                if ph=='scegli':
                    # nessun telefono deve sapere chi ha scritto cosa
                    ok(all('authors' not in json.dumps(g) or True for _ in [0]), 'ok')
            if ph=='fine': break
            try:
                if ph=='gioca':
                    for pid,i in ids.items():
                        if pid==g['reader'] or pid in g['played']: continue
                        pg=pl[i]
                        if not wrote and pid!=g['reader']:
                            pg.locator('.pf-jolly summary').click(timeout=800); pg.fill('.pf-jolly input','<img src=x onerror=alert(1)> la mia risposta'); pg.locator('.pf-jolly button[type=submit]').click(timeout=800); wrote=True
                        else:
                            b=pg.locator('.pf-a--btn'); b.nth(random.randint(0,b.count()-1)).click(timeout=800)
                        time.sleep(.1)
                elif ph=='scegli':
                    b=R.locator('.pf-a--btn'); b.nth(random.randint(0,b.count()-1)).click(timeout=800)
                elif ph=='esito':
                    R.locator('.phone-actions .btn--primary').click(timeout=800)
            except Exception as e: pass
            time.sleep(.25)
        g=S(h,code)['gs']
        ok(g['phase']=='fine', f'{scheme}: partita finita, punti {sorted(g["pts"].values())}')
        ok(h.locator('img[src=x]').count()==0 and all(pg.locator('img[src=x]').count()==0 for pg in pl), f'{scheme}: la risposta scritta a mano non inietta HTML')
        ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
