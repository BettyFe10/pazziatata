# Scarabocchi, casi scomodi: chi disegna se ne va, chi indovina viene tolto, il tavolo si ricarica
# a metà disegno, uno entra a partita iniziata, uno manda risposte a raffica, TV in modalità leggera.
from playwright.sync_api import sync_playwright
import time, json
B='http://localhost:8765/'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
INK="""(sel)=>{const c=document.querySelector(sel); if(!c) return -1; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=0;i<d.length;i+=16){ if(Math.abs(d[i]-255)+Math.abs(d[i+1]-248)+Math.abs(d[i+2]-234)>60) n++; } return n;}"""
def draw(pg, pts):
    b=pg.locator('.sk-canvas--pad').bounding_box()
    pg.mouse.move(b['x']+b['width']*pts[0][0], b['y']+b['height']*pts[0][1]); pg.mouse.down()
    for x,y in pts[1:]: pg.mouse.move(b['x']+b['width']*x, b['y']+b['height']*y, steps=6)
    pg.mouse.up()
def player(ctx,code,i,n):
    pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.on('pageerror',lambda e: errs.append('p '+str(e)[:160]))
    pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',n); pg.click('button[type=submit]'); time.sleep(.3); return pg
def setup(br, code, names, q=''):
    ctx=br.new_context(); h=ctx.new_page(); h.set_viewport_size({'width':1600,'height':900}); h.on('pageerror',lambda e: errs.append('h '+str(e)[:160]))
    h.goto(B+f'?host={code}&net=local&k=amici{q}'); time.sleep(.6)
    pl=[player(ctx,code,i,n) for i,n in enumerate(names)]
    h.bring_to_front(); h.click('.pick[data-game=scarabocchi]'); time.sleep(.2); h.locator('button:has-text("Inizia Scarabocchi")').click(); time.sleep(.8)
    return ctx,h,pl
def roles(h,code,pl):
    st=S(h,code); g=st['gs']; ids={x['id']:i for i,x in enumerate(st['players'])}
    return g, pl[ids[g['drawer']]], [pl[i] for pid,i in ids.items() if pid!=g['drawer']], ids
with sync_playwright() as p:
    br=p.chromium.launch()
    # 1) chi disegna chiude il telefono durante la scelta
    ctx,h,pl=setup(br,'SKVIAA',['Betty','Fede','Luca'])
    g,D,G,ids=roles(h,'SKVIAA',pl)
    gone=g['drawer']; D.close(); time.sleep(1)
    b=h.locator('.bar__stuck')
    ok(b.count()==1, 'il tavolo offre di saltare chi disegna ed è uscito: '+(b.inner_text() if b.count() else '-'))
    if b.count(): b.click(); time.sleep(.5)
    ok(S(h,'SKVIAA')['gs']['phase']=='svela', 'saltato, si va alla parola svelata')
    # durante la partita non c'è la x: chi è uscito resta nel giro ma si salta e non si aspetta
    for k in range(4):
        g=S(h,'SKVIAA')['gs']
        if g['phase']=='fine': break
        if g['phase']=='svela': h.locator('.sk-side .btn--primary').click(); time.sleep(.6); continue
        ok(g['drawer']!=gone, f'turno {g["t"]+1}: chi è stato tolto non torna a disegnare')
        g,D,G,ids=roles(h,'SKVIAA',[x if not x.is_closed() else None for x in pl])
        D.locator('.sk-choice').first.click(); time.sleep(.5)
        g=S(h,'SKVIAA')['gs']
        for o in G:
            if o: o.fill('.sk-input', g['word']); o.press('.sk-input','Enter'); time.sleep(.7)
        ok(S(h,'SKVIAA')['gs']['phase']=='svela', 'chi resta indovina e il turno finisce senza aspettare chi è uscito')
    ok(S(h,'SKVIAA')['gs']['phase'] in ('fine','svela'), 'la partita arriva in fondo')
    ctx.close()
    # 2) il tavolo si ricarica a metà disegno, e uno entra a partita iniziata
    ctx,h,pl=setup(br,'SKRICA',['Betty','Fede','Luca'], '&leggero=1')
    g,D,G,ids=roles(h,'SKRICA',pl)
    D.locator('.sk-choice').first.click(); time.sleep(.5)
    draw(D,[(.1,.1),(.9,.9)]); draw(D,[(.1,.9),(.9,.1)]); time.sleep(1.8)
    n0=h.evaluate(INK,'.sk-canvas--board')
    h.reload(); time.sleep(2.5)
    n1=h.evaluate(INK,'.sk-canvas--board')
    ok(n1>200 and abs(n1-n0)<20, f'dopo il ricarico la TV ridisegna il foglio ({n0} -> {n1})')
    draw(D,[(.5,.05),(.5,.95)]); time.sleep(.8)
    n2=h.evaluate(INK,'.sk-canvas--board'); ng=G[0].evaluate(INK,'.sk-live')
    ok(n2>n1+50 and abs(ng-n2)<20, f'si continua a disegnare e arriva a tutti (TV {n2}, telefono {ng})')
    # la TV in modalità leggera ridisegna solo i pezzi nuovi: il risultato deve essere uguale a un ridisegno completo
    full=h.evaluate("""()=>{const c=document.querySelector('.sk-canvas--board'); const a=c.getContext('2d').getImageData(0,0,1000,750).data; c.__ink=null; document.dispatchEvent(new CustomEvent('pazz-ink')); const b=c.getContext('2d').getImageData(0,0,1000,750).data; let d=0; for(let i=0;i<a.length;i+=4){ if(Math.abs(a[i]-b[i])>40) d++; } return d;}""")
    ok(full<200, f'disegno a pezzi uguale al ridisegno completo (pixel diversi: {full})')
    late=player(ctx,'SKRICA',5,'Gabri'); time.sleep(1)
    ok('Gabri' in late.inner_text('body'), 'chi entra a partita iniziata vede una pagina sensata: '+late.inner_text('body')[:80].replace('\n',' / '))
    # 3) risposte a raffica: il tavolo ne accetta una ogni tanto
    G[0].evaluate("""()=>{const f=document.querySelector('.sk-form'); const i=f.querySelector('input'); for(let k=0;k<40;k++){ i.value='raffica'+k; f.requestSubmit(); }}"""); time.sleep(.8)
    feed=S(h,'SKRICA')['gs']['feed']
    ok(len([x for x in feed if 'raffica' in (x.get('text') or '')])<=2, f'40 risposte di fila: il tavolo ne prende {len(feed)}')
    ctx.close()
    print('ERR',errs[:6]); print('PROBLEMI',bad); br.close()
