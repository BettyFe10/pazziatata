# Nomi, cose, città: quando uno finisce e dice Stop, sugli altri telefoni compare una fascia fissa in alto
# con il suo nome e i secondi che restano, anche se stavano scrivendo in fondo alla pagina.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
bad=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
with sync_playwright() as p:
    br=p.chromium.launch(); ctx=br.new_context()
    h=ctx.new_page(); h.set_viewport_size({'width':1400,'height':850}); h.goto(B+'?host=NCCSTP&net=local&k=amici'); time.sleep(.5)
    pl=[]
    for i,n in enumerate(['Betty','Fede','Luca']):
        pg=ctx.new_page(); pg.set_viewport_size({'width':375,'height':667}); pg.goto(B+f'?r=NCCSTP&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
    h.bring_to_front(); h.click('.pick[data-game=ncc]'); time.sleep(.2); h.locator('button:has-text("Inizia Nomi")').first.click(); time.sleep(.8)
    L=json.loads(h.evaluate("localStorage.getItem('sgx-host-NCCSTP')"))['gs']['letter']
    other=pl[1]
    other.locator('.ncc-field').last.click(); other.keyboard.type(L+'abc'); other.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); time.sleep(.3)
    a=pl[0]
    for f in a.locator('.ncc-field').all(): f.fill(L+'ozzo'); time.sleep(.05)
    time.sleep(.8)
    a.locator('.ncc-stopbtn').click(); time.sleep(.8)
    r=other.evaluate("(()=>{const e=document.querySelector('.ncc-stop'); if(!e) return null; const b=e.getBoundingClientRect(); return [b.top,b.bottom,innerHeight,e.innerText]})()")
    ok(r and r[0]>=0 and r[1]<=r[2], f'chi sta scrivendo in fondo vede la fascia dello Stop: {r}')
    ok(r and 'Betty' in r[3], 'con il nome di chi ha finito')
    ok(other.evaluate("document.activeElement && document.activeElement.classList.contains('ncc-field')"), 'e la tastiera non si chiude')
    other.screenshot(path='/tmp/dbg/ncc_stop.png')
    print('PROBLEMI',bad); br.close()
