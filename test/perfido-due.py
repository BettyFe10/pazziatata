# Perfido, carte da due spazi: si cambia domanda finché ne esce una con due "___",
# ognuno gioca due carte (una la rimette in mano e la rigioca), chi legge vede la frase completa.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
def S(h): return json.loads(h.evaluate("localStorage.getItem('sgx-host-PFDUEE')"))['gs']
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context()
    h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append(str(e)))
    h.goto(B+'?host=PFDUEE&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca','Gabri']):
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.goto(B+f'?r=PFDUEE&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
    h.bring_to_front(); h.click('.pick[data-game=perfido]'); time.sleep(.2); h.locator('button:has-text("Inizia Perfido")').click(); time.sleep(.6)
    for _ in range(400):
        if S(h)['need']==2: break
        h.locator('button:has-text("Cambia domanda")').click(); time.sleep(.05)
    g=S(h); ok(g['need']==2, 'esce una domanda da due carte')
    ok(h.locator('.pf-due').count()==1, 'il tavolo avvisa: due carte')
    ids=[x['id'] for x in json.loads(h.evaluate("localStorage.getItem('sgx-host-PFDUEE')"))['players']]
    others=[pl[i] for i,pid in enumerate(ids) if pid!=g['reader']]
    R=pl[ids.index(g['reader'])]
    o=others[0]
    o.locator('.pf-hand .pf-a--btn').first.click(); time.sleep(.4)
    ok(o.locator('.pf-partial').count()==1 and '___' in o.inner_text('.pf-partial'), 'dopo la prima carta si vede la frase a metà')
    n1=o.locator('.pf-hand .pf-a--btn').count()
    o.get_by_role('button', name='Rimetti in mano').click(); time.sleep(.4)
    ok(o.locator('.pf-hand .pf-a--btn').count()==n1+1, 'Rimetti in mano restituisce la carta')
    for x in others:
        x.locator('.pf-hand .pf-a--btn').first.click(); time.sleep(.35)
        x.locator('.pf-hand .pf-a--btn').first.click(); time.sleep(.35)
    g=S(h)
    ok(g['phase']=='scegli' and all(isinstance(v,list) and len(v)==2 for v in g['played'].values()), 'tutti hanno giocato due carte, si sceglie')
    hands=[len(v) for v in g['hands'].values()]
    ok(all(c==7 for pid,c in zip(g['hands'],hands) if pid==g['reader']) and sorted(hands)==sorted([7]+[5]*3), f'le mani tornano: {hands}')
    fills=h.locator('.pf-answers .pf-fill').count()
    ok(fills==6, f'sul tavolo ogni risposta è dentro la frase, con due pezzi evidenziati ({fills})')
    ok(R.locator('.pf-hand .pf-a--btn .pf-fill').count()==6, 'anche sul telefono di chi legge')
    h.screenshot(path='/tmp/pf/due_tavolo.png'); R.screenshot(path='/tmp/pf/due_lettore.png'); o.screenshot(path='/tmp/pf/due_altro.png')
    R.locator('.pf-hand .pf-a--btn').first.click(); time.sleep(.5)
    ok(S(h)['phase'] in ('esito','fine'), 'chi legge sceglie e si va avanti')
    print('ERR',errs[:4]); print('PROBLEMI',bad); br.close()
