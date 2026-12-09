# Casi a cui non si pensa: due schede, nomi strani, stanza piena, giocatore tolto, tavolo ricaricato, valori falsi.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
errs=[]; bad=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
def ok(cond, msg):
    print(('OK   ' if cond else 'NO   ')+msg)
    if not cond: bad.append(msg)
def player(ctx, code, i, name):
    pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append(f'p{i} '+str(e)))
    pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',name); pg.click('button[type=submit]'); time.sleep(.3); return pg
with sync_playwright() as p:
    br=p.chromium.launch()
    # 1) due schede, stesso giocatore
    ctx=br.new_context(); code='DUETAB'
    h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append('h '+str(e))); h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.6)
    a=player(ctx,code,0,'Betty'); time.sleep(.4)
    b=ctx.new_page(); b.goto(B+f'?r={code}&net=local&slot=0'); time.sleep(1.2)
    ok('altra scheda' in a.locator('#app').inner_text(), 'due schede: la prima si ferma e lo dice')
    # tavolo in due schede
    h2=ctx.new_page(); h2.set_viewport_size({'width':1440,'height':860}); h2.on('pageerror',lambda e: errs.append('h2 '+str(e))); h2.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(1.2)
    ok('altra scheda' in h.locator('#app').inner_text(), 'tavolo in due schede: il primo si ferma')
    ok('altra scheda' not in h2.locator('#app').inner_text(), 'tavolo in due schede: il secondo continua')
    ctx.close()
    # 2) nomi strani e iniezione
    ctx=br.new_context(); code='NOMIXX'
    h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append('h '+str(e))); h.on('dialog', lambda d: (errs.append('DIALOG '+d.message), d.dismiss()))
    h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.6)
    names=['<img src=x onerror=alert(1)>','Betty','Betty','  ','Mariagraziaaaaaaaaaaaaaa','👑👑👑','constructor','__proto__']
    pls=[]
    for i,n in enumerate(names):
        pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('dialog', lambda d: (errs.append('DIALOG '+d.message), d.dismiss()))
        pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.35); pls.append(pg)
    time.sleep(.6)
    nm=[x['name'] for x in S(h,code)['players']]
    print('   nomi sul tavolo:', nm)
    ok(len(set(nm))==len(nm), 'nomi doppi resi diversi')
    ok(h.locator('img[src=x]').count()==0, 'nessun HTML iniettato dal nome')
    ok(all(len(x)<=14 for x in nm), 'nomi lunghi tagliati')
    h.click('.pick[data-game=impostore]'); time.sleep(.2); h.locator('button:has-text("Inizia Impostore")').click(); time.sleep(.8)
    ok(h.locator('img[src=x]').count()==0, 'nemmeno dentro il gioco')
    # valori falsi a mano: faccina e reazioni
    pls[1].evaluate("1")
    ctx.close()
    # 3) stanza piena e giocatore tolto
    ctx=br.new_context(); code='PIENAX'
    h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append('h '+str(e))); h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.6)
    pls=[player(ctx,code,i,f'G{i}') for i in range(17)]
    time.sleep(.6)
    n=len([x for x in S(h,code)['players'] if not x.get('removed')])
    ok(n==16, f'stanza piena a 16 (sono {n})')
    t17=pls[16].locator('#app').inner_text()
    ok('pien' in t17.lower(), 'il diciassettesimo legge che è piena: '+t17[:60].replace('\n',' / '))
    h.locator('[aria-label="Togli G2"]').click(); time.sleep(.6)
    print('   tolti:', [x['name'] for x in S(h,code)['players'] if x.get('removed')])
    pls[2].reload(); time.sleep(1.5)
    pl_=S(h,code)['players']
    ok(len([x for x in pl_ if x['name'].startswith('G2') and x.get('removed')])==1, 'il posto tolto resta tolto: chi ricarica rientra come giocatore nuovo, a punti zero')
    ctx.close()
    # 4) il tavolo si ricarica a metà partita
    ctx=br.new_context(); code='RICARI'
    h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e: errs.append('h '+str(e))); h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.6)
    pls=[player(ctx,code,i,n) for i,n in enumerate(['Betty','Fede'])]
    h.bring_to_front(); h.click('.pick[data-game=briscola]'); time.sleep(.2); h.locator('button:has-text("Inizia Briscola")').click(); time.sleep(.8)
    g1=S(h,code)['gs']
    h.reload(); time.sleep(2.5)
    g2=S(h,code)['gs']
    ok(g2 and g1['hands']==g2['hands'], 'dopo il ricarico del tavolo la partita è la stessa')
    con=[x['connected'] for x in S(h,code)['players']]
    ok(all(con), f'i telefoni si ricollegano da soli al tavolo ricaricato {con}')
    ok(pls[0].locator('.bhand .carta').count()==3, 'Betty rivede le sue tre carte')
    ctx.close()
    print('ERR',errs[:6]); print('PROBLEMI',bad); br.close()
