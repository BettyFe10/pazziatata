# Sulla TV niente da scorrere: per ogni gioco, appena iniziato e dopo qualche mossa, la pagina
# deve stare nello schermo (1920x1080, 1280x720). Sul telefono, se c'è da scendere, compare "Scorri giù".
from playwright.sync_api import sync_playwright
import time, json, random, sys
B='http://localhost:8765/'
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp'
bad=[]; errs=[]
def ok(c,m):
    print(('OK   ' if c else 'NO   ')+m)
    if not c: bad.append(m)
GAMES=[('mercante','Mercante',6),('perfido','Perfido',6),('dueverita','Due verità',6),('ncc','Nomi, cose',6),('scarabocchi','Scarabocchi',6),('botta','Botta',6),('vietato','Vietato',6),('tombola','Tombola',6),('impostore','Impostore',6),('spicchi','La laurea',6),('lupi','Lupi',8),('chidinoi','Chi di noi',6),('escape','Fuga',4),('briscola','Briscola',4),('settemezzo','Sette e mezzo',6),('conquista','Conquista',6)]
with sync_playwright() as p:
    br=p.chromium.launch()
    for W,H in [(1920,1080),(1280,720)]:
        for gid,title,n in GAMES:
            code=('T'+gid[:4]+str(W)[0]).upper().ljust(6,'X')[:6]
            code=''.join(c if c.isalpha() else 'Q' for c in code)
            ctx=br.new_context(); h=ctx.new_page(); h.set_viewport_size({'width':W,'height':H}); h.on('pageerror',lambda e: errs.append(str(e)[:150]))
            h.goto(B+f'?host={code}&net=local&k=amici'); time.sleep(.5)
            pl=[]
            for i in range(n):
                pg=ctx.new_page(); pg.set_viewport_size({'width':390,'height':844}); pg.goto(B+f'?r={code}&net=local&slot={i}'); pg.fill('#pname',f'Giocatore{i}'); pg.click('button[type=submit]'); time.sleep(.15); pl.append(pg)
            h.bring_to_front(); time.sleep(.3)
            over=h.evaluate("document.documentElement.scrollHeight - innerHeight")
            ok(over<=2, f'{W}x{H} sala con {n} giocatori: niente da scorrere ({over}px, zoom {h.evaluate("document.querySelector(\'.board__main\').dataset.scala || 1")})')
            h.click(f'.pick[data-game={gid}]'); time.sleep(.2); h.locator(f'button:has-text("Inizia {title}")').first.click(); time.sleep(.8)
            # qualche mossa a caso dai telefoni
            for step in range(25):
                pg=random.choice(pl)
                b=pg.locator('#app button:not([disabled])')
                if b.count():
                    try: b.nth(random.randint(0,b.count()-1)).click(timeout=500)
                    except Exception: pass
                if step%5==4:
                    hb=h.locator('.board__main .actions button:not([disabled])')
                    if hb.count():
                        try: hb.first.click(timeout=500)
                        except Exception: pass
                time.sleep(.08)
            time.sleep(.5)
            over=h.evaluate("document.documentElement.scrollHeight - innerHeight")
            z=h.evaluate("document.querySelector('.board__main').dataset.scala || 1")
            ok(over<=2, f'{W}x{H} {gid}: niente da scorrere sulla TV ({over}px, zoom {z})')
            h.screenshot(path=f'{OUT}/fit_{W}_{gid}.png')
            # telefono: se la pagina è più alta dello schermo, compare l'avviso
            for pg in pl[:3]:
                tall=pg.evaluate("document.documentElement.scrollHeight - innerHeight - scrollY > 80")
                on=pg.evaluate("!!document.querySelector('.scorri.is-on')")
                pad=pg.evaluate("!!document.querySelector('.sk-canvas--pad')")
                if not pad: 
                    if tall!=on: ok(False, f'{gid}: telefono, avviso scorri {on} con pagina lunga {tall}')
            ctx.close()
    print('ERR',errs[:5]); print('PROBLEMI',bad); br.close()
