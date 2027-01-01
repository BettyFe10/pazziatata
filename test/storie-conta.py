# Storie al buio nel browser: il conto dei sì e dei no su TV e telefoni, la correzione, il riepilogo; in famiglia mai le nere.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/storie'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch()
    for modo in ('amici', 'famiglia'):
        c = br.new_context(); errs = []; code = 'STOR' + modo[:2].upper(); h = c.new_page(); h.add_init_script("window.__note=[];(()=>{const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(t){window.__note.push([Math.round(this.frequency.value),+(t-this.context.currentTime).toFixed(2)]);return s.call(this,t)}})()"); h.on('pageerror', lambda e: errs.append(str(e)[:150])); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + f'?host={code}&net=local&k=amici&scegli=1'); h.wait_for_timeout(500)
        h.locator(f'button:has-text("{"amici" if modo == "amici" else "famiglia"}")').first.click(); h.wait_for_timeout(300); tel = []
        for i in range(3):
            q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:150])); q.set_viewport_size([{'width': 320, 'height': 568}, {'width': 390, 'height': 844}, {'width': 393, 'height': 727}][i]); q.goto(B + f'?r={code}&net=local&slot={i}'); q.fill('#pname', f'Anna{i}'); q.click('button[type=submit]'); q.wait_for_timeout(300); tel.append(q)
        S = lambda: json.loads(h.evaluate(f"localStorage.getItem('sgx-host-{code}')"))['gs']
        h.bring_to_front(); h.click('.pick[data-game=storie]'); h.wait_for_timeout(150); opz = h.inner_text('.panel--via'); ok(('Nere' in h.evaluate("document.querySelector('.panel--via .opts').textContent")) == (modo == 'amici'), f'{modo}: opzione nere solo tra amici')
        h.locator('.actions--start button').first.click(); h.wait_for_timeout(500)
        nere = h.evaluate("async () => (await import('./js/content/storie.js')).STORIE.map(s => !!s.nera)"); gs = S(); ok(all(nere[i] == (modo == 'amici') for i in [gs['story']] + gs['deck']), f'{modo}: mazzo giusto ({len(gs["deck"]) + 1} storie)')
        k = next(q for q in tel if q.locator('.ans--si').count())
        for n, b in enumerate(('si', 'no', 'no', 'nc', 'no')):
            h.evaluate('window.__note.length=0')
            k.click(f'.ans--{b}'); h.wait_for_timeout(420)
            note = h.evaluate('window.__note'); ok(len(note) == {'si': 4, 'no': 4, 'nc': 3}[b] and .1 < note[0][1] < .22, f'{modo}: suono del timbro {b} {note}')
            g = h.evaluate("(()=>{const e=document.querySelector('.flash.is-on .timbro');if(!e)return null;const r=e.getBoundingClientRect(),f=innerHeight;return {t:e.innerText.trim().toLowerCase(),h:r.height/f,dentro:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=f,cx:(r.left+r.right)/2/innerWidth,cy:(r.top+r.bottom)/2/f,o:+getComputedStyle(e).opacity,i:e.getAnimations()[0]?.currentTime||0}})()")
            ok(g and g['t'] == {'si': 'sì', 'no': 'no', 'nc': "non c'entra"}[b] and g['dentro'] and g['o'] > .9 and g['h'] > .2 and abs(g['cx'] - .5) < .03 and abs(g['cy'] - .5) < .05 and g['i'] < 860, f'{modo}: timbro {b} grande sulla TV {g}')
            if modo == 'amici' and n in (0, 2, 3): h.screenshot(path=f'{OUT}/timbro-{b}.png')
            h.wait_for_timeout(1100); ok(h.evaluate("(()=>{const e=document.querySelector('.timbro');return !e||+getComputedStyle(e).opacity<.05})()"), f'{modo}: dopo un secondo il timbro non c\'è più')
        conta = lambda q: [int(x) for x in q.locator('.conta strong').all_inner_texts()]
        ok(conta(h) == [1, 3, 1] and conta(k) == [1, 3, 1], f'{modo}: conto su TV e telefono {conta(h)}'); k.click('button:has-text("Ho sbagliato")'); k.wait_for_timeout(300); ok(h.locator('.flash.is-on .timbro').count() == 0, f'{modo}: risposta tolta, via anche il timbro'); ok(conta(h) == [1, 2, 1] and h.locator('.ask__count strong').inner_text() == '4', f'{modo}: ultima risposta tolta, anche dal numero grande')
        k.click('button:has-text("Ho sbagliato")'); k.wait_for_timeout(350); ok(conta(h) == [1, 2, 0] and conta(k) == [1, 2, 0] and h.locator('.ask__count strong').inner_text() == '3', f'{modo}: si toglie anche quella prima')
        k.click('.ans--nc'); k.wait_for_timeout(350)
        ok(k.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, f'{modo}: telefono non più largo'); k.screenshot(path=f'{OUT}/tel-{modo}.png', full_page=True)
        for _ in range(3): k.locator('button:has-text("Dai un aiuto")').click(); k.wait_for_timeout(300)
        ok(h.locator('.aiuti li').count() == 3 and k.locator('button:has-text("Dai un aiuto")').count() == 0, f'{modo}: tre aiuti sulla TV, poi finiscono')
        for W, H in ((1920, 1080), (1280, 620), (960, 540)):
            h.set_viewport_size({'width': W, 'height': H}); h.wait_for_timeout(350); ok(h.evaluate('document.documentElement.scrollHeight - innerHeight') <= 1, f'{modo} {W}: niente da scorrere')
            if W == 1920: h.wait_for_timeout(300); h.screenshot(path=f'{OUT}/tv-{modo}.png')
        h.set_viewport_size({'width': 1920, 'height': 1080}); k.locator('.pickp').first.click(); h.wait_for_timeout(400); ok(conta(h) == [1, 2, 1], f'{modo}: il conto resta con la verità'); h.screenshot(path=f'{OUT}/verita-{modo}.png')
        ok(not errs, f'{modo}: nessun errore {errs[:2]}'); c.close()
    br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
