# Scarabocchi: si disegna davvero col mouse sul telefono di chi disegna e si controlla
# che il disegno arrivi al tavolo e agli altri telefoni, che la parola non trapeli e che i punti tornino.
from playwright.sync_api import sync_playwright
import time, json, sys, os
B='http://localhost:8765/'
OUT=sys.argv[1] if len(sys.argv)>1 else '.'
errs=[]; bad=[]
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
INK="""(sel)=>{const c=document.querySelector(sel); if(!c) return -1; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=0;i<d.length;i+=16){ if(Math.abs(d[i]-255)+Math.abs(d[i+1]-248)+Math.abs(d[i+2]-234)>60) n++; } return n;}"""
def draw(pg, pts):
    c=pg.locator('.sk-canvas--pad'); b=c.bounding_box()
    pg.mouse.move(b['x']+b['width']*pts[0][0], b['y']+b['height']*pts[0][1]); pg.mouse.down()
    for x,y in pts[1:]: pg.mouse.move(b['x']+b['width']*x, b['y']+b['height']*y, steps=6)
    pg.mouse.up()
with sync_playwright() as p:
    br=p.chromium.launch()
    for scheme in ['light','dark']:
        code=('SCARA'+scheme[0]).upper()
        ctx=br.new_context(color_scheme=scheme)
        h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900})
        h.on('console', lambda m: m.type=='error' and errs.append('h '+m.text[:200]))
        h.on('pageerror', lambda e: errs.append('h '+str(e)[:200]))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i,n in enumerate(['Betty','Fede','Luca','Gabri']):
            pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844})
            pg.on('console', lambda m: m.type=='error' and errs.append('p '+m.text[:200])); pg.on('pageerror', lambda e: errs.append('p '+str(e)[:200]))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click('.pick[data-game=scarabocchi]'); time.sleep(.2)
        h.locator('button:has-text("Inizia Scarabocchi")').click(); time.sleep(.8)
        turn=0
        while turn<10:
            st=S(h,code); g=st['gs']
            if g['phase']=='fine': break
            ids={x['id']:i for i,x in enumerate(st['players'])}
            D=pl[ids[g['drawer']]]; others=[pl[i] for pid,i in ids.items() if pid!=g['drawer']]
            # scelta: solo chi disegna vede le tre parole
            ok(all(o.locator('.sk-choice').count()==0 for o in others), f'{scheme} t{turn}: le parole da scegliere le vede solo chi disegna')
            D.locator('.sk-choice').first.click(); time.sleep(.6)
            g=S(h,code)['gs']; word=g['word']
            ok(g['phase']=='disegno', f'{scheme} t{turn}: si disegna "{word}"')
            # la parola non deve comparire su nessun telefono di chi indovina (testo della pagina)
            ok(all(word.lower() not in o.inner_text('body').lower() for o in others), f'{scheme} t{turn}: la parola non si legge sui telefoni degli altri')
            draw(D, [(.2,.2),(.5,.7),(.8,.2)]); time.sleep(.2)
            D.locator('.sk-swatch').nth(1).click(); D.locator('.sk-size').nth(2).click()
            draw(D, [(.1,.9),(.9,.9)]); time.sleep(.2)
            draw(D, [(.5,.5)]); time.sleep(1.8)
            g=S(h,code)['gs']
            ok(len(g['ink'])>=3, f'{scheme} t{turn}: il tavolo ha ricevuto {len(g["ink"])} pezzi di tratto')
            nb=h.evaluate(INK,'.sk-canvas--board'); ng=others[0].evaluate(INK,'.sk-live'); nd=D.evaluate(INK,'.sk-canvas--pad')
            ok(nb>200 and ng>200, f'{scheme} t{turn}: il disegno si vede sul tavolo ({nb}) e sui telefoni ({ng}), chi disegna {nd}')
            if turn==0:
                D.screenshot(path=f'{OUT}/sk_{scheme}_disegna.png'); others[0].screenshot(path=f'{OUT}/sk_{scheme}_indovina.png'); h.screenshot(path=f'{OUT}/sk_{scheme}_tavolo.png')
                # annulla toglie l'ultimo tratto ovunque
                D.get_by_role('button', name='Annulla').click(); time.sleep(.5)
                nb2=h.evaluate(INK,'.sk-canvas--board'); ng2=others[1].evaluate(INK,'.sk-live')
                ok(nb2<nb and ng2<ng+5, f'{scheme}: Annulla toglie il puntino ({nb} -> {nb2})')
                # chi ricarica la pagina ritrova il disegno
                others[1].reload(); time.sleep(1.2)
                ok(others[1].evaluate(INK,'.sk-live')>200, f'{scheme}: dopo aver ricaricato il telefono il disegno ricompare')
                D.reload(); time.sleep(1.2)
                ok(D.evaluate(INK,'.sk-canvas--pad')>200, f'{scheme}: chi disegna ricarica e ritrova il suo foglio')
                draw(D, [(.3,.3),(.35,.6)]); time.sleep(.5)
                # mentre uno scrive, gli errori degli altri non gli cancellano quello che sta scrivendo
                o3=others[2]; o3.click('.sk-input'); o3.keyboard.type('sto scriv')
                others[0].fill('.sk-input','<img src=x onerror=alert(1)>'); others[0].press('.sk-input','Enter'); time.sleep(.8)
                ok(o3.input_value('.sk-input')=='sto scriv' and o3.evaluate("document.activeElement && document.activeElement.classList.contains('sk-input')"), f'{scheme}: chi sta scrivendo non perde testo né tastiera')
                ok(h.locator('img[src=x]').count()==0 and all(x.locator('img[src=x]').count()==0 for x in pl), f'{scheme}: le risposte non iniettano HTML')
                ok('onerror' in h.inner_text('.sk-feed'), f'{scheme}: la risposta sbagliata compare nel tavolo come testo')
                o3.fill('.sk-input','')
                # quasi: una parola vicina ma non giusta resta privata
                if len(word.replace(' ',''))>5:
                    near=word[:-2]
                    others[1].evaluate("document.querySelector('.sk-input').__tag=1")
                    others[1].fill('.sk-input',near); others[1].press('.sk-input','Enter'); time.sleep(.8)
                    ok(near not in h.inner_text('.sk-feed'), f'{scheme}: "{near}" (quasi) non finisce sul tavolo')
                    ok(others[1].locator('.sk-close').count()==1 and others[1].evaluate("document.querySelector('.sk-input').__tag===1 && document.activeElement===document.querySelector('.sk-input')"), f'{scheme}: "ci sei quasi" compare senza ridisegnare il campo (la tastiera resta aperta)')
                    time.sleep(.7)
            # tutti indovinano: il primo con un errore di battitura se la parola è lunga
            for k,o in enumerate(others):
                txt=word if k or len(word)<5 else word[:-1]+('x' if word[-1]!='x' else 'y')
                if k==0 and len(word)>=5: txt=word.upper()
                o.fill('.sk-input',txt); o.press('.sk-input','Enter'); time.sleep(.7)
            g=S(h,code)['gs']
            ok(g['phase']=='svela' and len(g['guessed'])==len(others), f'{scheme} t{turn}: tutti indovinano, si svela ({len(g["guessed"])})')
            if turn==0: h.screenshot(path=f'{OUT}/sk_{scheme}_svela.png'); D.screenshot(path=f'{OUT}/sk_{scheme}_svela_tel.png')
            h.locator('.actions .btn--primary').click(); time.sleep(.7)
            turn+=1
        g=S(h,code)['gs']
        ok(g['phase']=='fine' and turn==4, f'{scheme}: partita finita dopo {turn} turni, punti {sorted(g["score"].values())}')
        h.screenshot(path=f'{OUT}/sk_{scheme}_fine.png')
        ok(sum(g['score'].values())>0 and 'podio' in g, f'{scheme}: podio pronto per la serata')
        ctx.close()
    print('ERR',errs[:8]); print('PROBLEMI',bad); br.close()
