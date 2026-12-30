# All'ingresso si sceglie la serata. In famiglia le opzioni 18+ spariscono da tutti i giochi e,
# se erano state scelte prima, non vengono usate. Tra amici si parte dalle carte spinte.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
ADULT={'perfido':['spinte'],'botta':['audaci','mix'],'chidinoi':['audace','cattiva','mix'],'obbligo':['audace','mix']}
TITLE={'perfido':'Perfido','botta':'Botta','chidinoi':'Chi di noi','obbligo':'Obbligo'}
with sync_playwright() as p:
    br=p.chromium.launch()
    for scelta in ['famiglia','amici']:
        code=('SERA'+scelta[:2]).upper()
        ctx=br.new_context(); h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append(str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici&scegli=1'); time.sleep(.5)
        ok(h.locator('.pubblico-card').count()==2, f'{scelta}: all\'ingresso si sceglie la serata')
        if scelta=='famiglia': h.screenshot(path='/tmp/dbg/serata_scelta.png')
        h.locator(f'.pubblico-card--{scelta}').click(); time.sleep(.4)
        ok(S(h,code)['pubblico']==scelta and h.locator('.pick').count()>5, f'{scelta}: scelta salvata, si va in sala')
        ok(('famiglia' if scelta=='famiglia' else 'amici') in h.inner_text('.prefs-apri').lower(), f'{scelta}: la sala dice che serata è')
        for i in range(3):
            pg=ctx.new_page(); pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',f'G{i}'); pg.click('button[type=submit]'); time.sleep(.2)
        h.bring_to_front()
        for gid,adult in ADULT.items():
            h.click(f'.pick[data-game={gid}]'); time.sleep(.3)
            opts=h.evaluate("[...document.querySelectorAll('#st-lvl option')].map(o=>o.value)")
            if scelta=='famiglia': ok(not any(a in opts for a in adult) and opts, f'famiglia, {gid}: niente opzioni 18+ ({opts})')
            else: ok(all(a in opts for a in adult), f'amici, {gid}: ci sono anche le 18+')
        if scelta=='famiglia':
            # anche se prima qualcuno aveva scelto le spinte, in famiglia la partita parte senza
            st=S(h,code); 
            h.evaluate(f"(()=>{{const k='sgx-host-{code}'; const s=JSON.parse(localStorage.getItem(k)); s.settings.perfido={{lvl:'spinte'}}; localStorage.setItem(k, JSON.stringify(s));}})()")
            h.reload(); time.sleep(.8)
            h.click('.pick[data-game=perfido]'); time.sleep(.3)
            h.locator('button:has-text("Inizia Perfido")').click(); time.sleep(.6)
            ok(S(h,code)['gs']['s']['lvl']=='pepate', 'famiglia: Perfido parte con le pepate anche se erano salvate le spinte')
            h.locator('button:has-text("Torna alla sala")').click(); time.sleep(.3); h.locator('button:has-text("Sicuro? Tocca ancora")').click(); time.sleep(.5)
            h.locator('.prefs-apri').click(); h.locator('.pubblico .btn').click(); time.sleep(.3)
            ok(h.locator('.pubblico-card').count()==2, 'con "Cambia" si torna a scegliere')
        ctx.close()
    print('ERR',errs[:3]); print('PROBLEMI',bad); br.close()
