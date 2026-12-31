# La TV non lampeggia: quando cambia una cosa si ridisegna solo quella. Tasti, evidenziatura e messaggi grandi restano a posto.
# E alla Tombola il numero appena uscito compare enorme sui telefoni, una volta sola, senza rubare i tocchi.
from playwright.sync_api import sync_playwright
import json, sys, os
B = 'http://localhost:8765/'; OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fluida'; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m): print(('OK  ' if c else 'NO  ') + m, flush=True); c or bad.append(m)
TV = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36'
SEGNA = "() => { const t = [...document.querySelectorAll('#app *')]; t.forEach((e) => { e.__v = 1; }); return t.length; }"
TENUTI = "() => { const t = [...document.querySelectorAll('#app *')]; return Math.round(t.filter((e) => e.__v).length / t.length * 100); }"
# quanti fotogrammi mostrano pezzi trasparenti o animazioni in corso mentre il tavolo si aggiorna
SPIA = """() => { window.__f = 0; window.__t = 0; const fine = performance.now() + 1500; const g = () => { window.__t++; if ([...document.querySelectorAll('#app .board *')].some((e) => { const o = getComputedStyle(e); return o.animationName !== 'none' && (o.opacity === '0' || (!['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(o.transform) && e.matches('.tball__n')) ); })) window.__f++; if (performance.now() < fine) requestAnimationFrame(g); }; requestAnimationFrame(g); }"""
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(user_agent=TV); errs = []; h = c.new_page(); h.on('pageerror', lambda e: errs.append('TV ' + str(e)[:200])); h.set_viewport_size({'width': 1920, 'height': 1080}); h.goto(B + '?host=FLUIDA&net=local&k=amici'); h.wait_for_timeout(500); tel = []
    def entra(i):
        q = c.new_page(); q.add_init_script("Object.defineProperty(navigator, 'userAgent', { get: () => 'iPhone' })"); q.on('pageerror', lambda e: errs.append('tel ' + str(e)[:200])); q.set_viewport_size([{'width': 390, 'height': 844}, {'width': 320, 'height': 568}, {'width': 393, 'height': 727}][i % 3]); q.goto(B + f'?r=FLUIDA&net=local&slot={i}'); q.fill('#pname', ['Mariantonietta', 'Mariantoniet', 'Anna'][i % 3]); q.click('button[type=submit]'); q.wait_for_timeout(500); tel.append(q); return q
    entra(0); h.evaluate(SEGNA); entra(1); t = h.evaluate(TENUTI); ok(t >= 90, f'entra una persona: resta fermo il {t}% della sala')
    ok(all(q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0 for q in tel), 'nomi lunghi: il telefono non si allarga')
    h.evaluate(SEGNA); h.click('.pick[data-game=tombola]'); h.wait_for_timeout(200); t = h.evaluate(TENUTI); ok(t >= 70, f'scelgo un gioco: resta fermo il {t}%'); ok(h.inner_text('.gamecard__name') == 'Tombola' and h.locator('.pick.is-on').count() == 1, 'e la scelta è giusta')
    # tendina e tasti dopo tanti aggiornamenti
    h.click('.panel--via .opts summary'); h.wait_for_timeout(150); h.select_option('#st-segna', 'severa'); h.wait_for_timeout(200); ok(h.locator('.opts[open]').count() == 1 and h.input_value('#st-segna') == 'severa', 'opzioni: restano aperte e tengono la scelta')
    h.click('.panel--via .opts summary'); h.wait_for_timeout(150); entra(2); ok(h.locator('.opts[open]').count() == 0, 'chiuse da me, restano chiuse')
    h.locator('.actions--start button').first.click(); h.wait_for_timeout(500); h.locator('button:has-text("Si parte")').click(); h.wait_for_timeout(500)
    estrai = lambda: h.locator('button:has-text("Estrai il")').first.click()
    estrai(); q = tel[0]; q.wait_for_selector('.tnum', timeout=2500); ok(q.inner_text('.tnum__p strong') == h.inner_text('.tball__n'), 'il numero sul telefono è quello della TV')
    q.wait_for_timeout(750); q.screenshot(path=f'{OUT}/numero.png'); s = tel[1]; s.bring_to_front(); s.screenshot(path=f'{OUT}/numero-se.png'); ok(s.evaluate("(() => { const e = document.querySelector('.tnum__p'); if (!e) return true; const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })()"), 'sta tutto nello schermo piccolo')
    ok(q.evaluate("(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !e || !e.closest('.tnum'); })()"), 'non ruba i tocchi'); q.wait_for_timeout(1700); ok(q.locator('.tnum').count() == 0, 'poi va via da solo')
    ok(h.locator('.tnum').count() == 0, 'sulla TV non compare')
    h.bring_to_front(); h.wait_for_timeout(300); h.evaluate(SEGNA); h.evaluate(SPIA); estrai(); h.wait_for_timeout(1700); t = h.evaluate(TENUTI); f, n = h.evaluate('[window.__f, window.__t]'); ok(t >= 70, f'esce un numero: resta fermo il {t}% del tavolo'); ok(f == 0, f'nessun lampo ({f} fotogrammi su {n})'); ok(h.locator('.tab__n.is-out').count() == 2, 'e il tabellone è aggiornato')
    q.wait_for_timeout(600); q.reload(); q.wait_for_timeout(1500); ok(q.locator('.tnum').count() == 0, 'chi ricarica non rivede un numero vecchio')
    # messaggio grande sulla TV: prima di questa versione nasceva trasparente
    h.evaluate("() => { const m = document.createElement('div'); m.className = 'flash is-on'; m.innerHTML = '<div class=\"flash__box is-big\"><strong>Ambo!</strong></div>'; document.body.append(m); }"); h.wait_for_timeout(200); ok(h.evaluate("getComputedStyle(document.querySelector('.flash__box')).opacity") == '1', 'i messaggi grandi si vedono sulla TV')
    ok(h.evaluate("document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration < 1).length") == 0, 'nessuna animazione che sfarfalla'); ok(not errs, f'nessun errore {errs[:2]}'); br.close()
print('PROBLEMI', bad) if bad else print('TUTTO OK'); sys.exit(1 if bad else 0)
