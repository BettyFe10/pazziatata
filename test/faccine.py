# Le faccine si possono mandare durante tutti i giochi: in attesa sono in vista, durante il gioco dal bottone tondo in basso.
from playwright.sync_api import sync_playwright
import time
B='http://localhost:8765/'
G=[('impostore','Impostore'),('vietato','Vietato'),('escape','Fuga'),('tombola','Tombola'),('scarabocchi','Scarabocchi'),('briscola','Briscola')]
bad=[]
with sync_playwright() as p:
    br=p.chromium.launch()
    for gid,t in G:
        code=('FAB'+gid[:3]).upper()
        ctx=br.new_context(); h=ctx.new_page(); h.set_viewport_size({'width':1400,'height':850}); h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        n=2 if gid=='briscola' else 4
        for i in range(n):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: bad.append(str(e)[:120])); pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname','G'+str(i)); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {t}")').first.click(); time.sleep(1)
        have=[x.locator('.reacts__b').count()>0 or x.locator('.reacts-fab').count()>0 for x in pl]
        pad=[x.locator('.sk-canvas--pad').count() for x in pl]
        x=[q for q in pl if q.locator('.reacts-fab').count()]
        got=0
        if x:
            q=x[0]; q.locator('.reacts-fab__b').click(); time.sleep(.2); q.locator('.reacts--fab .reacts__b').nth(2).click(); time.sleep(.5); got=h.locator('.reaction').count()
            closed=q.locator('.reacts-fab.is-open').count()==0
            q.screenshot(path=f'/tmp/em/fab_{gid}.png')
        else: closed=True
        ok=all(hv or pd for hv,pd in zip(have,pad)) and (not x or got>0) and closed
        print(('OK ' if ok else 'NO ')+gid, 'faccine:', have, 'foglio:', pad, 'sul tavolo:', got)
        if not ok: bad.append(gid)
        ctx.close()
    print('PROBLEMI',bad); br.close()
