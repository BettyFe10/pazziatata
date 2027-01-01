# A distanza, sul serio: il tavolo sul telefono è uguale a quello vero, non si rifà da capo, il tempo scorre,
# e se un messaggio si perde, l'orologio è sbagliato o il telefono è rimasto alla versione di prima, tutto torna a posto.
import random, json
from playwright.sync_api import sync_playwright
B='http://localhost:8765/'; bad=[]; errs=[]
def ok(c,m): print(('OK   ' if c else 'NO   ')+m); c or bad.append(m)
SPIA="""(() => { const ap = Storage.prototype.setItem; window.__rx = []; const P = JSON.parse; JSON.parse = function (s, r) { const v = P.call(this, s, r); if (v && v.t === 'board') window.__rx.push({ p: !!v.p, h: !!v.h }); if (v && v.t === 'board' && v.p && window.__perdi) { window.__perdi--; return { t: 'niente' }; } return v; }; })()"""
UGUALE=r"""async (html) => { const m = await import('/js/tavolino.js'); const pul = (r) => { const c = r.cloneNode(true); c.querySelectorAll('canvas').forEach((x) => x.remove()); c.querySelectorAll('.countdown').forEach((x) => { x.textContent = ''; x.classList.remove('is-low'); x.removeAttribute('data-deadline'); });
  return c.outerHTML.replace(/dorso-p\d+/g, 'dorso').replace(/ (class|style)="\\s*"/g, ''); }; const el = document.querySelector('.miniboard__in > .stage'); return el ? pul(el) === pul(m.rebuild(html)) : 'manca'; }"""
FOTO="import('/js/tavolino.js').then((m) => m.snapshot(document.getElementById('app')))"
def apri(br, gid, n, code, orologio=0):
    c=br.new_context(); h=c.new_page(); h.on('pageerror',lambda e: errs.append(gid+' T '+str(e))); h.set_viewport_size({'width':1280,'height':720}); h.goto(B+f'?host={code}&net=local&k=amici'); h.wait_for_timeout(400); T=[]
    for i in range(n):
        q=c.new_page(); q.on('pageerror',lambda e: errs.append(gid+' '+str(e))); q.add_init_script(SPIA)
        if i==0 and orologio: q.add_init_script(f"(() => {{ const v = Date.now.bind(Date); Date.now = () => v() + {orologio}; }})()")
        q.set_viewport_size({'width':390,'height':844}); q.goto(B+f'?r={code}&net=local&slot={i}'); q.fill('#pname',['Antonietta','Luca','Gabriella','Domenico','Anna'][i]); q.click('button[type=submit]'); q.wait_for_timeout(200); T.append(q)
    h.bring_to_front(); h.click('.prefs-apri'); h.click('button:has-text("Giochiamo a distanza")'); h.click('.prefs__x'); h.click(f'.pick[data-game={gid}]'); h.wait_for_timeout(250); h.locator('.actions--start button').first.click(); h.wait_for_timeout(900)
    return c,h,T
def mosse(h,T,k):
    for s in range(k):
        for q in T:
            bs=q.locator('.phone-stage button:not([disabled]), .bhand.is-mine .bhand__c, .cant__n')
            if bs.count():
                try: bs.nth(random.randrange(bs.count())).click(timeout=400)
                except Exception: pass
        if s%3==1:
            b=h.locator('.stage .actions button:not([disabled])')
            if b.count() and 'sala' not in b.first.inner_text():
                try: b.first.click(timeout=400)
                except Exception: pass
        h.wait_for_timeout(300)
def confronta(h,q):
    for _ in range(8):
        r=q.evaluate(UGUALE,h.evaluate(FOTO))
        if r is True: return True
        h.wait_for_timeout(200)
    return r
