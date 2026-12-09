from playwright.sync_api import sync_playwright
import time, json, random
B='http://localhost:8765/'
errs=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
with sync_playwright() as p:
    br=p.chromium.launch()
    for gid,title,n in [('chidinoi','Chi di noi',4),('impostore','Impostore',4),('navale','Battaglia navale',2),('obbligo','Obbligo',3),('tombola','Tombola',2),('dadi','Dadi',2),('storie','Storie',2),('onda','Onda',4)]:
        code=('BG'+gid.upper()+'XXXX')[:6]
        ctx=br.new_context(color_scheme='dark')
        h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append(gid+str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i in range(n):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',['Betty','Fede','Luca','Gabri'][i]); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {title}")').click(); time.sleep(.8)
        if gid in ('chidinoi',):
            for pg in pl: pg.locator('.votes button').nth(random.randint(0,2)).click(); time.sleep(.1)
            time.sleep(.5); b=h.locator('button:has-text("Mostra i risultati")')
            if b.count(): b.click()
            time.sleep(.9); h.screenshot(path=f'bg_{gid}_mid.png'); time.sleep(2.5)
        time.sleep(4.5)
        h.screenshot(path=f'bg_{gid}.png')
        print(gid, 'idle:', h.evaluate("document.body.classList.contains('is-idle')"))
        ctx.close()
    print('ERR',errs); br.close()
