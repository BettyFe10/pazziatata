# Telefoni piccoli (320 px) e in orizzontale: niente deve uscire dallo schermo, in nessun gioco.
from playwright.sync_api import sync_playwright
import time, json, random, sys
B='http://localhost:8765/'
G={'mercante':("Mercante",4),'scarabocchi':("Scarabocchi",3),'botta':("Botta e risposta",3),'perfido':("Perfido",3),'spicchi':("La laurea",2),'asso':("Asso che fugge",3),'briscola':("Briscola",2),'bugiardi':("Bugiardi",3),'chidinoi':("Chi di noi",3),'cinque':("Cinque",2),'codice':("Codice segreto",2),'dadi':("Dadi bugiardi",3),'doppia':("Doppia Domanda",3),'dueverita':("Due verità e una bugia",3),'escape':("Fuga",2),'impostore':("Impostore",3),'lupi':("Lupi",5),'mimo':("Mimo",4),'navale':("Battaglia navale",2),'ncc':("Nomi, cose, città",2),'obbligo':("Obbligo o verità",3),'onda':("Onda",4),'patata':("Patata bollente",3),'settemezzo':("Sette e mezzo",3),'sincronia':("Sincronia",2),'storie':("Storie al buio",2),'telepatia':("Telepatia",2),'tombola':("Tombola",3),'vietato':("Vietato",4)}
only=sys.argv[1:] or list(G)
SKIP=('Esci','Torna alla sala','Nuova partita','Cambia','Rivincita','Classifica')
errs=[]; over={}
def S(h,c): return json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{c}')"))
CHECK="""() => { const d=document.documentElement; const out=[]; if (d.scrollWidth > d.clientWidth + 1) { for (const el of document.querySelectorAll('#app *')) { const r=el.getBoundingClientRect(); if (r.right > d.clientWidth + 1 && r.width>0) { out.push((el.className||el.tagName).toString().slice(0,40)); if (out.length>3) break; } } return out.length?out:['?']; } return null; }"""
with sync_playwright() as p:
    br=p.chromium.launch()
    for gi,gid in enumerate(only):
        title,n=G[gid]
        code=('OV'+''.join(c for c in gid.upper() if c.isalpha())+'XXXX')[:6]
        ctx=br.new_context()
        h=ctx.new_page(); h.set_viewport_size({'width':1440,'height':860}); h.on('pageerror',lambda e,g=gid: errs.append(g+' h '+str(e)))
        h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
        pl=[]
        for i in range(n):
            pg=ctx.new_page(); pg.set_viewport_size({'width':320,'height':568} if i%2==0 else {'width':640,'height':360}); pg.on('pageerror',lambda e,g=gid: errs.append(g+' p '+str(e)))
            pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',['Mariagraziaaa','Fede','Luca','Gabri','Dome'][i]); pg.click('button[type=submit]'); time.sleep(.25); pl.append(pg)
        h.bring_to_front(); h.click(f'.pick[data-game={gid}]'); time.sleep(.2)
        h.locator(f'button:has-text("Inizia {title}")').click(); time.sleep(.7)
        seen=set()
        for step in range(45):
            g=S(h,code).get('gs')
            if not g: break
            ph=str(g.get('phase'))
            for i,pg in enumerate(pl):
                r=pg.evaluate(CHECK)
                if r: over.setdefault(gid,set()).add(f"{ph}@{'320' if i%2==0 else 'oriz'}:{','.join(r)}")
                if (ph,i%2) not in seen and r: pg.screenshot(path=f'/home/claude/test/ov_{gid}_{ph}_{i%2}.png'); seen.add((ph,i%2))
            if ph=='fine': break
            for pg in random.sample(pl,len(pl)):
                bs=[b for b in pg.locator('.phone-stage button:not([disabled]), .bhand.is-mine .bhand__c').all() if b.is_visible() and not any(s in (b.inner_text() or '') for s in SKIP) and 'btn--hold' not in (b.get_attribute('class') or '')]
                ins=pg.locator('.phone-stage input[type=text]:visible, .phone-stage input:not([type]):visible')
                try:
                    if ins.count(): ins.first.fill(random.choice(['Mela','Roma','Cane','caldo']))
                    if bs: random.choice(bs).click(timeout=1200)
                except Exception: pass
                time.sleep(.08)
            if step%4==0:
                hb=[b for b in h.locator('.stage .actions button:not([disabled])').all() if b.is_visible() and not any(s in b.inner_text() for s in SKIP)]
                if hb: random.choice(hb).click(); time.sleep(.2)
            time.sleep(.12)
        print(gid, 'fuori schermo:', sorted(over.get(gid,[]))[:4])
        ctx.close()
    print('ERR',errs[:6]); br.close()
