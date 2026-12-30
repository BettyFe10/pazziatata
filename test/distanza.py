# Modalità a distanza: ogni telefono vede il tavolo, senza segreti e senza codice estraneo.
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
    for gid,title,n in [('mercante','Mercante',4),('scarabocchi','Scarabocchi',3),('perfido','Perfido',3),('botta','Botta',3),('briscola','Briscola',2),('conquista','Conquista',3),('tombola','Tombola',2),('impostore','Impostore',3),('settemezzo','Sette e mezzo',3),('navale','Battaglia navale',2),('lupi','Lupi',5)]:
        code=('DIST'+gid[:2]).upper()
        ctx=br.new_context(color_scheme='dark')
        h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append(gid+' h '+str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i in range(n):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e,i=i: errs.append(f'{gid} p{i} '+str(e)))
            pg.on('dialog', lambda d: (errs.append('DIALOG'), d.dismiss()))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',['Betty','Fede','Luca','Gabri','Dome'][i]); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.locator('.prefs-apri').click(); h.wait_for_timeout(100); h.locator('button:has-text("Giochiamo a distanza")').click(); h.locator('.prefs__x').click(); time.sleep(.3)
        h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {title}")').click(); time.sleep(1.2)
        mb=pl[0].locator('.miniboard')
        ok(mb.count()==1, f'{gid}: il telefono mostra il tavolo')
        pl[0].screenshot(path=f'dist_{gid}.png')
        # segreti: nel tavolino non devono comparire cose che la TV non mostra
        g=S(h,code)['gs']; txt=pl[1].locator('.miniboard').inner_html() if pl[1].locator('.miniboard').count() else ''
        if gid=='impostore':
            ok(g['word'] not in txt, 'impostore: la parola segreta non arriva nel tavolino')
        if gid=='briscola':
            other=[k for k in g['hands'][S(h,code)['players'][0]['id']]]
            ks=[int(x) for x in __import__('re').findall(r'data-k="(\d+)"', txt)]
            ok(not set(other)&set(ks), 'briscola: le carte in mano agli altri non si vedono')
        ok(pl[0].locator('.miniboard button, .miniboard script, .miniboard [onclick]').count()==0, f'{gid}: niente tasti o script nel tavolino')
        # gioca un po' e controlla che si aggiorni
        before=pl[0].locator('.miniboard').inner_html()
        for step in range(12):
            for pg in pl:
                try: bs=[b for b in pg.locator('.phone-stage button:not([disabled]), .bhand.is-mine .bhand__c').all() if b.is_visible() and 'Esci' not in b.inner_text(timeout=500)]
                except Exception: bs=[]
                if bs:
                    try: random.choice(bs).click(timeout=1000)
                    except Exception: pass
            hb=h.locator('.stage .actions button:not([disabled])')
            if hb.count() and step%3==0:
                try: hb.first.click(timeout=1000)
                except Exception: pass
            time.sleep(.25)
        time.sleep(.5)
        ok(pl[0].locator('.miniboard').count()==0 or pl[0].locator('.miniboard').inner_html()!=before, f'{gid}: il tavolino si aggiorna')
        ctx.close()
    # iniezione: il tavolo manda HTML con script e gestori
    ctx=br.new_context(); pg=ctx.new_page(); pg.goto(B+'?net=local'); time.sleep(.5)
    r=pg.evaluate("""() => import('/js/tavolino.js').then(m => { const el = m.rebuild('<section class=\"stage\"><img src=x onerror=\"window.__x=1\"><script>window.__x=2</script><a href=\"javascript:alert(1)\">a</a><span style=\"background:url(http://evil)\" onclick=\"x()\">t</span><svg><use href=\"#a\"/><circle r=\"3\" onload=\"x()\"/></svg><span class=\"carta\" data-k=\"999\"></span></section>'); document.body.append(el); return [el.innerHTML, window.__x || 0]; })""")
    time.sleep(.3)
    ok('img' not in r[0] and 'script' not in r[0] and 'href' not in r[0] and 'onclick' not in r[0] and 'url(' not in r[0] and 'onload' not in r[0] and '<use' not in r[0], 'il telefono pulisce l\'HTML ricevuto: '+r[0][:120])
    ok(pg.evaluate('window.__x||0')==0, 'nessuno script eseguito')
    ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
