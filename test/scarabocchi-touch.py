# Scarabocchi con il dito: telefoni emulati (iPhone SE, iPhone 13, Pixel 5) con veri eventi touch del browser.
# Tavolo e telefoni stanno nello stesso contesto perché la rete di prova (net=local) è locale al browser.
# Controlla che il tratto arrivi al tavolo e che la pagina non scorra mentre si disegna.
from playwright.sync_api import sync_playwright
import time, json, sys
B='http://localhost:8765/'
OUT=sys.argv[1] if len(sys.argv)>1 else '.'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
INK="""(sel)=>{const c=document.querySelector(sel); if(!c) return -1; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=0;i<d.length;i+=16){ if(Math.abs(d[i]-255)+Math.abs(d[i+1]-248)+Math.abs(d[i+2]-234)>60) n++; } return n;}"""
def swipe(pg, cdp, pts):
    b=pg.locator('.sk-canvas--pad').bounding_box()
    P=[(b['x']+b['width']*x, b['y']+b['height']*y) for x,y in pts]
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':P[0][0],'y':P[0][1]}]})
    for (x0,y0),(x1,y1) in zip(P,P[1:]):
        for k in range(1,9):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*k/8,'y':y0+(y1-y0)*k/8}]}); time.sleep(.012)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
with sync_playwright() as p:
    br=p.chromium.launch()
    for dev in ['iPhone SE','iPhone 13','Pixel 5']:
        code=('TOCCO'+'ABC'[['iPhone SE','iPhone 13','Pixel 5'].index(dev)])
        hc=br.new_context(**p.devices[dev]); h=hc.new_page(); h.set_viewport_size({'width':1600,'height':900})
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca']):
            pg=hc.new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.locator('button[type=submit]').tap(); time.sleep(.3); pl.append(pg)
        h.click('.pick[data-game=scarabocchi]'); time.sleep(.2); h.locator('button:has-text("Inizia Scarabocchi")').click(); time.sleep(.8)
        st=S(h,code); ids={x['id']:i for i,x in enumerate(st['players'])}
        D=pl[ids[st['gs']['drawer']]]; G=[pl[i] for pid,i in ids.items() if pid!=st['gs']['drawer']]
        D.locator('.sk-choice').first.tap(); time.sleep(.6)
        cdp=D.context.new_cdp_session(D)
        y0=D.evaluate('scrollY')
        swipe(D,cdp,[(.15,.2),(.5,.8),(.85,.2)])
        D.locator('.sk-swatch').nth(4).tap(); D.locator('.sk-size').nth(2).tap()
        swipe(D,cdp,[(.1,.5),(.9,.5)])
        swipe(D,cdp,[(.5,.95),(.5,.05)]); swipe(D,cdp,[(.3,.05),(.3,.95)]); time.sleep(1.8)
        g=S(h,code)['gs']
        ok(len(g['ink'])>=2, f'{dev}: il tavolo riceve i tratti fatti col dito ({len(g["ink"])} pezzi)')
        ok(D.evaluate('scrollY')==y0, f'{dev}: la pagina non scorre mentre si disegna, neanche coi tratti verticali')
        # prova che il controllo vale: fuori dal foglio la pagina invece scorre (se è più alta dello schermo)
        if D.evaluate('document.scrollingElement.scrollHeight > innerHeight + 20'):
            b=D.locator('.sk-count').bounding_box(); cx=b['x']+10; cy=b['y']+5
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
            for k in range(1,12): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx,'y':cy-k*15}]}); time.sleep(.016)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); time.sleep(.6)
            ok(D.evaluate('scrollY')>y0, f'{dev}: controllo: fuori dal foglio la pagina scorre normalmente')
            D.evaluate('scrollTo(0,0)')
        nb=h.evaluate(INK,'.sk-canvas--board'); ng=G[0].evaluate(INK,'.sk-live')
        ok(nb>300 and ng>300, f'{dev}: il disegno si vede sul tavolo ({nb}) e sul telefono di chi indovina ({ng})')
        # tutto il necessario per disegnare entra nello schermo senza scorrere
        vh=D.viewport_size['height']
        bot=D.evaluate("Math.max(...[...document.querySelectorAll('.sk-canvas--pad,.sk-swatch,.sk-size,.sk-tool')].map(e=>e.getBoundingClientRect().bottom))")
        ok(bot<=vh, f'{dev}: foglio e strumenti stanno nello schermo ({int(bot)} su {vh})')
        small=D.evaluate("[...document.querySelectorAll('.sk-swatch,.sk-size,.sk-tool')].filter(e=>{const r=e.getBoundingClientRect();return r.width<32||r.height<32}).length")
        ok(small==0, f'{dev}: nessun tasto troppo piccolo per il dito')
        Q=G[1]
        ok(Q.evaluate("(()=>{const i=document.querySelector('.sk-input');return i.getAttribute('autocorrect')==='off'&&i.getAttribute('spellcheck')==='false'})()"), f'{dev}: niente correttore automatico sul campo')
        Q.evaluate("document.querySelector('canvas.sk-live').__tag=1")
        Q.locator('.sk-input').tap(); Q.keyboard.type('boh'); Q.locator('.sk-form button').tap(); time.sleep(.6)
        ok(Q.evaluate("document.activeElement && document.activeElement.classList.contains('sk-input')"), f'{dev}: dopo "Prova" la tastiera resta aperta')
        ok(Q.evaluate("document.querySelectorAll('canvas.sk-live').length===1 && document.querySelector('canvas.sk-live').__tag===1"), f'{dev}: il foglio di chi indovina è sempre lo stesso canvas')
        # tastiera aperta: lo schermo visibile si accorcia di circa 300 punti
        vp=Q.viewport_size; Q.set_viewport_size({'width':vp['width'],'height':vp['height']-300}); time.sleep(.4)
        Q.evaluate('scrollTo(0,0)')
        r=Q.evaluate("(()=>{const c=document.querySelector('.sk-paper--guess').getBoundingClientRect(), i=document.querySelector('.sk-input').getBoundingClientRect(); return [c.bottom, i.bottom, innerHeight, c.width]})()")
        ok(r[0]<=r[2]+2 and r[1]<=r[2], f'{dev}: con la tastiera aperta campo e disegno restano visibili (foglio fino a {int(r[0])}, schermo {r[2]}, largo {int(r[3])})')
        Q.set_viewport_size(vp); time.sleep(.3)
        G[0].locator('.sk-input').tap(); G[0].keyboard.type(g['word']); G[0].locator('.sk-form button').tap(); time.sleep(.7)
        ok(S(h,code)['gs']['guessed'], f'{dev}: chi indovina scrive e invia dal telefono')
        D.screenshot(path=f'{OUT}/touch_{dev.replace(" ","_")}_disegna.png'); G[1].screenshot(path=f'{OUT}/touch_{dev.replace(" ","_")}_indovina.png')
        hc.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
