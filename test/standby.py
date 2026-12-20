# Stand-by e app in secondo piano: nessuno deve perdere la partita.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
errs=[]; bad=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
def ok(cond, msg):
    print(('OK   ' if cond else 'NO   ')+msg)
    if not cond: bad.append(msg)
with sync_playwright() as p:
    br=p.chromium.launch()
    for gid,title,n in [('mercante','Mercante',4),('scarabocchi','Scarabocchi',3),('perfido','Perfido',3),('botta','Botta',3),('spicchi','La laurea',2),('obbligo','Obbligo',3)]:
        code=('STBY'+gid[:2]).upper()
        ctx=br.new_context()
        h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append(str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.6)
        pl=[]
        for i,nm in enumerate(['Betty','Fede','Luca'][:n]):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append(str(e)))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',nm); pg.click('button[type=submit]'); time.sleep(.3); pl.append(pg)
        h.bring_to_front(); h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {title}")').click(); time.sleep(.8)
        f=pl[1]
        before=f.locator('#app').inner_text()
        f.evaluate('window.__mockStandby()'); time.sleep(1.2)
        fid=[x for x in S(h,code)['players'] if x['name']=='Fede'][0]
        ok(fid['connected']==False, f'{gid}: il tavolo vede Fede in stand-by')
        # intanto il gioco va avanti: il tavolo cambia stato
        if gid=='obbligo':
            g=S(h,code)['gs']
            tp=[x for x in pl if x.evaluate(f"1")][0]
        f.evaluate('window.__mockRitorno()'); time.sleep(1.5)
        fid=[x for x in S(h,code)['players'] if x['name']=='Fede'][0]
        ok(fid['connected']==True, f'{gid}: Fede torna collegata da sola')
        g=S(h,code)['gs']
        ok(fid['id'] in json.dumps(g), f'{gid}: Fede è ancora nella partita')
        after=f.locator('#app').inner_text()
        ok('prossimo giro' not in after.lower(), f'{gid}: Fede non vede "Entri al prossimo giro"')
        # partita nuova mentre Fede è in stand-by: deve esserci anche lei
        f.evaluate('window.__mockStandby()'); time.sleep(1)
        h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='Torna alla sala')b.click()})"); time.sleep(.3)
        h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim().startsWith('Sicuro'))b.click()})"); time.sleep(.5)
        h.click(f'.pick[data-game={gid}]'); time.sleep(.2)
        b=h.locator(f'button:has-text("Inizia {title}")')
        if b.count(): b.click(); time.sleep(.8)
        g=S(h,code)['gs']
        ok(g is not None and fid['id'] in json.dumps(g.get('ids') or g.get('order') or g.get('seat') or g), f'{gid}: nuova partita partita con Fede dentro anche se in stand-by')
        f.evaluate('window.__mockRitorno()'); time.sleep(1.5)
        after=f.locator('#app').inner_text()
        ok('prossimo giro' not in after.lower() and 'Ci sei' not in after, f'{gid}: al ritorno Fede è dentro la partita nuova')
        ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