with sync_playwright() as p:
    br=p.chromium.launch(); random.seed(5)
    for gid,n in [('conquista',3),('tombola',3),('briscola',2),('maledizione',3),('mercante',3),('spicchi',2),('settemezzo',3),('onda',4),('perfido',3),('navale',2),('lupi',5),('patata',3),('cinque',2),('codice',4),('botta',3),('storie',3),('vietato',4)]:
        c,h,T=apri(br,gid,n,('F'+gid.upper()+'QQQQ')[:6])
        r=[]
        for _ in range(4): mosse(h,T,2); r.append([confronta(h,q) for q in T])
        ok(all(x is True for y in r for x in y), f'{gid}: il tavolo sui telefoni è identico a quello vero')
        c.close()
    # un messaggio perso: il telefono se ne accorge e si rimette in pari
    c,h,T=apri(br,'conquista',3,'FPERSO'); q=T[0]
    q.evaluate('window.__perdi=1'); mosse(h,T,3); ok(confronta(h,q) is True,'messaggio perso: il telefono si rimette in pari da solo')
    rx=q.evaluate('window.__rx'); ok(sum(x['p'] for x in rx)>=2 and sum(x['h'] for x in rx)<=3, f'arrivano scarti, non tavoli interi {sum(x["p"] for x in rx)}/{sum(x["h"] for x in rx)}')
    # non si rifà da capo, e chi sta leggendo in basso resta dov'è
    q.set_viewport_size({'width':320,'height':568}); q.bring_to_front(); q.locator('.rb-tabs__b').last.click(); q.wait_for_timeout(300)
    if q.locator('.rb-tabs__b.is-on').inner_text().startswith('Il mio'): q.locator('.rb-tabs__b').last.click()
    q.evaluate("window.__m=document.querySelector('.miniboard .cq-mappa'); window.scrollTo(0,160)"); q.wait_for_timeout(100); y=q.evaluate('scrollY')
    mosse(h,T[1:],3); q.wait_for_timeout(300)
    ok(q.evaluate("window.__m===document.querySelector('.miniboard .cq-mappa')"),'la mappa non viene ridisegnata da capo'); 
    # qualche pixel può cambiare se una scritta sotto si accorcia di una riga
    if q.locator('.pwrap.is-tavolo').count(): ok(abs(q.evaluate('scrollY')-y)<40 and y>100,f'la pagina non salta su ({y} -> {q.evaluate("scrollY")})')
    # chi rientra riceve il tavolo intero, gli altri niente
    T[1].evaluate('window.__rx.length=0'); q.reload(); q.wait_for_timeout(1200)
    ok(q.evaluate("window.__rx.some((x)=>x.h)") and not T[1].evaluate("window.__rx.some((x)=>x.h)"),'chi rientra riceve il tavolo intero, gli altri no')
    ok(confronta(h,q) is True,'chi rientra vede il tavolo giusto')
    q.set_viewport_size({'width':844,'height':390}); q.wait_for_timeout(400)
    ok(q.locator('.rb-tabs').count()==1 and float(q.evaluate("document.querySelector('.miniboard__in').style.zoom") or 1)>=.7 or q.locator('.pwrap.is-tavolo').count()==0,'telefono in orizzontale: linguette')
    q.locator('.rb-tabs__b').last.click(); q.wait_for_timeout(300); z=float(q.evaluate("document.querySelector('.miniboard__in').style.zoom")); ok(z>=.8,f'girando il telefono il tavolo è davvero più grande ({z:.2f})')
    c.close()
    # orologio del telefono avanti di 7 minuti: il tempo del tavolo resta quello giusto e scorre
    c,h,T=apri(br,'ncc',3,'FTEMPO',7*60000)
    sec=lambda t: sum(int(x)*m for x,m in zip(reversed(t.split(':')),(1,60)))
    a=[sec(x.locator(s).first.text_content()) for x,s in ((h,'.stage .countdown'),(T[0],'.miniboard .countdown'),(T[1],'.miniboard .countdown'))]; h.wait_for_timeout(3000)
    b=sec(T[0].locator('.miniboard .countdown').first.text_content())
    ok(max(a)-min(a)<=1,f'stesso tempo su tavolo e telefoni, anche con l\'orologio sbagliato {a}'); ok(2<=a[1]-b<=4,f'il tempo sul telefono scorre ({a[1]} -> {b})'); c.close()
    # telefono rimasto alla versione di prima: riceve sempre il tavolo intero
    c,h,T=apri(br,'botta',3,'FVECCH'); q=c.new_page(); q.add_init_script(SPIA+";(()=>{const S=JSON.stringify;JSON.stringify=function(v,...r){if(v&&v.t==='join')delete v.bd;return S.call(this,v,...r)}})()"); q.goto(B+'?r=FVECCH&net=local&slot=7'); q.fill('#pname','Ugo'); q.click('button[type=submit]'); q.wait_for_timeout(500); mosse(h,T,4)
    rx=q.evaluate('window.__rx'); ok(len(rx)>1 and not any(x['p'] for x in rx),f'un telefono non aggiornato riceve tavoli interi ({len(rx)})'); c.close()
    # Scarabocchi: il disegno si vede anche sulla linguetta "Il tavolo"
    c,h,T=apri(br,'scarabocchi',3,'FDISEG'); d=None
    for q in T:
        b=q.locator('.phone-stage button:not([disabled])')
        if b.count() and not q.locator('input').count():
            b.first.click(); q.wait_for_timeout(700)
            if q.locator('.sk-canvas--pad').count(): d=q; break
    ok(d is not None,'scarabocchi: qualcuno disegna')
    if d:
        d.bring_to_front(); k=d.locator('.sk-canvas--pad').bounding_box(); d.mouse.move(k['x']+30,k['y']+30); d.mouse.down(); d.mouse.move(k['x']+200,k['y']+150,steps=12); d.mouse.up(); d.wait_for_timeout(900)
        g=next(x for x in T if x is not d); g.bring_to_front(); g.locator('.rb-tabs__b').last.click(); g.wait_for_timeout(400)
        ink=g.evaluate("(()=>{const c=document.querySelector('.miniboard .sk-paper canvas');if(!c)return -1;const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<a.length;i+=4)if(a[i]<120)n++;return n})()"); ok(ink>200,f'scarabocchi: il disegno si vede sul tavolo a distanza ({ink} punti)'); g.screenshot(path='/tmp/dist_disegno.png')
    c.close(); ok(not errs,f'nessun errore {errs[:3]}'); br.close()
print('PROBLEMI',bad)
