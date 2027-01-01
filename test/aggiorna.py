# Avviso di versione nuova: si finge che sul sito ci sia la versione dopo, si preme Aggiorna
# e si controlla che i file vengano riscaricati, che la pagina si ricarichi e che la partita resti.
from playwright.sync_api import sync_playwright
import time, json, pathlib
B='http://localhost:8765/'
root=pathlib.Path(__file__).resolve().parent.parent
vj=root/'version.json'
orig=vj.read_text()
bad=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
try:
    with sync_playwright() as p:
        br=p.chromium.launch(); ctx=br.new_context()
        # il tasto a mano "Svuota la cache e ricarica" funziona anche senza versione nuova
        # il tasto a mano: riscarica e ricarica anche senza versione nuova
        hp=br.new_context().new_page(); nav=[]
        hp.on('framenavigated', lambda f: nav.append(f.url))
        hp.goto(B+'?versione=1'); time.sleep(.5)
        hp.locator('.versione__b').click()
        for _ in range(40):  # wait_for_timeout e non time.sleep: solo così Playwright consegna gli eventi
            if len(nav)>=2: break
            hp.wait_for_timeout(500)
        hp.wait_for_timeout(1000)
        ok(len(nav)>=2 and hp.locator('.versione__b').count()==1, f'"Svuota la cache e ricarica" ricarica la pagina e il gioco torna su ({len(nav)} caricamenti)')
        h=ctx.new_page(); h.set_viewport_size({'width':1400,'height':850})
        h.goto(B+'?host=VERSIO&net=local&k=amici&versione=1'); time.sleep(.6)
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.goto(B+'?r=VERSIO&net=local&slot=0&versione=1'); pg.fill('#pname','Betty'); pg.click('button[type=submit]'); time.sleep(.4)
        cur=json.loads(orig)['n']
        h.bring_to_front(); h.click('.prefs-apri'); h.wait_for_timeout(200)  # dalla 18 la versione sta nel pannello
        ok(h.locator('.versione span').first.inner_text()==f"Versione {cur} del {json.loads(orig)['data']}", 'la versione si legge sul tavolo: '+h.locator('.versione span').first.inner_text())
        ok(pg.locator('.versione').count()==1, 'e sul telefono')
        h.click('.prefs__x'); h.wait_for_timeout(200)
        h.click('.pick[data-game=perfido]'); time.sleep(.2); 
        pl2=ctx.new_page(); pl2.goto(B+'?r=VERSIO&net=local&slot=1&versione=1'); pl2.fill('#pname','Fede'); pl2.click('button[type=submit]'); time.sleep(.3)
        pl3=ctx.new_page(); pl3.goto(B+'?r=VERSIO&net=local&slot=2&versione=1'); pl3.fill('#pname','Luca'); pl3.click('button[type=submit]'); time.sleep(.3)
        h.bring_to_front(); h.locator('button:has-text("Inizia Perfido")').click(); time.sleep(.6)
        before=json.loads(h.evaluate("localStorage.getItem('sgx-host-VERSIO')"))['gs']['r']
        ok(h.locator('.aggiorna').count()==0, 'nessun avviso quando la versione è la stessa')
        v=json.loads(orig); v['n']=cur+1; vj.write_text(json.dumps(v))
        h.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); time.sleep(1.5)
        ok(h.locator('.aggiorna').count()==1, 'compare l\'avviso: '+(h.locator('.aggiorna').inner_text().replace('\n',' ') if h.locator('.aggiorna').count() else '-'))
        reqs=[]
        h.on('request', lambda r: reqs.append(r.url))
        h.locator('.aggiorna__b').click(); time.sleep(3)
        ok(len([u for u in reqs if '/js/' in u])>=30, f'i file vengono riscaricati ({len(reqs)} richieste)')
        ok(h.locator('.aggiorna').count()==0, 'dopo il ricarico l\'avviso non c\'è più finché la versione non cambia davvero' if True else '')
        after=json.loads(h.evaluate("localStorage.getItem('sgx-host-VERSIO')"))
        ok(after and after.get('gameId')=='perfido', 'la partita in corso è ancora lì dopo l\'aggiornamento')
        time.sleep(2)
        ok(h.locator('.aggiorna').count()==1, 'il sito ha ancora la versione dopo: l\'avviso torna (qui il codice non è cambiato davvero)')
        h.locator('.aggiorna__x').click(); time.sleep(.3)
        ok(h.locator('.aggiorna').count()==0, 'con la x si rimanda')
        br.close()
finally:
    vj.write_text(orig)
print('PROBLEMI',bad)
