"""UI test for the offline app. Run:  python3 tests/ui_test.py   (needs: pip install playwright; playwright install chromium)"""
import os, sys, hashlib, http.server, threading, socketserver
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', 'www'); SH = os.path.join(HERE, 'shots'); os.makedirs(SH, exist_ok=True)
PHOTO = os.environ.get('TEST_PHOTO', os.path.join(HERE, 'test-photo.png'))
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), Q); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
errors, external = [], []
def new_page(p):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' and '404' not in m.text else None)
    pg.on('request', lambda r: external.append(r.url) if not r.url.startswith(f'http://127.0.0.1:{port}') and not r.url.startswith('data:') and not r.url.startswith('blob:') else None)
    pg.goto(URL); return b, ctx, pg
def enter(pg, code):
    for ch in code: pg.locator(f'.key[data-k="{ch}"]').click()
def unlock(pg, code='123019'):
    enter(pg, code); pg.wait_for_selector('#book', timeout=4000); pg.wait_for_timeout(300)
with sync_playwright() as p:
    b, ctx, pg = new_page(p)
    # 1) hash matches node's sha256 (same salt as scripts/hash-passcode.js)
    assert pg.evaluate("window.__sevenYears.hashCode('123019')") == hashlib.sha256(b'7yrs:123019').hexdigest(); print('1 sha256 matches node')
    assert pg.evaluate("window.__sevenYears.sha256('abc')") == hashlib.sha256(b'abc').hexdigest()
    pg.screenshot(path=f'{SH}/01_lock.png')
    # 2) wrong code, then lockout after 5 wrong tries
    enter(pg, '111111'); pg.wait_for_timeout(500)
    assert pg.locator('#book').count() == 0 and 'left' in pg.locator('#lockStatus').inner_text(); print('2a wrong code rejected')
    for _ in range(4): enter(pg, '222222'); pg.wait_for_timeout(450)
    assert 'Wait' in pg.locator('#lockStatus').inner_text(); assert pg.locator('.key').first.is_disabled(); print('2b lockout after 5 wrong tries')
    pg.reload(); pg.wait_for_timeout(300); assert pg.locator('.key').first.is_disabled(), 'lockout must survive reload'
    pg.evaluate("localStorage.setItem('7y.lockedUntil','0')"); pg.reload(); pg.wait_for_timeout(200)
    # 3) correct code
    unlock(pg); pg.wait_for_timeout(1700); assert pg.locator('#lock').count() == 0; pg.screenshot(path=f'{SH}/02_home.png'); print('3 unlock OK')
    assert pg.locator('[data-c="years"]').inner_text() in ('6', '7') and int(pg.locator('[data-d="days"]').inner_text() or 0) >= 0
    # 4) years: next/prev, swipe label
    pg.locator('#nextYear').click(); pg.wait_for_timeout(200); assert pg.locator('#yearLabel').inner_text() == 'Year 2 of 7'
    pg.locator('#prevYear').click(); assert pg.locator('#prevYear').is_disabled()
    pg.locator('#yearBook').scroll_into_view_if_needed(); pg.wait_for_timeout(500); pg.screenshot(path=f'{SH}/03_year1.png'); print('4 years nav OK')
    # 5) photos: real photo keeps its own shape; add own photo -> survives reload -> remove -> bundled photo returns
    pol = pg.locator('.polaroid[data-year="1"][data-n="2"]'); pg.wait_for_function("document.querySelector('.polaroid[data-year=\"1\"][data-n=\"2\"] .ph img')", timeout=4000)
    ar = float(pol.locator('.ph').evaluate("e => e.style.aspectRatio").split('/')[0]); assert 0.7 < ar < 0.8, ar   # year1-2 is a portrait photo (3:4)
    ar2 = float(pg.locator('.polaroid[data-year="1"][data-n="1"] .ph').evaluate("e => e.style.aspectRatio").split('/')[0]); assert ar2 > 1.2, ar2  # year1-1 is landscape
    print('5a photos keep their own shape (portrait %.2f, landscape %.2f)' % (ar, ar2))
    pol = pg.locator('.polaroid[data-year="1"][data-n="1"]'); pol.click(); pg.wait_for_selector('#lightbox:not([hidden])'); assert pg.locator('#lbChange').inner_text() == 'Change photo' and not pg.locator('#lbRemove').is_visible()
    box = pg.locator('#lbPhoto img').bounding_box(); assert box['width'] > box['height'], box   # lightbox shows the landscape photo uncropped
    pg.set_input_files('#photoFile', PHOTO); pg.wait_for_function("document.querySelector('#lbRemove') && !document.querySelector('#lbRemove').hidden", timeout=4000); pg.screenshot(path=f'{SH}/04_lightbox.png')
    pg.locator('#lbClose').click(); pg.reload(); pg.wait_for_selector('#book'); pg.wait_for_function("document.querySelector('.polaroid[data-year=\"1\"][data-n=\"1\"] .ph img').src.startsWith('blob:')", timeout=4000)
    print('5b own photo saved + survives reload')
    pg.locator('.polaroid[data-year="1"][data-n="1"]').click(); pg.locator('#lbRemove').click(); pg.wait_for_function("document.querySelector('.polaroid[data-year=\"1\"][data-n=\"1\"] .ph img').src.includes('assets/images/year1-1')", timeout=4000)
    pg.locator('#lbClose').click(); print('5c remove own photo -> bundled photo back')
    # 6) sticky notes flip
    pg.locator('.sticky').first.scroll_into_view_if_needed(); pg.locator('.sticky').first.click(); pg.wait_for_timeout(750)
    assert 'is-flipped' in pg.locator('.sticky').first.get_attribute('class'); pg.screenshot(path=f'{SH}/05_wall.png'); print('6 sticky flip OK')
    # 7) love notes + change passcode + app version are gone; "To my love" letter stays
    assert pg.locator('#notes, #noteForm, .pinned, #changePass').count() == 0 and 'App v' not in pg.locator('body').inner_text()
    assert pg.locator('#bookmarks .bm').count() == 10 and pg.locator('.letter-to').inner_text().startswith('To my love'); print('7 notes/passcode-change/version removed, letter kept')
    pg.locator('#letter').scroll_into_view_if_needed(); pg.locator('.letter-to').scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.screenshot(path=f'{SH}/07_letter.png')
    # 8) outro: close the book -> blank pages flip -> closed cover -> lock screen again
    pg.locator('#closeBook').scroll_into_view_if_needed(); pg.locator('#closeBook').click(); pg.wait_for_selector('.outro', timeout=2000)
    assert pg.locator('.ob-leaf').count() == 10 and pg.locator('.ob-page').first.inner_text().strip() == ''   # blank pages
    pg.wait_for_timeout(900); pg.screenshot(path=f'{SH}/08_outro_flip.png')
    pg.wait_for_selector('#lock', timeout=6000); assert pg.locator('#book').count() == 0 and pg.evaluate("sessionStorage.getItem('7y.unlocked')") is None
    pg.wait_for_timeout(900); enter(pg, '111111'); pg.wait_for_timeout(500); assert pg.locator('#book').count() == 0
    enter(pg, '123019'); pg.wait_for_selector('#book', timeout=4000); print('8 outro plays, lock screen is back, code needed again')
    b.close()
    # 10) desktop-size smoke + fonts + no external requests
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 800}); pg.goto(URL); pg.on('pageerror', lambda e: errors.append(str(e)))
    enter(pg, '123019'); pg.wait_for_selector('#book'); pg.wait_for_timeout(1700)
    fonts = pg.evaluate("Promise.all(['700 20px Caveat','600 20px \"Playfair Display\"','400 16px Inter'].map(f=>document.fonts.load(f).then(r=>r.length)))")
    assert all(n > 0 for n in fonts), fonts; pg.screenshot(path=f'{SH}/09_desktop.png'); b.close(); print('10 bundled fonts load, desktop OK')
assert not external, 'external requests: %s' % external
print('no external requests; ERRORS:', errors if errors else 'none'); sys.exit(1 if errors else 0)
