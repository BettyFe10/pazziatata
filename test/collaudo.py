# Collaudo gioco per gioco, "a prova di boomer".
# Per ogni gioco e per ogni telefono (iPhone SE, iPhone 13, Pixel 5 con Chrome per Android) si gioca a caso
# toccando i tasti come farebbe chi non ha letto le regole, si scrive di tutto nei campi, si chiude e riapre
# un telefono a metà partita (la linea che va via), si manda un telefono in stand-by e lo si fa tornare.
# A ogni passo si controlla: errori nella pagina, pagina più larga dello schermo, tasti troppo piccoli
# per un dito, scritte troppo piccole, TV che non sta in uno schermo, schermate senza un'indicazione.
#   python3 test/collaudo.py [cartella] [giochi separati da virgola] [passi]
from playwright.sync_api import sync_playwright
import time, json, random, sys, os
B = 'http://localhost:8765/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/collaudo'
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else None
STEPS = int(sys.argv[3]) if len(sys.argv) > 3 else 45
os.makedirs(OUT, exist_ok=True)
GIOCHI = json.load(open('/tmp/giochi.json'))
DEVICES = ['iPhone SE', 'iPhone 13', 'Pixel 5']
TESTI = ['casa', 'Pizza margherita', '', '   ', '<img src=x onerror=alert(1)>', '🍕🍕🍕', 'a' * 200, "l'amico", 'Ciao Mamma', '12', 'Rana', 'Napoli']
CHECK_PHONE = r"""(() => {
  const vw = innerWidth, out = {};
  out.wide = document.documentElement.scrollWidth - vw;
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  out.small = [...document.querySelectorAll('#app button, #app [role=radio], #app a[href], #app select, #app input:not([type=hidden])')].filter(vis)
    .filter((e) => { const r = e.getBoundingClientRect(); return r.height < 36 || r.width < 36; })
    .map((e) => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 6);
  out.tiny = [...document.querySelectorAll('#app p, #app span, #app li, #app label, #app button, #app strong, #app small, #app h1, #app h2')].filter(vis)
    .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2))
    .filter((e) => !e.closest('.sr-only'))
    .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12.5).map((e) => (e.className || e.tagName) + ':' + getComputedStyle(e).fontSize).slice(0, 6);
  const t = (document.querySelector('#app') || document.body).innerText.trim();
  out.empty = t.length < 8;
  out.guide = [...document.querySelectorAll('#app h1, #app h2, #app h3, #app .kicker, #app .lead, #app .hint, #app .display, #app [role=status], #app .wait, #app .phone-title, #app .holdcard, #app [class*=__kicker], #app label')].some(vis);
  if (!out.guide) out.what = (document.querySelector('#app .pbody') || document.querySelector('#app')).innerHTML.replace(/<svg[\s\S]*?<\/svg>/g, '').slice(0, 300);
  out.join = !!document.querySelector('#pname');
  return out;
})()"""
report = {}
errs_all = []
with sync_playwright() as p:
    br = p.chromium.launch()
    for g in GIOCHI:
        if ONLY and g['id'] not in ONLY: continue
        for dev in DEVICES:
            key = f"{g['id']} / {dev}"
            probs = []
            errs = []
            n = max(g['min'], 3) if g['id'] not in ('lupi', 'mercante', 'vietato', 'onda', 'mimo') else max(g['min'], 5 if g['id'] == 'lupi' else 4)
            if g['id'] in ('navale', 'briscola', 'asso', 'codice'): n = max(g['min'], 2 if g['id'] != 'asso' else 3)
            code = (''.join(c for c in g['id'].upper() if c.isalpha()) + 'QWERTY')[:4] + 'XYZ'[DEVICES.index(dev)] + 'K'
            ctx = br.new_context(**p.devices[dev])
            h = ctx.new_page(); h.set_viewport_size({'width': 1280, 'height': 720})
            h.on('pageerror', lambda e: errs.append('tavolo: ' + str(e)[:160]))
            h.on('console', lambda m: m.type == 'error' and errs.append('tavolo: ' + m.text[:160]))
            h.on('dialog', lambda d: d.dismiss())
            h.goto(B + f'?host={code}&net=local&k=amici'); time.sleep(.5)
            pl = []
            def apri(i, nome):
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: errs.append(f'telefono {i}: ' + str(e)[:160]))
                pg.on('console', lambda m: m.type == 'error' and errs.append(f'telefono {i}: ' + m.text[:160]))
                pg.on('dialog', lambda d: d.dismiss())
                pg.goto(B + f'?r={code}&net=local&slot={i}'); time.sleep(.2)
                if pg.locator('#pname').count():
                    pg.fill('#pname', nome); pg.locator('button[type=submit]').first.click(); time.sleep(.25)
                return pg
            nomi = ['Antonietta', 'Domenico', 'Gabriella', 'Luca', 'Betty', 'Federica', 'Zio Gennaro']
            for i in range(n): pl.append(apri(i, nomi[i]))
            h.bring_to_front()
            try:
                h.click(f".pick[data-game={g['id']}]"); time.sleep(.3)
                h.locator(f'button:has-text("Inizia {g["name"]}")').first.click(timeout=4000); time.sleep(.8)
            except Exception as e:
                probs.append('non parte: ' + str(e)[:80]); report[key] = {'problemi': probs, 'errori': errs}; ctx.close(); continue
            seen_small, seen_tiny = set(), set()
            for step in range(STEPS):
                i = random.randrange(len(pl)); pg = pl[i]
                try:
                    if step == STEPS // 2:
                        # la linea va via: il telefono si chiude e si riapre
                        pg.close(); time.sleep(1.2); pl[i] = apri(i, nomi[i]); pg = pl[i]; time.sleep(.8)
                        c = pg.evaluate(CHECK_PHONE)
                        if c['join'] or c['empty']: probs.append(f'dopo la riapertura il telefono {i} non torna nel gioco')
                    elif step == STEPS // 3:
                        pg.evaluate('window.__mockStandby && window.__mockStandby()'); time.sleep(1.5); pg.evaluate('window.__mockRitorno && window.__mockRitorno()'); time.sleep(.8)
                    inputs = pg.locator('#app input:visible:not([type=hidden]):not([disabled]), #app textarea:visible')
                    if inputs.count() and random.random() < .5:
                        for k in range(min(inputs.count(), 3)):
                            try: inputs.nth(k).fill(random.choice(TESTI), timeout=800)
                            except Exception: pass
                    btns = pg.locator('#app button:visible:not([disabled]), #app [role=radio]:visible')
                    nb = btns.count()
                    if nb:
                        b = btns.nth(random.randrange(nb))
                        cls = b.get_attribute('class') or ''
                        if 'btn--hold' in cls:
                            bb = b.bounding_box()
                            if bb: pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); time.sleep(.75); pg.mouse.up()
                        else:
                            b.click(timeout=1200)
                    canv = pg.locator('.sk-canvas--pad')
                    if canv.count():
                        bb = canv.bounding_box()
                        if bb:
                            pg.mouse.move(bb['x'] + 20, bb['y'] + 20); pg.mouse.down(); pg.mouse.move(bb['x'] + bb['width'] - 20, bb['y'] + bb['height'] - 20, steps=5); pg.mouse.up()
                    if step % 5 == 4:
                        hb = h.locator('.board__main button:visible:not([disabled])')
                        if hb.count():
                            x = hb.nth(random.randrange(hb.count()))
                            if 'Torna alla sala' not in (x.inner_text() or ''): x.click(timeout=1200)
                except Exception:
                    pass
                time.sleep(.12)
                if step % 6 == 5 or step == STEPS - 1:
                    for j, q in enumerate(pl):
                        try: c = q.evaluate(CHECK_PHONE)
                        except Exception: continue
                        if c['wide'] > 1: probs.append(f'telefono {j}: pagina più larga dello schermo di {c["wide"]}px')
                        for s_ in c['small']: seen_small.add(s_.split(':')[0])
                        for s_ in c['tiny']: seen_tiny.add(s_)
                        if c['empty']: probs.append(f'telefono {j}: schermata vuota')
                        if not c['guide']: probs.append(f'telefono {j}: schermata senza indicazioni: ' + c.get('what', '')[:160])
                    try:
                        over = h.evaluate("document.documentElement.scrollHeight - innerHeight")
                        if over > 2 and h.locator('.lobby').count() == 0: probs.append(f'TV: {over}px da scorrere')
                    except Exception: pass
            try:
                h.screenshot(path=f"{OUT}/{g['id']}_{dev.replace(' ', '_')}_tv.png")
                pl[0].screenshot(path=f"{OUT}/{g['id']}_{dev.replace(' ', '_')}_tel.png")
            except Exception: pass
            if seen_small: probs.append('tasti piccoli: ' + ', '.join(sorted(seen_small))[:200])
            if seen_tiny: probs.append('scritte piccole: ' + ', '.join(sorted(seen_tiny))[:200])
            report[key] = {'problemi': sorted(set(probs)), 'errori': sorted(set(errs))[:8]}
            print(('OK  ' if not probs and not errs else 'NO  ') + key + ('' if not probs and not errs else ': ' + ' | '.join(sorted(set(probs)) + sorted(set(errs)))[:400]), flush=True)
            ctx.close()
    br.close()
json.dump(report, open(f'{OUT}/report.json', 'w'), ensure_ascii=False, indent=1)
bad = {k: v for k, v in report.items() if v['problemi'] or v['errori']}
print(f'\n{len(report)} prove, {len(bad)} con qualcosa da guardare')
