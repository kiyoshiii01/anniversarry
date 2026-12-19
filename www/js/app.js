/* =====================================================================
   7 Years of Us: Ejhay & Lucky Joy  -  app.js  (offline, vanilla JS)
   - No server: the passcode is a SHA-256 hash, notes live in localStorage,
     photos you add in the app live in IndexedDB (on that phone only).
   - Everything from CONTENT is escaped before it goes into the page.
   ===================================================================== */
(function () {
  'use strict';

  var C = window.CONTENT;
  var MANILA_OFFSET = 8 * 3600 * 1000;
  var START_UTC = Date.UTC(2019, 11, 30, 0, 0, 0) - MANILA_OFFSET;   // Dec 30, 2019 00:00 Asia/Manila
  var TARGET_UTC = Date.UTC(2026, 11, 30, 0, 0, 0) - MANILA_OFFSET;  // Dec 30, 2026 00:00 Asia/Manila
  var MAX_WRONG = 5, LOCK_SECONDS = 30, MAX_NOTE = 1000;
  var STICKERS = { heart: '\u2764\uFE0F', hug: '\uD83E\uDD17', flower: '\uD83C\uDF38', star: '\u2B50', laugh: '\uD83D\uDE02', teary: '\uD83E\uDD79' };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  /* ---------- storage (every access is wrapped: some WebViews can throw) ---------- */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('7y.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('7y.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  function ss(k, v) { try { if (v === undefined) { return sessionStorage.getItem('7y.' + k); } if (v === null) { sessionStorage.removeItem('7y.' + k); } else { sessionStorage.setItem('7y.' + k, v); } } catch (e) { /* ignore */ } return null; }

  /* ---------- SHA-256 (small, dependency free; works on any WebView) ---------- */
  var K256 = [], H256 = [];
  (function () {
    var primes = [], n = 2;
    while (primes.length < 64) { var ok = true; for (var i = 0; i < primes.length; i++) { if (n % primes[i] === 0) { ok = false; break; } } if (ok) { primes.push(n); } n++; }
    primes.forEach(function (p, i) {
      K256.push(Math.floor((Math.cbrt(p) % 1) * 4294967296));
      if (i < 8) { H256.push(Math.floor((Math.sqrt(p) % 1) * 4294967296)); }
    });
  })();
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256(str) {
    var s = unescape(encodeURIComponent(str)), bytes = [], i;
    for (i = 0; i < s.length; i++) { bytes.push(s.charCodeAt(i)); }
    var bits = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) { bytes.push(0); }
    for (i = 7; i >= 0; i--) { bytes.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 255); }
    var H = H256.slice();
    for (var o = 0; o < bytes.length; o += 64) {
      var w = new Array(64);
      for (i = 0; i < 16; i++) { w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3]; }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K256[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function hashCode(code) { return sha256('7yrs:' + code); }
  function currentHash() { return LS.get('pass', null) || C.PASSCODE_HASH; }
  function codeOk(code) { return /^[0-9]{6}$/.test(code) && hashCode(code) === currentHash(); }

  /* ------------------------------------------------------------------
     MUSIC PLAYER
     ------------------------------------------------------------------ */
  var audio = $('#bgm'), player = $('#player'), playBtn = $('#playBtn');
  var musicFound = false, wasPlayingBeforeHide = false;
  audio.src = C.SONG_FILE;
  $('#trackLabel').textContent = C.SONG_LABEL;

  function setPlayingUI(on) {
    playBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    playBtn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
    player.classList.toggle('is-playing', on);
  }
  function tryPlay() {
    var p; try { p = audio.play(); } catch (e) { return; }
    if (p && p.then) { p.then(function () { setPlayingUI(true); ss('music', 'on'); }).catch(function () { setPlayingUI(false); }); }
  }
  function updatePlayerVisibility() { player.hidden = !(musicFound && ss('unlocked') === '1'); }
  // The song is optional: if the file is not in the app, the player simply stays hidden.
  try {
    fetch(C.SONG_FILE, { method: 'HEAD', cache: 'no-store' }).then(function (r) { musicFound = r.ok; updatePlayerVisibility(); }).catch(function () { /* no song */ });
  } catch (e) { /* no fetch */ }
  playBtn.addEventListener('click', function () {
    if (audio.paused) { tryPlay(); } else { audio.pause(); setPlayingUI(false); ss('music', 'off'); }
  });
  audio.addEventListener('pause', function () { setPlayingUI(false); });
  audio.addEventListener('play', function () { setPlayingUI(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { wasPlayingBeforeHide = !audio.paused; if (wasPlayingBeforeHide) { audio.pause(); } }
    else if (wasPlayingBeforeHide) { wasPlayingBeforeHide = false; tryPlay(); }
  });

  /* ------------------------------------------------------------------
     LOCK SCREEN (number pad)
     ------------------------------------------------------------------ */
  var lock = $('#lock'), code = '', busy = false, waitTimer = null, fails = 0, wrongIdx = 0;
  var wrongMsgs = [
    'Oops, not that one, Love. Try again!',
    'Hmm, that is not our date, Mahal.',
    'Almost! Think of our very first day.',
    'Not quite, Lucky Joy. You know this one!',
    'One more try, Love...'
  ];
  $('#lockHint').textContent = C.PASSCODE_HINT || '';

  function dotsRender() { $all('#dots i').forEach(function (d, i) { d.classList.toggle('on', i < code.length); }); }
  function setStatus(msg) { $('#lockStatus').textContent = msg || ''; }
  function setKeysDisabled(off) { $all('#keypad .key').forEach(function (k) { k.disabled = off; }); }
  function shake() {
    var d = $('#diary'); if (!d || reduceMotion) { return; }
    d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
  }
  function startWait(seconds) {
    var left = Math.max(1, Math.ceil(seconds));
    setKeysDisabled(true); clearInterval(waitTimer);
    setStatus('Too many tries, Love. Wait ' + left + 's...');
    waitTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { clearInterval(waitTimer); LS.set('lockedUntil', 0); setKeysDisabled(false); setStatus('Okay, try again, Mahal.'); return; }
      setStatus('Too many tries, Love. Wait ' + left + 's...');
    }, 1000);
  }
  function submitCode() {
    busy = true; setKeysDisabled(true); setStatus('Checking...');
    if (audio.paused && ss('music') !== 'off') { tryPlay(); }   // start inside this tap so Android allows it
    setTimeout(function () {                                      // tiny delay makes guessing slower
      busy = false;
      var ok = codeOk(code);
      code = ''; dotsRender();
      if (ok) { fails = 0; return onUnlocked(); }
      if (!audio.paused) { audio.pause(); setPlayingUI(false); }
      shake();
      fails += 1;
      if (fails >= MAX_WRONG) { fails = 0; LS.set('lockedUntil', Date.now() + LOCK_SECONDS * 1000); startWait(LOCK_SECONDS); return; }
      setKeysDisabled(false);
      setStatus(wrongMsgs[wrongIdx % wrongMsgs.length] + ' (' + (MAX_WRONG - fails) + ' left)');
      wrongIdx += 1;
    }, 250);
  }
  function pressKey(k) {
    if (busy) { return; }
    if (k === 'clear') { code = ''; }
    else if (k === 'back') { code = code.slice(0, -1); }
    else if (/^[0-9]$/.test(k) && code.length < 6) { code += k; }
    dotsRender();
    if (code.length === 6) { submitCode(); }
  }
  $('#keypad').addEventListener('click', function (e) {
    var b = e.target.closest('.key');
    if (b && !b.disabled) { pressKey(b.getAttribute('data-k')); }
  });
  document.addEventListener('keydown', function (e) {
    if (!$('#lock') || e.target.closest('.dlg')) { return; }
    if (/^[0-9]$/.test(e.key)) { pressKey(e.key); }
    else if (e.key === 'Backspace') { pressKey('back'); }
    else if (e.key === 'Escape') { pressKey('clear'); }
  });

  function onUnlocked() {
    ss('unlocked', '1');
    setStatus('Opening our book...');
    buildBook();
    updatePlayerVisibility();
    lock.classList.add('is-open');
    document.documentElement.classList.remove('locked');
    setTimeout(function () { if (lock && lock.parentNode) { lock.parentNode.removeChild(lock); lock = null; } }, reduceMotion ? 50 : 1500);
    window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------------
     BUILD THE BOOK (HTML from CONTENT; every value is escaped)
     ------------------------------------------------------------------ */
  function deco(id, cls, color) {
    return '<svg class="deco ' + esc(cls) + '" style="color:' + esc(color) + '" viewBox="0 0 64 64" aria-hidden="true"><use href="#d-' + esc(id) + '"/></svg>';
  }
  function bookHtml() {
    var h = [];
    h.push('<main id="book">');
    // ---- cover
    h.push('<section id="home" class="page" data-section="home" aria-label="Cover"><div class="torn-wrap"><div class="paper torn hero-paper">' +
      '<span class="tape tape-tl" style="--tape:#f2b5c4"></span><span class="tape tape-tr" style="--tape:#bfe3d4"></span>' +
      '<svg class="deco hero-deco-a" style="color:#9F1239" viewBox="0 0 64 64" aria-hidden="true"><use href="#d-heart"/></svg>' +
      '<svg class="deco hero-deco-b" style="color:#C27A1A" viewBox="0 0 64 64" aria-hidden="true"><use href="#d-star"/></svg>' +
      '<p class="kicker">December 30, 2019 &rarr; December 30, 2026</p><h1 class="hero-title">7 Years of Us</h1><p class="hero-names">Ejhay &amp; Lucky Joy</p><div class="dedication">' +
      C.DEDICATION.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '<p class="sign">' + esc(C.DEDICATION_SIGN) + '</p></div></div></div>');
    h.push('<div class="ticket" role="group" aria-label="Time we have been together"><div class="ticket-head"><span>ADMIT TWO &middot; FOREVER</span>' +
      '<span class="stamp-round" aria-hidden="true">SINCE<br>12.30.19</span></div><p class="ticket-sub">Together for</p><div class="ticket-grid" id="counter">' +
      [['years', 'Years', '0'], ['months', 'Months', '0'], ['days', 'Days', '0'], ['hours', 'Hours', '00'], ['minutes', 'Minutes', '00'], ['seconds', 'Seconds', '00']]
        .map(function (x) { return '<div class="tcell"><b data-c="' + x[0] + '">' + x[2] + '</b><span>' + x[1] + '</span></div>'; }).join('') +
      '</div><p class="ticket-foot">Philippine time &middot; still counting, Love</p></div>');
    h.push('<div class="countdown paper" id="countdownCard"><span class="pin" aria-hidden="true"></span><p class="count-title">Countdown to our 7th Anniversary</p><div class="count-grid" id="countdown">' +
      [['days', 'Days', '0'], ['hours', 'Hours', '00'], ['minutes', 'Min', '00'], ['seconds', 'Sec', '00']]
        .map(function (x) { return '<div class="ccell"><b data-d="' + x[0] + '">' + x[2] + '</b><span>' + x[1] + '</span></div>'; }).join('') +
      '</div><p class="anniv-msg" id="annivMsg" hidden>Happy 7th Anniversary, Mahal!</p></div>' +
      '<a href="#years" class="scroll-cue" data-jump="years">Turn the page <span aria-hidden="true">&darr;</span></a></section>');

    // ---- the 7 years
    h.push('<section id="years" class="page" data-section="years" aria-label="Seven years scrapbook"><h2 class="sect-title">Our Seven Years</h2>' +
      '<p class="sect-sub">Tap a photo to see it bigger. Swipe, use the arrows or the bookmarks to turn the page.</p><div class="book" id="yearBook">');
    C.YEARS.forEach(function (yr, idx) {
      var y = idx + 1, d = yr.decor || ['heart', 'star', 'squiggle'];
      h.push('<article class="spread' + (y === 1 ? ' is-active' : '') + '" data-year="' + y + '" aria-label="Year ' + y + ': ' + esc(yr.title) + '" style="--yc:' + esc(yr.color) + '">' +
        '<span class="tape tape-spine" style="--tape:var(--yc)"></span><div class="spread-inner"><header class="spread-head"><span class="stamp">Year ' + y + '</span><h3>' + esc(yr.title) +
        '</h3><p class="range">' + esc(yr.range) + '</p></header><div class="photos">');
      for (var p = 1; p <= 3; p++) {
        var rot = ((y * 7 + p * 5) % 9) - 4; if (rot === 0) { rot = 3; }
        var cap = (yr.captions && yr.captions[p - 1]) || '';
        h.push('<button type="button" class="polaroid" style="--r:' + rot + 'deg" data-year="' + y + '" data-n="' + p + '" data-caption="' + esc(cap) + '" aria-label="Open photo: ' + esc(cap) + '">' +
          '<span class="tape tape-mini" style="--tape:var(--tapec-' + esc(yr.tape) + ')"></span>' +
          '<span class="ph ph-empty"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#d-heart"/></svg><small>Tap to add a photo</small></span>' +
          '<span class="cap">' + esc(cap) + '</span></button>');
      }
      h.push(deco(d[0], 'd1', yr.color) + '</div><div class="note-wrap"><div class="note-paper"><span class="tape tape-note" style="--tape:var(--tapec-' + esc(yr.tape) + ')"></span>' +
        yr.note.map(function (n) { return '<p>' + esc(n) + '</p>'; }).join('') + '<p class="note-sign">- Ejhay</p></div>' + deco(d[1], 'd2', yr.color) + deco(d[2], 'd3', yr.color) + '</div></div></article>');
    });
    h.push('</div><div class="book-nav"><button type="button" class="btn-paper" id="prevYear" aria-label="Previous year">&larr; Prev</button>' +
      '<span class="year-label" id="yearLabel" aria-live="polite">Year 1 of 7</span><button type="button" class="btn-paper" id="nextYear" aria-label="Next year">Next &rarr;</button></div></section>');

    // ---- sticky notes
    h.push('<section id="wall" class="page" data-section="wall" aria-label="Things I love about you"><h2 class="sect-title">Things I Love About You</h2>' +
      '<p class="sect-sub">Tap a sticky note to peel it open, Mahal.</p><div class="wall">');
    C.REASONS.forEach(function (r, i) {
      var rot = ((i * 5 + 3) % 7) - 3; if (rot === 0) { rot = 2; }
      h.push('<button type="button" class="sticky sn-' + esc(r.color) + '" style="--r:' + rot + 'deg" aria-pressed="false"><span class="sticky-in">' +
        '<span class="face front"><span class="face-text">' + esc(r.short) + '</span></span><span class="face back"><span class="face-text">' + esc(r.long) + '</span></span></span></button>');
    });
    h.push('</div></section>');

    // ---- love notes
    h.push('<section id="notes" class="page" data-section="notes" aria-label="Love notes and replies"><h2 class="sect-title">Love Notes &amp; Replies</h2>' +
      '<p class="sect-sub">Write a note, pin it to our board, and come back to read it anytime.</p>' +
      '<form id="noteForm" class="note-form paper" novalidate><span class="pin" aria-hidden="true"></span>' +
      '<fieldset class="field"><legend>Who is writing?</legend><div class="pill-row">' +
      '<label class="pill"><input type="radio" name="sender" value="Lucky Joy" checked><span>Lucky Joy</span></label>' +
      '<label class="pill"><input type="radio" name="sender" value="Ejhay"><span>Ejhay</span></label></div></fieldset>' +
      '<div class="field"><label for="chapter">Which page is this for?</label><select id="chapter" name="chapter"><option value="0">General note</option>' +
      C.YEARS.map(function (yr, i) { return '<option value="' + (i + 1) + '">Year ' + (i + 1) + ' &middot; ' + esc(yr.range) + '</option>'; }).join('') + '</select></div>' +
      '<fieldset class="field"><legend>Pick a sticker</legend><div class="sticker-row" id="stickerRow">' +
      Object.keys(STICKERS).map(function (k, i) { return '<label class="sticker-pick"><input type="radio" name="sticker" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span aria-label="' + k + '">' + STICKERS[k] + '</span></label>'; }).join('') +
      '</div></fieldset><div class="field"><label for="message">Your note</label>' +
      '<textarea id="message" name="message" rows="5" maxlength="1000" placeholder="Write from the heart, Love..." required></textarea>' +
      '<div class="counter"><span id="msgCount">0</span> / 1000</div></div><button type="submit" class="btn-wine" id="noteSubmit">Pin this note</button>' +
      '<p class="form-status" id="noteStatus" role="status" aria-live="polite"></p></form>' +
      '<div class="feed" id="noteFeed" aria-label="Pinned notes, newest first"></div></section>');

    // ---- final letter
    h.push('<section id="letter" class="page" data-section="letter" aria-label="A letter to my Mahal"><div class="torn-wrap"><article class="letter torn">' +
      '<span class="tape tape-tl" style="--tape:#f2b5c4"></span><span class="tape tape-tr" style="--tape:#f4dc9a"></span><h2 class="letter-to">' + esc(C.LETTER_TO) + '</h2>' +
      C.LETTER.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '<p class="letter-sign">' + esc(C.LETTER_SIGN) + '</p>' +
      '<svg class="deco letter-heart" style="color:#9F1239" viewBox="0 0 64 64" aria-hidden="true"><use href="#d-heart"/></svg></article></div>' +
      '<footer class="site-foot"><p>Made with love by Ejhay for Lucky Joy &middot; 12.30.2019 &ndash; forever</p><div class="foot-actions">' +
      '<button type="button" class="btn-paper" id="changePass">Change passcode</button><button type="button" class="btn-paper" id="closeBook">Close the book</button></div>' +
      '<p class="hint-small">App v' + esc(window.APP_VERSION || '') + '</p></footer></section></main>');

    // ---- bookmarks
    var bm = '<nav id="bookmarks" aria-label="Scrapbook bookmarks"><a href="#home" data-target="home" class="bm bm-0" title="Cover" aria-label="Cover"><svg viewBox="0 0 64 64" width="16" height="16" aria-hidden="true"><use href="#d-star"/></svg></a>';
    for (var y2 = 1; y2 <= C.YEARS.length; y2++) { bm += '<a href="#years" data-target="years" data-year="' + y2 + '" class="bm bm-' + y2 + '" title="Year ' + y2 + '" aria-label="Year ' + y2 + '">' + y2 + '</a>'; }
    bm += '<a href="#wall" data-target="wall" class="bm bm-8" title="Things I love about you" aria-label="Things I love about you">&hearts;</a>' +
      '<a href="#notes" data-target="notes" class="bm bm-9" title="Love notes" aria-label="Love notes">&#9998;</a>' +
      '<a href="#letter" data-target="letter" class="bm bm-10" title="Letter" aria-label="Letter">&#9993;</a></nav>';
    h.push(bm);
    return h.join('');
  }

  var started = false;
  function buildBook() {
    if (started) { return; }
    started = true;
    $('#app').innerHTML = bookHtml();
    initBookmarks(); initYears(); initPolaroids(); initStickies(); initNotes(); initFooter();
    tickCounters(); setInterval(tickCounters, 1000);
    loadPhotos();
  }

  /* ------------------------------------------------------------------
     COUNTERS (Asia/Manila time, no DST so it is a fixed UTC+8)
     ------------------------------------------------------------------ */
  function manilaParts(ms) {
    var d = new Date(ms + MANILA_OFFSET);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
  }
  function daysInMonth(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }
  function elapsed() {
    var a = manilaParts(START_UTC), b = manilaParts(Date.now());
    var y = b.y - a.y, mo = b.mo - a.mo, d = b.d - a.d, h = b.h - a.h, mi = b.mi - a.mi, s = b.s - a.s;
    if (s < 0) { s += 60; mi -= 1; }
    if (mi < 0) { mi += 60; h -= 1; }
    if (h < 0) { h += 24; d -= 1; }
    if (d < 0) { var pm = b.mo - 1, py = b.y; if (pm < 0) { pm = 11; py -= 1; } d += daysInMonth(py, pm); mo -= 1; }
    if (mo < 0) { mo += 12; y -= 1; }
    return { years: y, months: mo, days: d, hours: h, minutes: mi, seconds: s };
  }
  function tickCounters() {
    var c = $('#counter');
    if (c) {
      var e = elapsed();
      $all('[data-c]', c).forEach(function (el) {
        var k = el.getAttribute('data-c'), v = e[k];
        el.textContent = (k === 'hours' || k === 'minutes' || k === 'seconds') ? pad(v) : String(v);
      });
    }
    var cd = $('#countdown');
    if (cd) {
      var diff = TARGET_UTC - Date.now(), card = $('#countdownCard'), msg = $('#annivMsg');
      var today = manilaParts(Date.now());
      var isDay = (today.y === 2026 && today.mo === 11 && today.d === 30);
      if (diff <= 0 || isDay) { card.classList.add('is-today'); msg.hidden = false; }
      else {
        card.classList.remove('is-today'); msg.hidden = true;
        var t = Math.floor(diff / 1000);
        var vals = { days: Math.floor(t / 86400), hours: Math.floor(t % 86400 / 3600), minutes: Math.floor(t % 3600 / 60), seconds: t % 60 };
        $all('[data-d]', cd).forEach(function (el) { var k = el.getAttribute('data-d'); el.textContent = k === 'days' ? String(vals[k]) : pad(vals[k]); });
      }
    }
  }

  /* ------------------------------------------------------------------
     YEAR SPREADS (page slide, swipe, bookmarks)
     ------------------------------------------------------------------ */
  var currentYear = 1, activeSection = 'home', TOTAL = C.YEARS.length;
  function showYear(n, dir) {
    n = Math.max(1, Math.min(TOTAL, n));
    $all('.spread').forEach(function (s) {
      var on = Number(s.getAttribute('data-year')) === n;
      s.classList.toggle('is-active', on); s.classList.toggle('dir-prev', on && dir === 'prev');
    });
    currentYear = n;
    $('#yearLabel').textContent = 'Year ' + n + ' of ' + TOTAL;
    $('#prevYear').disabled = (n === 1); $('#nextYear').disabled = (n === TOTAL);
    $all('#bookmarks .bm[data-year]').forEach(function (b) { b.classList.toggle('is-on', Number(b.getAttribute('data-year')) === n && activeSection === 'years'); });
    $all('.photos .polaroid').forEach(function (p) { p.style.left = ''; p.style.top = ''; });
  }
  function setActiveSection(id) {
    activeSection = id;
    $all('#bookmarks .bm').forEach(function (b) {
      var isYear = b.hasAttribute('data-year');
      b.classList.toggle('is-on', isYear ? (id === 'years' && Number(b.getAttribute('data-year')) === currentYear) : b.getAttribute('data-target') === id);
    });
  }
  function scrollToSection(id) { var el = document.getElementById(id); if (el) { el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); } }
  function initYears() {
    $('#prevYear').addEventListener('click', function () { showYear(currentYear - 1, 'prev'); });
    $('#nextYear').addEventListener('click', function () { showYear(currentYear + 1, 'next'); });
    var book = $('#yearBook'), sx = 0, sy = 0, tracking = false;
    book.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { tracking = false; return; } tracking = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    book.addEventListener('touchend', function (e) {
      if (!tracking) { return; } tracking = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) { showYear(currentYear + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev'); }
    }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (!$('#lightbox').hidden || $('.dlg') || activeSection !== 'years') { return; }
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement && document.activeElement.tagName) || '')) { return; }
      if (e.key === 'ArrowRight') { showYear(currentYear + 1, 'next'); }
      if (e.key === 'ArrowLeft') { showYear(currentYear - 1, 'prev'); }
    });
    showYear(1);
  }
  function initBookmarks() {
    $all('#bookmarks .bm').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var target = b.getAttribute('data-target');
        if (b.hasAttribute('data-year')) { showYear(Number(b.getAttribute('data-year')), 'next'); }
        scrollToSection(target); setActiveSection(target);
      });
    });
    $all('[data-jump]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); scrollToSection(a.getAttribute('data-jump')); }); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) { entries.forEach(function (en) { if (en.isIntersecting) { setActiveSection(en.target.getAttribute('data-section')); } }); }, { rootMargin: '-40% 0px -50% 0px' });
      $all('.page[data-section]').forEach(function (s) { io.observe(s); });
    }
    setActiveSection('home');
  }

  /* ------------------------------------------------------------------
     PHOTOS: bundled files (www/assets/images/yearN-M.ext) and photos she/he
     adds inside the app (IndexedDB, saved on that phone only).
     ------------------------------------------------------------------ */
  var DB_NAME = 'sevenyears', STORE = 'photos', dbp = null, objectUrls = {};
  function openDb() {
    if (dbp) { return dbp; }
    dbp = new Promise(function (resolve, reject) {
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      } catch (e) { reject(e); }
    });
    return dbp;
  }
  function dbOp(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode), res = fn(tx.objectStore(STORE));
        tx.oncomplete = function () { resolve(res && res.result); };
        tx.onerror = tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  function ownGet(key) { return dbOp('readonly', function (s) { return s.get(key); }).catch(function () { return null; }); }
  function ownPut(key, blob) { return dbOp('readwrite', function (s) { return s.put(blob, key); }); }
  function ownDel(key) { return dbOp('readwrite', function (s) { return s.delete(key); }).catch(function () { /* ignore */ }); }

  var EXTS = ['jpg', 'jpeg', 'png', 'webp'];
  function probeBundled(y, n) {
    return new Promise(function (resolve) {
      var i = 0;
      (function next() {
        if (i >= EXTS.length) { resolve(null); return; }
        var src = 'assets/images/year' + y + '-' + n + '.' + EXTS[i++], img = new Image();
        img.onload = function () { resolve(src); };
        img.onerror = next;
        img.src = src;
      })();
    });
  }
  var photoState = {};   // "y-n" -> { src, own }
  function resolvePhoto(y, n) {
    var key = y + '-' + n;
    return ownGet(key).then(function (blob) {
      if (blob) {
        if (objectUrls[key]) { URL.revokeObjectURL(objectUrls[key]); }
        objectUrls[key] = URL.createObjectURL(blob);
        return { src: objectUrls[key], own: true };
      }
      return probeBundled(y, n).then(function (src) { return { src: src, own: false }; });
    });
  }
  function paintPolaroid(y, n, st) {
    var key = y + '-' + n; photoState[key] = st;
    var pol = $('.polaroid[data-year="' + y + '"][data-n="' + n + '"]'); if (!pol) { return; }
    var ph = $('.ph', pol);
    if (st && st.src) {
      ph.className = 'ph'; ph.textContent = '';
      var img = document.createElement('img');
      img.src = st.src; img.alt = pol.getAttribute('data-caption') || 'Our photo'; img.draggable = false;
      ph.appendChild(img);
    } else {
      ph.className = 'ph ph-empty';
      ph.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#d-heart"/></svg><small>Tap to add a photo</small>';
    }
  }
  function loadPhotos() {
    for (var y = 1; y <= TOTAL; y++) { for (var n = 1; n <= 3; n++) { (function (yy, nn) { resolvePhoto(yy, nn).then(function (st) { paintPolaroid(yy, nn, st); }); })(y, n); } }
  }
  function shrinkImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        if (cv.toBlob) { cv.toBlob(function (b) { b ? resolve(b) : reject(new Error('blob')); }, 'image/jpeg', 0.85); } else { reject(new Error('toBlob')); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('img')); };
      img.src = url;
    });
  }

  /* ------------------------------------------------------------------
     LIGHTBOX + DESKTOP DRAGGING OF POLAROIDS
     ------------------------------------------------------------------ */
  var dragMoved = false, lastPolaroid = null, lbCur = null;
  var wideQuery = window.matchMedia ? window.matchMedia('(min-width: 900px)') : { matches: false };
  var fileInput = $('#photoFile'), lbStatus = $('#lbStatus');

  function renderLightbox() {
    var box = $('#lbPhoto'), st = photoState[lbCur.y + '-' + lbCur.n] || {};
    box.textContent = '';
    if (st.src) {
      var img = document.createElement('img'); img.src = st.src; img.alt = lbCur.caption || 'Our photo'; box.appendChild(img);
    } else {
      var ph = document.createElement('div'); ph.className = 'ph-empty';
      var small = document.createElement('small'); small.textContent = 'No photo here yet'; ph.appendChild(small); box.appendChild(ph);
    }
    $('#lbCap').textContent = lbCur.caption || '';
    $('#lbChange').textContent = st.src ? 'Change photo' : 'Add photo';
    $('#lbRemove').hidden = !st.own;
  }
  function openLightbox(pol) {
    lbCur = { y: Number(pol.getAttribute('data-year')), n: Number(pol.getAttribute('data-n')), caption: pol.getAttribute('data-caption') };
    lbStatus.textContent = '';
    renderLightbox();
    $('#lightbox').hidden = false;
    $('#lbClose').focus();
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    var lb = $('#lightbox'); if (!lb || lb.hidden) { return false; }
    lb.hidden = true; $('#lbPhoto').textContent = ''; document.body.style.overflow = ''; lbCur = null;
    if (lastPolaroid) { lastPolaroid.focus(); }
    return true;
  }
  function initPolaroids() {
    var lb = $('#lightbox');
    $('#lbClose').addEventListener('click', closeLightbox);
    lb.addEventListener('click', function (e) { if (e.target === lb) { closeLightbox(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeLightbox(); } });
    $('#lbChange').addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0]; if (!f || !lbCur) { return; }
      var cur = lbCur; lbStatus.textContent = 'Saving your photo...';
      shrinkImage(f).then(function (blob) { return ownPut(cur.y + '-' + cur.n, blob); })
        .then(function () { return resolvePhoto(cur.y, cur.n); })
        .then(function (st) { paintPolaroid(cur.y, cur.n, st); if (lbCur) { lbStatus.textContent = 'Saved on this phone.'; renderLightbox(); } })
        .catch(function () { lbStatus.textContent = 'Could not use that photo. Try another one.'; });
    });
    $('#lbRemove').addEventListener('click', function () {
      if (!lbCur) { return; }
      var cur = lbCur, key = cur.y + '-' + cur.n;
      ownDel(key).then(function () { if (objectUrls[key]) { URL.revokeObjectURL(objectUrls[key]); delete objectUrls[key]; } return resolvePhoto(cur.y, cur.n); })
        .then(function (st) { paintPolaroid(cur.y, cur.n, st); if (lbCur) { lbStatus.textContent = 'Removed.'; renderLightbox(); } });
    });

    $all('.polaroid').forEach(function (p) {
      p.addEventListener('click', function () {
        if (dragMoved) { dragMoved = false; return; }
        lastPolaroid = p; openLightbox(p);
      });
      p.addEventListener('pointerdown', function (e) {     // desktop drag (mouse / pen only)
        if (!wideQuery.matches || e.pointerType === 'touch' || e.button !== 0) { return; }
        var area = p.parentNode, ar = area.getBoundingClientRect(), pr = p.getBoundingClientRect();
        var offX = e.clientX - pr.left, offY = e.clientY - pr.top, startX = e.clientX, startY = e.clientY, moved = false;
        try { p.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        function move(ev) {
          if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) < 5) { return; }
          if (!moved) { moved = true; p.classList.add('dragging'); }
          var x = ev.clientX - ar.left - offX, y = ev.clientY - ar.top - offY;
          p.style.left = Math.max(-20, Math.min(ar.width - pr.width + 20, x)) + 'px';
          p.style.top = Math.max(-20, Math.min(ar.height - pr.height + 20, y)) + 'px';
        }
        function up() {
          p.removeEventListener('pointermove', move); p.removeEventListener('pointerup', up); p.removeEventListener('pointercancel', up);
          p.classList.remove('dragging');
          if (moved) { dragMoved = true; setTimeout(function () { dragMoved = false; }, 60); }
        }
        p.addEventListener('pointermove', move); p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
      });
      p.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });
  }

  function initStickies() {
    $all('.sticky').forEach(function (s) {
      s.addEventListener('click', function () { s.setAttribute('aria-pressed', s.classList.toggle('is-flipped') ? 'true' : 'false'); });
    });
  }

  /* ------------------------------------------------------------------
     LOVE NOTES (saved on this phone)
     ------------------------------------------------------------------ */
  var notes = [];
  function loadNotesData() {
    var n = LS.get('notes', null);
    if (!Array.isArray(n)) {
      n = [];
      if (C.WELCOME_NOTE && !LS.get('seeded', false)) { var w = JSON.parse(JSON.stringify(C.WELCOME_NOTE)); w.id = 1; n.push(w); LS.set('seeded', true); LS.set('notes', n); }
    }
    notes = n.filter(function (x) { return x && typeof x.message === 'string'; });
  }
  function saveNotes() { return LS.set('notes', notes); }
  function fmtDate(iso) {
    var d = new Date(iso); if (isNaN(d.getTime())) { return ''; }
    try { return d.toLocaleString('en-PH', { timeZone: 'Asia/Manila', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return d.toString(); }
  }
  function chapterLabel(n) { return n === 0 ? 'General note' : 'Year ' + n; }
  function buildNote(n, isNew) {
    var art = document.createElement('article');
    art.className = 'pinned' + (n.sender === 'Ejhay' ? ' by-ejhay' : '') + (isNew ? ' is-new' : '');
    var rot = ((n.id * 37) % 7) - 3; if (rot === 0) { rot = 1; }
    art.style.setProperty('--r', rot + 'deg');
    art.setAttribute('data-id', n.id);
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } return e; }
    var pin = el('span', 'pin'); pin.setAttribute('aria-hidden', 'true');
    var top = el('div', 'pinned-top'), em = el('span', 'pinned-emoji', STICKERS[n.sticker] || STICKERS.heart); em.setAttribute('aria-hidden', 'true');
    var who = el('div'); who.appendChild(el('div', 'pinned-from', 'From ' + n.sender)); who.appendChild(el('div', 'pinned-meta', chapterLabel(n.chapter) + ' \u00B7 ' + fmtDate(n.created_at)));
    top.appendChild(em); top.appendChild(who);
    var del = el('button', 'note-del', '\u2715'); del.type = 'button'; del.setAttribute('aria-label', 'Delete this note');
    del.addEventListener('click', function () {
      confirmDialog('Delete this note?', 'It will be removed from this phone.', 'Delete').then(function (yes) {
        if (!yes) { return; }
        notes = notes.filter(function (x) { return x.id !== n.id; }); saveNotes(); renderFeed();
      });
    });
    art.appendChild(pin); art.appendChild(del); art.appendChild(top); art.appendChild(el('p', 'pinned-msg', n.message));
    return art;
  }
  function renderFeed() {
    var feed = $('#noteFeed'); feed.textContent = '';
    if (!notes.length) { var p = document.createElement('p'); p.className = 'feed-empty'; p.id = 'feedEmpty'; p.textContent = 'No notes yet. Be the first to pin one, Love.'; feed.appendChild(p); return; }
    notes.slice().sort(function (a, b) { return (new Date(b.created_at) - new Date(a.created_at)) || (b.id - a.id); }).forEach(function (n) { feed.appendChild(buildNote(n, false)); });
  }
  function initNotes() {
    loadNotesData(); renderFeed();
    var form = $('#noteForm'), ta = $('#message'), cnt = $('#msgCount'), status = $('#noteStatus');
    ta.addEventListener('input', function () { cnt.textContent = String(ta.value.length); cnt.parentNode.classList.toggle('warn', ta.value.length > 900); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var sender = form.querySelector('input[name="sender"]:checked'), sticker = form.querySelector('input[name="sticker"]:checked');
      var message = ta.value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
      status.textContent = '';
      if (!message) { status.textContent = 'Write something first, Mahal.'; ta.focus(); return; }
      if (message.length > MAX_NOTE) { status.textContent = 'Your note is over 1000 characters.'; return; }
      var nextId = notes.reduce(function (m, x) { return Math.max(m, x.id || 0); }, 0) + 1;
      var note = { id: nextId, sender: sender ? sender.value : 'Lucky Joy', chapter: parseInt($('#chapter').value, 10) || 0, sticker: sticker ? sticker.value : 'heart', message: message, created_at: new Date().toISOString() };
      notes.push(note);
      if (!saveNotes()) { notes.pop(); status.textContent = 'Could not save on this phone (storage is full or blocked).'; return; }
      ta.value = ''; cnt.textContent = '0'; status.textContent = 'Pinned to our board!';
      var feed = $('#noteFeed'), empty = $('#feedEmpty'); if (empty) { empty.parentNode.removeChild(empty); }
      feed.insertBefore(buildNote(note, true), feed.firstChild);
    });
  }

  /* ------------------------------------------------------------------
     DIALOGS (confirm + change passcode)
     ------------------------------------------------------------------ */
  function openDlg(inner) {
    var d = document.createElement('div'); d.className = 'dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="dlg-card paper"><span class="pin" aria-hidden="true"></span>' + inner + '</div>';
    document.body.appendChild(d); document.body.style.overflow = 'hidden';
    return d;
  }
  function closeDlg() { var d = $('.dlg'); if (!d) { return false; } d.parentNode.removeChild(d); if ($('#lightbox').hidden) { document.body.style.overflow = ''; } return true; }
  function confirmDialog(title, body, yesLabel) {
    return new Promise(function (resolve) {
      var d = openDlg('<h3>' + esc(title) + '</h3><p>' + esc(body) + '</p><div class="dlg-row"><button type="button" class="btn-paper" data-a="no">Keep it</button><button type="button" class="btn-wine" data-a="yes">' + esc(yesLabel || 'OK') + '</button></div>');
      d.addEventListener('click', function (e) { var a = e.target.closest('[data-a]'); if (!a) { return; } closeDlg(); resolve(a.getAttribute('data-a') === 'yes'); });
    });
  }
  function passDialog() {
    var d = openDlg('<h3>Change passcode</h3><label for="pOld">Current code</label><input class="fld" id="pOld" type="password" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<label for="pNew">New 6-digit code</label><input class="fld" id="pNew" type="password" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<label for="pNew2">New code again</label><input class="fld" id="pNew2" type="password" inputmode="numeric" maxlength="6" autocomplete="off">' +
      '<p class="dlg-status" id="pStatus" role="status" aria-live="polite"></p><div class="dlg-row"><button type="button" class="btn-paper" data-a="cancel">Cancel</button><button type="button" class="btn-wine" data-a="save">Save</button></div>');
    var st = $('#pStatus', d);
    d.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) { return; }
      if (a.getAttribute('data-a') === 'cancel') { closeDlg(); return; }
      var o = $('#pOld', d).value, n1 = $('#pNew', d).value, n2 = $('#pNew2', d).value;
      if (!codeOk(o)) { st.textContent = 'The current code is not right.'; return; }
      if (!/^[0-9]{6}$/.test(n1)) { st.textContent = 'The new code needs exactly 6 digits.'; return; }
      if (n1 !== n2) { st.textContent = 'The two new codes do not match.'; return; }
      if (!LS.set('pass', hashCode(n1))) { st.textContent = 'Could not save the new code.'; return; }
      st.textContent = 'Saved. Use the new code next time, Love.';
      setTimeout(closeDlg, 1100);
    });
    setTimeout(function () { $('#pOld', d).focus(); }, 50);
  }
  function initFooter() {
    $('#changePass').addEventListener('click', passDialog);
    $('#closeBook').addEventListener('click', function () { ss('unlocked', null); if (!audio.paused) { audio.pause(); } window.location.reload(); });
  }

  /* ------------------------------------------------------------------
     START
     ------------------------------------------------------------------ */
  // Phone back button (Capacitor): close what is open first, then leave the app.
  function onBack() {
    if (closeDlg()) { return; }
    if (closeLightbox()) { return; }
    var A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (A && A.exitApp) { A.exitApp(); }
  }
  var CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (CapApp && CapApp.addListener) { CapApp.addListener('backButton', onBack); }

  var until = LS.get('lockedUntil', 0);
  if (until > Date.now()) { startWait((until - Date.now()) / 1000); }
  if (ss('unlocked') === '1') {      // a refresh does not relock the book
    lock.parentNode.removeChild(lock); lock = null; document.documentElement.classList.remove('locked');
    buildBook(); updatePlayerVisibility();
    if (ss('music') === 'on') { tryPlay(); document.addEventListener('pointerdown', function () { if (audio.paused && ss('music') === 'on') { tryPlay(); } }, { once: true }); }
  }
  window.__sevenYears = { sha256: sha256, hashCode: hashCode };   // used by the test script only
})();
