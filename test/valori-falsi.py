from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'; CODE='FALSIX'
errs=[]
def S(h): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{CODE}')"))
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context()
    h=ctx.new_page(); h.set_viewport_size({'width':360,'height':740}); h.on('pageerror',lambda e: errs.append('h '+str(e)))
    h.goto(B+f'?host={CODE}&net=local&k=amici'); time.sleep(.6)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca']):
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append('p '+str(e)))
        pg.goto(B+f'?r={CODE}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.3); pl.append(pg)
    send = lambda pg, d: pg.evaluate("d => import('/js/net.js').then(m=>m._testBus()).then(b=>b.push('r/%s/x/u',{f:b.uid,j:JSON.stringify(d)}))" % CODE, d)
    for av in ['<b>x</b>', 999, -5, 1.5, '3', None, {'a':1}]:
        send(pl[0], {'t':'join','pid':S(h)['players'][0]['id'],'name':'Betty','av':av}); time.sleep(.15)
    time.sleep(.5)
    print('faccina dopo valori falsi:', S(h)['players'][0].get('av'))
    h.bring_to_front(); time.sleep(.2)
    h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.startsWith('Inizia'))b.click()})"); time.sleep(.8)
    for e in ['x', 99, -1, 2.5, None, '<img src=x>', 0, 0, 0, 0, 0]:
        send(pl[1], {'t':'react','e':e}); time.sleep(.05)
    time.sleep(.4)
    print('reazioni mostrate (attesa: 1):', h.locator('.reaction').count())
    d=h.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
    print('tavolo sul telefono, larghezza contenuto/schermo:', d)
    h.screenshot(path='host_phone_game.png')
    print('ERR', errs); br.close()
