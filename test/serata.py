# Serata a punti e "Scegliete voi".
from playwright.sync_api import sync_playwright
import time, json, random
B='http://localhost:8765/'; CODE='SERATA'
errs=[]; bad=[]
def S(h): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{CODE}')"))
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context(color_scheme='dark')
    h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append('h '+str(e)))
    h.goto(B+f'?host={CODE}&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca']):
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append('p '+str(e)))
        pg.goto(B+f'?r={CODE}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
    h.bring_to_front()
    before=S(h)['selected']
    h.locator('button:has-text("Scegliete voi")').click(); time.sleep(2.6)
    after=S(h)['selected']
    ok(after!=before, f'Scegliete voi ha pescato un gioco ({before} -> {after})')
    for gid,title in [('asso','Asso che fugge'),('settemezzo','Sette e mezzo')]:
        h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {title}")').click(); time.sleep(.7)
        for step in range(300):
            g=S(h)['gs']
            if g['phase']=='fine': break
            for pg in pl:
                try:
                    bs=[b for b in pg.locator('.phone-stage button:not([disabled])').all() if b.is_visible() and 'Esci' not in b.inner_text(timeout=300)]
                    if bs: random.choice(bs).click(timeout=800)
                except Exception: pass
            hb=h.locator('.stage .actions button:not([disabled])')
            try:
                if hb.count() and step%3==0: hb.first.click(timeout=800)
            except Exception: pass
            time.sleep(.1)
        g=S(h)['gs']; print('  ', gid, 'fase', g['phase'], 'serata', S(h).get('serata'))
        time.sleep(.5)
        h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='Torna alla sala')b.click()})"); time.sleep(.4)
        h.evaluate("document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim().startsWith('Sicuro'))b.click()})"); time.sleep(.6)
    s=S(h).get('serata') or {}
    ok(sum(s.values())>=6, f'punti della serata assegnati dopo due partite: {s}')
    ok('In testa' in h.inner_text('.prefs-apri'), 'la sala dice chi è in testa'); h.locator('.prefs-apri').click(); time.sleep(.2)
    ok(h.locator('.prefs .serata').count()==1, 'le impostazioni mostrano La serata')
    ok(pl[0].locator('.serata').count()==1, 'anche il telefono mostra La serata')
    h.screenshot(path='serata_tv.png'); pl[0].screenshot(path='serata_phone.png', full_page=True)
    print('ERR',errs[:4]); print('PROBLEMI',bad); br.close()
