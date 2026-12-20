# Mercante in fiera, una partita vera dai telefoni: uno fa il Mercante, gli altri rilanciano,
# si gira, si vende e si compra, si scoprono i premi. Controlla fiches, premi coperti e schermate.
from playwright.sync_api import sync_playwright
import time, json, random, sys
B='http://localhost:8765/'
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
with sync_playwright() as p:
    br=p.chromium.launch()
    for scheme,code in [('light','MERCAL'),('dark','MERCAD')]:
        ctx=br.new_context(color_scheme=scheme); h=ctx.new_page(); h.set_viewport_size({'width':1920,'height':1080})
        h.on('pageerror',lambda e: errs.append('h '+str(e)[:200])); h.on('console', lambda m: m.type=='error' and errs.append('h '+m.text[:200]))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca','Gabri','Antonietta']):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append('p '+str(e)[:200]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.2); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=mercante]'); time.sleep(.3)
        h.locator('button:has-text("Inizia Mercante")').click(); time.sleep(.7)
        ok(all(x.locator('button:has-text("Faccio io il Mercante")').count()==1 for x in pl), f'{scheme}: tutti possono proporsi come Mercante')
        if scheme=='light': h.screenshot(path=f'{OUT}/mf_scelta.png')
        if scheme=='light': pl[0].locator('button:has-text("Faccio io il Mercante")').click()
        else: h.locator('.mf-pick__b:has-text("Betty")').click()  # scelto dal tavolo
        time.sleep(.6)
        st=S(h,code); g=st['gs']; ids=[x['id'] for x in st['players']]
        M=pl[ids.index(g['merchant'])]; buyers=[pl[i] for i,pid in enumerate(ids) if pid!=g['merchant']]
        ok(g['phase']=='asta' and len(g['beans'])==4 and all(b==100 for b in g['beans'].values()), f'{scheme}: Betty fa il Mercante ('+('si propone dal telefono' if scheme=='light' else 'scelta dal tavolo')+'), gli altri hanno 100 fiches')
        ok(pl[1].locator('button:has-text("Faccio io il Mercante")').count()==0, f'{scheme}: il Mercante è uno solo')
        # asta: il mercante apre, i compratori rilanciano a caso, il mercante aggiudica
        rounds=0
        while S(h,code)['gs']['phase']=='asta' and rounds<20:
            rounds+=1
            M.locator('button:has-text("Metti all\'asta")').click(); time.sleep(.35)
            if rounds==1:
                ok(M.locator('.mf-says__t').inner_text().strip()!='' , f'{scheme}: il Mercante ha la frase da leggere: '+M.locator('.mf-says__t').inner_text()[:60])
                ok(all(b.locator('.mf-says').count()==0 for b in buyers), f'{scheme}: le battute le vede solo il Mercante')
            for k in range(random.randint(1,4)):
                b=random.choice(buyers); bt=b.locator('.mf-bidbtns .btn:not([disabled])')
                if bt.count(): bt.nth(random.randint(0,bt.count()-1)).click(); time.sleep(.25)
            if rounds==2 and scheme=='light':
                h.screenshot(path=f'{OUT}/mf_asta_tv.png'); M.screenshot(path=f'{OUT}/mf_asta_mercante.png'); buyers[0].screenshot(path=f'{OUT}/mf_asta_compratore.png')
            if M.locator('button:has-text("Aggiudicato!")').count(): M.locator('button:has-text("Aggiudicato!")').click()
            else: M.locator('button:has-text("Nessuno la vuole")').click()
            time.sleep(.4)
        g=S(h,code)['gs']
        ok(g['phase'] in ('gira','svela') and len(g['prizes'])==min(3,len(g['owner'])), f'{scheme}: finita l\'asta ({len(g["owner"])} vendute), {len(g["prizes"])} premi coperti')
        tot=sum(g['beans'].values())+g['pot']; ok(tot==400, f'{scheme}: fiches giuste dopo l\'asta ({tot})')
        # mercato: uno mette in vendita, un altro compra
        traded=False
        for step in range(40):
            g=S(h,code)['gs']
            if g['phase']!='gira': break
            if not traded:
                for b in buyers:
                    if b.locator('.mf-sell__b').count():
                        b.locator('.mf-sell__b').first.click(); time.sleep(.15); b.locator('.mf-sell__p .btn').first.click(); time.sleep(.4)
                        for c in buyers:
                            if c is not b and c.locator('.mf-offer .btn:not([disabled])').count():
                                before=S(h,code)['gs']['beans']; c.locator('.mf-offer .btn').first.click(); time.sleep(.4)
                                after=S(h,code)['gs']['beans']; traded=before!=after; break
                        break
                if traded:
                    ok(True, f'{scheme}: una carta venduta tra giocatori')
                    if scheme=='light': h.screenshot(path=f'{OUT}/mf_gira_tv.png'); buyers[1].screenshot(path=f'{OUT}/mf_gira_tel.png')
            M.locator('button:has-text("Gira una carta")').click(); time.sleep(.3)
        g=S(h,code)['gs']; ok(g['phase']=='svela', f'{scheme}: girate tutte, si scoprono i premi')
        for k in range(3):
            if M.locator('button:has-text("Scopri il premio")').count(): M.locator('button:has-text("Scopri il premio")').click(); time.sleep(.5)
        g=S(h,code)['gs']
        ok(g['phase']=='fine' and g['pot']==sum(r['amount'] for r in g['results']), f'{scheme}: premi pagati tutti ({[r["amount"] for r in g["results"]]})')
        ok(sum(g['beans'].values())==400, f'{scheme}: alla fine le fiches tornano tutte ({sum(g["beans"].values())})')
        ok(g['merchant'] not in sum(g['podio'],[]), f'{scheme}: il Mercante non è in classifica')
        time.sleep(3)
        h.screenshot(path=f'{OUT}/mf_fine_{scheme}.png')
        ctx.close()
    print('ERR',errs[:6]); print('PROBLEMI',bad); br.close()
