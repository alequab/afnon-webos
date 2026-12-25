/*
 * Only in the GitHub package (tools/build-dev.js), never in the LG Content Store's: LG approves each version of a
 * store app, so that one must not load code by itself.
 *
 * Starts the page's code: the newest of the packaged one and the one downloaded from GitHub (a "bundle": the page's
 * scripts and CSS in one JSON). It checks the chosen channel (stable or test), downloads, and keeps a log on the TV.
 * A bundle that fails to start, or that doesn't stay up three times running, is dropped for the packaged code.
 * The service, sounds and fonts come only with the package: a bundle that needs newer ones says so (`service`).
 * ES5, Chromium 68.
 */
(function () {
  'use strict';

  var BUILD = window.AFNON_BUILD;       // { version, service, base }, written by tools/build-dev.js
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var BASE = LOCAL ? '/updates/' : BUILD.base, STORE = LOCAL ? '/updates/store.json' : BUILD.store;
  var K_SET = 'afnon-dev', K_BUNDLE = 'afnon-dev-bundle', K_TRY = 'afnon-dev-try', K_LOG = 'afnon-dev-log';
  var SCRIPTS = ['adhan', 'prayer', 'text', 'data', 'quran', 'app'];
  var HOUR = 3600000, STAYS_MS = 20000, LOG_LINES = 400;

  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }

  // ---------------------------------------------------------------- versions: 1.0.2-dev.3 < 1.0.2 < 1.0.3-dev.1

  function parts(v) {
    var m = /^(\d+)\.(\d+)\.(\d+)(?:-dev\.(\d+))?$/.exec(String(v));
    return m ? [+m[1], +m[2], +m[3], m[4] == null ? Infinity : +m[4]] : null;
  }
  function newer(a, b) {
    var x = parts(a), y = parts(b);
    if (!x || !y) return false;
    for (var i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i];
    return false;
  }
  function isDev(v) { return /-dev\./.test(v); }

  var set = get(K_SET) || {};
  var S = {
    channel: set.channel === 'stable' || set.channel === 'dev' ? set.channel : isDev(BUILD.version) ? 'dev' : 'stable',
    auto: set.auto !== false, verbose: set.verbose == null ? isDev(BUILD.version) : !!set.verbose, inStore: !!set.inStore, checked: +set.checked || 0, bad: String(set.bad || '')
  };
  function save() { put(K_SET, S); }

  // ---------------------------------------------------------------- the log: the last lines, on this TV only

  var lines = get(K_LOG) || [], dirty = false;
  if (!Array.isArray(lines)) lines = [];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function log(s) {
    var d = new Date();
    lines.push(two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) + ' ' + String(s).slice(0, 400));
    if (lines.length > LOG_LINES) lines.splice(0, lines.length - LOG_LINES);
    dirty = true;
  }
  /** Written at most every 10 s, and when the page goes away: less wear on the TV's flash. */
  function flush() { if (dirty) { dirty = false; put(K_LOG, lines); } }
  setInterval(flush, 10000);
  // Closed by the user or by Afnon itself: no crash, however short it was open.
  window.addEventListener('pagehide', function () { flush(); if (app) put(K_TRY, null); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { flush(); swap(); } });
  window.addEventListener('error', function (e) {
    if (!e.message) return;
    log('ERROR ' + e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno + ')' +
      (e.error && e.error.stack ? ' ' + String(e.error.stack).split('\n').slice(1, 4).join(' < ').replace(/\s+/g, ' ') : ''));
    flush();
  });
  window.addEventListener('unhandledrejection', function (e) { log('ERROR promise: ' + (e.reason && e.reason.message || e.reason)); });

  // ---------------------------------------------------------------- which code runs

  /** Whether this bundle may replace the packaged code on the chosen channel. */
  function usable(b) {
    if (!b || !b.files || !parts(b.version) || b.channel !== S.channel || b.service > BUILD.service || b.version === S.bad) return false;
    return newer(b.version, BUILD.version) || (S.channel === 'stable' && isDev(BUILD.version) && !isDev(b.version));
  }
  /** What is known of the bundle on the TV, without its files: reading 200 KB for each row of Settings was slow. */
  var kept = null;
  function keep(b) { kept = b && b.files ? { version: b.version, channel: b.channel, service: b.service, files: true } : null; }
  function nextVersion() { return usable(kept) ? kept.version : BUILD.version; }

  var running = BUILD.version, app = null, state = '', found = null;

  function drop(why) {
    log('bundle ' + running + ' dropped: ' + why);
    S.bad = running;
    save();
    put(K_BUNDLE, null);
    keep(null);
    put(K_TRY, null);
    flush();
  }

  function start() {
    var b = get(K_BUNDLE), tries = +get(K_TRY) || 0;
    keep(b);
    if (usable(b) && tries >= 3) { running = b.version; drop('it did not stay up ' + tries + ' times'); running = BUILD.version; b = null; }
    if (!usable(b)) {
      log('start ' + running + ' (package), ' + S.channel + ' channel');
      SCRIPTS.forEach(function (n) {
        var s = document.createElement('script');
        s.async = false;
        s.src = 'js/' + n + '.js';
        document.body.appendChild(s);
      });
      return;
    }
    running = b.version;
    put(K_TRY, tries + 1);
    log('start ' + running + ' (downloaded), ' + S.channel + ' channel, package ' + BUILD.version);
    var css = document.createElement('style');
    css.textContent = b.files.css;
    var link = document.getElementById('css');
    link.parentNode.replaceChild(css, link);
    SCRIPTS.forEach(function (n) {
      var s = document.createElement('script');
      s.textContent = b.files[n] + '\n//# sourceURL=' + n + '-' + b.version + '.js';
      document.body.appendChild(s);
    });
    // Inline scripts have run by now: the page says it is up by calling attach() at its very end.
    if (!app) { drop('it did not start'); location.reload(); return; }
    if (!getComputedStyle(document.documentElement).getPropertyValue('--lapis9')) { drop('its colours are missing'); location.reload(); return; }
    setTimeout(function () { put(K_TRY, null); }, STAYS_MS);
  }

  // ---------------------------------------------------------------- looking for a newer one

  function changed() { if (app) app.changed(); }
  function to(s) { state = s; changed(); }
  function busy() { return state === 'checking' || state === 'downloading'; }

  /**
   * Afnon left open behind other apps may stay for days: a version that is ready starts there, out of sight, a few
   * seconds after Afnon is left. app.quiet() says no while anything plays and around a prayer.
   */
  function swap() {
    setTimeout(function () {
      if (state !== 'ready' || !S.auto || !app || !app.quiet()) return;
      log('starting ' + nextVersion() + ' behind the other app');
      flush();
      app.restart();
    }, 5000);
  }

  /** cb(text or null, HTTP status). */
  function getText(url, ms, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url);
    x.timeout = ms;
    x.onload = function () { cb(x.status === 200 || (x.status === 0 && x.responseText) ? x.responseText : null, x.status); };
    x.onerror = x.ontimeout = function () { cb(null); };
    try { x.send(); } catch (e) { cb(null); }
  }
  /** FNV-1a: catches a cut or mixed-up download (who sent it is HTTPS's job). */
  function hash(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }

  /** byHand: the row was pressed, so say what happens, and give a version that failed before another go. */
  function check(byHand) {
    if (busy()) return;
    var channel = S.channel;
    askStore();
    if (byHand) { S.bad = ''; to('checking'); }
    getText(BASE + channel + '.json?t=' + Math.floor(Date.now() / 60000), 15000, function (body, status) {
      if (channel !== S.channel) return;                       // switched meanwhile: that look has its own answer
      var m = null;
      try { m = JSON.parse(body); } catch (e) { m = null; }
      if (!m || !parts(m.version) || !/^[\w.-]+\.json$/.test(m.file)) {
        log('update check (' + channel + '): ' + (status === 404 ? 'nothing published' : 'no answer'));
        return to(byHand ? (status === 404 ? 'none' : 'offline') : nextVersion() !== running ? 'ready' : '');
      }
      S.checked = Date.now();
      save();
      log('update check (' + channel + '): ' + m.version + ', next start ' + nextVersion() + ', running ' + running);
      var back = channel === 'stable' && isDev(nextVersion()) && !isDev(m.version);
      if (m.version === S.bad || !(newer(m.version, nextVersion()) || back)) return to(nextVersion() !== running ? 'ready' : byHand ? 'latest' : '');
      found = m;
      if (m.service > BUILD.service) return to('package');
      if (S.auto) download(); else to('available');
    });
  }

  /** Whether LG has published Afnon (store.json's inStore, set by the maintainer): from then on that is the one to use. */
  function askStore() {
    getText(STORE + '?t=' + Math.floor(Date.now() / 60000), 15000, function (body) {
      var on = false;
      try { on = JSON.parse(body).inStore === true; } catch (e) { return; }
      if (on === S.inStore) return;
      S.inStore = on;
      save();
      log('LG Content Store: ' + (on ? 'published' : 'not published'));
      changed();
    });
  }

  function look(now) {
    var every = S.channel === 'dev' ? HOUR : 6 * HOUR;
    if (now || Date.now() - S.checked >= every || Date.now() < S.checked) check(!!now);
  }
  setInterval(function () { if (app) look(false); }, HOUR);

  function download() {
    var m = found, channel = S.channel;
    if (!m || state === 'downloading') return;
    to('downloading');
    getText(BASE + m.file, 60000, function (body) {
      if (channel !== S.channel) return;
      var b = null;
      if (body != null && body.length === m.length && hash(body) === m.hash) { try { b = JSON.parse(body); } catch (e) { b = null; } }
      if (b) { b.channel = channel; b.service = m.service; }
      var whole = b && b.version === m.version && b.files && b.files.css && SCRIPTS.every(function (n) { return b.files[n]; });
      if (!whole || !put(K_BUNDLE, b)) {
        log('download of ' + m.version + ' failed: ' + (body == null ? 'no answer' : !whole ? 'damaged' : 'no room'));
        return to('failed');
      }
      keep(b);
      put(K_TRY, null);
      log('downloaded ' + m.version + ', it starts next time');
      to('ready');
      if (document.hidden) swap();
    });
  }

  function press() {
    if (busy()) return;
    if (state === 'ready') { flush(); app.reload(); }
    else if (state === 'available' || (state === 'failed' && found)) download();
    else check(true);
  }

  function setChannel(c) {
    if (c === S.channel) return;
    S.channel = c;
    // Whoever tests has the details ready when something goes wrong; the row below turns them off.
    if (c === 'dev') S.verbose = true;
    S.bad = '';
    found = null;
    save();
    put(K_BUNDLE, null);
    keep(null);
    put(K_TRY, null);
    log('channel: ' + c);
    state = '';
    check(true);
  }

  // ---------------------------------------------------------------- Settings → Version & updates

  function ltr(v) { return '\u200e' + v + '\u200e'; }
  function words(ar) {
    var v = found ? ltr(found.version) : '';
    return ar ? {
      section: 'الإصدار والتحديث', update: 'تحديث أفنون',
      help: { '': 'اضغط OK للبحث عن تحديث.', checking: 'جارٍ البحث…', latest: 'هذا أحدث إصدار.', none: 'لا إصدار في هذه القناة بعد.', available: 'الإصدار ' + v + ' متاح. اضغط OK لتنزيله.',
        downloading: 'جارٍ تنزيل ' + v + '…', ready: 'الإصدار ' + ltr(nextVersion()) + ' جاهز. اضغط OK لتشغيله الآن.', offline: 'تعذّر الوصول إلى GitHub. حاول لاحقًا.',
        failed: 'تعذّر التنزيل. اضغط OK للمحاولة مجددًا.', 'package': 'الإصدار ' + v + ' يحتاج تثبيت الحزمة الجديدة من GitHub.' },
      channel: 'قناة التحديث', channels: ['المستقرة', 'التجريبية'], channelHelp: 'التجريبية تصلها التغييرات أولًا، وقد يكون فيها أخطاء.',
      auto: 'التنزيل التلقائي', autoHelp: 'يُنزَّل التحديث وحده، ويعمل عند فتح أفنون في المرة التالية.',
      verbose: 'سجل مفصّل', verboseHelp: 'يسجّل الأزرار والشاشات أيضًا، لتتبّع الأخطاء.',
      store: 'متجر LG', storeSoon: 'قريبًا', storeNow: 'متاح', storeHelp: S.inStore ? 'أفنون متاح في متجر LG: ثبّته منه ليبقى بعد انتهاء وضع المطوّر.' : 'يحذف التلفاز هذه النسخة عند انتهاء وضع المطوّر. ثبّته من المتجر حين يتوفر.',
      log: 'السجل', logHelp: 'آخر ما حدث في أفنون. يبقى على هذا التلفاز ولا يُرسل.', show: 'عرض', keys: '▲▼ تمرير   ·   رجوع: إغلاق'
    } : {
      section: 'Version & updates', update: 'Afnon updates',
      help: { '': 'Press OK to look for an update.', checking: 'Checking…', latest: 'This is the latest version.', none: 'No version on this channel yet.', available: 'Version ' + v + ' is available. Press OK to download it.',
        downloading: 'Downloading ' + v + '…', ready: 'Version ' + ltr(nextVersion()) + ' is ready. Press OK to start it now.', offline: "Couldn't reach GitHub. Try again later.",
        failed: "The download didn't finish. Press OK to try again.", 'package': 'Version ' + v + ' needs the new package from GitHub installed.' },
      channel: 'Update channel', channels: ['Stable', 'Test'], channelHelp: 'Test gets changes first, and may have bugs.',
      auto: 'Download by itself', autoHelp: 'An update is downloaded by itself and starts the next time Afnon opens.',
      verbose: 'Detailed log', verboseHelp: 'Also logs keys and screens, to track down bugs.',
      store: 'LG Content Store', storeSoon: 'Soon', storeNow: 'Available', storeHelp: S.inStore ? 'Afnon is in the LG Content Store: install it there, so it stays after Developer Mode ends.' : 'The TV removes this copy when Developer Mode ends. Install it from the store once it is there.',
      log: 'Log', logHelp: 'What Afnon did last. It stays on this TV and is never sent.', show: 'Show', keys: '▲▼ Scroll   ·   Back: Close'
    };
  }

  /** The section's rows, in the shape app.js's rowsFor gives (kinds are its VALUE, SEG and TOGGLE). */
  function rows(kinds, ar) {
    function w() { return words(ar()); }
    return [
      { kind: kinds.VALUE, label: function () { return w().update; }, help: function () { return w().help[state]; },
        value: function () { return ltr(running); }, open: press },
      { kind: kinds.SEG, label: function () { return w().channel; }, help: function () { return w().channelHelp; }, segs: function () { return w().channels; },
        selected: function () { return S.channel === 'dev' ? 1 : 0; }, select: function (i) { setChannel(i === 1 ? 'dev' : 'stable'); } },
      { kind: kinds.TOGGLE, label: function () { return w().auto; }, help: function () { return w().autoHelp; }, on: function () { return S.auto; },
        set: function (b) { S.auto = b; save(); } },
      { kind: kinds.TOGGLE, label: function () { return w().verbose; }, help: function () { return w().verboseHelp; }, on: function () { return S.verbose; },
        set: function (b) { S.verbose = b; save(); log('detailed log ' + (b ? 'on' : 'off')); } },
      { kind: kinds.VALUE, label: function () { return w().log; }, help: function () { return w().logHelp; }, value: function () { return w().show; },
        open: function () { showLog(w()); }, hint: function () { return 'OK  ' + w().show; } },
      { kind: kinds.VALUE, label: function () { return w().store; }, help: function () { return w().storeHelp; },
        value: function () { return S.inStore ? w().storeNow : w().storeSoon; }, open: function () { if (S.inStore) app.openStore(); },
        hint: function () { return S.inStore ? 'OK  ' + (ar() ? 'فتح' : 'Open') : ''; } }
    ];
  }

  // ---------------------------------------------------------------- the log on screen

  var view = null;
  function showLog(w) {
    closeLog();
    view = document.createElement('div');
    view.id = 'devlog';
    view.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:1000;box-sizing:border-box;padding:56px 96px;background:#0b0d14;color:#e9e1d0';
    var head = document.createElement('div');
    head.style.cssText = 'font-size:32px;height:64px';
    head.textContent = w.log + '   ' + ltr(running);
    var body = document.createElement('div');
    body.dir = 'ltr';
    body.style.cssText = 'height:820px;overflow:hidden;font:20px/30px monospace;text-align:left;white-space:pre-wrap;word-break:break-word';
    body.textContent = lines.join('\n');
    var foot = document.createElement('div');
    foot.style.cssText = 'font-size:24px;margin-top:24px';
    foot.textContent = w.keys;
    view.appendChild(head);
    view.appendChild(body);
    view.appendChild(foot);
    document.getElementById('stage').appendChild(view);
    body.scrollTop = body.scrollHeight;
    view._body = body;
    view.addEventListener('wheel', function (e) { body.scrollTop += e.deltaY > 0 ? 180 : -180; e.stopPropagation(); });
    view.addEventListener('click', function (e) { e.stopPropagation(); closeLog(); });
  }
  function closeLog() {
    if (!view) return;
    view.parentNode.removeChild(view);
    view = null;
  }
  // Before the page's own key handler, while the log is open.
  window.addEventListener('keydown', function (e) {
    if (!view) return;
    if (e.keyCode === 38 || e.keyCode === 40) view._body.scrollTop += e.keyCode === 38 ? -420 : 420;
    else if (e.keyCode === 461 || e.keyCode === 27 || e.keyCode === 8 || e.keyCode === 13) closeLog();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // ---------------------------------------------------------------- what app.js uses

  window.AfnonDev = {
    /** The page's last act when it starts: { changed(): draw the rows again, reload(): start again in Settings, openStore() }. */
    attach: function (a) { app = a; },
    section: function (ar) { return words(ar).section; },
    rows: rows,
    log: log,
    detail: function (s) { if (S.verbose) log(s); },
    /** Another screen came up (the call to prayer, say): the log gets out of its way. */
    screen: function (name) { closeLog(); if (S.verbose) log('screen ' + name); },
    /** Something for the user to do in the section: its dot. */
    waiting: function () { return state === 'ready' || state === 'available' || state === 'package'; },
    /** Every hour on the test channel, every six on the stable one, or now. */
    look: look,
    status: function () { return { running: running, next: nextVersion(), state: state, channel: S.channel, base: BASE, lines: lines }; }
  };

  start();
})();
