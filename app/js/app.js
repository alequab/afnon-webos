/*
 * Afnon for LG webOS TV: the page. Home (the arch, today's six times, the radio), Prayer day with the Qibla,
 * the day in detail, Settings, and the call to prayer. Ported from the Android app's MainActivity, PrayerDayActivity,
 * DayTimesActivity, SettingsActivity, NowActivity and AfnonDream.
 *
 * Rules for this TV (webOS 5, Chromium 68, ~320 MB free): ES5 only; every screen is built once, the first time
 * it opens, and then shown or hidden; the countdown changes one text node a second; only transform and opacity
 * animate. Focus is a class ("f") moved by our own D-pad map, as on Android (FocusMap.dc.html, swapped in RTL).
 * The service (tv.afnon.lg.service) does everything that must happen while the page is closed.
 */
(function () {
  'use strict';

  var P = window.Prayer, Text = window.Text, DATA = window.AfnonData, Q = window.AfnonQuran;
  /** Only in the GitHub package (dev/boot.js): its update channels and log. Null in the LG Content Store's. */
  var DEV = window.AfnonDev || null;
  var TV = typeof window.PalmServiceBridge === 'function' || typeof window.PalmServiceBridge === 'object';
  var SVC = 'luna://tv.afnon.lg.service/';
  var SVG = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink';
  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 461 };
  var FAJR = 0, SUNRISE = 1, DHUHR = 2, ASR = 3, MAGHRIB = 4, ISHA = 5;
  /** Minutes before a prayer when the arch switches to its approaching outline (Tokens.APPROACH_MIN). */
  var APPROACH_S = 15 * 60;
  /** How long after a prayer time the call or announcement may still happen (Reminders.CALL_WINDOW_MS). */
  var CALL_WINDOW_MS = 120000;
  /** "When the adhan ends" with no adhan playing: close after this instead (NowActivity.NO_ADHAN_CLOSE_MS). */
  var NO_ADHAN_CLOSE_MS = 60000;

  var started = Date.now();
  var stage = document.getElementById('stage');
  var html = document.documentElement;

  // In a desktop browser: the TV's objects stubbed, launch params from the query string.
  var PS = window.PalmSystem || {
    launchParams: JSON.stringify(queryParams()), locale: navigator.language, timeFormat: '',
    activate: function () {}, deactivate: function () {}, platformBack: function () {}
  };

  function queryParams() {
    var o = {};
    location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      o[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '1' : decodeURIComponent(kv.slice(i + 1));
    });
    return o;
  }

  // ---------------------------------------------------------------- luna

  var bridges = [];
  function luna(uri, params, cb) {
    if (!TV) {
      if (window.console) console.log('luna', uri, JSON.stringify(params || {}).slice(0, 200));
      if (cb) setTimeout(function () { cb({ returnValue: true, stub: true }); }, 0);
      return;
    }
    var b = new PalmServiceBridge();
    bridges.push(b);
    b.onservicecallback = function (m) {
      var i = bridges.indexOf(b);
      if (i >= 0) bridges.splice(i, 1);
      var r;
      try { r = JSON.parse(m); } catch (e) { r = { returnValue: false }; }
      if (cb) cb(r);
    };
    b.call(uri, JSON.stringify(params || {}));
  }
  function note(s) {
    if (DEV) DEV.log(s);
    luna(SVC + 'note', { text: s });
  }

  // ---------------------------------------------------------------- settings (localStorage "afnon")

  var DEFAULTS = {
    locale: 'system', digits: '', clock: 'system', city: 'cairo', method: null, madhab: 'shafi', hijri: 0,
    facing: -1, remind: 15, remindVoice: true, announce: true, adhan: true, callClose: 10,
    bells: [1, 0, 1, 1, 1, 1], voice: 'alafasy', voiceFajr: 'chebae_fajr', station: 'ksa_quran', radioResume: true,
    radioDark: 0, night: false, liveQuality: 480,
    // Minutes added to Fajr, Sunrise, Dhuhr, Asr, Maghrib and Isha (Settings → Adjust the times).
    adjust: [0, 0, 0, 0, 0, 0],
    // Minutes before the current prayer's time ends for «أوشك وقت صلاة … على الانتهاء»; 0 is off.
    endRemind: 15,
    // Which voluntary fasts remind before them: one bit per switch (Prayer.fastKind).
    fasts: 127,
    // The fast's card once per prayer: its Hijri date and the prayer ("1448-6-13:4"); the first card per fast is
    // the full one (fastFull, its date), the later ones short. Home's chip is gold until opened (fastOpened).
    fasted: '', fastFull: '', fastOpened: '',
    // The day in detail's look: 0 half circle, 1 one prayer at a time, 2 day band (OK turns through them).
    dayShape: 0,
    // Settings → Display → Screen and text size: percent, inches (0: what the TV says, else 55) and metres.
    textSize: 100, screenIn: 0, distance: 3,
    // The colour scheme (THEMES); what the dim screen shows (SAVER), whether the time stands under a verse, and the
    // verse each order goes on from ("surah:ayah").
    theme: 0, saver: 0, saverTime: true, verse: '1:1', verseRev: '96:1'
  };
  /** The very first start: Home then opens the text size once. */
  var FRESH = false;
  try { FRESH = localStorage.getItem('afnon') === null; } catch (e) { /* no storage: never asked */ }
  var LOCALES = ['system', 'ar', 'en', 'id'];
  /** The colour schemes (html.th-… in the stylesheet), in Text.themes' order; the first is the page's own. */
  var THEMES = ['', 'emerald', 'deep-emerald', 'turquoise', 'burgundy', 'plum', 'kiswa'];
  /** Each scheme's ground and raised colour, for its sample in the list. */
  var SAMPLES = [['#0C1B33', '#1A3360'], ['#003C1F', '#015C32'], ['#012213', '#004027'], ['#002A33', '#044754'],
    ['#3A0F16', '#671826'], ['#30142E', '#562253'], ['#1B1B1B', '#353535']];
  /** What the dim screen shows, in Text.savers' order. */
  var SAVER = { PRAYER: 0, MUSHAF: 1, REVELATION: 2, DAY: 3 };
  var S = loadSettings();

  function loadSettings() {
    var o = {}, s = {};
    try { o = JSON.parse(localStorage.getItem('afnon') || '{}') || {}; } catch (e) { o = {}; }
    for (var k in DEFAULTS) s[k] = o[k] !== undefined ? o[k] : DEFAULTS[k];
    if (LOCALES.indexOf(s.locale) < 0) s.locale = DEFAULTS.locale;
    if (!s.bells || s.bells.length !== 6) s.bells = DEFAULTS.bells.slice();
    if (!s.adjust || s.adjust.length !== 6) s.adjust = DEFAULTS.adjust.slice();
    return s;
  }
  function saveSettings() {
    try { localStorage.setItem('afnon', JSON.stringify(S)); } catch (e) { /* private mode: this session only */ }
  }

  // ---------------------------------------------------------------- language, clock, place

  var t, rtl, h24, city, clock;
  /** The text sizes offered (percent); 115 is the most every screen was checked at. */
  var TEXT_STEPS = [100, 108, 115];
  /** A size under 60px in the viewer's text size (as the stylesheet's own). */
  function fs(px) { return 'calc(' + px + 'px * var(--ts))'; }
  var tvLocale = String(PS.locale || navigator.language || 'en');

  function tvH24() {
    var f = String(PS.timeFormat || '');
    if (/24/.test(f)) return true;
    if (/12/.test(f)) return false;
    // The engine's first answer takes 55 ms of the start on the TV: kept for this language and this engine.
    var key = tvLocale + '|' + navigator.userAgent + '|', kept = localGet('afnon-h24') || '';
    if (kept.slice(0, -1) === key) return kept.slice(-1) === '1';
    var h = false;
    try { h = new Intl.DateTimeFormat(tvLocale, { hour: 'numeric' }).resolvedOptions().hour12 === false; } catch (e) { return false; }
    localSet('afnon-h24', key + (h ? '1' : '0'));
    return h;
  }

  /** Everything that follows from the settings: Text, direction, 12/24 h, the city and its clock. */
  function derive() {
    var ar = S.locale === 'system' ? /^ar/i.test(tvLocale) : S.locale === 'ar';
    var id = S.locale === 'system' ? /^(id|in)\b/i.test(tvLocale) : S.locale === 'id';
    var eastern = S.digits === '' ? ar : S.digits === 'eastern';
    rtl = ar;
    h24 = S.clock === 'system' ? tvH24() : S.clock === '24';
    city = P.cityById(S.city);
    // cityclock=1 (desktop previews and screenshots): the city's own clock even where the browser has another zone.
    clock = launchParams().cityclock ? new P.Clock(city, false) : P.clockFor(city);
    t = new Text(ar, eastern, id);
    t.cityName = t.cityOf(city);
    html.lang = ar ? 'ar' : id ? 'id' : 'en';
    html.dir = ar ? 'rtl' : 'ltr';
    html.className = (h24 ? 'h24' : 'h12') + (S.night ? ' night' : '') + (ar && !eastern ? ' latn' : '') + (THEMES[S.theme] ? ' th-' + THEMES[S.theme] : '');
    html.style.setProperty('--ts', TEXT_STEPS.indexOf(S.textSize) < 0 ? 1 : S.textSize / 100);
  }

  /** Night mode: one class on <html> swaps the colour set (css/afnon.css); nothing is rebuilt. */
  function setNight(on) {
    S.night = !!on;
    saveSettings();
    html.classList.toggle('night', S.night);
    if (home.nightIcon) {
      setIcon(home.nightIcon, S.night ? 'sun' : 'night');
      setText(home.nightName, S.night ? t.nightOff() : t.nightOn());
    }
    if (cur === home.night) home.night._focus();
    if (screen === set) refreshSettings();
  }

  function method() { return S.method || city.method; }

  // ---------------------------------------------------------------- the prayer day (PrayerDay.java)

  /** The Umm al-Qura date of a calendar day (month 0-based), as Android's ICU IslamicCalendar gives it. */
  var hijriOf = P.hijriOf;

  /** One moment's view of the day: the six times, the current and next prayer, Friday, Ramadan, the Qibla. */
  function dayAt(now) {
    var s = { method: method(), madhab: S.madhab, adjust: S.adjust };
    // In a northern summer Isha, and in Iceland Maghrib too, comes after midnight: until then it is still yesterday's day.
    var late = now < P.timesFor(s, clock, now, -1)[ISHA] ? -1 : 0;
    var today = P.timesFor(s, clock, now, late), tomorrow = P.timesFor(s, clock, now, late + 1);
    var times = today.slice(), latest = -1, next = -1, i;
    for (i = 0; i < 6; i++) if (times[i] <= now) latest = i;
    for (i = 0; i < 6; i++) if (i !== SUNRISE && times[i] > now) { next = i; break; }
    if (next < 0) { next = FAJR; times[FAJR] = tomorrow[FAJR]; }
    var wall = clock.wall(late ? clock.dayStart(now, -1) + 43200000 : now);
    // The Hijri day begins at Maghrib: from then until midnight the date and weekday are the next day's (Friday
    // evening is ليلة السبت). Ramadan follows it, so its first night has a suhoor and the night of Eid has none.
    var eve = now >= today[MAGHRIB] ? 1 : 0;
    var h = hijriOf(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + eve + (S.hijri | 0));
    var weekday = (wall.getUTCDay() + eve) % 7;
    // Whether the calendar day itself is fasted (30 Sha'ban's Maghrib is no iftar), and the next one.
    function fasted(n) { return hijriOf(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + n + (S.hijri | 0)).month === 8; }
    var toRamadan = P.daysToRamadan(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + eve + (S.hijri | 0));
    return {
      times: times, nowIndex: latest === SUNRISE ? -1 : latest, nextIndex: next, nextTime: times[next],
      suhoorEnd: today[FAJR] > now ? today[FAJR] : tomorrow[FAJR],
      // Jumu'ah is the Friday noon prayer: it names Dhuhr on Friday until its Maghrib, when the Hijri Saturday
      // begins and the strip says الظهر again (Afnon's TCL build). Surat al-Kahf follows the Hijri Friday,
      // Thursday's Maghrib to Friday's.
      friday: wall.getUTCDay() === 5 && !eve, kahf: weekday === 5, weekday: weekday,
      hijriDay: h.day, hijriMonth: h.month, hijriYear: h.year, ramadan: h.month === 8, toRamadan: toRamadan,
      ramadanDay: fasted(0), ramadanTomorrow: fasted(1),
      qibla: P.qibla(city.lat, city.lng), wall: wall
    };
  }

  /** Whether a prayer's adhan comes: the adhan is on, and so is the prayer's own bell. */
  function adhanIsOn(i) { return !!(S.adhan && S.bells[i]); }

  function names(day) {
    var n = t.prayerNames();
    if (day.friday) n[DHUHR] = t.jumuah();
    return n;
  }
  /** The Hijri date with its weekday, which turns at Maghrib with it ("السبت 13 جمادى الأولى 1448 هـ"). */
  function hijriText(day) {
    return t.d(t.weekdays()[day.weekday] + ' ' + day.hijriDay + ' ' + t.hijriMonths()[day.hijriMonth] + ' ' +
      day.hijriYear + t.hijriSuffix());
  }

  // ---------------------------------------------------------------- DOM helpers

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  /** Places at a design rect measured from the start edge, so Arabic mirrors it (Screen.place). */
  function place(e, x, y, w, h) {
    e.style.position = 'absolute';
    e.style.top = y + 'px';
    e.style[rtl ? 'right' : 'left'] = x + 'px';
    if (w != null) e.style.width = w + 'px';
    if (h != null) e.style.height = h + 'px';
    return e;
  }
  /** Measured from the end edge (Screen.placeEnd). */
  function placeEnd(e, inset, y, w, h) {
    e.style.position = 'absolute';
    e.style.top = y + 'px';
    e.style[rtl ? 'left' : 'right'] = inset + 'px';
    if (w != null) e.style.width = w + 'px';
    if (h != null) e.style.height = h + 'px';
    return e;
  }
  /** Changes a text only when it differs, as one text node. */
  function setText(e, s) {
    s = s == null ? '' : String(s);
    if (e._t === s) return;
    e._t = s;
    if (e.childNodes.length === 1 && e.firstChild.nodeType === 3) e.firstChild.nodeValue = s;
    else e.textContent = s;
  }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVG, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function icon(name, size, stroke, extra) {
    var s = svgEl('svg', { viewBox: '0 0 24 24', 'class': 'ic' + (extra ? ' ' + extra : ''), width: size, height: size });
    s.style.strokeWidth = stroke;
    var u = svgEl('use', {}, s);
    u.setAttributeNS(XLINK, 'href', '#i-' + name);
    return s;
  }
  function setIcon(s, name) {
    if (s._i === name) return;
    s._i = name;
    s.firstChild.setAttributeNS(XLINK, 'href', '#i-' + name);
  }
  /** A clock time: the digits and, in 12-hour, a smaller marker (ص/م, AM/PM). */
  function timeEl(parent, cls) {
    var e = el('span', cls, parent);
    e.appendChild(document.createTextNode(''));
    el('span', 'm', e).appendChild(document.createTextNode(''));
    return e;
  }
  function setTime(e, ms) {
    var p = t.clockParts(clock.wall(ms), h24);
    var key = p.hm + '|' + p.marker;
    if (e._t === key) return;
    e._t = key;
    e.firstChild.nodeValue = p.marker ? p.hm + ' ' : p.hm;
    e.lastChild.firstChild.nodeValue = p.marker;
  }
  function clockText(ms) { return t.clock(clock.wall(ms), h24); }

  /** The key hints along the bottom, 40px apart. */
  function hintsEl(parent, x, y) {
    var e = place(el('div', 'hints', parent), x, y);
    for (var i = 0; i < 3; i++) el('span', null, e);
    return e;
  }
  function setHints(e, list) {
    for (var i = 0; i < 3; i++) {
      var s = e.childNodes[i];
      setText(s, list[i] || '');
      s.style.display = list[i] ? '' : 'none';
    }
  }

  /**
   * One line at px (in the viewer's text size), or as much smaller as room asks, down to floor; only then is it cut.
   * Measured on a canvas, so nothing is laid out. font: "500 Xpx Alexandria". Until the font has loaded the widths are
   * the fallback's, so what is built before that is fitted again then (refit).
   */
  var fitted = [];
  function fit(e, px, floor, room, font) {
    var ts = TEXT_STEPS.indexOf(S.textSize) < 0 ? 1 : S.textSize / 100, size = px * ts, s = e.textContent;
    e._fit = [px, floor, room, font];
    if (fitted && fitted.indexOf(e) < 0) fitted.push(e);
    while (size > floor && fontWidth(s, size, font) > room - 1) size = Math.max(floor, size - 0.5);
    e.style.fontSize = size === px * ts ? '' : size + 'px';
  }
  function refit() {
    var list = fitted || [];
    fitted = null;
    list.forEach(function (e) { if (e._fit && document.body.contains(e)) fit(e, e._fit[0], e._fit[1], e._fit[2], e._fit[3]); });
  }
  function fontWidth(s, px, font) {
    textWidth('', px);   // makes the canvas
    measure.font = font.replace('X', px);
    return measure.measureText(s).width;
  }

  // ---------------------------------------------------------------- focus

  var cur = null;
  function focus(e) {
    if (!e || cur === e) return;
    if (opening) { still(cur); still(e); }
    if (cur) cur.classList.remove('f');
    cur = e;
    e.classList.add('f');
    if (e._focus) e._focus();
  }
  function blur() {
    if (cur) cur.classList.remove('f');
    cur = null;
  }
  /** Whether focus can go back to e: still on the page and on screen (a card may have closed, a list or tile gone). */
  function usable(e) {
    return !!e && document.body.contains(e) && !e.closest('.screen:not(.on)') && !!e.offsetParent && e.style.visibility !== 'hidden';
  }

  // ---------------------------------------------------------------- what comes up by itself

  /**
   * The call to prayer, and Home's reminder and fasting cards, come up by themselves. For this long the keys and the
   * pointer do nothing there and no button is lit: they were meant for what was on. An OK pressed just then stopped the
   * adhan as it began, or closed a card unread (Afnon's Screen.PAUSE_MS). For a call that opens before its screen is seen,
   * it starts again then (reveal, visibilitychange).
   */
  var PAUSE_MS = 2500;
  /** What gets the focus once the pause is over; null when there is no pause. */
  var pauseFor = null, pauseTimer = 0;
  function pauseKeys(e) {
    blur();
    pauseFor = e;
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(function () {
      var to = pauseFor;
      pauseFor = null;
      if (usable(to)) focus(to);
    }, PAUSE_MS);
  }

  /**
   * The second half of a double press: for this long after a screen, a list, a card, the call or a dark screen comes or goes, OK
   * and clicks do nothing, as they were meant for what was there. They stopped the radio, switched every adhan off, or picked a
   * city nobody had seen. After something that went by itself it is longer: that press was on its way.
   */
  var DOUBLE_MS = 400, GONE_MS = 1000, settled = { at: 0, drawn: 0, n: 0 };
  /** Counted from when it has been drawn once: on a TV that can take longer than the pause itself, and the press waits behind it. */
  function settle(ms) {
    var n = ++settled.n;
    function from() { settled.at = Math.max(settled.at, performance.now() + (ms || DOUBLE_MS)); }
    from();
    settled.drawn = performance.now() + 2000;   // at the latest
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        from();
        if (n === settled.n) settled.drawn = 0;
      });
    });
  }
  function settling() { return performance.now() < Math.max(settled.at, settled.drawn); }

  // ---------------------------------------------------------------- screens

  var screens = {}, screen = null;
  /** Home is built but not laid out until its fonts are in (see reveal, at the start). */
  var waiting = false;
  /** No transitions on e until it has been drawn once: a new screen appears as it is (css .still). */
  var opening = false;
  function still(e) {
    if (!e || e.classList.contains('still')) return;
    e.classList.add('still');
    requestAnimationFrame(function () { requestAnimationFrame(function () { e.classList.remove('still'); }); });
  }
  function show(name) {
    var s = screens[name];
    if (!s.built) { s.build(); s.built = true; }
    opening = screen !== s;
    if (opening) still(s.el);
    if (screen && screen !== s) {
      screen.el.classList.remove('on');
      if (screen.hide) screen.hide();
    }
    screen = s;
    if (DEV) DEV.screen(name);
    s.el.classList.add('on');
    if (s.show) s.show();
    if (opening) settle();
    opening = false;
    tellService();
    tick(true);
  }

  // ---------------------------------------------------------------- the arch (Screen.buildArch)

  /** The mihrab: a 600×900 pointed arch at scale k (design/Home.dc.html path). */
  function archD(k) {
    function p(x, y) { return (x * k).toFixed(1) + ' ' + (y * k).toFixed(1); }
    return {
      outer: 'M' + p(0, 900) + 'L' + p(0, 330) + 'C' + p(0, 170) + ' ' + p(140, 70) + ' ' + p(300, 0) +
        'C' + p(460, 70) + ' ' + p(600, 170) + ' ' + p(600, 330) + 'L' + p(600, 900) + 'Z',
      inner: 'M' + p(18, 900) + 'L' + p(18, 334) + 'C' + p(18, 184) + ' ' + p(150, 92) + ' ' + p(300, 22) +
        'C' + p(450, 92) + ' ' + p(582, 184) + ' ' + p(582, 334) + 'L' + p(582, 900)
    };
  }
  function archSvg(parent, x, y, w, h, k, cls) {
    var s = svgEl('svg', { width: w, height: h, 'class': 'arch' + (cls ? ' ' + cls : '') }, parent);
    s.style.overflow = 'hidden';
    var d = archD(k);
    svgEl('path', { d: d.outer, 'class': 'fillp' }, s);
    svgEl('path', { d: d.inner, 'class': 'inner' }, s);
    svgEl('path', { d: d.outer, 'class': 'edge' }, s);
    place(s, x, y);
    return s;
  }

  function buildArch(parent, infoTop, subSize, subGap, sub2Color, sub2Gap) {
    var a = { state: '' };
    a.svg = archSvg(parent, 96, 120, 600, 900, 1, '');
    var verse = place(el('div', 'sacred verse center', parent), 156, 238, 480);
    verse.style.whiteSpace = 'pre-line';
    verse.textContent = 'إِنَّ الصَّلَاةَ كَانَتْ\nعَلَى الْمُؤْمِنِينَ\nكِتَابًا مَّوْقُوتًا';
    var ref = place(el('div', 'mist center', parent, t.ref()), 156, 410, 480);
    ref.style.fontSize = fs(20);
    var rule = place(el('div', null, parent), 336, 460, 120, 2);
    rule.style.background = 'var(--gold)';
    rule.style.opacity = '0.6';
    var info = place(el('div', 'archinfo', parent), 136, infoTop, 520);
    a.label = el('div', 'lbl caps mist', info);
    a.name = el('div', 'name dispb', info);
    a.count = el('div', 'count disp num tnum ltr', info);
    a.sub = el('div', 'sub', info);
    a.sub.style.fontSize = fs(subSize);
    a.sub.style.marginTop = subGap + 'px';
    a.sub2 = el('div', 'sub2', info);
    a.sub2.style.fontSize = fs(24);
    a.sub2.style.color = sub2Color;
    a.sub2.style.marginTop = sub2Gap + 'px';
    return a;
  }

  /** mm:ss under an hour at 150px, h:mm:ss above at 120px; gold-200 outline inside the last 15 minutes. */
  /**
   * calm (Home, a screen always on in the room): the seconds show only in the last APPROACH_S, when the arch turns
   * to its approaching gold; before that the count is h:mm (0:39 too), rounded up, so nothing moves every second
   * (Afnon's design review). Prayer day keeps its seconds.
   */
  function renderCountdown(a, day, now, focused, calm) {
    var left = Text.secondsUntil(day.nextTime, now);
    var seconds = !calm || left <= APPROACH_S, shown = seconds ? left : Math.ceil(left / 60) * 60;
    var count = t.d(seconds ? Text.duration(left, true)
      : Math.floor(shown / 3600) + ':' + ('0' + Math.floor((shown % 3600) / 60)).slice(-2));
    setText(a.count, count);
    var hours = shown >= 3600;
    if (a.hours !== hours) { a.hours = hours; a.count.classList.toggle('h', hours); a.head = null; }
    // Marcellus has no tabular digits (its 0 is nearly three 1s wide), so a centred countdown would sway every
    // second. It starts where the text is centred with average-width seconds, set again only when something
    // before the seconds changes: a digit that isn't changing never moves (Screen.renderCountdown).
    if (!marcellusDigits()) {
      if (a.head !== '') { a.head = ''; a.count.style.paddingLeft = ''; a.count.style.fontSize = ''; }
    } else {
      var head = seconds ? count.slice(0, -2) : count;
      if (head !== a.head) {
        // Ten hours or more ("10:00:00" is 575px at 120px) would overflow the 520px arch: a little smaller until it
        // fits (Afnon's TCL fix). Measured with the minutes and seconds as zeros, the widest digit in Marcellus, so
        // the size changes at most when the hour does, never every second.
        var px = hours ? 120 : 150, zeros = textWidth(count.replace(/[0-9]{2}:[0-9]{2}$/, '00:00'), px);
        if (zeros > 500) px = Math.floor(px * 500 / zeros);
        a.count.style.fontSize = px === (hours ? 120 : 150) ? '' : px + 'px';
        // Without seconds nothing moves, so its own width centres it (10:00 is much wider than the average); with them,
        // room is kept for two zeros at the end.
        var w = seconds ? textWidth(head, px) + textWidth('0123456789', px) / 5 : textWidth(count, px);
        var most = seconds ? textWidth(head + '00', px) : w;
        a.count.style.paddingLeft = Math.max(0, Math.round(Math.min((520 - w) / 2, 520 - most - 1))) + 'px';
        // Until the font has loaded, the width is the fallback's: measure again next second.
        a.head = document.fonts && document.fonts.status !== 'loaded' ? null : head;
      }
    }
    var st = left <= APPROACH_S ? 'near' : focused ? 'focused' : '';
    if (a.state !== st) { a.state = st; a.svg.setAttribute('class', 'arch ' + st); }
    return left;
  }

  /** Whether the big numbers are in Marcellus: English, or Arabic with Western digits (html.latn). */
  function marcellusDigits() { return !t.ar || !t.eastern; }

  var measure = null;
  /** The width of s in Marcellus (Amiri for what it lacks) at px, from a canvas: no layout. */
  function textWidth(s, px) {
    if (!measure) measure = document.createElement('canvas').getContext('2d');
    measure.font = px + 'px Marcellus, Amiri, serif';
    return measure.measureText(s).width;
  }

  // ---------------------------------------------------------------- sound: one radio player, one for the rest

  var radioA = document.getElementById('radioPlayer');
  var soundA = document.getElementById('soundPlayer');

  // skip: how many stations past the chosen one are playing instead, because the ones before it were down; it
  // lasts until the radio stops or another station is chosen, and the chosen station stays saved. settled: one has played
  // since, or a whole round failed (then it is the network): from there the same station is tried again.
  var Radio = { OFF: 0, CONNECTING: 1, PLAYING: 2, RETRYING: 3, PAUSED: 4, state: 0, wanted: false, failures: 0, timer: 0, since: 0, skip: 0, settled: false, gen: 0, listeners: [] };
  var SKIP_AFTER = 2;

  function stationIndex() {
    for (var i = 0; i < DATA.STATIONS.length; i++) if (DATA.STATIONS[i].id === S.station) return i;
    return 0;
  }
  function station() { return DATA.STATIONS[(stationIndex() + Radio.skip) % DATA.STATIONS.length]; }

  function radioSet(s) {
    if (Radio.state === s) return;
    Radio.state = s;
    for (var i = 0; i < Radio.listeners.length; i++) Radio.listeners[i](s);
  }
  function radioRelease() {
    clearTimeout(Radio.timer);
    Radio.gen++;
    if (radioA.getAttribute('src')) {
      radioA.pause();
      radioA.removeAttribute('src');
      radioA.load();
    }
  }
  function radioConnect() {
    clearTimeout(Radio.timer);
    if (!Radio.wanted) return;
    radioRelease();
    radioSet(Radio.failures ? Radio.RETRYING : Radio.CONNECTING);
    Radio.since = Date.now();
    Radio.moves = 0;
    radioA.src = station().url;
    // Only this connection's own failure: play() of the station before it is rejected too (AbortError) when another
    // is picked while it was still connecting, and that made the new one wait 3 s and connect again.
    var gen = Radio.gen, p = radioA.play();
    if (p && p.catch) p.catch(function (e) { if (Radio.wanted && gen === Radio.gen) radioRetry('play: ' + e.name); });
    // A stream that never starts counts as a drop.
    Radio.timer = setTimeout(function () { if (Radio.state !== Radio.PLAYING) radioRetry('no sound after 25 s'); }, 25000);
  }
  /**
   * Waits a little longer each time (3 s, 6 s … up to 30 s) and tries again, for as long as it is wanted. A station
   * that fails twice before it ever played is down: the next one plays instead. Once round the list and it is the
   * network: back to the chosen one.
   */
  function radioRetry(why) {
    radioRelease();
    if (!Radio.wanted) return;
    Radio.failures++;
    note('radio ' + station().id + ' retry ' + Radio.failures + ': ' + why);
    if (Radio.failures >= SKIP_AFTER && !Radio.settled) {
      Radio.skip = (Radio.skip + 1) % DATA.STATIONS.length;
      if (!Radio.skip) Radio.settled = true;
      Radio.failures = 0;
      note('radio moves on to ' + station().id);
      radioSet(Radio.CONNECTING);
      for (var k = 0; k < Radio.listeners.length; k++) Radio.listeners[k](Radio.state);
      Radio.timer = setTimeout(radioConnect, 500);
      return;
    }
    radioSet(Radio.RETRYING);
    Radio.timer = setTimeout(radioConnect, Math.min(30000, 3000 * Radio.failures));
  }
  function radioStart() {
    if (Radio.wanted) return;
    liveStop();
    Radio.wanted = true;
    Radio.failures = 0;
    Radio.skip = 0;
    Radio.settled = false;
    radioConnect();
  }
  function radioStop() {
    Radio.wanted = false;
    Radio.skip = 0;
    radioRelease();
    radioSet(Radio.OFF);
  }
  function radioToggle() { if (Radio.wanted) radioStop(); else radioStart(); }
  /** The adhan (or a preview) takes the sound: a live stream can't pause, so drop it and reconnect later. */
  function radioHold() {
    if (!Radio.wanted || Radio.state === Radio.PAUSED) return false;
    radioRelease();
    radioSet(Radio.PAUSED);
    return true;
  }
  function radioResume(resume) {
    if (Radio.state !== Radio.PAUSED) return;
    if (resume) { Radio.failures = 0; radioConnect(); } else radioStop();
  }
  function radioSwitch(i) {
    S.station = DATA.STATIONS[i].id;
    Radio.skip = 0;
    Radio.settled = false;
    saveSettings();
    if (Radio.wanted) { Radio.failures = 0; radioConnect(); }
    for (var k = 0; k < Radio.listeners.length; k++) Radio.listeners[k](Radio.state);
  }
  radioA.addEventListener('playing', function () {
    if (!Radio.wanted) return;
    clearTimeout(Radio.timer);
    if (Radio.state !== Radio.PLAYING) note('radio ' + station().id + ' playing after ' + ((Date.now() - Radio.since) / 1000).toFixed(1) + ' s');
    Radio.failures = 0;
    Radio.settled = true;
    radioSet(Radio.PLAYING);
  });
  radioA.addEventListener('error', function () {
    if (!Radio.wanted || !radioA.getAttribute('src') || !radioA.error) return;
    radioRetry('error ' + radioA.error.code);
  });
  // A live stream never ends; if it does, the connection dropped.
  radioA.addEventListener('ended', function () { if (Radio.wanted) radioRetry('ended'); });

  /**
   * A stream can stop without an error or an end (the network drops): the player just waits. Called once a second while
   * w (Radio or Live) plays: true once its position has stood still for STALL_S. Only after it was seen moving, for a
   * stream whose position the TV doesn't report.
   */
  var STALL_S = 20;
  function stalled(w, media) {
    var at = media.currentTime;
    if (at !== w.at) { w.at = at; w.moves = (w.moves || 0) + 1; w.still = 0; return false; }
    return ++w.still >= STALL_S && w.moves > 5;
  }
  function streamWatch() {
    if (Radio.state === Radio.PLAYING && stalled(Radio, radioA)) radioRetry('stalled');
    if (Live.state === Live.PLAYING && Live.v) {
      if (stalled(Live, Live.v)) liveFail('stalled');
      else if (++Live.good === 30) Live.tries = 0;
    }
  }

  var Sound = { kind: null, onEnd: null, gen: 0 };
  /** The adhan, a voice preview or a spoken clip, on the second player. onEnd(ok) when it ends or fails. */
  function playSound(url, kind, onEnd) {
    stopSound();
    Sound.kind = kind;
    Sound.onEnd = onEnd || null;
    soundA.src = url;
    // This sound's own failure only: the one it replaced is rejected too (AbortError), after this one has started,
    // and stopped it (moving quickly down the adhan voices left silence).
    var gen = ++Sound.gen, p = soundA.play();
    if (p && p.catch) p.catch(function (e) { if (Sound.kind && gen === Sound.gen) { note('sound ' + kind + ' failed: ' + e.name); soundDone(false); } });
  }
  function stopSound() {
    if (!Sound.kind) return;
    Sound.kind = null;
    Sound.onEnd = null;
    soundA.pause();
    soundA.removeAttribute('src');
    soundA.load();
    radioA.volume = 1;
  }
  function soundDone(ok) {
    var cb = Sound.onEnd;
    stopSound();
    if (cb) cb(ok);
  }
  soundA.addEventListener('ended', function () { if (Sound.kind) soundDone(true); });
  soundA.addEventListener('playing', function () {
    if (Sound.kind && Sound.kind !== 'clip') note('sound ' + Sound.kind + ' playing ' + String(soundA.getAttribute('src')).split('/').pop() + ' (' + Math.round(soundA.duration || 0) + ' s long)');
  });
  soundA.addEventListener('error', function () { if (Sound.kind && soundA.getAttribute('src') && soundA.error) soundDone(false); });

  /**
   * A spoken line (Announce.java): before_/now_/end_ + the prayer, jumuah for Friday Dhuhr. The radio is lowered.
   * Jumu'ah is said with Dhuhr's recordings for now (JUMUAH_CLIPS, as in the service): Lutfi Khamis recorded
   * Dhuhr's lines, and Jumu'ah's own are still the old computer voice. There is no end_jumuah at all.
   */
  var CLIPS = ['fajr', null, 'dhuhr', 'asr', 'maghrib', 'isha'];
  var JUMUAH_CLIPS = false;
  // The reminder before the prayer says «حان الآن» in Lutfi Khamis's voice (BEFORE_AS_NOW, as in the service), the
  // maintainer's choice over «اقترب موعد» (the old computer voice).
  var BEFORE_AS_NOW = true;
  function speak(kind, prayer, friday) {
    var name = CLIPS[prayer];
    if (!name || (Sound.kind && Sound.kind !== 'clip')) return;
    if (kind === 'before_' && BEFORE_AS_NOW) kind = 'now_';
    if (JUMUAH_CLIPS && friday && prayer === DHUHR && kind !== 'end_') name = 'jumuah';
    // Lowered after it starts: a clip that replaces another first ends that one, which brings the radio back up.
    playSound('sounds/announce/' + kind + name + '.wav', 'clip', afterLine);
    radioA.volume = 0.3;
    // Once, just after the live video had started, a line never began on the TV: it is given up then.
    var gen = Sound.gen;
    setTimeout(function () { if (gen === Sound.gen && Sound.kind === 'clip' && !soundA.currentTime) soundDone(false); }, 5000);
  }
  /**
   * webOS 5 plays one sound at a time: it pauses the radio or the live video for the line and leaves it paused, silent until the stall
   * was noticed 20 s later. Connected again at once. A TV that mixes the two has paused nothing.
   */
  function afterLine() {
    if (Radio.state === Radio.PLAYING && radioA.paused) radioConnect();
    if (Live.state === Live.PLAYING && Live.v.paused) liveStart(Live.place);
  }

  // ---------------------------------------------------------------- live from Makkah and Madinah (Live.java)

  /**
   * The live video from Makkah and Madinah for Home's panel: Aloula's (aloula.sba.sa, the Saudi Broadcasting
   * Authority) Quran channel (7) and Sunnah channel (6), H.264 and AAC over HLS, which webOS plays in a <video>.
   * Each start asks Aloula's player API for a fresh master playlist (its token lasts minutes, so it is never kept),
   * takes the rendition for the saved quality (S.liveQuality, else the nearest below) and, when it answers, that
   * rendition's live list (three segments) in place of its six-hour DVR list (~3600, 300 KB, read every few
   * seconds). The CDN ties each rendition to the User-Agent that read the master; here both are the page's own.
   * A failure or a drop connects again after 2, 5 and 10 s, then says so. The <video> exists only while one plays, so a stopped one holds no decoder.
   */
  var Live = {
    OFF: 0, CONNECTING: 1, PLAYING: 2, FAILED: 3, CHANNELS: [7, 6],
    API: 'https://aloula.faulio.com/api/v1.1/channels/',
    state: 0, place: -1, gen: 0, renditions: [], height: 0, v: null, timer: 0, since: 0, full: false,
    switching: false, refetched: false, tries: 0, had: false, good: 0, listeners: []
  };
  /** Seconds before each new try. */
  var LIVE_AGAIN = [2, 5, 10];

  function liveGet(url, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url);
    x.timeout = 8000;
    x.onload = function () { cb(x.status === 200 ? x.responseText : null); };
    x.onerror = x.ontimeout = function () { cb(null); };
    x.send();
  }
  function liveSet(s) {
    Live.state = s;
    for (var i = 0; i < Live.listeners.length; i++) Live.listeners[i](s);
  }
  /** The rendition of that height, or the nearest below it, or the lowest there is (renditions lowest first). */
  function liveChoose(h) {
    var pick = Live.renditions[0];
    Live.renditions.forEach(function (r) { if (r.height <= h && r.height > pick.height) pick = r; });
    return pick;
  }

  /** Stops whatever plays (the radio too) and starts Makkah (0) or Madinah (1). */
  function liveStart(which) {
    liveRelease();
    if (Radio.wanted) radioStop();
    Live.place = which;
    Live.renditions = [];
    Live.height = 0;
    Live.switching = Live.refetched = Live.had = false;
    Live.tries = 0;
    Live.since = Date.now();
    liveSet(Live.CONNECTING);
    liveFetch(S.liveQuality);
  }

  /** Reads a fresh master playlist and its renditions, then plays the one for quality. */
  function liveFetch(quality) {
    var gen = ++Live.gen, ch = Live.CHANNELS[Live.place];
    liveGet(Live.API + ch + '/player', function (body) {
      if (gen !== Live.gen) return;
      var master = null;
      try { master = JSON.parse(body).streams.hls; } catch (e) { /* below */ }
      if (!master) return liveFail('no address from Aloula');
      liveGet(master, function (m) {
        if (gen !== Live.gen) return;
        var list = [], lines = String(m || '').split('\n');
        for (var i = 0; i + 1 < lines.length; i++) {
          var info = lines[i], uri = lines[i + 1].trim();
          if (info.indexOf('#EXT-X-STREAM-INF:') !== 0 || !uri || uri.charAt(0) === '#') continue;
          var h = /RESOLUTION=\d+x(\d+)/.exec(info), b = /(?:^|[:,])BANDWIDTH=(\d+)/.exec(info);
          list.push({ height: h ? +h[1] : 0, bandwidth: b ? +b[1] : 0, url: new URL(uri, master).toString() });
        }
        if (!m) return liveFail('no master playlist');
        if (!list.length) list.push({ height: 0, bandwidth: 0, url: master });
        list.sort(function (x, y) { return x.height - y.height; });
        var dvr = '/chunks_dvr.m3u8', liveList = '/chunks.m3u8';
        function play() {
          Live.renditions = list;
          var r = liveChoose(quality);
          Live.height = r.height;
          liveLoad(r.url);
        }
        if (list[0].url.indexOf(dvr) < 0) return play();
        liveGet(list[0].url.replace(dvr, liveList), function (l) {
          if (gen !== Live.gen) return;
          if (l && l.indexOf('#EXTM3U') === 0) list.forEach(function (x) { x.url = x.url.replace(dvr, liveList); });
          play();
        });
      });
    });
  }

  /** Plays url on the panel's <video>, made now if there is none. */
  function liveLoad(url) {
    var gen = ++Live.gen, v = Live.v;
    if (!v) {
      // Under the panel's message and full-screen hint.
      v = Live.v = document.createElement('video');
      home.panel.insertBefore(v, home.panel.firstChild);
      v.addEventListener('playing', function () {
        if (Live.v !== v || Live.state === Live.PLAYING) return;
        clearTimeout(Live.timer);
        note('live ' + Live.CHANNELS[Live.place] + ' ' + Live.height + 'p playing after ' + ((Date.now() - Live.since) / 1000).toFixed(1) + ' s');
        Live.switching = Live.refetched = false;
        Live.had = true;
        Live.good = 0;
        liveSet(Live.PLAYING);
      });
      v.addEventListener('error', function () {
        if (Live.v !== v || !v.getAttribute('src')) return;
        // A rendition's token may have run out: a fresh master, once, for the quality just picked.
        if (Live.switching && !Live.refetched) { Live.refetched = true; liveFetch(Live.height); }
        else liveFail('error ' + (v.error ? v.error.code : '?'));
      });
      // A live stream never ends; if it does, the connection dropped.
      v.addEventListener('ended', function () { if (Live.v === v) liveFail('ended'); });
    }
    clearTimeout(Live.timer);
    Live.moves = 0;
    Live.timer = setTimeout(function () { if (gen === Live.gen && Live.state !== Live.PLAYING) liveFail('no picture after 20 s'); }, 20000);
    v.src = url;
    var p = v.play();
    if (p && p.catch) p.catch(function (e) { if (gen === Live.gen && e.name !== 'AbortError') liveFail('play: ' + e.name); });
  }

  /** Another quality (a picture height), saved for next time; a playing stream moves to it at once. */
  function liveQuality(h) {
    S.liveQuality = h;
    saveSettings();
    if (!Live.v || !Live.renditions.length) return;
    var r = liveChoose(h);
    if (r.height === Live.height) return;
    Live.height = r.height;
    Live.switching = true;
    Live.since = Date.now();
    liveSet(Live.CONNECTING);
    liveLoad(r.url);
  }

  function liveRelease() {
    Live.gen++;
    clearTimeout(Live.timer);
    var v = Live.v;
    if (!v) return;
    Live.v = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    if (v.parentNode) v.parentNode.removeChild(v);
  }
  /**
   * Couldn't play, or dropped: everything is released and a fresh address asked for after 2, 5 and 10 s; after the
   * third the panel says so until OK tries again or it is stopped. Half a minute of playing starts the count again.
   */
  function liveFail(why) {
    note('live ' + Live.CHANNELS[Live.place] + ' failed: ' + why + (Live.tries < LIVE_AGAIN.length ? ', again in ' + LIVE_AGAIN[Live.tries] + ' s' : ''));
    liveRelease();
    if (Live.tries >= LIVE_AGAIN.length) return liveSet(Live.FAILED);
    Live.switching = Live.refetched = false;
    liveSet(Live.CONNECTING);
    Live.timer = setTimeout(function () { Live.since = Date.now(); liveFetch(S.liveQuality); }, LIVE_AGAIN[Live.tries++] * 1000);
  }
  /** Stops and releases everything; Home's strip and radio card come back. */
  function liveStop() {
    if (Live.place < 0) return;
    liveRelease();
    Live.place = -1;
    liveSet(Live.OFF);
  }

  // ---------------------------------------------------------------- Home (MainActivity)

  var home = screens.home = {
    lastMinute: -1, day: null, shift: 0, archFocused: false, lastRadio: null, card: null,
    build: buildHome,
    // Back from another screen: the focus where it was left (the gear, a tile, All apps), else the arch's button. A card
    // that is still up (the call came over it) has it.
    show: function () {
      var from = home.from;
      home.from = null;
      focus(home.card ? home.cardOk : usable(from) ? from : home.foot);
    },
    // The live video plays only on Home: Today's prayers, Settings, the call or the black screen stop it.
    hide: function () { liveStop(); home.from = home.card ? null : cur; }
  };

  function buildHome() {
    var e = home.el = el('div', 'screen', stage);
    e.id = 'home';
    home.arch = buildArch(e, 488, 26, 12, 'var(--gold2)', 8);

    var foot = home.foot = place(el('div', 't archfoot', e), 176, 904, 440, 72);
    foot.appendChild(icon('compass', 30, 1.8));
    home.footText = el('span', null, foot, t.today());
    foot._ok = function () { if (home.setClock) openTvSettings(); else openDay(); };

    var when = place(el('div', 'col when', e), 760, 56);
    home.clock = timeEl(when, 'clock disp num tnum');
    // Under the clock the Hijri date (with the city) first, then the Gregorian, smaller and in mist.
    home.date1 = el('div', null, when);
    home.date1.style.marginTop = '6px';
    home.date2 = el('div', 'mist gline', when);
    home.date2.style.cssText = 'margin-top:6px;font-size:' + fs(24) + ';min-height:48px';
    home.greg = el('span', null, home.date2);
    // From a fast's first card until its Fajr, a chip on the Gregorian date's line («غدًا الاثنين: ثاني الأيام
    // البيض»), gold until opened; OK shows the card again (Afnon's Home chip, DESIGN.md's Courtyard Order Rule). Up
    // from the radio, Down from the header.
    var chip = home.fastChip = el('div', 't fchip', home.date2);
    home.fastChipIcon = chip.appendChild(icon('moon', 28, 1.8));
    home.fastChipText = el('span', null, chip);
    chip.style.display = 'none';
    chip._ok = function () {
      var f = home.fast;
      if (!f) return;
      // Under at= (a test) only until the page restarts, so the real fast's chip is still gold.
      if (S.fastOpened !== f.key) {
        S.fastOpened = f.key;
        if (home.shift === 0) saveSettings();
        chip.classList.remove('unread');
      }
      showFast(f, 'pinned');
    };
    chip._focus = function () { setArchFocused(false); setHints(home.hints, [t.hintOk(t.fastChip())]); };

    var gear = home.gear = placeEnd(el('div', 't gear', e), 96, 56, 72, 72);
    gear.appendChild(icon('gear', 34, 1.8));
    el('span', 'gname', gear, t.settings());
    gear._ok = function () { openSettings(); };
    // Night mode, beside Settings: a full moon with a star while it is off, a sun while it is on.
    var night = home.night = placeEnd(el('div', 't gear', e), 96 + 72 + 20, 56, 72, 72);
    home.nightIcon = icon(S.night ? 'sun' : 'night', 34, 1.8);
    night.appendChild(home.nightIcon);
    home.nightName = el('span', 'gname', night, S.night ? t.nightOff() : t.nightOn());
    night._ok = function () { setNight(!S.night); };
    night._focus = function () { setArchFocused(false); setHints(home.hints, [t.hintOk(S.night ? t.nightOff() : t.nightOn())]); };
    // Live from Makkah and Madinah, beside night mode: its list picks one (or Stop while one is on).
    var livePill = home.livePill = placeEnd(el('div', 't pill livepill', e), 96 + 2 * (72 + 20), 56, null, 72);
    livePill.appendChild(icon('live', 30, 1.8));
    el('span', 'gap', livePill);
    el('span', null, livePill, t.live());
    livePill._ok = chooseLive;
    livePill._focus = function () {
      setArchFocused(false);
      setHints(home.hints, [t.hintOk(Live.place < 0 ? t.livePlaces()[0] : t.liveTitle())]);
    };

    // The prayer strip: information only, never focusable.
    var cw = (1064 - 5 * 12) / 6;
    home.cells = [];
    for (var i = 0; i < 6; i++) {
      var c = place(el('div', 'cell', e), 760 + i * (cw + 12), 290, cw, 146);
      home.cells.push({ el: c, tag: el('div', 'tag caps', c), nm: el('div', 'nm', c), tm: timeEl(c, 'tm tnum'), cls: '' });
    }

    buildRadioCard(e);
    buildLivePanel(e);
    home.hints = hintsEl(e, 760, 962);

    foot._focus = function () {
      setArchFocused(true);
      setHints(home.hints, [t.hintOk(home.setClock ? t.clockSet() : t.today()),
        Live.place < 0 ? t.hintRadio() : t.hintRadio().replace(t.radio(), t.live()), t.hintClose()]);
    };
    gear._focus = function () { setArchFocused(false); setHints(home.hints, [t.hintOk(t.settings())]); };
    home.ready = true;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHome);
  }

  /** What Home measures, once its fonts are in (and it is laid out: see `waiting`). */
  function fitHome() {
    if (home.fitted || waiting) return;
    home.fitted = !document.fonts || document.fonts.status === 'loaded';
    refit();
    home.cells.forEach(function (c) { fitTag(c.tag); });
    home.cellsKey = '';
    fitCells();
    // Opened straight into Today's prayers: its column of times was measured before the fonts too.
    if (screen === day) renderDay(true);
  }

  /** The TV's own settings, for a clock that isn't set. */
  function openTvSettings() { luna('luna://com.webos.applicationManager/launch', { id: 'com.palm.app.settings' }); }

  function setArchFocused(f) {
    home.archFocused = f;
    if (home.day) renderCountdown(home.arch, home.day, Date.now() + home.shift, f, true);
  }

  /** Bars: rounded bars from a common baseline, resting as steps (RadioBars.REST), breathing while it plays. */
  function bars(parent, count, w, h) {
    var REST = [0.35, 0.6, 0.45, 0.75, 0.3];
    var b = el('div', 'bars', parent);
    b.style.width = w + 'px';
    b.style.height = h + 'px';
    var gap = w / (count * 3 - 1), bar = gap * 2;
    for (var i = 0; i < count; i++) {
      var x = el('i', null, b);
      x.style.width = bar.toFixed(1) + 'px';
      x.style.borderRadius = (bar / 2).toFixed(1) + 'px';
      if (i) x.style.marginLeft = gap.toFixed(1) + 'px';
      x._rest = REST[count >= 5 ? i : Math.min(4, i + 1)];
      x.style.transform = 'scaleY(' + x._rest + ')';
    }
    return b;
  }
  function setBarsLive(b, live) {
    if (b._live === live) return;
    b._live = live;
    b.classList.toggle('live', live);
    for (var i = 0; i < b.childNodes.length; i++) {
      var x = b.childNodes[i];
      x.style.transform = live ? '' : 'scaleY(' + x._rest + ')';
    }
  }

  /** The radio card (Android: under the header pill), kept open on Home where the launcher had its apps. */
  function buildRadioCard(parent) {
    var r = home.radio = place(el('div', 'radio', parent), 760, 482);
    var top = el('div', 'row', r);
    home.bars = bars(top, 5, 72, 64);
    var words = el('div', 'words col', top);
    el('div', 'lbl caps', words, t.radio());
    home.rTitle = el('div', 'title dispb nowrap', words);
    home.rStatus = el('div', 'status nowrap', words);
    var btns = el('div', 'btns', r);
    var play = home.play = el('div', 't rbtn', btns);
    home.playIcon = icon('play', 26, 2);
    play.appendChild(home.playIcon);
    el('span', 'gap', play);
    home.playLabel = el('span', 'plbl', play);
    play._ok = radioToggle;
    var pick = home.pick = el('div', 't rbtn', btns);
    pick.appendChild(icon('radio', 26, 2));
    el('span', 'gap', pick);
    el('span', null, pick, t.stationRow());
    pick._ok = function () { chooseStation(); };
    // Screen off while listening (ScreenOffActivity): it starts the radio if it isn't on.
    var dark = home.dark = el('div', 't rbtn', btns);
    dark.appendChild(icon('moon', 26, 2));
    el('span', 'gap', dark);
    el('span', null, dark, t.screenOff());
    dark._ok = function () { screenOff(true); };
    el('div', 'note', r, t.radioNoteLg());
    play._focus = function () { home.lastRadio = play; setArchFocused(false); radioHints(); };
    pick._focus = function () { home.lastRadio = pick; setArchFocused(false); radioHints(); };
    dark._focus = function () { home.lastRadio = dark; setArchFocused(false); radioHints(); };
    Radio.listeners.push(styleRadio);
    styleRadio();
  }

  /**
   * The live panel: 16:9 across the courtyard where the prayer strip and the radio card were (they come back when
   * it stops); the clock, dates and arch stay. Under it the place and state, Full screen, the other mosque and
   * Stop. Full screen lays the same <video> over the whole screen.
   */
  function buildLivePanel(parent) {
    home.panel = place(el('div', 'livepanel', parent), 760, 280, 1064, 598);
    home.panelMsg = el('div', 'msg', home.panel);
    home.fullHint = el('div', 'fullhint', home.panel, t.fullScreenHint());
    var bar = home.liveBar = place(el('div', 'livebar', parent), 760, 892, 1064, 60);
    home.liveWords = el('div', 'words nowrap', bar);
    function btn(iconName, label, ok) {
      var b = el('div', 't rbtn', bar);
      b.appendChild(icon(iconName, 24, 2));
      el('span', 'gap', b);
      b._label = el('span', null, b, label);
      b._ok = ok;
      b._focus = function () { setArchFocused(false); setHints(home.hints, [t.hintOk(b._label.textContent), t.hintClose()]); };
      return b;
    }
    home.lFull = btn('expand', t.fullScreen(), function () {
      if (Live.state === Live.FAILED) liveStart(Live.place); else liveFull(true);
    });
    home.lOther = btn('live', '', function () { liveStart(1 - Live.place); });
    home.lStop = btn('stop', t.radioStop(), function () { liveStop(); focus(home.livePill); settle(); });
    Live.listeners.push(styleLive);
  }

  /** Puts Home in step with the live video: the panel or the strip and radio card, and its words. */
  function styleLive() {
    var on = Live.place >= 0;
    home.el.classList.toggle('living', on);
    if (!on) {
      liveFull(false);
      if (cur === home.lFull || cur === home.lOther || cur === home.lStop) focus(home.livePill);
      if (cur === home.foot) cur._focus();
      return;
    }
    var places = t.livePlaces();
    var failed = Live.state === Live.FAILED, status = t.liveStatus(Live.state, Live.had);
    setText(home.lFull._label, failed ? t.tryAgain() : t.fullScreen());
    setText(home.liveWords, places[Live.place] + t.sep() + status +
      (Live.state === Live.PLAYING && Live.height ? t.sep() + t.d(Live.height + 'p') : ''));
    setText(home.lOther._label, places[1 - Live.place]);
    if (cur === home.lFull || cur === home.lOther || cur === home.foot) cur._focus();
    setText(home.panelMsg, Live.state === Live.PLAYING ? '' : failed && Live.full ? status + t.sep() + t.hintOk(t.tryAgain()) : status);
    home.panelMsg.style.display = Live.state === Live.PLAYING ? 'none' : '';
  }

  /** Full screen on or off; its hint shows for 4 s. ▲▼ there open the quality list, Back comes out. */
  function liveFull(on) {
    if (on && Live.place < 0) return;
    if (Live.full === on) return;
    Live.full = on;
    home.panel.classList.toggle('full', on);
    clearTimeout(home.fullHintTimer);
    home.fullHint.classList.toggle('on', on);
    if (on) home.fullHintTimer = setTimeout(function () { home.fullHint.classList.remove('on'); }, 4000);
    else if (Live.place >= 0) focus(home.lFull);
    if (Live.state === Live.FAILED) styleLive();   // in full it names the key
  }

  /**
   * The Live pill (as Afnon's TCL build does): with nothing on it plays Makkah at once; with a mosque on it goes
   * down to the buttons under the panel (Full screen, the other mosque, Stop). A failed stream is tried again.
   */
  function chooseLive() {
    if (Live.place < 0 || Live.state === Live.FAILED) liveStart(Live.place < 0 ? 0 : Live.place);
    focus(home.lFull);
  }

  /** Full screen's quality list: each rendition with what an hour costs, the one playing chosen. */
  function chooseQuality() {
    var list = Live.renditions.slice().reverse();
    if (!list.length) return;
    var sel = 0;
    list.forEach(function (r, i) { if (r.height === Live.height) sel = i; });
    openChooser(t.quality(), list.map(function (r) { return t.qualityItem(r.height, r.bandwidth); }), sel,
      function (i) { liveQuality(list[i].height); });
  }

  function radioHints() {
    if (cur === home.play) setHints(home.hints, [t.hintOk(Radio.wanted ? t.radioStop() : t.radioPlay())]);
    else if (cur === home.pick) setHints(home.hints, [t.hintOk(t.stationRow())]);
    // It starts the radio if it isn't on.
    else if (cur === home.dark) setHints(home.hints, [t.hintOk(Radio.wanted ? t.screenOff() : t.radioPlay() + t.sep() + t.screenOff())]);
  }

  /** Puts the card in step with the radio (MainActivity.styleRadio). */
  function styleRadio() {
    if (!home.radio) return;
    var st = Radio.state, on = Radio.wanted;
    setText(home.rTitle, t.station(station()));
    setText(home.rStatus, t.stationWhere(station()) + t.sep() + t.radioStatus(st));
    setBarsLive(home.bars, st === Radio.PLAYING);
    home.radio.classList.toggle('on', on);
    setText(home.playLabel, on ? t.radioStop() : t.radioPlay());
    setIcon(home.playIcon, on ? 'stop' : 'play');
    radioHints();
  }

  /** Called every second: the countdown; once a minute (or when a prayer arrives) everything else. */
  function renderHome(force) {
    var now = Date.now() + home.shift;
    var minute = Math.floor(now / 60000);
    if (force || minute !== home.lastMinute || !home.day) {
      home.lastMinute = minute;
      home.day = dayAt(now);
      renderHomeMinute(now);
    }
    if (Text.secondsUntil(home.day.nextTime, now) === 0) {
      // The prayer time has arrived: move on to the next one at once.
      home.day = dayAt(now + 1000);
      renderHomeMinute(now);
    }
    renderCountdown(home.arch, home.day, now, home.archFocused, true);
  }

  function renderHomeMinute(now) {
    var day = home.day, a = home.arch, n = names(day);
    setTime(home.clock, now);
    setText(home.date1, hijriText(day) + t.sep() + t.city());
    setText(home.greg, t.gregorianDate(clock.wall(now)));
    var fast = home.fast = fastUpcoming(day, now);
    var chip = home.fastChip;
    if (fast) {
      setText(home.fastChipText, t.fastHome(fast.kind, fast.day, fastWeekday(day, fast), fast.tomorrow));
      setIcon(home.fastChipIcon, FAST_ICONS[fast.kind]);
      chip.classList.toggle('unread', S.fastOpened !== fast.key);
    }
    chip.style.display = fast ? '' : 'none';
    if (!fast && cur === chip) focus(home.foot);
    var nextTime = clockText(day.nextTime);
    var label = t.nextPrayer(), name = n[day.nextIndex];
    // When the next prayer's adhan is off (all of them, or its own bell), the arch says so instead of promising one:
    // «4:53 ص · الأذان متوقف · قلقيلية» (Afnon's design review).
    var adhanOn = S.adhan && S.bells[day.nextIndex];
    var sub = (adhanOn ? t.adhanAt() + ' ' + nextTime : nextTime + t.sep() + t.bell(false)) + t.sep() + t.city(), sub2 = '';
    if (day.friday && day.nextIndex === DHUHR) label = t.jumuahLabel();
    // From 1 Rajab the days to Ramadan (Al-Kahf keeps the line on Fridays).
    if (day.kahf) sub2 = t.kahf();
    else if (day.toRamadan > 0) sub2 = t.ramadanIn(day.toRamadan);
    if (day.ramadan) {
      // At night, tonight's suhoor; by day Friday keeps Al-Kahf, and the suhoor is tomorrow's: none on the last day.
      var fasting = now >= day.times[FAJR] && now < day.times[MAGHRIB], until = clockText(day.suhoorEnd);
      if (!fasting) sub2 = t.suhoorEnds(until);
      else if (!day.kahf) sub2 = day.ramadanTomorrow ? t.suhoorTomorrow(until) : '';
      if (day.nextIndex === MAGHRIB) {
        label = t.iftarIn();
        name = t.iftar();
        sub = t.prayerNames()[MAGHRIB] + ' ' + nextTime + t.sep() + t.city();
      }
    }
    setText(a.label, label);
    setText(a.name, name);
    setText(a.sub, t.d(sub));
    setText(a.sub2, t.d(sub2));
    a.sub2.style.display = sub2 ? '' : 'none';

    for (var i = 0; i < 6; i++) {
      var c = home.cells[i];
      var tag = i === day.nowIndex ? t.nowTag() : (i === day.nextIndex ? t.nextTag() : '');
      // After Isha the Fajr shown is tomorrow's; the Maghrib is always today's.
      if (i === FAJR && (day.times[i] > day.times[MAGHRIB] ? day.ramadanTomorrow : day.ramadanDay)) tag = t.suhoorTag();
      if (day.ramadanDay && i === MAGHRIB) tag = t.iftarTag();
      var past = i !== day.nextIndex && day.times[i] <= now;
      var cls = i === day.nowIndex ? 'now' : i === day.nextIndex ? 'next' : past ? 'past' : '';
      if (c.cls !== cls) { c.cls = cls; c.el.className = 'cell ' + cls; }
      if (c.tag._t !== tag) { setText(c.tag, tag); fitTag(c.tag); }
      setText(c.nm, n[i]);
      setTime(c.tm, day.times[i]);
    }
    fitCells();
    if (home.cardTitle && day.nextTime === home.cardFor) reminderTitle(n[day.nextIndex]);
  }

  /**
   * A cell's tag keeps to one line (SUHOOR and BERBUKA are the longest): the text-size step goes first, down to 20px,
   * then the space between its capitals.
   */
  function fitTag(e) {
    e.style.fontSize = e.style.letterSpacing = '';
    for (var px = 20 * S.textSize / 100 - 0.5; px >= 20 && e.scrollWidth > e.clientWidth; px -= 0.5) e.style.fontSize = px + 'px';
    for (var gap = 0.18; !rtl && gap > 0 && e.scrollWidth > e.clientWidth; gap -= 0.02) e.style.letterSpacing = gap.toFixed(2) + 'em';
  }

  /** The six times share the largest size (44 to 30px) at which the widest of them, ص/م and all, fits its cell. */
  function fitCells() {
    var key = home.cells.map(function (c) { return c.tm._t + c.cls; }).join();
    if (home.cellsKey === key || !home.el.classList.contains('on') || !home.cells[0].el.offsetWidth) return;
    home.cellsKey = key;
    var px = 46, over;
    do {
      px -= 2;
      // On the times themselves: on Home, every element in it was styled again for each size.
      home.cells.forEach(function (c) { c.tm.style.setProperty('--cell', px + 'px'); });
      over = home.cells.some(function (c) { return c.tm.scrollWidth > c.tm.clientWidth; });
    } while (over && px > 30);
  }

  /** design/FocusMap.dc.html for the LG Home, written for LTR; in Arabic Left/Right swap. */
  function homeKey(k) {
    if (home.card) return cardKey(k);
    // Full screen: ▲▼ or OK open the quality list, Back comes out.
    if (Live.full) {
      if (k === KEY.BACK) { liveFull(false); settle(); }
      else if (k === KEY.OK && Live.state === Live.FAILED) liveStart(Live.place);
      else if (k === KEY.UP || k === KEY.DOWN || k === KEY.OK) chooseQuality();
      return;
    }
    if (k === KEY.BACK) {
      // Back stops the live video; then it returns focus to the arch; from the arch it leaves Afnon. The second of two quick ones
      // does neither: it was meant for what was over Home.
      if (Live.place < 0 && cur !== home.foot) { focus(home.foot); settle(); }
      else if (settling()) return;
      else if (Live.place >= 0) { liveStop(); focus(home.foot); settle(); }
      else exitApp();
      return;
    }
    if (k === KEY.OK) { if (cur && cur._ok) cur._ok(); return; }
    var toEnd = (k === KEY.RIGHT) !== rtl, toStart = (k === KEY.LEFT) !== rtl;
    if (k !== KEY.LEFT && k !== KEY.RIGHT) toEnd = toStart = false;
    var up = k === KEY.UP, down = k === KEY.DOWN, to = null;
    // While the live panel is on, its buttons stand where the radio card's were.
    var living = Live.place >= 0;
    var radio = living ? home.lFull : home.lastRadio || home.play;
    // The fasting chip stands between the header and the radio card.
    var chip = !living && home.fastChip.style.display !== 'none' ? home.fastChip : null;
    if (cur === home.fastChip) to = toStart ? home.foot : up ? home.gear : down ? radio : null;
    else if (chip && down && (cur === home.gear || cur === home.night || cur === home.livePill)) to = chip;
    else if (chip && up && (cur === home.play || cur === home.pick || cur === home.dark)) to = chip;
    else if (cur === home.foot) to = toEnd ? (living ? home.lFull : home.play) : up ? home.gear : null;
    else if (cur === home.gear) to = down ? radio : toStart ? home.night : null;
    else if (cur === home.night) to = down ? radio : toEnd ? home.gear : toStart ? home.livePill : null;
    else if (cur === home.livePill) to = down ? radio : toEnd ? home.night : toStart ? home.foot : null;
    else if (cur === home.lFull) to = toStart ? home.foot : toEnd ? home.lOther : up ? home.livePill : null;
    else if (cur === home.lOther) to = toStart ? home.lFull : toEnd ? home.lStop : up ? home.livePill : null;
    else if (cur === home.lStop) to = toStart ? home.lOther : up ? home.livePill : null;
    else if (cur === home.play) to = toStart ? home.foot : toEnd ? home.pick : up ? home.gear : null;
    else if (cur === home.pick) to = toStart ? home.play : toEnd ? home.dark : up ? home.gear : null;
    else if (cur === home.dark) to = toStart ? home.pick : up ? home.gear : null;
    else to = home.foot;
    if (to) focus(to);
  }

  // ---------------------------------------------------------------- the reminder card (mode "approach")

  /** "Asr in 13 minutes" at the bottom end; after a pause (PAUSE_MS) it takes focus until Got it, Today's prayers or Back. */
  function showReminder() {
    if (!home.ready) return;
    if (home.card) dismissReminder();
    var now = Date.now() + home.shift, day = dayAt(now), n = names(day);
    var card = home.card = el('div', 'card', home.el);
    placeEnd(card, 96, 1080 - 56 - 300);
    card.style.top = '';
    card.style.bottom = '56px';
    el('div', 'lbl caps', card, t.apLabel());
    home.cardFor = day.nextTime;
    home.cardTitle = el('div', 'title dispb', card);
    reminderTitle(n[day.nextIndex]);
    fit(el('div', 'sub', card, t.apSub(clockText(day.nextTime), !adhanIsOn(day.nextIndex))), 24, 24, 680 - 2 * (36 + 6), '400 Xpx Alexandria');
    var btns = el('div', 'btns', card);
    var ok = el('div', 't cbtn fill', btns, t.apOk());
    var go = el('div', 't cbtn line', btns, t.dayTitle());
    ok._ok = dismissReminder;
    go._ok = function () { dismissReminder(); openDay(); };
    ok._focus = go._focus = function () {
      setHints(home.hints, [t.hintOk(cur === go ? t.dayTitle() : t.apOk()), t.hintBackHome().replace(t.home(), t.dismiss())]);
    };
    home.cardOk = ok;
    home.cardDay = go;
    home.cardReturn = cur;
    pauseKeys(ok);
    setHints(home.hints, [t.hintOk(t.apOk()), t.hintBackHome().replace(t.home(), t.dismiss())]);
  }
  /** Its minutes, now and each minute that it stays. */
  function reminderTitle(name) {
    var left = Text.secondsUntil(home.cardFor, Date.now() + home.shift);
    setText(home.cardTitle, t.apTitle(name, Math.floor((left + 59) / 60), Text.durationUp(left)));
    home.cardTitle.style.fontSize = '';
    fitTitle(home.card);
  }
  /** A card's title a little smaller if that keeps it to one line, rather than one word alone on a second. */
  function fitTitle(card) {
    var e = card.querySelector('.title'), px = parseFloat(getComputedStyle(e).fontSize), size = px;
    e.style.whiteSpace = 'nowrap';
    while (size > 34 && e.scrollWidth > e.clientWidth) e.style.fontSize = (size -= 1) + 'px';
    if (e.scrollWidth > e.clientWidth) e.style.fontSize = '';
    e.style.whiteSpace = '';
  }
  function dismissReminder() {
    if (!home.card) return;
    home.el.removeChild(home.card);
    home.card = null;
    if (pauseFor === home.cardOk) pauseFor = null;
    // Back to what had the focus: the fasting cards come and go by themselves, up to five times a day.
    if (screen === home) focus(usable(home.cardReturn) ? home.cardReturn : home.foot);
    home.cardReturn = home.cardTitle = null;
    settle();
  }
  // ---------------------------------------------------------------- the fasting card (Afnon's TCL build)

  /**
   * The fast this moment comes before (Afnon's Fasts.upcoming): the one whose card is due after the latest prayer, so
   * from 10 minutes after Fajr of the day before; else, from midnight until its Fajr, the fast that is today.
   * Prayer.fastInfo plus tomorrow and suhoor (its Fajr), or null.
   */
  function fastUpcoming(d, nowMs) {
    var f = P.fastDue(clock, d.times[DHUHR], P.fastSlot(d.times, nowMs), S.hijri, S.fasts);
    if (f) f.tomorrow = true;
    // After midnight, before Fajr (Sunrise is still today's: after Isha the day's Fajr is tomorrow's).
    else if (nowMs < d.times[FAJR] && nowMs < d.times[SUNRISE]) {
      var kind = P.fastKind(d.hijriMonth, d.hijriDay, d.weekday, S.fasts);
      if (kind < 0) return null;
      f = P.fastInfo(kind, { day: d.hijriDay, month: d.hijriMonth, year: d.hijriYear }, d.weekday, 'today');
      f.tomorrow = false;
    } else return null;
    f.suhoor = d.suhoorEnd;
    return f;
  }

  /** The fast's weekday for Text.fastHome: none once the Hijri date shown beside it has turned to that day. */
  function fastWeekday(d, f) { return d.weekday === f.weekday ? null : f.weekday; }

  var FAST_CARD_MS = 20000, QUIET_CARD_MS = 8000, PINNED_CARD_MS = 120000;
  /** Each kind's icon (Fasts.icon): the full moon, the Kaaba, Arafah's hill, the moon, and a calendar for Mon/Thu. */
  var FAST_ICONS = ['fullmoon', 'kaaba', 'mountain', 'moon', 'moon', 'moon', 'calendar', 'calendar'];
  /**
   * A voluntary fast (f: fastUpcoming): its icon, its day among its days as dots, the hadith on its virtue with the
   * source, and the fast's weekday and date with suhoor's end as a pill; at the bottom end like the reminder card,
   * with Got it. Monday and Thursday are quiet (a smaller title and icon, as they come every week), but their first
   * card has its hadith too, like every other fast (Afnon has none for them). A fast on a Monday or Thursday
   * adds «يوافق يوم الاثنين، فاجمع فيه بين النيتين» and Ibn Baz's words. mode 'short' (the prayers after its first
   * card): no hadith or source, 8 s; 'pinned' (from Home's chip): until Back, 2 minutes at most.
   */
  function showFast(f, mode) {
    if (!home.ready) return;
    if (home.card) dismissReminder();
    var kind = f.kind, quiet = P.fastQuiet(kind), short = mode === 'short';
    var card = home.card = el('div', 'card fastcard' + (kind === P.ARAFAH ? ' arafah' : '') + (quiet ? ' quiet' : ''), home.el);
    placeEnd(card, 96, 0);
    card.style.top = '';
    card.style.bottom = '56px';
    var row = el('div', 'frow', card);
    row.appendChild(icon(FAST_ICONS[kind], quiet ? 52 : 64, 1.6, 'ficon'));
    var words = el('div', 'fwords', row);
    el('div', 'lbl caps', words, t.fastLabel());
    // One wording with Home's chip; English keeps its short title while the fast is tomorrow (the weekday would wrap
    // it, and the last row names it anyway).
    el('div', 'title dispb', words, quiet || (!t.ar && f.tomorrow) ? t.fastTitle(kind, f.day)
      : t.fastHome(kind, f.day, null, f.tomorrow));
    fitTitle(card);
    var detail = t.fastDetail(kind, f.day);
    if (detail) el('div', 'sub', words, detail);
    var dots = P.fastDots(kind, f.day);
    if (dots) {
      var dr = el('div', 'fdots', words);
      for (var i = 0; i < dots[0]; i++) el('i', i === dots[1] ? 'on' : null, dr);
    }
    if (f.also) {
      el('div', 'fboth', words, t.fastBoth(f.weekday));
      if (!short) el('div', 'fbothsrc', words, t.fastBothSource());
    }
    var virtue = short ? null : t.fastVirtue(kind);
    if (virtue) {
      el('div', 'frule', card);
      el('div', 'fquote', card, virtue);
      el('div', 'fsrc', card, t.fastSource(kind));
    }
    var last = el('div', 'flast', card);
    el('span', 'fdate', last, t.fastDate(f.weekday, f.day, f.month));
    el('span', 'fpill', last, t.suhoorEnds(clockText(f.suhoor)));
    var btns = el('div', 'btns', card);
    var ok = el('div', 't cbtn fill', btns, t.apOk());
    ok._ok = dismissReminder;
    home.cardFor = f.suhoor;
    home.cardOk = home.cardDay = ok;
    home.cardReturn = cur;
    if (mode === 'pinned') { focus(ok); settle(); } else pauseKeys(ok);
    setHints(home.hints, [t.hintOk(t.apOk()), t.hintBackHome().replace(t.home(), t.dismiss())]);
    clearTimeout(home.cardTimer);
    home.cardTimer = setTimeout(function () { if (home.card === card) { dismissReminder(); settle(GONE_MS); } },
      mode === 'pinned' ? PINNED_CARD_MS : short ? QUIET_CARD_MS : FAST_CARD_MS);
  }
  /**
   * The fast's card, once per prayer before it, when it is due and Home is in front; the first for a fast is the full
   * one. With at= (a test) it runs at Home's moved clock and remembers only until the page restarts, so the real
   * day still has its cards.
   */
  var testFasted = '', testFull = '';
  function fastTick(nowMs) {
    if (screen !== home || home.card || dream.on || offv.on || ch.on) return;
    var test = home.shift !== 0;
    if (test) nowMs += home.shift;
    var d = test ? dayAt(nowMs) : watch.day, f = fastUpcoming(d, nowMs);
    if (!f || !f.tomorrow) return;
    if (f.slotKey === (test ? testFasted : S.fasted)) return;
    var full = f.key !== (test ? testFull : S.fastFull);
    if (test) { testFasted = f.slotKey; testFull = f.key; }
    else {
      S.fasted = f.slotKey;
      S.fastFull = f.key;
      saveSettings();
    }
    showFast(f, full ? null : 'short');
  }

  function cardKey(k) {
    if (k === KEY.BACK) return dismissReminder();
    if (k === KEY.OK) return cur && cur._ok && cur._ok();
    if (k === KEY.LEFT || k === KEY.RIGHT) focus(((k === KEY.RIGHT) !== rtl) ? home.cardDay : home.cardOk);
  }

  // ---------------------------------------------------------------- Prayer day (PrayerDayActivity)

  var day = screens.day = {
    lastMinute: -1, d: null, lastRow: 0, fromSettings: false, picker: null,
    build: buildDay,
    show: function () {
      day.lastMinute = -1;
      renderDay(true);
      focus(day.rows[day.d.nextIndex].el);
      if (day.fromSettings) openPicker();
    },
    hide: function () { closePickerView(); }
  };

  function openDay(fromSettings) {
    day.fromSettings = !!fromSettings;
    show('day');
  }

  function buildDay() {
    var e = day.el = el('div', 'screen', stage);
    e.id = 'day';
    // The arch's words and the hint line sit where Home has them, so nothing shifts when this screen opens over it.
    day.arch = buildArch(e, 488, 24, 16, 'var(--mist)', 0);
    var head = place(el('div', 'col', e), 760, 56);
    var title = el('div', 'dispb', head, t.dayTitle());
    title.style.cssText = 'font-size:64px;line-height:1.1';
    day.dates = el('div', 'mist', head);
    day.dates.style.marginTop = '8px';

    var pill = day.homePill = placeEnd(el('div', 't pill clear', e), 96, 56, null, 72);
    pill.style.padding = '0 28px';
    pill.appendChild(icon('back', 28, 2, 'flip'));
    var hl = el('span', null, pill, t.home());
    hl.style.cssText = 'font-size:' + fs(24) + ';margin:0 12px';
    pill._ok = function () { show('home'); };
    pill._focus = function () { setHints(day.hints, [t.hintOk(t.home())]); };

    // The day in detail, beside the Home pill (on its start side), once the Home pill has its width.
    var dp = day.detailsPill = placeEnd(el('div', 't pill clear', e), 96, 56, null, 72);
    dp.style.padding = '0 28px';
    var dl = el('span', null, dp, t.day('open'));
    dl.style.cssText = 'font-size:' + fs(24);
    dp._ok = openDayTimes;
    dp._focus = function () { setHints(day.hints, [t.hintOk(t.day('open')), t.day('hintDetails')]); };
    setTimeout(function () { dp.style[rtl ? 'left' : 'right'] = (96 + pill.offsetWidth + 28) + 'px'; }, 0);

    day.rows = [];
    for (var i = 0; i < 6; i++) day.rows.push(dayRow(e, i));
    buildQibla(e);
    day.hints = hintsEl(e, 760, 962);
  }

  function dayRow(parent, i) {
    var r = { state: -1 };
    var b = r.el = place(el('div', 't r4 dayrow', parent), 760, 236 + i * 116, 620, 104);
    r.nm = el('div', 'nm', b);
    r.st = el('div', 'st', b);
    r.tm = timeEl(b, 'tm disp num');
    r.bell = el('div', 'bell', b);
    r.bell.appendChild(icon('bell', 26, 2));
    // Sunrise has no adhan, so no bell promises one; its place stays, and the times keep their column.
    if (i === SUNRISE) r.bell.style.visibility = 'hidden';
    else b._ok = function () { openBell(i); };
    b._focus = function () {
      day.lastRow = i;
      setHints(day.hints, (i === SUNRISE ? [] : [t.hintOk(t.bellToggle())]).concat(t.hintQibla(), t.hintBackHome()));
    };
    return r;
  }
  /**
   * A prayer's adhan, on or off: a list that opens on what it is now, so pressing OK again and again changes nothing. One
   * OK used to turn it off at once, and this screen opens on the next prayer: a double press on Home's button cost its
   * adhan.
   */
  function openBell(i) {
    openChooser(day.rows[i].nm._t, [t.bell(true), t.bell(false)], adhanIsOn(i) ? 0 : 1, function (k) {
      if ((k === 0) === adhanIsOn(i)) return;
      // With the adhan off as a whole (Settings) every bell here is off: this one alone comes on.
      if (!S.adhan) { S.adhan = true; S.bells = S.bells.map(function () { return 0; }); }
      S.bells[i] = k === 0 ? 1 : 0;
      saveSettings();
      for (var j = 0; j < 6; j++) paintBell(j);
      watchRearm(Date.now());
      configureService();
    });
  }

  function paintBell(i) {
    var on = adhanIsOn(i), r = day.rows[i];
    r.bell.className = 'bell ' + (on ? 'on' : 'off');
  }

  function buildQibla(parent) {
    var q = place(el('div', 'qpanel', parent), 1424, 236);
    el('div', 'lbl caps', q, t.qibla());
    day.dial = dial(q, 260);
    day.dial.svg.style.marginTop = '14px';
    day.northLabel = el('div', 'mist', q);
    day.northLabel.style.cssText = 'font-size:' + fs(20) + ';margin-top:8px';
    day.degrees = el('div', 'deg disp num ltr', q);
    day.direction = el('div', 'dir', q);
    day.qHint = el('div', 'hint', q);
    var b = day.room = place(el('div', 't roombtn', parent), 1424 + 32, 236 + 698 - 28 - 64, 400 - 64, 64);
    day.roomLabel = el('span', null, b);
    b._ok = openPicker;
    b._focus = function () { setHints(day.hints, [t.hintOk(day.roomLabel._t || ''), t.hintTimes()]); };
  }

  /** The Qibla dial (QiblaView, 360 viewBox): north up, a gold needle at the bearing, the Kaaba at its tip. */
  function dial(parent, size) {
    var d = {};
    var s = d.svg = svgEl('svg', { viewBox: '0 0 360 360', width: size, height: size, 'class': 'dial' }, parent);
    svgEl('circle', { cx: 180, cy: 180, r: 160, 'class': 'ring' }, s);
    svgEl('circle', { cx: 180, cy: 180, r: 120, 'class': 'ring2' }, s);
    svgEl('path', { d: 'M180 20V38M180 322V340M20 180H38M322 180H340', 'class': 'tick' }, s);
    svgEl('path', { d: 'M180 34L170 56H190Z', 'class': 'n' }, s);
    d.tv = svgEl('path', { d: 'M180 66L173 82H187Z', 'class': 'tvn' }, s);
    d.needle = svgEl('g', {}, s);
    svgEl('line', { x1: 180, y1: 180, x2: 180, y2: 30, 'class': 'needle' }, d.needle);
    svgEl('rect', { x: 167, y: 14, width: 26, height: 26, rx: 3, 'class': 'kaaba' }, d.needle);
    svgEl('circle', { cx: 180, cy: 180, r: 10, 'class': 'hub' }, s);
    return d;
  }
  function setDial(d, bearing, north) {
    d.needle.setAttribute('transform', 'rotate(' + bearing.toFixed(1) + ' 180 180)');
    if (north == null) d.tv.style.display = 'none';
    else { d.tv.style.display = ''; d.tv.setAttribute('transform', 'rotate(' + north.toFixed(1) + ' 180 180)'); }
  }

  /** Every second: countdown and row statuses. Once a minute, or when a prayer time arrives: everything else. */
  function renderDay(force) {
    var now = Date.now() + home.shift;
    var minute = Math.floor(now / 60000);
    var arrived = day.d && Text.secondsUntil(day.d.nextTime, now) === 0;
    if (force || arrived || minute !== day.lastMinute || !day.d) {
      day.lastMinute = minute;
      day.d = dayAt(arrived ? now + 1000 : now);
      renderDayMinute(now);
    }
    renderCountdown(day.arch, day.d, now, false);
    for (var i = 0; i < 6; i++) {
      var r = day.rows[i], s = r.state;
      setText(r.st, s === 1 ? t.rowNow() : s === 0 ? t.passed(i === SUNRISE) : t.in(Text.durationUp(Text.secondsUntil(day.d.times[i], now))));
    }
  }

  function renderDayMinute(now) {
    var d = day.d, a = day.arch, n = names(d);
    setText(day.dates, hijriText(d) + t.sep() + t.gregorianDate(clock.wall(now)) + t.sep() + t.city());
    setText(a.label, d.friday && d.nextIndex === DHUHR ? t.jumuahLabel() : t.nextPrayer());
    setText(a.name, n[d.nextIndex]);
    setText(a.sub, t.methodName(method()));
    setText(a.sub2, t.school(S.madhab));
    for (var i = 0; i < 6; i++) {
      var r = day.rows[i];
      var st = i === d.nowIndex ? 1 : (i !== d.nextIndex && d.times[i] <= now ? 0 : 2);
      if (r.state !== st) {
        r.state = st;
        r.el.classList.toggle('now', st === 1);
        r.el.classList.toggle('past', st === 0);
      }
      setText(r.nm, n[i]);
      setTime(r.tm, d.times[i]);
      paintBell(i);
    }
    // One column for the times, so the words beside them line up.
    var widest = 120;
    // All cleared, then all measured: one layout, not six.
    day.rows.forEach(function (r) { r.tm.style.minWidth = ''; });
    day.rows.forEach(function (r) { widest = Math.max(widest, Math.ceil(r.tm.offsetWidth)); });
    day.rows.forEach(function (r) { r.tm.style.minWidth = widest + 'px'; });
    var facing = S.facing;
    setText(day.roomLabel, t.roomButton(facing >= 0));
    if (facing < 0) {
      // Room direction unknown: north-up, as in the design.
      setText(day.degrees, t.d(Math.round(d.qibla) + '°'));
      setDial(day.dial, d.qibla, null);
      setText(day.northLabel, t.north());
      setText(day.direction, t.qiblaDirection(d.qibla));
      setText(day.qHint, t.qiblaHint());
    } else {
      // The top of the dial is the TV, so the needle points the way to turn from the sofa.
      var rel = (((d.qibla - facing) % 360) + 360) % 360;
      // How far to turn from the TV, as the needle and the words say; not the compass bearing.
      setText(day.degrees, t.d(Math.round(Math.min(rel, 360 - rel)) + '°'));
      setDial(day.dial, rel, (360 - facing) % 360);
      setText(day.northLabel, t.tvMarker());
      setText(day.direction, t.qiblaRelative(rel));
      setText(day.qHint, t.facingLine(facing));
    }
    // One line, or it pushes the hint onto the button.
    fit(day.direction, 24, 20, 400 - 2 * 32, '400 Xpx Alexandria');
  }

  function dayKey(k) {
    if (day.picker && day.picker.on) return pickerKey(k);
    if (k === KEY.BACK) return leaveDay();
    if (k === KEY.OK) return cur && cur._ok && cur._ok();
    // Written for LTR, where the Qibla side is to the right; in Arabic Left/Right swap.
    if (rtl && k === KEY.LEFT) k = KEY.RIGHT;
    else if (rtl && k === KEY.RIGHT) k = KEY.LEFT;
    var rows = day.rows, from = -1, i;
    for (i = 0; i < 6; i++) if (rows[i].el === cur) from = i;
    var to = null;
    if (cur === day.room) to = k === KEY.LEFT ? rows[day.lastRow].el : k === KEY.UP ? day.homePill : null;
    else if (cur === day.homePill) to = k === KEY.DOWN ? rows[0].el : k === KEY.LEFT ? day.detailsPill : null;
    else if (cur === day.detailsPill) to = k === KEY.RIGHT ? day.homePill : k === KEY.DOWN ? rows[0].el : null;
    else if (from < 0) to = rows[day.d.nextIndex].el;
    else if (k === KEY.RIGHT) to = day.room;
    else if (k === KEY.UP) to = from === 0 ? day.homePill : rows[from - 1].el;
    else if (k === KEY.DOWN) to = rows[Math.min(5, from + 1)].el;
    if (to) focus(to);
  }

  function leaveDay() {
    if (day.fromSettings) { day.fromSettings = false; show('settings'); }
    else show('home');
  }

  // The room-direction picker: a dimmed screen with the tip, the value and a preview dial.
  function openPicker() {
    if (!day.picker) {
      var p = day.picker = { scrim: el('div', 'scrim', day.el) };
      var box = el('div', 'box', p.scrim);
      box.style.cssText = 'width:1100px;left:410px;top:170px;padding:48px 56px';
      var title = el('div', 'dispb gold', box, t.roomTitle());
      title.style.cssText = 'font-size:' + fs(52) + ';line-height:1.2';
      var tip = el('div', null, box, t.roomTip());
      tip.style.cssText = 'font-size:' + fs(26) + ';line-height:1.6;margin-top:20px';
      var body = el('div', 'row', box);
      body.style.marginTop = '32px';
      p.dial = dial(body, 240);
      var vals = el('div', 'col', body);
      vals.style[rtl ? 'marginRight' : 'marginLeft'] = '48px';
      p.value = el('div', 'disp', vals);
      p.value.style.cssText = 'font-size:64px;line-height:1.1';
      p.where = el('div', null, vals);
      // Amiri's tails (لم, جنوب) reach below their line.
      p.where.style.cssText = 'font-size:' + fs(28) + ';color:var(--gold2)' + (rtl ? ';margin-top:16px' : '');
      var keys = el('div', 'mist', box, t.roomKeys());
      keys.style.cssText = 'font-size:' + fs(22) + ';margin-top:32px;white-space:pre';
    }
    // Not set (-1) stays so until an arrow is pressed: OK on the untouched panel saved north for a room nobody had measured.
    day.picker.facing = S.facing;
    day.picker.on = true;
    day.picker.scrim.classList.add('on');
    blur();
    renderPicker();
    settle();
  }
  function renderPicker() {
    var p = day.picker, rel = (((day.d.qibla - p.facing) % 360) + 360) % 360;
    if (p.facing < 0) {
      setDial(p.dial, day.d.qibla, null);
      setText(p.value, t.notSet());
      return setText(p.where, t.qiblaDirection(day.d.qibla));
    }
    setDial(p.dial, rel, (360 - p.facing) % 360);
    setText(p.value, t.bearingLabel(p.facing));
    setText(p.where, t.qiblaRelative(rel));
  }
  function closePickerView() {
    if (!day.picker || !day.picker.on) return;
    day.picker.on = false;
    day.picker.scrim.classList.remove('on');
  }
  function closePicker(saveIt) {
    if (saveIt) { S.facing = day.picker.facing; saveSettings(); }
    closePickerView();
    settle();
    if (day.fromSettings) return leaveDay();
    renderDayMinute(Date.now() + home.shift);
    focus(day.room);
    day.room._focus();
  }
  /** Right/Left turn by 5° (clockwise is always Right), Up/Down by 45° to the next whole direction. */
  function pickerKey(k) {
    var p = day.picker, v = p.facing;
    if (k === KEY.BACK || k === KEY.OK) return closePicker(k === KEY.OK);
    if (v < 0) v = 0;
    else if (k === KEY.RIGHT) v += 5;
    else if (k === KEY.LEFT) v -= 5;
    else if (k === KEY.UP) v = (Math.floor(v / 45) + 1) * 45;
    else if (k === KEY.DOWN) v = (Math.floor((v + 44) / 45) - 1) * 45;
    p.facing = ((v % 360) + 360) % 360;
    renderPicker();
  }

  // ---------------------------------------------------------------- The day in detail (Afnon's DayTimesActivity)

  /*
   * Opened from Today's prayers: the prayer times with the five forbidden times, and the chosen and necessity times
   * of Asr (until the sun yellows) and Isha (until the middle of the night). Three looks, drawn on one canvas: OK
   * turns to the next look and remembers it (S.dayShape); the arrows move between the windows (or the prayers, in
   * the one prayer at a time look); Back returns to now, then to Today's prayers.
   *
   * The forbidden times by the sun are estimates: 15 minutes after sunrise, 10 before Dhuhr, 15 before Maghrib,
   * after Ibn Uthaymeen (Fatawa Nur ala al-Darb); they show with a ≈. Every window shows its hadith, word for word
   * as Afnon checked it in Shamela (Text.day "q.<id>" and "src.<id>"): Muslim 612, 681, 831, 832; al-Bukhari 586,
   * 1145. Drawn in the Arabic layout's coordinates; English mirrors them, as in Afnon.
   */
  var DT_HALF = 0, DT_TURN = 1, DT_BAND = 2, DT_LOOKS = 3;
  var W_PRAYER = 0, W_NEED = 1, W_FREE = 2, W_STRICT = 3, W_SOFT = 4;
  var SUNRISE_MIN = 15, ZENITH_MIN = 10, YELLOW_MIN = 15;

  function Win(id, a, b, kind, strict) {
    this.id = id; this.a = a; this.b = b; this.kind = kind; this.strict = !!strict;
  }
  Win.prototype.isStrict = function () { return this.kind === W_STRICT || this.strict; };
  Win.prototype.has = function (x) { return x >= this.a && x < this.b; };

  var dt = screens.daytimes = {
    look: 0, focus: -1, page: -1, nowPage: 0, lastMinute: -1, m: null, tr: null, anim: 0,
    build: buildDayTimes,
    // Its picture (8 MB) is kept only while the screen is on.
    hide: function () { cancelAnimationFrame(dt.anim); dt.tr = null; dt.canvas.width = dt.canvas.height = 0; },
    show: function () {
      blur();
      if (!dt.canvas.width) { dt.canvas.width = 1920; dt.canvas.height = 1080; }
      dt.look = Math.max(0, Math.min(DT_LOOKS - 1, S.dayShape | 0));
      dt.lastMinute = -1;
      dtCompute(dtNow());
      dtDefaults();
      dtHeader();
      dtHints();
      dtDraw();
      // The faces the canvas uses may still be loading the first time: draw again once they are in.
      if (document.fonts && document.fonts.load && !dt.fontsAsked) {
        dt.fontsAsked = true;
        var faces = ['400 26px Alexandria', '500 26px Alexandria', '600 26px Alexandria', '400 26px Amiri',
          '700 26px Amiri', '400 26px Marcellus'];
        var left = faces.length;
        var done = function () { if (--left === 0 && screen === dt) { dtHeader(); dtDraw(); } };
        faces.forEach(function (f) { document.fonts.load(f).then(done, done); });
      }
    }
  };

  function openDayTimes() { show('daytimes'); }

  /** Home's moved clock (at=) moves this screen too, so its looks can be checked at any time of day. */
  function dtNow() { return Date.now() + home.shift; }

  function buildDayTimes() {
    var e = dt.el = el('div', 'screen', stage);
    e.id = 'daytimes';
    var c = dt.canvas = el('canvas', null, e);
    c.width = 1920;
    c.height = 1080;
    c.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px';
    dt.ctx = c.getContext('2d');
    var head = dt.head = place(el('div', 'col', e), 96, 56);
    var title = el('div', 'dispb', head, t.day('title'));
    title.style.cssText = 'font-size:' + fs(52) + ';line-height:1.1';
    dt.dates = el('div', 'mist', head);
    dt.dates.style.cssText = 'font-size:' + fs(26) + ';margin-top:8px';
    dt.hints = hintsEl(e, 96, 984);
  }

  function dtHeader() {
    var m = dt.m, d = dayAt(dtNow());
    setText(dt.dates, hijriText(d) + t.sep() + t.gregorianDate(clock.wall(dtNow())) + t.sep() + t.city());
    dt.headW = dt.head.offsetWidth || 720;
    dt.headH = dt.head.offsetHeight || 120;
    return m;
  }

  /** The hint line; while a window is picked, Back goes back to now. */
  function dtHints() {
    setHints(dt.hints, [
      t.day(dt.look === DT_TURN ? 'hintPrayer' : 'hintMoveLR'),
      t.day('hintLook', t.day('look' + (dt.look + 1) % DT_LOOKS)),
      t.day(dt.focus >= 0 ? 'hintNow' : 'hintBack')
    ]);
  }

  /**
   * At rest nothing is picked (gold means focus, and the screen opens on now, not on a choice); the first arrow
   * picks what is happening now. The one prayer at a time look opens on the current prayer's page.
   */
  function dtDefaults() {
    if (dt.look === DT_TURN) dt.page = dt.m.nowPage;
    else dt.focus = -1;
  }

  // ---- the model, in minutes from the day's origin (its Fajr); refreshed each minute

  function dtCompute(nowMs) {
    var s = { method: method(), madhab: S.madhab, adjust: S.adjust };
    // The day runs from Fajr to the next Fajr: before today's Fajr, it is still yesterday's.
    var today = P.timesFor(s, clock, nowMs, 0);
    var back = nowMs < today[FAJR] ? -1 : 0;
    var base = back === 0 ? today : P.timesFor(s, clock, nowMs, -1);
    var next = P.timesFor(s, clock, nowMs, back + 1);
    var m = { origin: base[FAJR] };
    function mm(ms) { return (ms - m.origin) / 60000; }
    m.fajr = 0;
    m.sunrise = mm(base[SUNRISE]);
    m.dhuhr = mm(base[DHUHR]);
    m.asr = mm(base[ASR]);
    m.maghrib = mm(base[MAGHRIB]);
    m.isha = mm(base[ISHA]);
    m.fajrNext = mm(next[FAJR]);
    m.now = mm(nowMs);
    m.sunriseEnd = m.sunrise + SUNRISE_MIN;
    m.zenith = m.dhuhr - ZENITH_MIN;
    m.yellow = m.maghrib - YELLOW_MIN;
    var night = m.fajrNext - m.maghrib;
    m.half = Math.round(m.maghrib + night / 2);
    m.lastThird = Math.round(m.maghrib + night * 2 / 3);
    // On a short summer night (Zurich in June) Isha can come after the middle of the night: only its necessity time.
    var brief = m.brief = m.half <= m.isha;
    if (brief) m.half = m.isha;

    var n = m.names = t.prayerNames();
    if (back === 0 && dayAt(nowMs).friday) n[DHUHR] = t.jumuah();

    var wFajr = new Win('fajr', m.fajr, m.sunrise, W_PRAYER), wAfterFajr = new Win('afterFajr', m.fajr, m.sunrise, W_SOFT),
      wSun = new Win('sunrise', m.sunrise, m.sunriseEnd, W_STRICT), wDuha = new Win('duha', m.sunriseEnd, m.zenith, W_FREE),
      wZen = new Win('zenith', m.zenith, m.dhuhr, W_STRICT), wDhuhr = new Win('dhuhr', m.dhuhr, m.asr, W_PRAYER),
      wAsr = new Win('asr', m.asr, m.yellow, W_PRAYER), wAfterAsr = new Win('afterAsr', m.asr, m.maghrib, W_SOFT),
      wYellow = new Win('yellow', m.yellow, m.maghrib, W_NEED, true), wMaghrib = new Win('maghrib', m.maghrib, m.isha, W_PRAYER),
      wIsha = new Win('isha', m.isha, m.half, W_PRAYER), wNeed = new Win('ishaNeed', m.half, m.fajrNext, W_NEED);
    m.wins = [wFajr, wAfterFajr, wSun, wDuha, wZen, wDhuhr, wAsr, wAfterAsr, wYellow, wMaghrib].concat(brief ? [wNeed] : [wIsha, wNeed]);
    m.main = m.wins.filter(function (w) { return w.kind !== W_SOFT; });

    m.nextStart = m.fajrNext;
    var starts = [m.fajr, m.dhuhr, m.asr, m.maghrib, m.isha];
    for (var i = 0; i < starts.length; i++) if (starts[i] > m.now) { m.nextStart = starts[i]; break; }

    // One prayer at a time
    function page(tab, name, endName, a, b) {
      return { tab: tab, name: name, endName: endName, a: a, b: b, marks: [], markNames: [], segs: [], soft: null, extra: null };
    }
    var pages = m.pages = [], p;
    p = page(n[0], n[0], t.day('sunUp'), m.fajr, m.sunriseEnd);
    p.marks.push(m.sunrise); p.markNames.push(n[1]);
    p.segs.push(wFajr, wSun); p.soft = wAfterFajr;
    pages.push(p);
    p = page(t.day('duha'), t.day('pageDuha'), n[2], m.sunrise, m.dhuhr);
    p.marks.push(m.sunriseEnd, m.zenith); p.markNames.push(t.day('sunUp'), t.day('zenithMark'));
    p.segs.push(wSun, wDuha, wZen);
    pages.push(p);
    p = page(n[2], n[2], n[3], m.dhuhr, m.asr);
    p.segs.push(wDhuhr);
    pages.push(p);
    p = page(n[3], n[3], n[4], m.asr, m.maghrib);
    p.marks.push(m.yellow); p.markNames.push(t.day('yellowing'));
    p.segs.push(wAsr, wYellow); p.soft = wAfterAsr;
    pages.push(p);
    p = page(n[4], n[4], n[5], m.maghrib, m.isha);
    p.segs.push(wMaghrib);
    pages.push(p);
    p = page(n[5], n[5], n[0], m.isha, m.fajrNext);
    if (!brief) { p.marks.push(m.half); p.markNames.push(t.day('half')); p.segs.push(wIsha); }
    if (m.lastThird > m.isha) { p.marks.push(m.lastThird); p.markNames.push(t.day('lastThird')); }
    p.segs.push(wNeed);
    p.extra = [t.day('lastThird.row'), t.day('lastThird.why'), t.day('from', dtTm(m, m.lastThird))];
    pages.push(p);
    m.nowPage = 0;
    for (i = 0; i < pages.length; i++) if (m.now >= pages[i].a && m.now < pages[i].b) m.nowPage = i;
    dt.m = m;
  }

  /** A time of the day; the three edges set by estimate carry a ≈. */
  function dtTm(m, x) {
    var s = clockText(m.origin + Math.round(x * 60000));
    return x === m.sunriseEnd || x === m.zenith || x === m.yellow ? '≈' + s : s;
  }
  function dtRange(m, a, b) { return (t.ar ? '‏' : '') + dtTm(m, a) + ' – ' + dtTm(m, b); }
  /** A stretch of time as h:mm, rounded up to the minute, as Home's countdown writes it. */
  function dtDur(from, to) {
    var x = Math.max(0, Math.ceil(to - from - 1e-6));
    return t.d(Math.floor(x / 60) + ':' + (x % 60 < 10 ? '0' : '') + (x % 60));
  }

  /** The forbidden time going on now (a strict one before the soft one under it), else the next one. */
  function dtRestriction(m) {
    var fs = [
      [W_SOFT, 'r.afterFajr', m.fajr, m.sunrise], [W_STRICT, 'r.sunrise', m.sunrise, m.sunriseEnd],
      [W_STRICT, 'r.zenith', m.zenith, m.dhuhr], [W_SOFT, 'r.afterAsr', m.asr, m.maghrib], [W_STRICT, 'r.yellow', m.yellow, m.maghrib]
    ];
    var inn = null, next = null;
    fs.forEach(function (f) {
      if (m.now >= f[2] && m.now < f[3] && (!inn || f[0] === W_STRICT)) inn = f;
      if (f[2] > m.now && (!next || f[2] < next[2])) next = f;
    });
    if (inn) return [inn[0], t.day('r.now', t.day(inn[1]), dtTm(m, inn[3]))];
    if (!next) return [W_SOFT, t.day('r.next', t.day('r.afterFajr'), dtTm(m, m.fajrNext))];
    return [next[0], t.day('r.next', t.day(next[1]), dtTm(m, next[2]))];
  }

  function dtCurrentMain(m) {
    for (var i = 0; i < m.main.length; i++) if (m.main[i].has(m.now)) return i;
    return -1;
  }

  // ---- time and keys

  function renderDayTimes() {
    var nowMs = dtNow(), minute = Math.floor(nowMs / 60000);
    if (minute === dt.lastMinute) return;
    var first = dt.lastMinute === -1;
    dt.lastMinute = minute;
    if (first) return;
    dtCompute(nowMs);
    dtHeader();
    dtDraw();
  }

  function dayTimesKey(k) {
    var m = dt.m;
    if (k === KEY.BACK) {
      if (dt.look !== DT_TURN && dt.focus >= 0) {
        dt.focus = -1;
        dtHints();
        dtDraw();
      } else {
        show('day');
        if (day.detailsPill) focus(day.detailsPill);
      }
      return;
    }
    if (k === KEY.OK) {
      dt.look = (dt.look + 1) % DT_LOOKS;
      S.dayShape = dt.look;
      saveSettings();
      dt.focus = -1;
      dtDefaults();
      dtHints();
      dtDraw();
      return;
    }
    // Later in the day is Left in Arabic, where time reads right to left; Right in English.
    var later = rtl ? KEY.LEFT : KEY.RIGHT, earlier = rtl ? KEY.RIGHT : KEY.LEFT;
    var step = k === later ? 1 : k === earlier ? -1 : 0;
    if (!step) return;
    if (dt.look === DT_TURN) {
      var np = dt.page + step;
      if (np < 0 || np >= m.pages.length) return;
      dt.page = np;
      dtTurn(step);
    } else {
      dt.focus = dt.focus < 0 ? Math.max(0, dtCurrentMain(m)) : Math.max(0, Math.min(m.main.length - 1, dt.focus + step));
      dtHints();
      dtDraw();
    }
  }

  /*
   * The one prayer at a time look turns to the next page (Afnon swings the whole page, words and all, by 24°; here
   * nothing that is read ever tilts): the old page fades out (TURN_OUT), the new ring sweeps along time from the
   * page's start (from its end when going back) (TURN_SWEEP), each mark's name comes as the sweep reaches its tick,
   * and the middle and the table fade in with a small rise, row after row. The tabs change at once: they show focus.
   */
  var TURN_OUT = 120, TURN_WORDS_OUT = 60, TURN_SWEEP = 380, TURN_TEXT_FROM = 110, TURN_TEXT = 230, TURN_ROW_STEP = 35, TURN_END = 560;
  function dtTurn(dir, from) {
    dt.tr = { from: from == null ? dt.page - dir : from, page: dt.page, dir: dir, start: Date.now() };
    cancelAnimationFrame(dt.anim);
    (function frame() {
      dtDraw();
      if (dt.tr && Date.now() - dt.tr.start < TURN_END) dt.anim = requestAnimationFrame(frame);
      else { dt.tr = null; dtDraw(); }
    })();
  }
  function easeOut(x) { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) * (1 - x) * (1 - x); }

  // ---- drawing helpers (Arabic coordinates; English mirrors them)

  var DT_C = {};
  /** The colour set, read from the page's tokens so night mode draws in its own colours. */
  function dtColours() {
    var cs = getComputedStyle(html), key = html.className;
    if (DT_C.key === key) return DT_C;
    function v(n) { return cs.getPropertyValue(n).trim(); }
    DT_C = {
      key: key, l950: v('--side'), l900: v('--lapis9'), l800: v('--lapis8'), l700: v('--lapis7'), l800_60: v('--past'),
      ink: v('--ink'), mist: v('--mist'), gold: v('--gold'), line: v('--line'), cur: v('--now-bg'), curText: v('--now-fg'),
      focus: v('--focus-bg'), focusText: v('--focus-fg'), ring: v('--ring')
    };
    DT_C.hatch = dtHatch(10, DT_C.l950, dtAlpha(DT_C.mist, 0.75), 3.2);
    DT_C.hatchSoft = dtHatch(13, null, dtAlpha(DT_C.mist, 0.42), 2);
    return DT_C;
  }
  /** A #RRGGBB colour at an opacity. */
  function dtAlpha(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function dtHatch(size, bg, line, width) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, size, size); }
    g.strokeStyle = line;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(-1, size + 1); g.lineTo(size + 1, -1);
    g.moveTo(-1, 1); g.lineTo(1, -1);
    g.moveTo(size - 1, size + 1); g.lineTo(size + 1, size - 1);
    g.stroke();
    return dt.ctx.createPattern(c, 'repeat');
  }

  var F_UI4 = '400 Xpx Alexandria', F_UI5 = '500 Xpx Alexandria', F_UI6 = '600 Xpx Alexandria';
  function fDisp() { return rtl ? '700 Xpx Amiri' : '400 Xpx Marcellus'; }
  function fNum() { return t.eastern ? '400 Xpx Amiri' : '400 Xpx Marcellus'; }
  var F_SACRED = '400 Xpx Amiri';
  function font(f, size) { return f.replace('X', size); }

  function X(x) { return rtl ? x : 1920 - x; }

  function txt(g, s, x, base, size, f, color, align) {
    if (!s) return;
    g.font = font(f, size);
    g.fillStyle = color;
    g.direction = rtl ? 'rtl' : 'ltr';
    g.textAlign = align === 'C' ? 'center' : ((align === 'R') === rtl ? 'right' : 'left');
    g.textBaseline = 'alphabetic';
    g.fillText(s, X(x), base);
  }
  function tw(g, s, size, f) { g.font = font(f, size); return g.measureText(s).width; }

  /** Lines of s that fit width w. */
  function wrap(g, s, w) {
    var words = s.split(' '), lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var tryLine = line ? line + ' ' + words[i] : words[i];
      if (line && g.measureText(tryLine).width > w) { lines.push(line); line = words[i]; } else line = tryLine;
    }
    if (line) lines.push(line);
    return lines;
  }
  /**
   * Wrapped text in a box whose start edge is at right (Arabic coordinates) and width w, lined up with its start
   * edge or centred; rtlText for Arabic whatever the language (the hadith). Returns its height.
   */
  function para(g, s, right, top, w, size, f, color, centre, spacing, rtlText) {
    g.font = font(f, size);
    var lines = wrap(g, s, w), lh = size * (spacing || 1.15);
    g.fillStyle = color;
    g.direction = rtlText || rtl ? 'rtl' : 'ltr';
    g.textBaseline = 'alphabetic';
    var x = centre ? X(right - w / 2) : X(right);
    g.textAlign = centre ? 'center' : rtl ? 'right' : 'left';
    for (var i = 0; i < lines.length; i++) g.fillText(lines[i], x, top + lh * i + size * 0.95);
    return lh * lines.length;
  }

  function rrPath(g, l, tp, r, b, rad) {
    rad = Math.min(rad, (r - l) / 2, (b - tp) / 2);
    g.beginPath();
    g.moveTo(l + rad, tp);
    g.arcTo(r, tp, r, b, rad);
    g.arcTo(r, b, l, b, rad);
    g.arcTo(l, b, l, tp, rad);
    g.arcTo(l, tp, r, tp, rad);
    g.closePath();
  }
  function mx(l, r) {
    var lo = Math.min(l, r), hi = Math.max(l, r);
    return rtl ? [lo, hi] : [1920 - hi, 1920 - lo];
  }
  function rect(g, l, tp, r, b, rad, color) {
    var x = mx(l, r);
    g.fillStyle = color;
    rrPath(g, x[0], tp, x[1], b, rad);
    g.fill();
  }
  function outline(g, l, tp, r, b, rad, color, width, dashed) {
    var x = mx(l, r);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dashed ? [8, 6] : []);
    rrPath(g, x[0], tp, x[1], b, rad);
    g.stroke();
    g.setLineDash([]);
  }
  function hatchRect(g, l, tp, r, b, rad, soft) {
    var x = mx(l, r);
    g.fillStyle = soft ? DT_C.hatchSoft : DT_C.hatch;
    rrPath(g, x[0], tp, x[1], b, rad);
    g.fill();
  }
  function line(g, x1, y1, x2, y2, color, width, dashed) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.setLineDash(dashed ? [4, 6] : []);
    g.beginPath();
    g.moveTo(X(x1), y1);
    g.lineTo(X(x2), y2);
    g.stroke();
    g.setLineDash([]);
    g.lineCap = 'butt';
  }
  /** Shapes on a curve are drawn in the Arabic coordinates and mirrored whole for English. */
  function mirror(g) {
    g.save();
    if (!rtl) { g.translate(1920, 0); g.scale(-1, 1); }
  }

  function swatch(g, kind, x, y, w, h) {
    var l = x - w, c = DT_C;
    if (kind === W_PRAYER) rect(g, l, y - h / 2, x, y + h / 2, 6, c.l700);
    else if (kind === W_NEED) {
      rect(g, l, y - h / 2, x, y + h / 2, 6, c.l800);
      outline(g, l, y - h / 2, x, y + h / 2, 6, c.mist, 2, true);
    } else if (kind === W_FREE) {
      rect(g, l, y - h / 2, x, y + h / 2, 6, c.l800_60);
      outline(g, l, y - h / 2, x, y + h / 2, 6, c.line, 2, false);
    } else if (kind === W_STRICT) hatchRect(g, l, y - h / 2, x, y + h / 2, 6, false);
    else {
      hatchRect(g, l, y - h / 2, x, y + h / 2, 6, true);
      outline(g, l, y - h / 2, x, y + h / 2, 6, dtAlpha(c.mist, 0.42), 2, false);
    }
  }

  function curvePts(cv, a, b, r) {
    var n = Math.max(2, Math.ceil((b - a) / Math.max(0.5, (b - a) / 240))), pts = [];
    for (var i = 0; i <= n; i++) pts.push(cv(a + (b - a) * i / n, r));
    return pts;
  }
  function strokeCurve(g, cv, a, b, r, width, color, dashed) {
    if (b <= a) return;
    var pts = curvePts(cv, a, b, r);
    mirror(g);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dashed ? [8, 6] : []);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
    g.setLineDash([]);
    g.restore();
  }

  /** At night the current window's dim fill is close to its neighbours': a line along both its edges marks it. */
  function nightEdges(g, cv, a, b, R, rw) {
    if (!S.night) return;
    strokeCurve(g, cv, a, b, R + rw / 2 - 1.5, 3, DT_C.ink);
    strokeCurve(g, cv, a, b, R - rw / 2 + 1.5, 3, DT_C.ink);
  }
  /** The windows along a curve: fills, the focused one in gold, the sun's times hatched, the soft track inside. */
  function ring(g, m, cv, R, rw, focused) {
    var c = DT_C, ci = dtCurrentMain(m), cur = ci >= 0 ? m.main[ci] : null;
    m.main.forEach(function (w) {
      if (w.kind === W_STRICT) return;
      var gp = Math.max(0.6, (w.b - w.a) * 0.004);
      if (w === focused && !w.isStrict()) {
        strokeCurve(g, cv, w.a - 1, w.b + 1, R, rw + 22, c.ring);
        strokeCurve(g, cv, w.a, w.b, R, rw + 14, c.l900);
        strokeCurve(g, cv, w.a + gp, w.b - gp, R, rw, c.focus);
        return;
      }
      var col = w === cur ? c.cur : w.kind === W_FREE ? c.l800_60 : w.kind === W_NEED ? c.l800 : c.l700;
      strokeCurve(g, cv, w.a + gp, w.b - gp, R, rw, col);
      if (w === cur) nightEdges(g, cv, w.a + gp, w.b - gp, R, rw);
      if (w.kind === W_NEED && w !== cur) {
        strokeCurve(g, cv, w.a + gp, w.b - gp, R + rw / 2 - 1, 2, c.mist, true);
        strokeCurve(g, cv, w.a + gp, w.b - gp, R - rw / 2 + 1, 2, c.mist, true);
      }
      if (w.kind === W_FREE) {
        strokeCurve(g, cv, w.a + gp, w.b - gp, R + rw / 2 - 1, 2, c.line);
        strokeCurve(g, cv, w.a + gp, w.b - gp, R - rw / 2 + 1, 2, c.line);
      }
      if (w.a === m.nextStart) {
        strokeCurve(g, cv, w.a + gp, w.b - gp, R + rw / 2 - 2, 4, c.gold);
        strokeCurve(g, cv, w.a + gp, w.b - gp, R - rw / 2 + 2, 4, c.gold);
      }
    });
    m.main.forEach(function (w) {
      if (!w.isStrict()) return;
      if (w === focused) {
        strokeCurve(g, cv, w.a - 2, w.b + 2, R, rw + 48, c.ring);
        strokeCurve(g, cv, w.a - 1, w.b + 1, R, rw + 40, c.l900);
        strokeCurve(g, cv, w.a, w.b, R, rw + 32, c.focus);
      } else {
        strokeCurve(g, cv, w.a, w.b, R, rw + 34, dtAlpha(c.mist, 0.94));
        strokeCurve(g, cv, w.a, w.b, R, rw + 30, c.hatch);
      }
    });
    m.wins.forEach(function (w) {
      if (w.kind !== W_SOFT) return;
      var r = R - rw / 2 - 22, edge = dtAlpha(c.mist, 0.5);
      strokeCurve(g, cv, w.a, w.b, r, 18, c.hatchSoft);
      strokeCurve(g, cv, w.a, w.b, r - 9, 2, edge);
      strokeCurve(g, cv, w.a, w.b, r + 9, 2, edge);
    });
  }

  /** Now, as a plaster lamp riding the ring, ringed in the ground so it shows on any fill. */
  function nowDot(g, m, cv, R) {
    var q = cv(m.now, R);
    mirror(g);
    g.fillStyle = DT_C.l900;
    g.beginPath(); g.arc(q[0], q[1], 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = DT_C.ink;
    g.beginPath(); g.arc(q[0], q[1], 13, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /**
   * A window's short name on the ring's middle, upright, when the window is long enough for it. Written straight
   * along the ring's tangent at the window's middle (Afnon bends it along the arc; a canvas can't without breaking
   * Arabic's joined letters, and the words are short beside the ring's radius).
   */
  function ringWord(g, cv, w, R, s, color, f) {
    var need = tw(g, s, 24, f) + 36, n = 48, len = 0, prev = null;
    for (var i = 0; i <= n; i++) {
      var q = cv(w.a + (w.b - w.a) * i / n, R), p = [X(q[0]), q[1]];
      if (prev) len += Math.sqrt((p[0] - prev[0]) * (p[0] - prev[0]) + (p[1] - prev[1]) * (p[1] - prev[1]));
      prev = p;
    }
    if (len < need) return;
    var mid = (w.a + w.b) / 2, d = (w.b - w.a) / 200;
    var p1 = cv(mid - d, R), p2 = cv(mid + d, R), pm = cv(mid, R);
    var x1 = X(p1[0]), x2 = X(p2[0]), ang = Math.atan2(p2[1] - p1[1], x2 - x1);
    if (x2 < x1) ang += Math.PI;
    g.save();
    g.translate(X(pm[0]), pm[1]);
    g.rotate(ang);
    g.font = font(f, 24);
    g.fillStyle = color;
    g.direction = rtl ? 'rtl' : 'ltr';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(s, 0, 8);
    g.restore();
  }

  /** The forbidden time now or next, as one line with its swatch at its start. */
  function restrictionLine(g, m, cx, base, align) {
    var r = dtRestriction(m), s = r[1];
    var w = 40 + 14 + tw(g, s, 26, F_UI4), start = align === 'C' ? cx + w / 2 : cx;
    swatch(g, r[0], start, base - 9, 40, 24);
    txt(g, s, start - 54, base, 26, F_UI4, DT_C.ink, 'R');
  }

  function quote(id) { var q = t.day('q.' + id); return q.indexOf('q.') === 0 ? null : q; }
  function source(id) { var q = t.day('src.' + id); return q.indexOf('src.') === 0 ? null : q; }

  /** A window's hadith in the sacred style (Amiri, gold), word for word, and its source under it; returns its bottom. */
  function evidence(g, id, right, top, w, size, centre) {
    var q = quote(id), src = source(id);
    if (!q) return top;
    var h = para(g, q, right, top, w, size, F_SACRED, DT_C.gold, centre, 1.3, true);
    var bottom = top + h;
    if (src) txt(g, src, centre ? right - w / 2 : right, bottom + 30, 22, F_UI4, DT_C.mist, centre ? 'C' : 'R');
    return bottom + 40;
  }
  function withSource(why, id) { var s = source(id); return s ? why + t.sep() + s : why; }

  // ---- label placement

  function box(l, tp, r, b) { return { l: l, t: tp, r: r, b: b }; }
  function hits(a, b) { return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b; }
  function free(placed, r) { for (var i = 0; i < placed.length; i++) if (hits(placed[i], r)) return false; return true; }
  /** The title and dates (at the start side in both languages), in Arabic coordinates, padded. */
  function headBox() { return box(1824 - dt.headW - 24, 0, 1920, 56 + dt.headH + 16); }
  function fits(placed, r) { return r.l >= 48 && r.r <= 1872 && r.t >= 40 && !hits(r, headBox()) && free(placed, r); }
  /** No corner or edge of the box comes nearer the centre than r. */
  function clearOfRing(b, cx, cy, r) {
    var nx = Math.max(b.l, Math.min(cx, b.r)), ny = Math.max(b.t, Math.min(cy, b.b));
    return Math.sqrt((nx - cx) * (nx - cx) + (ny - cy) * (ny - cy)) >= r;
  }

  function dtDraw() {
    if (!dt.ctx || !dt.m) return;
    var g = dt.ctx;
    dtColours();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 1920, 1080);
    var placed = [];
    if (dt.look === DT_BAND) drawBand(g, dt.m, placed);
    else if (dt.look === DT_HALF) drawHalf(g, dt.m, placed);
    else drawTurn(g, dt.m, placed);
  }

  function byId(m, id) { for (var i = 0; i < m.wins.length; i++) if (m.wins[i].id === id) return m.wins[i]; return m.wins[0]; }

  // ---- the day band

  function drawBand(g, m, placed) {
    var c = DT_C, L = 96, Wd = 1728, Y = 340, H = 112, span = m.fajrNext - m.fajr;
    function x(tt) { return L + Wd - (tt - m.fajr) / span * Wd; }
    var f = dt.focus >= 0 ? m.main[dt.focus] : null, ci = dtCurrentMain(m), cur = ci >= 0 ? m.main[ci] : null;
    m.main.forEach(function (w) {
      if (w.kind === W_STRICT) return;
      var x1 = x(w.b), x2 = x(w.a), foc = w === f && !w.isStrict();
      var col = foc ? c.focus : w === cur ? c.cur : w.kind === W_FREE ? c.l800_60 : w.kind === W_NEED ? c.l800 : c.l700;
      rect(g, x1 + 1.5, Y, x2 - 1.5, Y + H, 8, col);
      if (w.kind === W_NEED && !foc && w !== cur) outline(g, x1 + 2.5, Y + 1, x2 - 2.5, Y + H - 1, 8, c.mist, 2, true);
      if (w.kind === W_FREE && !foc && w !== cur) outline(g, x1 + 2.5, Y + 1, x2 - 2.5, Y + H - 1, 8, c.line, 2, false);
      if (w.a === m.nextStart && !foc) outline(g, x1 + 3, Y + 1.5, x2 - 3, Y + H - 1.5, 7, c.gold, 3, false);
      if (S.night && w === cur && !foc) outline(g, x1 + 3, Y + 1.5, x2 - 3, Y + H - 1.5, 7, c.ink, 3, false);
      if (foc) outline(g, x1 - 8.5, Y - 10, x2 + 8.5, Y + H + 10, 14, c.ring, 4, false);
    });
    m.main.forEach(function (w) {
      if (!w.isStrict()) return;
      var x1 = x(w.b), x2 = Math.max(x(w.a), x1 + 12);
      if (w === f) {
        rect(g, x1, Y - 14, x2, Y + H + 14, 4, c.focus);
        outline(g, x1 - 8, Y - 22, x2 + 8, Y + H + 22, 8, c.ring, 4, false);
      } else {
        hatchRect(g, x1, Y - 14, x2, Y + H + 14, 4, false);
        outline(g, x1, Y - 14, x2, Y + H + 14, 4, dtAlpha(c.mist, 0.9), 2, false);
      }
    });
    m.wins.forEach(function (w) {
      if (w.kind !== W_SOFT) return;
      var x1 = x(w.b), x2 = x(w.a);
      hatchRect(g, x1 + 1.5, Y + H + 18, x2 - 1.5, Y + H + 40, 4, true);
      outline(g, x1 + 1.5, Y + H + 18, x2 - 1.5, Y + H + 40, 4, dtAlpha(c.mist, 0.42), 2, false);
    });
    // Labels in rows above the band, each tied to its start by a tick; prayers first, the night's marks after.
    var n = m.names;
    var marks = [
      [n[0], m.fajr, 0, 0], [n[1], m.sunrise, 1, 0], [n[2], m.dhuhr, 0, 0], [n[3], m.asr, 1, 0],
      [n[4], m.maghrib, 0, 0], [n[5], m.isha, 1, 0], [n[0], m.fajrNext, 0, 2],
      [t.day('half'), m.half, 0, 1], [t.day('lastThird'), m.lastThird, 1, 1]
    ].filter(function (k) { return !(m.brief && k[3] === 1 && k[1] <= m.isha); });
    // On short summer nights the evening crowds the band's end: the last Fajr and Isha take their places first, and Maghrib,
    // which has the free afternoon beside it, goes round them. There a tick may pass close by a label, not its words.
    var slack = m.brief ? 10 : 0;
    if (slack) marks = [marks[6], marks[5], marks[0], marks[1], marks[2], marks[3], marks[4]].concat(marks.slice(7));
    var rowTop = [212, 268, 156, Y + H + 52], ticks = [];
    var nx = x(m.now), showNow = m.now >= m.fajr && m.now <= m.fajrNext;
    var nowS = t.day('nowAt', dtTm(m, m.now)), nowW = tw(g, nowS, 22, F_UI5) + 36;
    var pc = Math.max(96 + nowW / 2, Math.min(1824 - nowW / 2, nx));
    if (showNow) {
      placed.push(box(pc - nowW / 2 - 8, 492, pc + nowW / 2 + 8, 552));
      ticks.push(box(nx - 5, Y + H, nx + 5, 500));
    }
    var calls = [['sunrise', 'c.sunrise'], ['zenith', 'c.zenith'], ['yellow', 'c.yellow']];
    calls.forEach(function (cl) {
      var w = byId(m, cl[0]), cx = (x(w.a) + x(w.b)) / 2;
      var cw = Math.max(tw(g, t.day(cl[1]), 26, F_UI5), tw(g, dtRange(m, w.a, w.b), 22, F_UI4));
      var end = cl[0] === 'sunrise' && cx > 1700;
      placed.push(end ? box(1824 - cw - 12, 586, 1836, 660) : box(cx - cw / 2 - 12, 586, cx + cw / 2 + 12, 660));
      ticks.push(box(cx - 5, Y + H + 14, cx + 5, 580));
    });
    var D = fDisp();
    marks.forEach(function (mk) {
      var nm = mk[0], tt = mk[1], row = mk[2], cls = mk[3], px = x(tt), night = cls === 1, next = tt === m.nextStart;
      var time = dtTm(m, tt);
      var nw = night ? tw(g, nm, 24, F_UI4) : tw(g, nm, 36, D), tot = nw + 12 + tw(g, time, 24, F_UI4);
      var rows = night ? [row, 1 - row, 3, 2] : [row, 1 - row, 2];
      var sides = cls === 2 ? [true, false] : [false, true];
      var top = rowTop[row], right = cls === 2 ? px + tot : px, bandTop = night ? Y + H : Y;
      var bx = null, tick = null, below = false, i, j, q, clear;
      search:
      for (i = 0; i < sides.length; i++) for (j = 0; j < rows.length; j++) {
        var r = rows[j], tp = rowTop[r], rt = sides[i] ? px + tot : px;
        var b = box(rt - tot - 14, tp, rt + 14, tp + 46);
        var k = r === 3 ? box(px - 5, Y + H, px + 5, tp) : box(px - 5, tp + 46, px + 5, bandTop);
        clear = fits(placed, b);
        for (q = 0; q < ticks.length; q++) if (hits(ticks[q], b)) clear = false;
        for (q = 0; q < placed.length; q++) if (hits(placed[q], k) && k.r > placed[q].l + slack && k.l < placed[q].r - slack) clear = false;
        if (clear) { top = tp; right = rt; bx = b; tick = k; below = r === 3; break search; }
      }
      // Last resort below the band: step past whatever holds the place, joined to the tick by an elbow.
      var elbow = -1;
      if (!bx && night) {
        var tp3 = rowTop[3], tries = [], blocks = placed.concat(ticks), best = 1e9;
        blocks.forEach(function (o) { if (o.t < tp3 + 46 && o.b > tp3) { tries.push(o.l - 18); tries.push(o.r + 18 + tot); } });
        tries.forEach(function (rt) {
          var b = box(rt - tot - 14, tp3, rt + 14, tp3 + 46), ok = fits(placed, b), cx;
          for (var z = 0; z < ticks.length; z++) if (hits(ticks[z], b)) ok = false;
          cx = (b.l + b.r) / 2;
          if (ok && Math.abs(cx - px) < best) {
            best = Math.abs(cx - px);
            top = tp3; right = rt; bx = b; tick = box(cx - 5, Y + H, cx + 5, tp3); below = true;
            elbow = rt > px ? b.l + 10 : b.r - 10;
          }
        });
      }
      if (!bx) {
        bx = box(right - tot - 14, top, right + 14, top + 46);
        tick = box(px - 5, top + 46, px + 5, bandTop);
      }
      placed.push(bx);
      ticks.push(tick);
      var col = next ? c.gold : night ? c.mist : c.ink;
      if (night) txt(g, nm, right, top + 30, 24, F_UI4, col, 'R');
      else txt(g, nm, right, top + 36, 36, D, col, 'R');
      txt(g, time, right - nw - 12, top + 34, 24, F_UI4, next ? c.gold : c.mist, 'R');
      var lc = next ? c.gold : night ? dtAlpha(c.mist, 0.6) : c.line;
      if (elbow >= 0) {
        line(g, px, Y + H, px, Y + H + 9, lc, 2, true);
        line(g, px, Y + H + 9, elbow, Y + H + 9, lc, 2, true);
        line(g, elbow, Y + H + 9, elbow, top + 4, lc, 2, true);
      } else if (below) line(g, px, Y + H, px, top + 4, lc, 2, true);
      else line(g, px, top + 46, px, bandTop, lc, 3, night);
    });
    // Now: a line across the band; the window names drawn over it keep a clear ground of their own
    if (showNow) line(g, nx, Y - 22, nx, 500, c.ink, 4, false);
    m.main.forEach(function (w) {
      if (w.kind === W_STRICT) return;
      var s = t.day('s.' + w.id), x1 = x(w.b), x2 = x(w.a);
      if (s.indexOf('s.') === 0 || tw(g, s, 24, F_UI4) + 24 >= x2 - x1) return;
      var foc = w === f && !w.isStrict(), bold = foc || w === cur, cx = (x1 + x2) / 2, sw = tw(g, s, 24, bold ? F_UI6 : F_UI4);
      if (showNow && Math.abs(nx - cx) < sw / 2 + 12) {
        var ground = foc ? c.focus : w === cur ? c.cur : w.kind === W_NEED ? c.l800 : c.l700;
        if (w.kind === W_FREE && !foc && w !== cur) {
          rect(g, cx - sw / 2 - 10, Y + H / 2 - 20, cx + sw / 2 + 10, Y + H / 2 + 20, 8, c.l950);
          ground = c.l800_60;
        }
        rect(g, cx - sw / 2 - 10, Y + H / 2 - 20, cx + sw / 2 + 10, Y + H / 2 + 20, 8, ground);
      }
      var ink = foc ? c.focusText : w === cur ? c.curText : w.kind === W_NEED ? c.mist : c.ink;
      txt(g, s, cx, Y + H / 2 + 9, 24, bold ? F_UI6 : F_UI4, ink, 'C');
    });
    // Callouts for the three short windows
    calls.forEach(function (cl) {
      var w = byId(m, cl[0]), cx = (x(w.a) + x(w.b)) / 2, end = cl[0] === 'sunrise' && cx > 1700;
      line(g, cx, Y + H + 14, cx, 580, dtAlpha(c.mist, 0.7), 2, false);
      txt(g, t.day(cl[1]), end ? 1824 : cx, 616, 26, F_UI5, c.ink, end ? 'R' : 'C');
      txt(g, dtRange(m, w.a, w.b), end ? 1824 : cx, 650, 22, F_UI4, c.mist, end ? 'R' : 'C');
    });
    if (showNow) {
      rect(g, pc - nowW / 2, 500, pc + nowW / 2, 544, 22, c.cur);
      txt(g, nowS, pc, 530, 22, F_UI5, c.curText, 'C');
    }
    // The window now (or the one picked) and, at the panel's end, the forbidden time now or next.
    var p = f || cur || m.main[0];
    rect(g, 96, 712, 1824, 944, 24, c.l800);
    txt(g, t.day(p.id), 1776, 792, 52, D, f && f !== cur ? c.gold : c.ink, 'R');
    var rg = dtRange(m, p.a, p.b);
    txt(g, rg, 1776, 846, 30, F_UI4, c.ink, 'R');
    if (p === cur) txt(g, t.day('left', dtDur(m.now, p.b)), 1776 - tw(g, rg, 30, F_UI4) - 24, 846, 26, F_UI4, c.mist, 'R');
    txt(g, t.day(p.id + '.why'), 1776, 894, 26, F_UI4, c.mist, 'R');
    if (f) evidence(g, p.id, 900, 742, 780, 28, false);
    else restrictionLine(g, m, 900, 846, 'R');
  }

  // ---- the day as a half circle

  function drawHalf(g, m, placed) {
    var c = DT_C, CX = 960, BASE = 862, R = 520, RW = 64, span = m.fajrNext - m.fajr, D = fDisp();
    function cv(tt, r) {
      var ph = (tt - m.fajr) / span * Math.PI;
      return [CX + r * Math.cos(ph), BASE - r * Math.sin(ph)];
    }
    var f = dt.focus >= 0 ? m.main[dt.focus] : null, ci = dtCurrentMain(m), cur = ci >= 0 ? m.main[ci] : null;
    line(g, CX - R - 70, BASE + 4, CX + R + 70, BASE + 4, c.line, 2, false);
    ring(g, m, cv, R, RW, f);
    // The windows that need a word say it on the ring itself, so no legend is needed.
    m.main.forEach(function (w) {
      if (w.kind !== W_NEED && w.kind !== W_FREE) return;
      var ink = w === f ? c.focusText : w === cur ? c.curText : w.kind === W_NEED ? c.mist : c.ink;
      // The now dot keeps its place: the word takes the longer stretch of its window on either side of it.
      var at = w;
      if (w.has(m.now)) {
        var pad = 30 * span / (Math.PI * R);
        at = m.now - w.a > w.b - m.now ? new Win(w.id, w.a, m.now - pad, w.kind) : new Win(w.id, m.now + pad, w.b, w.kind);
      }
      ringWord(g, cv, at, R, t.day('s.' + w.id), ink, w === f || w === cur ? F_UI6 : F_UI4);
    });
    nowDot(g, m, cv, R);
    // Each time gets a tick outside the ring and its label beside it; a label in the way slides along the arc
    // (then a step further out) to the nearest free place, with a leader to its tick.
    var n = m.names;
    var marks = [
      [n[0], m.fajr, false], [n[1], m.sunrise, false], [n[2], m.dhuhr, false], [n[3], m.asr, false],
      [n[4], m.maghrib, false], [n[5], m.isha, false], [n[0], m.fajrNext, false],
      [t.day('half'), m.half, true], [t.day('lastThird'), m.lastThird, true]
    ].filter(function (k) { return !(m.brief && k[2] && k[1] <= m.isha); });
    var edge = R + RW / 2, base = edge + 36, perDeg = span / 180;
    var shifts = [0, 3, -3, 6, -6, 9, -9, 12, -12, 16, -16, 20, -20, 25, -25];
    function labelBox(x0, top, anchor, name, time, night) {
      var w = Math.max(night ? tw(g, name, 26, F_UI4) : tw(g, name, 38, D), tw(g, time, 26, F_UI4));
      var l = anchor === 'C' ? x0 - w / 2 : anchor === 'S' ? x0 : x0 - w;
      return box(l - 22, top, l + w + 22, top + 78);
    }
    marks.forEach(function (mk) {
      var nm = mk[0], tt = mk[1], night = mk[2], next = tt === m.nextStart, col = next ? c.gold : c.ink, time = dtTm(m, tt);
      var t1 = cv(tt, edge + 18), t2 = cv(tt, edge + 30);
      // The two Fajrs sit at the ring's ends, which mark them already.
      if (tt !== m.fajr && tt !== m.fajrNext) line(g, t1[0], t1[1], t2[0], t2[1], next ? c.gold : c.mist, 4, false);
      var bx = null, first = null, lx = 0, ly = 0, lift = 0, anchor = 'C';
      search:
      for (var k = 0; k < 3; k++) for (var i = 0; i < shifts.length; i++) {
        var ta = Math.max(m.fajr, Math.min(m.fajrNext, tt + shifts[i] * perDeg));
        var ph = (ta - m.fajr) / span * Math.PI, co = Math.cos(ph);
        var an = Math.abs(co) < 0.2 ? 'C' : co > 0 ? 'S' : 'E';
        var p = cv(ta, base + k * 40), y = Math.min(p[1] - Math.sin(ph) * 62, BASE - 30) - 40;
        var b = labelBox(p[0], y, an, nm, time, night);
        if (!first) { first = b; lx = p[0]; ly = y; anchor = an; }
        if (fits(placed, b) && clearOfRing(b, CX, BASE, edge + 10)) {
          bx = b; lx = p[0]; ly = y; anchor = an;
          lift = shifts[i] === 0 && k === 0 ? 0 : 1;
          break search;
        }
      }
      if (!bx) bx = first;
      placed.push(bx);
      if (lift) {
        var ex = Math.max(bx.l + 18, Math.min(bx.r - 18, t2[0])), ey = Math.max(bx.t + 6, Math.min(bx.b - 6, t2[1]));
        var dx = ex - t2[0], dy = ey - t2[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len > 12) {
          var k2 = (len - 8) / len;
          line(g, t2[0], t2[1], t2[0] + dx * k2, t2[1] + dy * k2, next ? c.gold : dtAlpha(c.mist, 0.7), 3, false);
        }
      }
      // A name above its time; 'S' grows toward the end side from x, 'E' toward the start, 'C' centred.
      var al = anchor === 'C' ? 'C' : anchor === 'S' ? 'L' : 'R';
      if (night) txt(g, nm, lx, ly + 26, 26, F_UI4, c.mist, al);
      else txt(g, nm, lx, ly + 38, 38, D, col, al);
      txt(g, time, lx, ly + 72, 26, F_UI4, col === c.gold ? col : c.mist, al);
    });
    // The middle says one thing big: at rest, the window now and how long it has left; with a window picked,
    // that window and why. Under it, one line for the forbidden time now or next.
    if (!f) {
      var w = cur || m.main[0];
      txt(g, t.day('nowAt', dtTm(m, m.now)), CX, 470, 26, F_UI4, c.mist, 'C');
      txt(g, t.day(w.id), CX, 548, 56, D, c.ink, 'C');
      txt(g, dtDur(m.now, w.b), CX, 676, 120, fNum(), c.ink, 'C');
      txt(g, t.day('leftUntil', dtTm(m, w.b)), CX, 726, 28, F_UI4, c.mist, 'C');
      restrictionLine(g, m, CX, 806, 'C');
    } else {
      txt(g, dtRange(m, f.a, f.b), CX, 470, 26, F_UI4, c.mist, 'C');
      txt(g, t.day(f.id), CX, 548, 56, D, c.gold, 'C');
      var h = para(g, t.day(f.id + '.why'), CX + 380, 572, 760, 26, F_UI4, c.mist, true);
      evidence(g, f.id, CX + 380, 572 + h + 22, 760, 30, true);
    }
  }

  // ---- one prayer at a time

  function segName(w) {
    if (w.id === 'asr' || w.id === 'isha') return t.day('chosen');
    if (w.id === 'ishaNeed') return t.day('need');
    if (w.id === 'yellow') return t.day('needForbidden');
    return t.day(w.id);
  }

  function drawTurn(g, m, placed) {
    var tr = dt.tr, e = tr ? Date.now() - tr.start : TURN_END;
    if (tr && tr.page !== dt.page) { tr = null; e = TURN_END; }
    // The page going out: whole and still, fading under the new ring.
    if (tr && e < TURN_OUT && tr.from >= 0 && tr.from < m.pages.length && tr.from !== dt.page) {
      turnPage(g, m, [], tr.from, { alpha: 1 - e / TURN_OUT, words: Math.max(0, 1 - e / TURN_WORDS_OUT), sweep: 1, dir: 1,
        text: 1, lift: 0, rowsAt: 1e9 });
    }
    var text = tr ? easeOut((e - TURN_TEXT_FROM) / TURN_TEXT) : 1;
    turnPage(g, m, placed, dt.page, {
      alpha: 1, words: tr ? easeOut((e - TURN_WORDS_OUT + 10) / TURN_TEXT) : 1, sweep: tr ? easeOut(e / TURN_SWEEP) : 1, dir: tr ? tr.dir : 1, text: text, lift: (1 - text) * 14,
      rowsAt: tr ? e - TURN_TEXT_FROM : 1e9
    });
    drawTabs(g, m);
  }

  /**
   * One page of the one prayer at a time look. o.sweep (0..1) is how much of the ring is drawn, from the page's start
   * (o.dir 1) or its end (-1); o.words fades every word (the page going out loses its words first, and the new
   * page's words wait until they are gone); o.text fades the middle and the table in and o.lift lowers them; o.rowsAt is the ms since the words
   * began, which brings the table's rows in one after another; o.alpha fades the whole page (the page going out).
   */
  function turnPage(g, m, placed, pageIndex, o) {
    var c = DT_C, p = m.pages[pageIndex], CX = 960, BASE = 600, R = 372, RW = 72, D = fDisp();
    function cv(tt, r) {
      var ph = (tt - p.a) / (p.b - p.a) * Math.PI;
      return [CX + r * Math.cos(ph), BASE - r * Math.sin(ph)];
    }
    /** How far along the sweep a time is (0 where it starts, 1 where it ends). */
    function along(tt) { var f = (tt - p.a) / (p.b - p.a); return o.dir < 0 ? 1 - f : f; }
    /** A word tied to a place on the ring shows once the sweep has reached it. */
    function reached(tt) { return o.text >= 1 ? 1 : Math.max(0, Math.min(1, (o.sweep - along(tt)) * 6)); }
    var inNow = pageIndex === m.nowPage;
    g.save();
    g.globalAlpha = o.alpha;
    line(g, CX - R - 90, BASE + 4, CX + R + 90, BASE + 4, c.line, 2, false);

    // ---- the ring, revealed by a wedge from the centre that opens along time
    g.save();
    if (o.sweep < 1) {
      var f0 = o.dir < 0 ? 1 - o.sweep : 0, f1 = o.dir < 0 ? 1 : o.sweep, n = 48;
      g.beginPath();
      g.moveTo(X(CX), BASE + 6);
      for (var s = 0; s <= n; s++) {
        var ph = Math.PI * (f0 + (f1 - f0) * s / n);
        g.lineTo(X(CX + 760 * Math.cos(ph)), BASE + 6 - 760 * Math.sin(ph));
      }
      g.closePath();
      g.clip();
    }
    var gap = (p.b - p.a) / 240;
    p.segs.forEach(function (w) {
      var a = Math.max(w.a, p.a), b = Math.min(w.b, p.b), cur = inNow && w.has(m.now);
      if (w.isStrict()) {
        strokeCurve(g, cv, a, b, R, RW, dtAlpha(c.mist, 0.94));
        strokeCurve(g, cv, a, b, R, RW - 4, c.hatch);
        if (w.kind === W_NEED) strokeCurve(g, cv, a + gap, b - gap, R + RW / 2 + 8, 3, c.mist, true);
        return;
      }
      var col = cur ? c.cur : w.kind === W_FREE ? c.l800_60 : w.kind === W_NEED ? c.l800 : c.l700;
      strokeCurve(g, cv, a + gap, b - gap, R, RW, col);
      if (cur) nightEdges(g, cv, a + gap, b - gap, R, RW);
      if (w.kind === W_NEED && !cur) {
        strokeCurve(g, cv, a + gap, b - gap, R + RW / 2 - 1, 2, c.mist, true);
        strokeCurve(g, cv, a + gap, b - gap, R - RW / 2 + 1, 2, c.mist, true);
      }
      if (w.kind === W_FREE) {
        strokeCurve(g, cv, a + gap, b - gap, R + RW / 2 - 1, 2, c.line);
        strokeCurve(g, cv, a + gap, b - gap, R - RW / 2 + 1, 2, c.line);
      }
    });
    if (p.soft) {
      var r0 = R - RW / 2 - 24, edgeC = dtAlpha(c.mist, 0.5);
      strokeCurve(g, cv, p.soft.a, p.soft.b, r0, 20, c.hatchSoft);
      strokeCurve(g, cv, p.soft.a, p.soft.b, r0 - 10, 2, edgeC);
      strokeCurve(g, cv, p.soft.a, p.soft.b, r0 + 10, 2, edgeC);
    }
    var edge = R + RW / 2;
    p.marks.forEach(function (tt) {
      var q1 = cv(tt, R - RW / 2), q2 = cv(tt, edge + 18);
      line(g, q1[0], q1[1], q2[0], q2[1], c.ink, 3, false);
    });
    if (inNow) nowDot(g, m, cv, R);
    g.restore();

    // ---- the words: upright always; the marks' names come with their ticks, the rest fades in with a rise
    // Each mark's label sits outside the ring, sliding along the arc when something is in the way.
    var perDeg = (p.b - p.a) / 180, shifts = [0, 4, -4, 8, -8, 12, -12, 18, -18, 24, -24, 32, -32];
    p.marks.forEach(function (tt, i) {
      var q2 = cv(tt, edge + 18);
      var mn = p.markNames[i], mt = dtTm(m, tt), w = Math.max(tw(g, mn, 28, F_UI5), tw(g, mt, 26, F_UI4));
      var bx = null, first = null, lx = 0, ly = 0, al = 'C', moved = false;
      search:
      for (var k = 0; k < 3; k++) for (var j = 0; j < shifts.length; j++) {
        var ta = Math.max(p.a, Math.min(p.b, tt + shifts[j] * perDeg));
        var ph = (ta - p.a) / (p.b - p.a) * Math.PI, co = Math.cos(ph);
        var a2 = Math.abs(co) < 0.25 ? 'C' : co > 0 ? 'L' : 'R';
        var ql = cv(ta, edge + 40 + k * 36), top = ql[1] - 36 - Math.sin(ph) * 24;
        var l = a2 === 'C' ? ql[0] - w / 2 : a2 === 'L' ? ql[0] : ql[0] - w;
        var bb = box(l - 16, top, l + w + 16, top + 70);
        if (!first) { first = bb; lx = ql[0]; ly = top; al = a2; }
        if (fits(placed, bb) && clearOfRing(bb, CX, BASE, edge + 8)) {
          bx = bb; lx = ql[0]; ly = top; al = a2; moved = shifts[j] !== 0 || k !== 0;
          break search;
        }
      }
      if (!bx) bx = first;
      placed.push(bx);
      g.globalAlpha = o.alpha * o.words * reached(tt);
      if (moved) {
        var ex = Math.max(bx.l + 18, Math.min(bx.r - 18, q2[0])), ey = Math.max(bx.t + 6, Math.min(bx.b - 6, q2[1]));
        var dx = ex - q2[0], dy = ey - q2[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len > 12) {
          var k2 = (len - 8) / len;
          line(g, q2[0], q2[1], q2[0] + dx * k2, q2[1] + dy * k2, dtAlpha(c.mist, 0.7), 3, false);
        }
      }
      txt(g, mn, lx, ly + 28, 28, F_UI5, c.ink, al);
      txt(g, mt, lx, ly + 60, 26, F_UI4, c.mist, al);
    });
    // The page's two ends, under the baseline: each comes when the sweep gets there.
    g.globalAlpha = o.alpha * o.words * reached(p.a);
    txt(g, pageIndex === 1 ? m.names[1] : p.name, CX + R, BASE + 50, 34, D, c.ink, 'C');
    txt(g, dtTm(m, p.a), CX + R, BASE + 82, 26, F_UI4, c.mist, 'C');
    g.globalAlpha = o.alpha * o.words * reached(p.b);
    txt(g, p.endName, CX - R, BASE + 50, 34, D, c.mist, 'C');
    txt(g, dtTm(m, p.b), CX - R, BASE + 82, 26, F_UI4, c.mist, 'C');

    // The middle
    g.globalAlpha = o.alpha * o.words * o.text;
    g.save();
    g.translate(0, o.lift);
    var next = pageIndex === m.nowPage + 1, room = 2 * (R - RW / 2) - 96, size;
    if (inNow) {
      // The prayer now: its name, then the time its window has left, big, inside the arc.
      var cw = p.segs[0];
      p.segs.forEach(function (w) { if (w.has(m.now)) cw = w; });
      size = Math.min(76, 76 * room / tw(g, p.name, 76, D));
      txt(g, p.name, CX, 414, size, D, c.ink, 'C');
      txt(g, dtDur(m.now, cw.b), CX, 526, 88, fNum(), c.ink, 'C');
      txt(g, t.day('nowAt', dtTm(m, m.now)) + t.sep() + t.day('leftUntil', dtTm(m, cw.b)), CX, 570, 26, F_UI4, c.mist, 'C');
    } else {
      size = Math.min(96, 96 * room / tw(g, p.name, 96, D));
      txt(g, p.name, CX, 470, size, D, next ? c.gold : c.ink, 'C');
      txt(g, dtRange(m, p.a, p.b), CX, 522, 32, F_UI4, c.ink, 'C');
      txt(g, pageIndex < m.nowPage ? t.day('passed') : t.in(dtDur(m.now, p.a)), CX, 560, 26, F_UI4, c.mist, 'C');
    }
    g.restore();

    // The period's windows, one row after another
    var rows = p.segs.map(function (w) {
      return [w.isStrict() ? W_STRICT : w.kind, segName(w), withSource(t.day(w.id + '.why'), w.id),
        dtRange(m, Math.max(w.a, p.a), Math.min(w.b, p.b)), inNow && w.has(m.now), w.id];
    });
    if (p.soft) rows.push([W_SOFT, t.day(p.soft.id), withSource(t.day(p.soft.id + '.why'), p.soft.id), dtRange(m, p.soft.a, p.soft.b), false, p.soft.id]);
    if (p.extra) rows.push([W_FREE, p.extra[0], withSource(p.extra[1], 'lastThird'), p.extra[2], false, 'lastThird']);
    function rowIn(i) {
      var v = easeOut((o.rowsAt - TURN_ROW_STEP * i) / TURN_TEXT);
      g.globalAlpha = o.alpha * o.words * v;
      g.setTransform(1, 0, 0, 1, 0, (1 - v) * 10);
    }
    var yy = 716;
    if (rows.length === 1) {
      // One window only: the arc already shows it and its times, so say why and give the hadith itself.
      rowIn(0);
      txt(g, t.day(p.segs[0].id + '.why'), CX, 744, 28, F_UI4, c.ink, 'C');
      rowIn(1);
      evidence(g, rows[0][5], CX + 420, 770, 840, 30, true);
      rows = [];
    }
    rows.forEach(function (r, i) {
      rowIn(i);
      swatch(g, r[0], 1660, yy + 31, 44, 26);
      // The window it is now, as its arc is drawn.
      if (r[4] && r[0] === W_PRAYER) {
        rect(g, 1616, yy + 18, 1660, yy + 44, 6, c.cur);
        if (S.night) outline(g, 1616, yy + 18, 1660, yy + 44, 6, c.ink, 2, false);
      }
      txt(g, r[1], 1600, yy + 41, 28, F_UI5, c.ink, 'R');
      // The reason keeps clear of the times: smaller (to the 20px floor), then on two lines.
      var why = r[2], whyRoom = 1200 - 260 - tw(g, r[3], 26, F_UI4) - 40, sz = 24;
      while (sz > 20 && tw(g, why, sz, F_UI4) > whyRoom) sz -= 1;
      if (tw(g, why, sz, F_UI4) <= whyRoom) txt(g, why, 1200, yy + 40, sz, F_UI4, c.mist, 'R');
      else para(g, why, 1200, yy + 6, whyRoom, 20, F_UI4, c.mist);
      txt(g, r[3], 260, yy + 40, 26, F_UI4, r[4] ? c.ink : c.mist, 'L');
      line(g, 260, yy + 62, 1660, yy + 62, S.night ? c.line : dtAlpha(c.ink, 0.08), 2, false);
      yy += 62;
    });
    g.restore();
  }

  /** Tabs, one per prayer: the shown one in gold (it holds the remote), a dot on the current one. */
  function drawTabs(g, m) {
    var c = DT_C;
    dt.tabs = [];
    var total = 0, ws = [];
    m.pages.forEach(function (pg, i) {
      ws[i] = 48 + tw(g, pg.tab, 24, F_UI4) + (i === m.nowPage ? 20 : 0);
      total += ws[i] + (i > 0 ? 12 : 0);
    });
    var right = 960 + total / 2;
    m.pages.forEach(function (pg, i) {
      var l = right - ws[i], sel = i === dt.page, tx = right - 24;
      dt.tabs.push([l - 6, right + 6]);
      if (sel) {
        rect(g, l, 916, right, 968, 26, c.focus);
        outline(g, l - 7, 909, right + 7, 975, 33, c.ring, 4, false);
      }
      if (i === m.nowPage) {
        g.fillStyle = sel ? c.focusText : c.ink;
        g.beginPath(); g.arc(X(tx - 5), 942, 5, 0, Math.PI * 2); g.fill();
        tx -= 20;
      }
      txt(g, pg.tab, tx, 950, 24, sel ? F_UI5 : F_UI4, sel ? c.focusText : c.mist, 'R');
      right = l - 12;
    });
  }

  /** A click on a tab opens its page; true if it was on one. (Elsewhere it is OK: the next look.) */
  function clickTab(e) {
    var r = stage.getBoundingClientRect(), k = 1920 / r.width, x = X((e.clientX - r.left) * k), y = (e.clientY - r.top) * k, was = dt.page, to = -1;
    if (dt.look !== DT_TURN || y < 909 || y > 975) return false;
    dt.tabs.forEach(function (b, i) { if (x >= b[0] && x <= b[1]) to = i; });
    if (to < 0) return false;
    dt.page = to;
    if (to !== was) dtTurn(to > was ? 1 : -1, was);
    return true;
  }

  // ---------------------------------------------------------------- Settings (SettingsActivity)

  var PRAYER_S = 0, ADJUST_S = 1, REMIND_S = 2, RADIO_S = 3, DISPLAY_S = 4;
  // The GitHub package has one more section, before What's new.
  var DEV_S = DEV ? 5 : -1, NEWS_S = DEV ? 6 : 5, SECTIONS = NEWS_S + 1;
  var VALUE = 0, SEG = 1, STEP = 2, TOGGLE = 3;
  var set = screens.settings = {
    section: PRAYER_S, onNav: true, rowIndex: 0,
    build: buildSettings,
    show: function () {
      showSection(set.section);
      if (set.onNav) focusNav(); else if (set.section === NEWS_S) focusNews(); else focusRow(set.rowIndex);
    },
    hide: function () { stopPreview(); set.editing = null; closeSize(); }
  };

  function openSettings() { set.onNav = true; show('settings'); }

  function sectionName(i) {
    if (i === DEV_S) return DEV.section(t.ar);
    if (i === NEWS_S) return t.sectionNews();
    return [t.sectionPrayer(), t.sectionAdjust(), t.sectionReminders(), t.sectionRadio(), t.sectionDisplay()][i];
  }

  function digitsOf(a) { return a.map(function (s) { return t.d(s); }); }
  function idx(a, v, dflt) { var i = a.indexOf(v); return i < 0 ? dflt : i; }

  /** Rows by section: what each shows and what ◀▶ and OK do (Row in SettingsActivity). */
  function rowsFor(s) {
    var REMIND = [5, 10, 15, 20, 30, 0], CLOSE = [0, 1, 5, 10], DARK = [0, 15, -1];
    if (s === NEWS_S) return [];
    if (s === DEV_S) return DEV.rows({ VALUE: VALUE, SEG: SEG, TOGGLE: TOGGLE }, function () { return t.ar; });
    // Adjust the times (meypod/al-azan's adjustments): each of the six, − and + by a minute, -30 to 30. Home,
    // Prayer day, the reminders and the adhan all use the adjusted times.
    if (s === ADJUST_S) return [0, 1, 2, 3, 4, 5].map(function (i) {
      return { kind: STEP, label: function () { return t.prayerNames()[i]; }, low: -30, high: 30, signed: true,
        help: function () {
          var today = P.timesFor({ method: method(), madhab: S.madhab, adjust: S.adjust }, clock, Date.now() + home.shift, 0);
          return t.adjustTimeHelp(clockText(today[i]));
        },
        amount: function () { return S.adjust[i] | 0; },
        value: function (n) { return t.minutesSigned(n == null ? S.adjust[i] | 0 : n); },
        setAmount: function (n) { S.adjust[i] = n; changed(true); } };
    });
    if (s === PRAYER_S) return [
      { kind: VALUE, label: t.location, help: function () { return t.locationHelp(city.lat, city.lng); },
        value: function () { return t.place(t.cityOf(city), t.countryOf(city)); },
        open: chooseRegion },
      { kind: VALUE, label: t.method, help: function () { return t.methodAngles(P.angles(method())); },
        value: function () { return t.methodName(method()); },
        open: function () {
          openChooser(t.method(), P.METHODS.map(function (m) { return t.methodName(m); }), P.METHODS.indexOf(method()),
            function (i) { S.method = P.METHODS[i]; changed(true); });
        } },
      { kind: SEG, label: t.asrSchool, help: t.asrSchoolHelp, segs: t.asrSchools,
        selected: function () { return S.madhab === 'hanafi' ? 1 : 0; },
        select: function (i) { S.madhab = i === 1 ? 'hanafi' : 'shafi'; changed(true); } },
      { kind: STEP, label: t.hijriAdjust, help: function () { return t.hijriToday(hijriText(dayAt(Date.now() + home.shift))); },
        low: -2, high: 2, amount: function () { return S.hijri | 0; },
        value: function (n) { return t.days(n == null ? S.hijri | 0 : n); },
        setAmount: function (n) { S.hijri = n; changed(true); } },
      { kind: VALUE, label: t.roomRow, help: t.roomHelp,
        value: function () { return S.facing < 0 ? t.notSet() : t.bearingLabel(S.facing); },
        opens: true, open: function () {
          if (S.facing < 0) return openDay(true);
          // What it is, to turn it further, or none.
          openChooser(t.roomRow(), [t.bearingLabel(S.facing), t.notSet()], 0, function (i) {
            if (i === 0) return setTimeout(function () { openDay(true); }, 0);
            S.facing = -1;
            changed(false);
          });
        } }
    ];
    if (s === REMIND_S) return [
      { kind: VALUE, label: t.remind, help: t.remindHelp,
        value: function () { return digitsOf(t.remindChoices())[idx(REMIND, S.remind, 2)]; },
        open: function () {
          openChooser(t.remind(), digitsOf(t.remindChoices()), idx(REMIND, S.remind, 2), function (i) { S.remind = REMIND[i]; changed(true); });
        } },
      { kind: TOGGLE, label: t.remindVoiceRow, help: t.remindVoiceHelp, on: function () { return S.remindVoice; },
        set: function (b) { S.remindVoice = b; changed(true); } },
      // «أوشك وقت صلاة … على الانتهاء»: how long before the current prayer's time ends, or off.
      { kind: VALUE, label: t.endRemindRow, help: t.endRemindHelp,
        value: function () { return digitsOf(t.remindChoices())[idx(REMIND, S.endRemind, 2)]; },
        open: function () {
          openChooser(t.endRemindRow(), digitsOf(t.remindChoices()), idx(REMIND, S.endRemind, 2),
            function (i) { S.endRemind = REMIND[i]; changed(true); });
        } },
      // Before a voluntary fast: one switch for each kind.
      { kind: VALUE, label: t.fastRow, help: t.fastHelp,
        value: function () {
          var n = 0;
          for (var i = 0; i < P.FAST_SWITCHES; i++) if (S.fasts & (1 << i)) n++;
          return t.fastValue(n, P.FAST_SWITCHES);
        },
        open: function () {
          var on = [];
          for (var i = 0; i < P.FAST_SWITCHES; i++) on.push(!!(S.fasts & (1 << i)));
          openChooser(t.fastRow(), t.fastSwitches(), -1, function (i) {
            S.fasts = on[i] ? S.fasts | (1 << i) : S.fasts & ~(1 << i);
            changed(true);
          }, null, on);
        } },
      { kind: TOGGLE, label: t.adhanRow, help: t.adhanHelp, on: function () { return S.adhan; },
        set: function (b) { S.adhan = b; changed(true); } },
      { kind: TOGGLE, label: t.announceRow, help: t.announceHelp, on: function () { return S.announce; },
        set: function (b) { S.announce = b; changed(true); } },
      { kind: SEG, label: t.callCloseRow, help: t.callCloseHelp, segs: function () { return digitsOf(t.callCloseChoices()); },
        selected: function () { return idx(CLOSE, S.callClose, 3); },
        select: function (i) { S.callClose = CLOSE[i]; changed(false); } },
      voiceRow(false),
      voiceRow(true)
    ];
    if (s === RADIO_S) return [
      { kind: TOGGLE, label: function () { return t.station(station()); }, help: function () { return t.radioRowHelp(station()); },
        // Plays or stops the radio: an action, not a saved setting, so no ✓ Saved.
        on: function () { return Radio.wanted; }, set: function (b) { if (b) radioStart(); else radioStop(); }, saves: false },
      { kind: VALUE, label: t.stationRow, help: function () { return t.stationGroups()[station().reciter ? 1 : 0]; },
        value: function () { return t.stationChoice(station()); }, open: chooseStation },
      { kind: SEG, label: t.afterAdhanRow, help: t.afterAdhanHelp, segs: t.afterAdhanChoices,
        selected: function () { return S.radioResume ? 0 : 1; },
        select: function (i) { S.radioResume = i === 0; changed(false); } },
      { kind: SEG, label: t.radioDarkRow, help: t.radioDarkHelp, segs: function () { return digitsOf(t.radioDarkChoices()); },
        selected: function () { return idx(DARK, S.radioDark, 0); },
        select: function (i) { S.radioDark = DARK[i]; changed(false); } }
    ];
    return [
      { kind: VALUE, label: t.sizeRow, help: t.sizeHelp,
        value: function () {
          var n = screenInches();
          return t.inches(n, n === SCREENS[SCREENS.length - 1]) + t.sep() + t.meters(S.distance) + t.sep() + t.textSizes()[idx(TEXT_STEPS, S.textSize, 0)];
        },
        opens: true, open: openSize },
      { kind: SEG, label: t.language, help: t.languageHelp, segs: t.languages,
        selected: function () { return idx(LOCALES, S.locale, 0); },
        select: function (i) { S.locale = LOCALES[i]; relaunch(); } },
      { kind: SEG, label: t.digits, help: function () { return ''; }, segs: function () { return ['0123', '٠١٢٣']; },
        selected: function () { return t.eastern ? 1 : 0; },
        select: function (i) { S.digits = i === 1 ? 'eastern' : 'western'; relaunch(); } },
      { kind: SEG, label: t.clockRow, help: t.clockHelp, segs: function () { return digitsOf(t.clocks()); },
        selected: function () { return idx(['system', '12', '24'], S.clock, 0); },
        select: function (i) { S.clock = ['system', '12', '24'][i]; changed(true); } },
      { kind: TOGGLE, label: t.nightRow, help: t.nightHelp, on: function () { return S.night; },
        set: function (b) { setNight(b); } },
      { kind: VALUE, label: t.themeRow, help: t.themeHelp, value: function () { return t.themes()[S.theme] || t.themes()[0]; },
        open: function () {
          // Each scheme shows behind the list as focus reaches it; Back puts the chosen one back.
          openChooser(t.themeRow(), t.themes(), S.theme, function (i) { S.theme = i; changed(false); }, showTheme);
          ch.back = function () { showTheme(S.theme); };
          chooserSamples(SAMPLES);
        } },
      { kind: VALUE, label: t.saverRow, help: t.saverHelp, value: function () { return t.savers()[S.saver] || t.savers()[0]; }, open: chooseSaver },
      { kind: TOGGLE, label: t.saverTimeRow, help: t.saverTimeHelp, on: function () { return S.saverTime; },
        set: function (b) { S.saverTime = b; changed(false); } }
    ];
  }
  /** The page in a colour scheme, without saving it. */
  function showTheme(i) {
    THEMES.forEach(function (name, k) { if (name) html.classList.toggle('th-' + name, k === i); });
  }
  /** What the dim screen shows; the two orders of verses then ask where to go on from. */
  function chooseSaver() {
    openChooser(t.saverRow(), t.savers(), S.saver, function (i) {
      S.saver = i;
      changed(false);
      if (i !== SAVER.MUSHAF && i !== SAVER.REVELATION) return;
      setTimeout(function () {
        var at = verseAt(), order = [];
        for (var s = 1; s <= Q.SURAHS; s++) order.push(i === SAVER.REVELATION ? Q.REVELATION[s - 1] : s);
        openChooser(t.saverStart(), [t.saverResume(at[0], at[1])].concat(order.map(function (n) { return t.surahChoice(n); })), 0,
          function (k) { if (k) { saveVerse(order[k - 1], 1); refreshSettings(); } });
        setText(ch.hints.lastChild, t.hintDone());   // the choice before it is kept
      }, 0);
    });
  }

  function call(fn) { return typeof fn === 'function' ? fn.call(t) : ''; }

  /** The adhan recording for every prayer but Fajr, or for Fajr: a list that plays each voice as focus moves to it. */
  function voiceRow(fajr) {
    var key = fajr ? 'voiceFajr' : 'voice';
    function vname(id) {
      for (var i = 0; i < DATA.VOICES.length; i++) if (DATA.VOICES[i][0] === id) return DATA.VOICES[i][t.ar ? 1 : 2];
      return DATA.VOICES[0][t.ar ? 1 : 2];
    }
    return {
      kind: VALUE, label: fajr ? t.fajrVoiceRow : t.voiceRow, help: fajr ? t.fajrVoiceHelp : t.voiceHelp,
      value: function () { return vname(S[key]); },
      open: function () {
        var ids = DATA.VOICES.map(function (v) { return v[0]; });
        openChooser(fajr ? t.fajrVoiceRow() : t.voiceRow(), ids.map(vname), Math.max(0, ids.indexOf(S[key])),
          function (i) { S[key] = ids[i]; changed(false); },
          function (i) { preview(ids[i]); });
        setText(ch.hints.firstChild, t.hintListen());
      }
    };
  }

  var previewHeld = false;
  function preview(id) {
    if (!previewHeld) previewHeld = radioHold();
    playSound('sounds/adhan/' + id + '.mp3', 'preview');
  }
  function stopPreview() {
    if (Sound.kind === 'preview') stopSound();
    if (previewHeld) { previewHeld = false; radioResume(true); }
  }

  /** A setting changed: save it; with `service`, tell the service (debounced) and recompute the day. */
  function changed(service) {
    saveSettings();
    derive();
    home.lastMinute = -1;
    home.cellsKey = '';
    day.lastMinute = -1;
    watch.day = null;
    watchRearm(Date.now());
    if (service) configureService();
    styleRadio();
  }

  /** Language or digits: every string changes, so the page starts again where it was, with the radio if it was on. */
  function relaunch() {
    saveSettings();
    try { sessionStorage.setItem('afnon-return', JSON.stringify({ section: set.section, row: set.rowIndex, radio: Radio.wanted })); } catch (e) { /* */ }
    location.reload();
  }

  function buildSettings() {
    var e = set.el = el('div', 'screen', stage);
    e.id = 'settings';
    place(el('div', 'side', e), 0, 0);
    var head = place(el('div', 'row', e), 96, 56);
    var m = icon('mihrab', 36, 1.3);
    m.setAttribute('height', 46);
    m.style.color = 'var(--gold)';
    head.appendChild(m);
    var title = el('div', 'dispb', head, t.settings());
    title.style.cssText = 'font-size:' + fs(52) + ';line-height:1.1;margin:0 16px';
    set.nav = [];
    for (var i = 0; i < SECTIONS; i++) set.nav.push(navItem(e, i));
    var pv = place(el('div', 'preview', e), 96, 1080 - 56 - 124);
    el('div', 'mist', pv, t.preview()).style.fontSize = fs(20);
    set.previewValue = timeEl(pv, 'disp gold');
    set.previewValue.style.cssText = 'display:block;font-size:' + fs(36) + ';line-height:1.2;margin-top:6px';
    set.label = place(el('div', 'mist caps', e), 640, 56);
    set.label.style.fontSize = fs(22);
    set.hints = hintsEl(e, 640, 976);
    // ✓ Saved: on the hint line at the rows' end edge, apart from the hints so they never shift.
    set.saved = placeEnd(el('div', 'saved', e, t.saved()), 96, 976);
    // Every section's rows, built now and shown or hidden by section.
    set.rows = [];
    set.groups = [];
    for (var s = 0; s < SECTIONS; s++) {
      var g = el('div', null, e);
      g.style.display = 'none';
      set.groups.push(g);
      var rows = rowsFor(s);
      // Eight rows fit above the hint line 98px apart; Reminders has ten.
      var pitch = rows.length > 9 ? 86 : rows.length > 8 ? 94 : 98;
      set.rows.push(rows.map(function (r, k) { return buildRow(g, r, k, pitch); }));
    }
  }

  function navItem(parent, i) {
    var b = place(el('div', 't r4 nav', parent), 96, 152 + i * 86, 424, 76);
    el('span', 'nowrap', b, sectionName(i));
    b._focus = function () { setHints(set.hints, [t.hintMove(), t.hintOpen(), t.hintBackHome()]); };
    return b;
  }

  function buildRow(g, r, k, pitch) {
    var b = r.el = place(el('div', 't r2 srow', g), 640, 112 + k * pitch, 1184, Math.min(88, pitch - 6));
    var words = el('div', 'words', b);
    r.lb = el('div', 'lb nowrap', words);
    r.hp = el('div', 'hp', words);
    var c = el('div', 'ctl', b);
    c.style[rtl ? 'marginRight' : 'marginLeft'] = '24px';
    if (r.kind === VALUE) {
      r.val = el('span', 'val', c);
      c.appendChild(icon('chev', 22, 2.2, 'chev flip'));
    } else if (r.kind === SEG) {
      var seg = el('div', 'seg', c);
      r.segEls = call(r.segs).map(function (s, i) {
        var x = el('span', null, seg, s);
        if (i) x.style[rtl ? 'marginRight' : 'marginLeft'] = '6px';
        return x;
      });
    } else if (r.kind === STEP) {
      // − value + (mirrored in Arabic: + value −); the pointer presses the buttons themselves.
      el('div', 'step', c, '−')._d = -1;
      r.val = el('div', 'stepv', c);
      // A signed number reads left to right ("-3"), also with Eastern digits in an Arabic row.
      if (r.signed) r.val.dir = 'ltr';
      el('div', 'step', c, '+')._d = 1;
    } else {
      r.sw = el('div', 'sw', c);
      el('i', null, r.sw);
    }
    r.ctl = c;
    b._focus = function () {
      setHints(set.hints, [t.hintMove(), r.hint ? r.hint() : r.kind === VALUE ? (r.opens ? t.hintOpen() : t.hintChoose()) : r.kind === TOGGLE ? t.hintSwitch() : t.hintEdit(),
        t.hintBackMenu()]);
    };
    b._ok = function () { rowAction(r); };
    return r;
  }

  /** A row as saved, or, for the row being edited, with its unsaved draft and a ring round its control. */
  function renderRow(r) {
    setText(r.lb, call(r.label));
    var help = call(r.help);
    setText(r.hp, help);
    r.hp.style.display = help ? '' : 'none';
    var edit = set.editing === r;
    r.ctl.classList.toggle('editing', edit);
    if (r.kind === VALUE) setText(r.val, call(r.value));
    else if (r.kind === STEP) setText(r.val, r.value(edit ? set.draft : null));
    else if (r.kind === SEG) {
      var sel = edit ? set.draft : r.selected();
      for (var i = 0; i < r.segEls.length; i++) r.segEls[i].classList.toggle('on', i === sel);
    } else r.sw.classList.toggle('on', !!r.on());
  }

  // ---------------------------------------------------------------- editing a row (the TCL build's Settings keys)

  /** OK on a SEG or STEP row: ◀▶ now move an unsaved draft, OK saves it, Back cancels. */
  function startEditing(r) {
    set.editing = r;
    set.draft = r.kind === SEG ? r.selected() : r.amount();
    renderRow(r);
    setHints(set.hints, [t.hintChange(), t.hintSave(), t.hintBackCancel()]);
  }
  /** Leaves editing; save keeps the draft if it differs from what is saved. */
  function stopEditing(save) {
    var r = set.editing;
    set.editing = null;
    if (save && set.draft !== (r.kind === SEG ? r.selected() : r.amount())) {
      if (r.kind === SEG) r.select(set.draft);
      else r.setAmount(set.draft);
      showSaved();
    }
    if (!set.rows) return;
    refreshSettings();
    focusRow(set.rowIndex);
    r.el._focus();
  }
  /** One step of the draft while editing, within the row's range. */
  function moveDraft(d) {
    var r = set.editing;
    var lo = r.kind === SEG ? 0 : r.low, hi = r.kind === SEG ? r.segEls.length - 1 : r.high;
    var to = Math.max(lo, Math.min(hi, set.draft + d));
    if (to === set.draft) return;
    set.draft = to;
    renderRow(r);
  }
  /** ✓ Saved at the end of the hint line for 2 s (motion.saved-lifetime); a new save starts it again. */
  function showSaved() {
    if (!set.saved) return;
    clearTimeout(set.savedTimer);
    set.saved.classList.add('on');
    set.savedTimer = setTimeout(function () { set.saved.classList.remove('on'); }, 2000);
  }

  /**
   * The pointer on a Settings row: − or + steps and saves at once, a segment is chosen at once; anything else on
   * the row is OK. Returns true when it handled the click.
   */
  function pointerSetting(target) {
    if (set.size) { sizeClick(target); return true; }
    var rows = set.rows && set.rows[set.section], e = set.editing;
    if (!rows) return false;
    // While a row is edited a press is OK, which saves, as its hint says; on the row's own buttons it goes on from there.
    if (e) {
      var own = e.el.contains(target) && (e.kind === STEP ? !!target._d : e.segEls.indexOf(target) >= 0);
      stopEditing(e.kind === STEP || !own);
      if (!own) return true;
    }
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r.el.contains(target)) continue;
      if (r.kind === STEP && target._d) {
        var n = Math.max(r.low, Math.min(r.high, r.amount() + target._d));
        if (n !== r.amount()) { r.setAmount(n); showSaved(); }
      } else if (r.kind === SEG && r.segEls.indexOf(target) >= 0) {
        var s = r.segEls.indexOf(target);
        if (s !== r.selected()) { r.select(s); showSaved(); }
      } else return false;
      refreshSettings();
      return true;
    }
    return false;
  }

  function refreshSettings() {
    if (!set.rows) return;
    var rows = set.rows[set.section];
    for (var i = 0; i < rows.length; i++) renderRow(rows[i]);
    setTime(set.previewValue, dayAt(Date.now() + home.shift).times[ASR]);
  }

  /**
   * What's new: the latest releases, newest first, each its version and a few short lines (Text.news), in the
   * app's language. Read-only, built the first time its section opens.
   */
  function buildNews(g) {
    var page = set.news = place(el('div', 'news ui', g), 640, 112, 1184, 976 - 24 - 112);
    // A newer version in the LG Content Store comes first; OK opens the store (showUpdate fills it).
    set.updLine = el('div', 'nupd', page);
    set.updHead = el('div', 'nhead', set.updLine);
    set.updHow = el('div', 'nline', set.updLine);
    var list = set.newsList = el('div', null, page);
    t.news().forEach(function (group) {
      el('div', 'nhead gold', list, t.newsVersion(group[0]));
      for (var i = 1; i < group.length; i++) el('div', 'nline li', list, t.d(group[i]));
    });
    page._focus = function () {
      setHints(set.hints, updateReady() ? [t.hintOk(t.lgStore()), t.hintMove(), t.hintBackMenu()]
        : [t.hintMove(), t.hintBackMenu()]);
    };
    showUpdate();
  }

  /** Into What's new: ▲▼ scroll it, toward the start or Back return to the sections. */
  function focusNews() {
    set.onNav = false;
    focus(set.news);
  }

  function showSection(s) {
    set.section = s;
    if (s === NEWS_S && !set.news) buildNews(set.groups[NEWS_S]);
    for (var i = 0; i < SECTIONS; i++) {
      set.groups[i].style.display = i === s ? '' : 'none';
      set.nav[i].classList.toggle('open', i === s);
    }
    setText(set.label, sectionName(s));
    refreshSettings();
  }

  function focusNav() {
    set.onNav = true;
    focus(set.nav[set.section]);
    set.nav[set.section]._focus();
  }
  function focusRow(i) {
    set.onNav = false;
    set.rowIndex = i;
    focus(set.rows[set.section][i].el);
  }

  /**
   * OK on a row, the only key that changes anything (the TCL build's fix): a list opens, a switch flips, a choice
   * or a stepper starts editing.
   */
  function rowAction(r) {
    if (r.kind === SEG || r.kind === STEP) return startEditing(r);
    if (r.kind === TOGGLE) {
      r.set(!r.on());
      if (r.saves !== false) showSaved();
      refreshSettings();
      return;
    }
    r.open();
  }

  /**
   * The arrows only move: ▲▼ through the sections or the rows, toward the end (or OK) into the rows, toward the
   * start back to the sections. While a row is edited ◀▶ move its draft, OK saves and Back cancels.
   */
  function settingsKey(k) {
    if (set.size) return sizeKey(k);
    var toEnd = (k === KEY.RIGHT) !== rtl;
    if (set.editing) {
      if (k === KEY.OK) stopEditing(true);
      else if (k === KEY.BACK) stopEditing(false);
      else if (k === KEY.LEFT || k === KEY.RIGHT) moveDraft(toEnd ? 1 : -1);
      return;
    }
    if (k === KEY.BACK) {
      if (set.onNav) show('home');
      else focusNav();
      return;
    }
    var vertical = k === KEY.UP || k === KEY.DOWN, up = k === KEY.UP ? -1 : 1;
    if (set.onNav) {
      if (vertical) {
        var to = set.section + up;
        if (to >= 0 && to < SECTIONS) { showSection(to); focusNav(); }
      } else if (k === KEY.OK || (toEnd && (k === KEY.LEFT || k === KEY.RIGHT))) {
        if (set.section === NEWS_S) focusNews(); else focusRow(0);
        if (k === KEY.OK) settle();
      }
      return;
    }
    if (set.section === NEWS_S) {
      if (k === KEY.OK) { if (updateReady()) openStore(); return; }
      if (vertical) set.news.scrollTop += up * 240;
      else if (!toEnd && (k === KEY.LEFT || k === KEY.RIGHT)) focusNav();
      return;
    }
    var rows = set.rows[set.section];
    if (vertical) {
      var r = set.rowIndex + up;
      if (r >= 0 && r < rows.length) focusRow(r);
      return;
    }
    if (k === KEY.OK) rowAction(rows[set.rowIndex]);
    else if (!toEnd && (k === KEY.LEFT || k === KEY.RIGHT)) focusNav();
  }

  // ---------------------------------------------------------------- the list chooser (cities, methods, voices…)

  /** under: where the pointer was when the list came up, until it really moves. */
  var ch = { on: false, items: [], index: 0, scroll: 0, back: null, under: null };

  function buildChooser() {
    ch.scrim = el('div', 'scrim', stage);
    var box = ch.box = el('div', 'box chooser', ch.scrim);
    ch.head = el('div', 'head dispb', box);
    ch.pos = el('div', 'pos', box);
    ch.pos.dir = 'ltr';
    ch.view = el('div', 'view', box);
    ch.list = el('div', 'list', ch.view);
    ch.hints = el('div', 'hints', box);
    ch.hints.style.marginTop = '20px';
    for (var i = 0; i < 3; i++) el('span', null, ch.hints);
  }

  /**
   * A list over the screen: OK picks, Back cancels, or opens the list before it when the caller sets ch.back after
   * this. onFocus, if given, hears each item the focus moves to, but not the one the list opens on: a list plays nothing
   * by being opened. Only the focused row is filled; the current choice
   * is gold words and a check at the end. With switches (one boolean per item), it is a list of switches instead:
   * OK flips the focused one (pick hears its index) and the list stays open until Back.
   */
  function openChooser(title, items, selected, pick, onFocus, switches) {
    if (!ch.scrim) buildChooser();
    ch.pick = pick;
    ch.back = ch.onFocus = null;
    ch.returnTo = cur;
    ch.under = restsAt;
    ch.switches = switches || null;
    setText(ch.head, title);
    while (ch.items.length < items.length) {
      var it = el('div', 't r0 item', ch.list);
      it._txt = el('span', 'itxt', it);
      it.appendChild(icon('check', 30, 2.4, 'ichk'));
      it._focus = (function (x) { return function () { chooserFocused(x); }; })(ch.items.length);
      ch.items.push(it);
    }
    for (var i = 0; i < ch.items.length; i++) {
      var e = ch.items[i];
      if (i < items.length) {
        setText(e._txt, items[i]);
        e.style.display = '';
        if (e._smp) e._smp.style.display = 'none';
        e.classList.toggle('chosen', switches ? !!switches[i] : i === selected);
      } else e.style.display = 'none';
    }
    ch.count = items.length;
    // More rows than show: where the focus is among them, or the list looks complete at its eighth row.
    ch.pos.style.display = items.length > 8 ? '' : 'none';
    var viewH = Math.min(items.length, 8) * 74 - 6;
    ch.viewH = viewH;
    ch.view.style.height = viewH + 'px';
    var boxH = 40 + 53 + 10 + 20 + viewH + 20 + 20 + 28 + 32;
    ch.box.style.top = Math.max(40, Math.round((1080 - boxH) / 2)) + 'px';
    ch.box.style.left = '510px';
    ch.scroll = 0;
    ch.list.style.transform = '';
    setHints(ch.hints, switches ? [t.hintMove(), t.hintToggle(), t.hintDone()]
      : [t.hintMove(), t.hintChoose(), t.hintBackMenu().replace(t.ar ? 'القائمة' : 'Menu', t.cancel())]);
    ch.on = true;
    ch.scrim.classList.add('on');
    focus(ch.items[Math.max(0, selected)]);
    ch.onFocus = onFocus || null;
    settle();
  }
  /** Back opens the list before this one: its hint says which. */
  function chooserBack(name, open) {
    ch.back = open;
    setText(ch.hints.lastChild, t.hintBackMenu().replace(t.ar ? 'القائمة' : 'Menu', name));
  }

  /** A sample before each item: a disc in its first colour, ringed in gold, with its second inside. */
  function chooserSamples(list) {
    list.forEach(function (c, i) {
      var e = ch.items[i];
      if (!e._smp) { e._smp = el('i', 'smp'); el('i', null, e._smp); e.insertBefore(e._smp, e.firstChild); }
      e._smp.style.display = '';
      e._smp.style.background = c[0];
      e._smp.firstChild.style.background = c[1];
    });
  }

  function chooserFocused(i) {
    ch.index = i;
    if (ch.count > 8) setText(ch.pos, t.d((i + 1) + ' / ' + ch.count));
    var top = i * 74, s = ch.scroll;
    if (top < s) s = top;
    if (top + 68 > s + ch.viewH) s = top + 68 - ch.viewH;
    if (s !== ch.scroll) {
      ch.scroll = s;
      ch.list.style.transform = 'translateY(' + (-s) + 'px)';
    }
    if (ch.onFocus) ch.onFocus(i);
  }

  /** The wheel turns the list by three rows; the focus goes to the row that comes under the pointer (over target now). */
  function chooserWheel(d, target) {
    var to = Math.max(0, Math.min(ch.count * 74 - 6 - ch.viewH, ch.scroll + d * 3 * 74));
    if (to === ch.scroll) return;
    var at = ch.items.indexOf(target.closest('.item')), i = (at < 0 ? ch.index : at) + Math.round((to - ch.scroll) / 74);
    ch.under = null;
    ch.scroll = to;
    ch.list.style.transform = to ? 'translateY(' + (-to) + 'px)' : '';
    focus(ch.items[Math.max(0, Math.min(ch.count - 1, i))]);
  }

  function closeChooser(picked) {
    ch.on = false;
    ch.scrim.classList.remove('on');
    if (ch.onFocus) stopPreview();
    var back = ch.returnTo, pick = ch.pick;
    ch.pick = null;
    focus(back);
    if (picked != null && pick) {
      pick(picked);
      // A list in Settings saves what was picked; one that leads to another list (region, then country) opens it
      // first, in its own timeout, and saves only at the last one.
      setTimeout(function () { if (screen === set && !ch.on) showSaved(); }, 0);
    }
    if (screen === set) refreshSettings();
    settle();
  }

  function chooserKey(k) {
    if (k === KEY.BACK) {
      var back = ch.back;
      closeChooser(null);
      if (back) setTimeout(back, 0);
      return;
    }
    if (k === KEY.OK && ch.switches) {
      var i = ch.index;
      ch.switches[i] = !ch.switches[i];
      ch.items[i].classList.toggle('chosen', ch.switches[i]);
      if (ch.pick) ch.pick(i);
      return showSaved();
    }
    if (k === KEY.OK) return closeChooser(ch.index);
    if (k === KEY.UP && ch.index > 0) focus(ch.items[ch.index - 1]);
    else if (k === KEY.DOWN && ch.index < ch.count - 1) focus(ch.items[ch.index + 1]);
  }

  /**
   * Location: the region, then its countries, then the country's cities, so no list is longer than 16. A country
   * with a single city takes it at once. Back goes one step back.
   */
  function chooseRegion() {
    openChooser(t.region(), t.regions(), P.region(city), function (r) { setTimeout(function () { chooseCountry(r); }, 0); });
  }
  /** One region's countries, A to Z in the app's language ("ال" not counted), as SettingsActivity sorts them. */
  function chooseCountry(r) {
    var countries = [];
    P.REGIONS[r].forEach(function (en) {
      for (var i = 0; i < P.CITIES.length; i++) {
        if (P.CITIES[i].countryEn === en) { countries.push(t.countryOf(P.CITIES[i])); break; }
      }
    });
    var order = null;
    try { order = new Intl.Collator(t.ar ? 'ar' : 'en'); } catch (e) { /* code-point order below */ }
    function bare(n) { return n.replace(/^ال/, ''); }
    countries.sort(function (a, b) {
      a = bare(a); b = bare(b);
      return order ? order.compare(a, b) : a < b ? -1 : a > b ? 1 : 0;
    });
    var sel = countries.indexOf(t.countryOf(city));
    openChooser(t.regions()[r], countries, sel, function (i) { setTimeout(function () { chooseCity(countries[i], r); }, 0); });
    chooserBack(t.region(), chooseRegion);
  }
  /** A city also takes its usual method and Asr school (Prefs.setCity); their rows can still change them. */
  function chooseCity(country, r) {
    var found = [];
    P.CITIES.forEach(function (c) { if (t.countryOf(c) === country) found.push(c); });
    // The city one has already keeps the method and the Asr school picked by hand.
    function take(c) { if (c.id === S.city) return; S.city = c.id; S.method = c.method; S.madhab = c.madhab; changed(true); refreshSettings(); }
    if (found.length === 1) return take(found[0]);
    var sel = 0;
    found.forEach(function (c, i) { if (c.id === city.id) sel = i; });
    openChooser(country, found.map(function (c) { return t.cityOf(c); }), sel, function (i) { take(found[i]); });
    chooserBack(t.country(), function () { chooseCountry(r); });
  }
  /** Station: the broadcast stations or the reciters, then one of them. Playing radio moves to it at once. */
  function chooseStation() {
    openChooser(t.stationRow(), t.stationGroups(), station().reciter ? 1 : 0, function (g) {
      setTimeout(function () {
        var found = [];
        DATA.STATIONS.forEach(function (s, i) { if (s.reciter === (g === 1)) found.push(i); });
        var sel = Math.max(0, found.indexOf(stationIndex()));
        openChooser(t.stationGroups()[g], found.map(function (i) { return t.stationChoice(DATA.STATIONS[i]); }), sel,
          function (k) {
            // A stream that plays isn't connected again.
            if (found[k] !== stationIndex() || Radio.skip) radioSwitch(found[k]);
            if (screen === set) refreshSettings();
          });
        // Back goes one step back, as in Location's lists.
        chooserBack(t.stationRow(), chooseStation);
      }, 0);
    });
  }

  // ---------------------------------------------------------------- screen and text size (Afnon's size view)

  /** Screen sizes (inches) and seat distances (metres) offered; the last means that and more. */
  var SCREENS = [32, 43, 50, 55, 65], DISTANCES = [2, 3, 4, 5];
  /** The diagonal in the TV's model name («65UN7240PVG»), 0 when it has none. */
  var detected = 0;
  try {
    var model = parseInt(String(JSON.parse(PS.deviceInfo).modelName).replace(/^\D+/, ''), 10);
    if (model >= 24 && model <= 110) detected = model;
  } catch (e) { /* the desktop preview, or a TV that doesn't say */ }
  /** The one picked, else the nearest offered to what the TV says, else 55. */
  function screenInches() {
    if (S.screenIn) return S.screenIn;
    if (!detected) return 55;
    return SCREENS.reduce(function (a, b) { return Math.abs(b - detected) < Math.abs(a - detected) ? b : a; });
  }
  /** Drawn for 3 m from a 55″ screen; text looks smaller in proportion to distance ÷ screen height. */
  function suggestedText(inches, metres) {
    var need = metres / (inches * 0.0254 * 9 / Math.sqrt(337)) / 4.38;
    return need < 1.04 ? 0 : need < 1.12 ? 1 : 2;
  }

  /**
   * The three choices, a line each, beside Home's own lines at the size they give. ▲▼ pick a line, ◀▶ change it (a new
   * screen or distance suggests the text size again), OK saves all three, Back leaves them as they were.
   */
  function openSize() {
    var e = el('div', 'sizep', set.el), z = set.size = { el: e, line: 0, lines: [],
      pick: [Math.max(0, SCREENS.indexOf(screenInches())), idx(DISTANCES, S.distance, 1), idx(TEXT_STEPS, S.textSize, 0)] };
    blur();
    var title = place(el('div', 'dispb', e, t.sizeRow()), 96, 56);
    title.style.cssText += ';font-size:52px;line-height:1.1';
    place(el('div', 'mist', e, t.sizeHelp()), 96, 140, 860).style.fontSize = '22px';
    [[t.screenSizeRow(), detected ? t.screenSizeDetected(detected) : t.screenSizeHelp(), SCREENS.map(function (n, i) { return t.inches(n, i === SCREENS.length - 1); })],
      [t.distanceRow(), t.distanceHelp(), DISTANCES.map(function (n, i) { return t.meters(n, i === DISTANCES.length - 1); })],
      [t.textSizeRow(), '', t.textSizes()]].forEach(function (l, i) {
      var b = place(el('div', 'szline', e), 96, 196 + i * 220), chs;
      el('div', 'lb', b, l[0]);
      var hp = el('div', 'hp', b, l[1]);
      chs = el('div', 'chs', b);
      z.lines.push({ el: b, hp: hp, ch: l[2].map(function (c, k) {
        var x = el('span', null, chs, c);
        if (k) x.style[rtl ? 'marginRight' : 'marginLeft'] = '10px';
        if (i === 0) x.dir = 'ltr';
        return x;
      }) });
    });
    // Home's lines, as they are at this moment.
    var card = z.card = place(el('div', 'szcard', e), 1000, 196), d = dayAt(Date.now() + home.shift), n = names(d)[d.nextIndex];
    function line(cls, px, text, top, centre) {
      var x = el('div', cls, card, text);
      x.style.cssText = 'line-height:1.35;font-size:' + (px < 60 ? fs(px) : px + 'px') + ';margin-top:' + top + 'px' + (centre ? ';text-align:center' : '');
    }
    line('mist', 20, t.homePreview(), 0);
    line('', 26, hijriText(d) + t.sep() + t.city(), 18);
    line('gold', 20, t.nextTag(), 18);
    line('gold', 26, n + '  ' + clockText(d.nextTime), 0);
    line('mist', 22, t.nextPrayer(), 26, true);
    line('gold dispb', 88, n, 0, true);
    line('mist', 26, t.d(t.adhanAt() + ' ' + clockText(d.nextTime) + t.sep() + t.city()), 0, true);
    line('', 30, t.settings(), 26);
    line('mist', 20, t.languageHelp(), 0);
    setHints(hintsEl(e, 96, 976), [t.hintMove(), t.hintChange(), t.hintSave()]);
    el('span', null, e.lastChild, t.hintBackCancel());
    renderSize();
    settle();
  }
  function renderSize() {
    var z = set.size;
    setText(z.lines[2].hp, t.textSizeHelp(t.textSizes()[suggestedText(SCREENS[z.pick[0]], DISTANCES[z.pick[1]])]));
    z.lines.forEach(function (l, i) {
      l.el.classList.toggle('f', i === z.line);
      l.ch.forEach(function (c, k) { c.classList.toggle('on', k === z.pick[i]); });
    });
    z.card.style.setProperty('--ts', TEXT_STEPS[z.pick[2]] / 100);
  }
  function pickSize(line, i) {
    var z = set.size, was = z.pick[line];
    z.line = line;
    z.pick[line] = Math.max(0, Math.min(z.lines[line].ch.length - 1, i));
    // Not for an arrow at the end of its line, or a press on what it has: they would undo a text size picked by hand.
    if (line < 2 && z.pick[line] !== was) z.pick[2] = suggestedText(SCREENS[z.pick[0]], DISTANCES[z.pick[1]]);
    renderSize();
  }
  function closeSize() {
    if (!set.size) return;
    set.el.removeChild(set.size.el);
    set.size = null;
    settle();
  }
  function saveSize() {
    var p = set.size.pick, text = TEXT_STEPS[p[2]], same = text === S.textSize;
    S.screenIn = SCREENS[p[0]];
    S.distance = DISTANCES[p[1]];
    S.textSize = text;
    saveSettings();
    if (!same) return relaunch();
    closeSize();
    refreshSettings();
    focusRow(set.rowIndex);
    showSaved();
  }
  function sizeKey(k) {
    var z = set.size;
    if (k === KEY.OK) return saveSize();
    if (k === KEY.BACK) { closeSize(); return focusRow(set.rowIndex); }
    if (k === KEY.UP || k === KEY.DOWN) { z.line = Math.max(0, Math.min(2, z.line + (k === KEY.UP ? -1 : 1))); return renderSize(); }
    pickSize(z.line, z.pick[z.line] + ((k === KEY.RIGHT) !== rtl ? 1 : -1));
  }
  /** The pointer picks a choice; pressed again on it, it saves. The first press on one that is lit already only picks it. */
  function sizeClick(target) {
    var z = set.size;
    z.lines.forEach(function (l, i) {
      var k = l.ch.indexOf(target);
      if (k < 0 || set.size !== z) return;
      if (z.pressed === target && z.line === i && z.pick[i] === k) return saveSize();
      z.pressed = target;
      pickSize(i, k);
    });
  }

  // ---------------------------------------------------------------- the call to prayer (NowActivity)

  var now = screens.now = { build: buildNow, ctx: null };

  function buildNow() {
    var e = now.el = el('div', 'screen', stage);
    e.id = 'now';
    archSvg(e, 600, 110, 720, 900, 1.2, 'near');
    var c = place(el('div', 'col', e), 640, 230, 640);
    el('div', 'verse2 sacred', c, 'حَيَّ عَلَى الصَّلَاةِ');
    now.label = el('div', 'lbl caps', c, t.nowLabel());
    now.name = el('div', 'name dispb', c);
    now.when = timeEl(c, 'when disp num');
    var play = now.play = el('div', 't callbtn a', c);
    var dismiss = now.dismiss = el('div', 't callbtn b', c, t.dismiss());
    play._ok = function () {
      if (Sound.kind !== 'adhan') return startAdhan();
      stopAdhan();
      // Stopped, it has no end to close the call at ("After adhan"): a minute from now instead.
      if (S.callClose === 0) callClosesSoon(now.ctx);
      if (cur === play) focus(dismiss);
      settle();
    };
    dismiss._ok = function () { closeCall(); };
    now.hint = el('div', 'hint', c);
  }

  /**
   * Opens the call for a prayer at its time. ctx: { cold } when Afnon was started just for it (it closes again
   * afterwards), { hidden } when it was behind another app (it goes back there), else it returns to the screen.
   */
  function openCall(prayer, time, ctx) {
    var key = prayer + ':' + time;
    watch.called = key;
    // The page and the service both open it (the service a few seconds later): once per prayer.
    if (!ctx.test && now.lastKey === key) return;
    now.lastKey = key;
    // The call wakes the screen and the panel, as AfnonDream steps aside for it.
    wake();
    if (now.ctx) endCall(false);
    ctx.key = key;
    ctx.opened = Date.now();
    // An open list closes first: the focus to come back to is what it was opened from, not one of its rows.
    // (And a colour only looked at in it.)
    if (ch.on) { closeChooser(null); showTheme(S.theme); }
    ctx.prev = screen && screen !== now ? screen : null;
    ctx.prevFocus = cur;
    now.ctx = ctx;
    show('now');
    var n = t.prayerNames();
    if (prayer === DHUHR && P.isFriday(clock, time)) n[DHUHR] = t.jumuah();
    setText(now.name, n[prayer]);
    setTime(now.when, time);
    setText(now.hint, t.nowHint(S.callClose));
    pauseKeys(now.play);
    ctx.radioHeld = radioHold();
    ctx.prayer = prayer;
    if (S.adhan || ctx.test) startAdhan();
    else updatePlayLabel();
    var minutes = S.callClose;
    if (minutes > 0) ctx.timer = setTimeout(callGone, minutes * 60000);
    else if (Sound.kind !== 'adhan') callClosesSoon(ctx);
    note('call p' + prayer + ' open (' + (ctx.cold ? 'cold start' : ctx.hidden ? 'from background' : 'in front') + '), closes ' + (minutes ? 'after ' + minutes + ' min' : 'with the adhan'));
  }

  /** The call closes by itself: a press just after was meant for it. */
  function callGone() { closeCall(); settle(GONE_MS); }
  function callClosesSoon(ctx) {
    clearTimeout(ctx.timer);
    ctx.timer = setTimeout(callGone, NO_ADHAN_CLOSE_MS);
  }

  function startAdhan() {
    var ctx = now.ctx;
    if (!ctx) return;
    if (S.callClose === 0) clearTimeout(ctx.timer);
    var id = ctx.prayer === FAJR ? S.voiceFajr : S.voice;
    var begun = Date.now();
    playSound('sounds/adhan/' + id + '.mp3', 'adhan', function (ok) {
      note('adhan ' + id + (ok ? ' ended after ' + Math.round((Date.now() - begun) / 1000) + ' s' : ' failed'));
      updatePlayLabel();
      if (now.ctx !== ctx) return;
      // Over: OK closes the call now. It started the whole adhan again.
      if (ok && cur === now.play) focus(now.dismiss);
      if (S.callClose === 0) {
        if (ok) callGone();
        else callClosesSoon(ctx);
      }
    });
    updatePlayLabel();
  }
  function stopAdhan() {
    if (Sound.kind === 'adhan') stopSound();
    updatePlayLabel();
  }
  function updatePlayLabel() {
    if (now.play) setText(now.play, Sound.kind === 'adhan' ? t.stop() : t.play());
  }

  /** Ends the call: the adhan stops, the radio comes back (Settings → Radio), and Afnon returns to where it was. */
  function endCall(leave) {
    var ctx = now.ctx;
    if (!ctx) return;
    now.ctx = null;
    note('call closes after ' + Math.round((Date.now() - ctx.opened) / 1000) + ' s' + (leave ? (ctx.cold || ctx.hidden ? ', back behind' : '') : ', Afnon left'));
    clearTimeout(ctx.timer);
    pauseFor = null;
    stopAdhan();
    if (ctx.radioHeld) radioResume(S.radioResume);
    if (!leave) return;
    show(ctx.prev ? nameOf(ctx.prev) : 'home');
    if (ctx.prev && usable(ctx.prevFocus)) focus(ctx.prevFocus);
    if (ctx.cold || ctx.hidden) toBackground(ctx.cold);
  }
  function closeCall() { endCall(true); }

  /** Afnon went behind another app during the call: end it quietly, back on the screen it came from. */
  function leaveCall() {
    var ctx = now.ctx;
    endCall(false);
    if (ctx.cold) { exitApp(); return; }
    show(ctx.prev ? nameOf(ctx.prev) : 'home');
    if (ctx.prev && usable(ctx.prevFocus)) focus(ctx.prevFocus);
  }

  function nameOf(s) { for (var k in screens) if (screens[k] === s) return k; return 'home'; }

  function nowKey(k) {
    if (k === KEY.BACK) return closeCall();
    if (k === KEY.UP) focus(now.play);
    else if (k === KEY.DOWN) focus(now.dismiss);
    else if (k === KEY.OK && cur && cur._ok) cur._ok();
  }

  // ---------------------------------------------------------------- the watch while the page is in front

  /**
   * PrayerWatch for the page: while Afnon is in front, the reminder card and spoken line, the call at the time
   * and the announcement come from here at once (the service's events land a few seconds later and are skipped).
   * Only changes while the page runs count: arm() takes whatever is already due as done.
   */
  var watch = { reminded: '', called: '', announced: '', ended: '', card: '', day: null, minute: -1 };

  function due(nowMs) {
    var minute = Math.floor(nowMs / 60000);
    if (!watch.day || watch.minute !== minute || Text.secondsUntil(watch.day.nextTime, nowMs) === 0) {
      watch.minute = minute;
      watch.day = dayAt(nowMs);
      // Where Isha comes after midnight (a northern summer) the day turns with it, and its time is the next one's.
      watch.eve = dayAt(nowMs - CALL_WINDOW_MS);
    }
    var d = watch.day, r = { call: -1, announce: -1, at: 0, remind: false };
    [d, watch.eve].forEach(function (x) {
      for (var i = 0; i < 6; i++) {
        var since = nowMs - x.times[i];
        if (i === SUNRISE || since < 0 || since >= CALL_WINDOW_MS) continue;
        r.at = x.times[i];
        if (adhanIsOn(i)) r.call = i;
        else if (S.announce) r.announce = i;
      }
    });
    if (S.remind > 0) {
      var left = Text.secondsUntil(d.nextTime, nowMs);
      r.remind = left > 0 && left <= S.remind * 60;
    }
    // «أوشك وقت صلاة … على الانتهاء» (Afnon's TCL build), S.endRemind minutes before the current prayer's time ends
    // (Settings → Reminders; 0 is off). Fajr ends at sunrise, Dhuhr, Asr and Maghrib at the next prayer, Isha at
    // Fajr (before Fajr, the night's Isha is the current one).
    if (S.endRemind > 0) {
      var cur = d.nowIndex, end = 0;
      if (cur === FAJR) end = d.times[SUNRISE];
      else if (cur > SUNRISE) end = d.nextTime;
      else if (nowMs < d.times[FAJR]) { cur = ISHA; end = d.times[FAJR]; }
      var toEnd = end ? Text.secondsUntil(end, nowMs) : 0;
      if (toEnd > 0 && toEnd <= S.endRemind * 60) r.end = { prayer: cur, time: end };
    }
    return r;
  }
  // A reminder that began less than this before the page started or came back is still the page's to give: the
  // service, which fires a few seconds late, may have left it to the page (it thought Afnon was on Home).
  var ARM_GRACE_MS = 30000;
  function watchArm(nowMs) {
    var r = due(nowMs), d = watch.day;
    if (r.call >= 0) watch.called = r.call + ':' + r.at;
    if (r.announce >= 0 && nowMs - r.at > ARM_GRACE_MS) watch.announced = r.announce + ':' + r.at;
    if (r.remind && nowMs - (d.nextTime - S.remind * 60000) > ARM_GRACE_MS) watch.reminded = d.nextIndex + ':' + d.nextTime;
    if (r.end && nowMs - (r.end.time - S.endRemind * 60000) > ARM_GRACE_MS) watch.ended = r.end.prayer + ':' + r.end.time;
  }
  /**
   * After a settings change: a reminder that is not due with the new minutes may come again (5 → 10 → 5). A prayer whose time has
   * just gone by with them is neither called nor said because of it: its adhan has been heard, or was just switched off.
   */
  function watchRearm(nowMs) {
    var r = due(nowMs);
    if (!r.remind) watch.reminded = '';
    if (!r.end) watch.ended = '';
    if (r.announce < 0) watch.announced = '';
    if (nowMs - r.at < 2000) return;   // this very moment's: still to come
    if (r.call >= 0) watch.called = r.call + ':' + r.at;
    if (r.announce >= 0) watch.announced = r.announce + ':' + r.at;
  }
  function watchTick(nowMs) {
    var r = due(nowMs), d = watch.day, key;
    if (r.call >= 0) {
      key = r.call + ':' + r.at;
      if (key !== watch.called) openCall(r.call, r.at, {});
      return;
    }
    if (r.announce >= 0) {
      key = r.announce + ':' + r.at;
      if (key !== watch.announced) { watch.announced = key; speak('now_', r.announce, d.friday); }
    }
    // While the screen is off or dim the reminder waits (AfnonDream.running), as on Android.
    if (r.remind && !dream.on && !offv.on) {
      key = d.nextIndex + ':' + d.nextTime;
      if (key !== watch.reminded) {
        watch.reminded = key;
        // Under an open list the card would take its keys: it comes when the list closes.
        if (screen === home) { if (ch.on) watch.card = key; else showReminder(); }
        if (S.remindVoice) speak('before_', d.nextIndex, d.friday);
      }
    }
    if (watch.card && !ch.on) {
      if (r.remind && screen === home && watch.card === d.nextIndex + ':' + d.nextTime) showReminder();
      watch.card = '';
    }
    // After any line that is playing (the next prayer's reminder often comes at the same moment).
    if (r.end && !dream.on && !offv.on && !Sound.kind) {
      key = r.end.prayer + ':' + r.end.time;
      if (key !== watch.ended) { watch.ended = key; speak('end_', r.end.prayer, d.friday); }
    }
    fastTick(nowMs);
  }

  // ---------------------------------------------------------------- screen off and the dim screen

  function localGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function localSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* this session only */ } }

  /**
   * Screen off is Afnon's own black screen over everything (as on Android where TCL's Audio Only is missing). The
   * TV's panel itself stays on: webOS gives store apps no way to turn it off (its power service is private, and
   * the TV's remote-control connection is for other devices, not for apps on the TV).
   */

  /** Any key, the call, the radio stopping or Afnon going behind another app: the screen and panel come back. */
  function wake() {
    lastInput = Date.now();
    var was = offv.on || dream.on;
    if (offv.on) hideOff();
    if (dream.on) hideDream();
    if (was) { tellService(); settle(); setTimeout(function () { tick(true); }, 0); }
    return was;
  }

  // Screen off (ScreenOffActivity): black, the bars and the station with "press any key", fading after 6 s.
  var offv = { on: false };
  function buildOff() {
    var v = offv.el = el('div', 'veil', stage);
    var c = offv.col = el('div', 'offcol', v);
    offv.bars = bars(c, 5, 56, 48);
    offv.note = el('div', 'offnote', c);
  }
  function screenOff(explicit) {
    if (dream.on) hideDream();
    if (!Radio.wanted) radioStart();
    if (!offv.el) buildOff();
    setText(offv.note, t.station(station()) + '\n' + t.screenOffNote());
    offv.el.classList.add('on');
    stage.classList.add('veiled');
    offv.on = true;
    fadeOffNote(6000);
    tellService();
    note('screen off (' + (explicit ? 'button' : 'auto') + ')');
  }
  /** Shows the note and bars, and fades them after ms (0: they stay). */
  function fadeOffNote(ms) {
    clearTimeout(offv.timer);
    offv.col.style.opacity = '';
    setBarsLive(offv.bars, true);
    if (!ms) return;
    offv.timer = setTimeout(function () {
      offv.col.style.opacity = '0';
      offv.timer = setTimeout(function () { setBarsLive(offv.bars, false); }, 1600);
    }, ms);
  }
  function hideOff() {
    offv.on = false;
    clearTimeout(offv.timer);
    offv.el.classList.remove('on');
    stage.classList.remove('veiled');
    setBarsLive(offv.bars, false);
  }

  /**
   * The dim screen (AfnonDream), in Afnon itself since LG keeps its own screensaver: after IDLE_MS without a key
   * while the radio plays, black with a dim arch outline, the clock, the date and the next prayer. The group moves
   * every 60 s with an 800 ms fade. After Settings → Radio → Screen off while listening (at once by default) it
   * goes all black. Any key comes back.
   */
  // The group is drawn at 440×640 and shown 1.2× larger (Afnon's screensaver): DREAM_W/H are its size on screen, for
  // drifting inside the edges.
  var IDLE_MS = 5 * 60000, DRIFT_MS = 60000, FADE_MS = 800, DREAM_SCALE = 1.2, DREAM_W = 440 * 1.2, DREAM_H = 640 * 1.2;
  var lastInput = Date.now();
  var dream = { on: false, start: 0, lastDrift: 0, minute: -1, dark: false, day: null };

  function buildDream() {
    var v = dream.el = el('div', 'veil', stage);
    var g = dream.group = el('div', 'dgroup', v);
    var s = svgEl('svg', { width: 440, height: 640, 'class': 'dline' }, g);
    svgEl('path', { d: 'M2 580L2 230C2 120 100 52 220 2C340 52 438 120 438 230L438 580' }, s);
    var c = el('div', 'dcol', g);
    dream.clock = timeEl(c, 'dclock disp num tnum');
    dream.date = el('div', 'ddate', c);
    el('div', 'drule', c);
    dream.next = el('div', 'dnext', c);
    dream.left = el('div', 'dleft', c);
    var r = dream.radio = el('div', 'drow', c);
    dream.bars = bars(r, 3, 22, 20);
    dream.rtext = el('div', 'dradio', r);
    // The evening before a fast until its Fajr, as Afnon's screensaver: the fast's icon and «غدًا: يوم عرفة», then
    // «السحور حتى …» under it (one line won't fit the arch).
    dream.fast = el('div', 'dfast', c);
    var fr = el('div', 'dfrow', dream.fast);
    dream.ficon = fr.appendChild(icon('moon', 24, 1.6));
    dream.fname = el('span', null, fr);
    dream.fsuhoor = el('div', 'dsuhoor', dream.fast);
  }
  function placeDream(x, y) {
    dream.group.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + DREAM_SCALE + ')';
  }
  function showDream() {
    if (dream.on) return;
    if (!dream.el) buildDream();
    dream.on = true;
    dream.start = dream.lastDrift = Date.now();
    dream.minute = -1;
    dream.dark = false;
    dream.group.style.visibility = '';
    dream.group.style.opacity = '';
    // The design's own spot first; drifting starts a minute later.
    placeDream(1140, 200);
    dream.el.classList.add('on');
    stage.classList.add('veiled');
    tellService();
    note('dim screen on');
    versesUp();
    renderDream(Date.now());
  }
  function hideDream() {
    dream.on = false;
    clearTimeout(dream.fade);
    dream.el.classList.remove('on');
    stage.classList.remove('veiled');
    versesDown();
    setBarsLive(dream.bars, false);
    dream.dark = false;
  }
  function drift() {
    dream.lastDrift = Date.now();
    var x = 96 + Math.random() * (1920 - 2 * 96 - DREAM_W), y = 56 + Math.random() * (1080 - 2 * 56 - DREAM_H);
    dream.group.style.opacity = '0';
    clearTimeout(dream.fade);
    dream.fade = setTimeout(function () { placeDream(x, y); dream.group.style.opacity = ''; }, FADE_MS);
  }
  function renderDream(nowMs) {
    // at=<ISO time> (a test) moves the dim screen's clock with Home's; how long it has been on, and drifting, keep
    // real time (with the moved clock it drifted every second).
    var realMs = nowMs;
    nowMs += home.shift;
    var minute = Math.floor(nowMs / 60000), d = dream.day, wrong = !Time.valid;
    // No prayer times from a clock that isn't set: what is wrong instead.
    if (wrong !== !!dream.wrong) {
      dream.wrong = wrong;
      dream.minute = -1;
      dream.clock.style.display = dream.date.style.display = wrong ? 'none' : '';
      dream.group.classList.toggle('wrong', wrong);
    }
    if (wrong) {
      dream.fast.style.display = 'none';
      setText(dream.next, t.clockWrongTitle());
      setText(dream.left, t.clockWrongBody());
      return renderDreamRadio(realMs, d);
    }
    var arrived = d && Text.secondsUntil(d.nextTime, nowMs) === 0;
    if (!d || arrived || minute !== dream.minute) {
      dream.minute = minute;
      d = dream.day = dayAt(arrived ? nowMs + 1000 : nowMs);
      setTime(dream.clock, nowMs);
      setText(dream.date, t.d(t.weekdays()[d.weekday] + t.sep() + d.hijriDay + ' ' + t.hijriMonths()[d.hijriMonth]));
      setText(dream.next, names(d)[d.nextIndex] + ' ' + clockText(d.nextTime));
      // The evening before a fast until its Fajr: its name and suhoor's end.
      var fast = fastUpcoming(d, nowMs);
      setText(dream.fname, fast ? t.fastHome(fast.kind, fast.day, fastWeekday(d, fast), fast.tomorrow) : '');
      if (fast) {
        setIcon(dream.ficon, FAST_ICONS[fast.kind]);
        // Inside the arch's sides, beside its icon, on one line.
        fit(dream.fname, 22, 17, 440 - 2 * 20 - 34, '400 Xpx Alexandria');
      }
      setText(dream.fsuhoor, fast ? t.suhoorEnds(clockText(d.suhoorEnd)) : '');
      dream.fast.style.display = fast ? '' : 'none';
      dream.fast.parentNode.classList.toggle('fast', !!fast);
    }
    var secs = Text.secondsUntil(d.nextTime, nowMs);
    setText(dream.left, t.inMinutes(Math.floor((secs + 59) / 60), Text.durationUp(secs)));
    renderDreamRadio(realMs, d);
  }
  /** The radio's line, the black screen that comes with it, and the move to another spot or verse. */
  function renderDreamRadio(realMs, d) {
    var on = Radio.wanted;
    dream.radio.style.display = on ? '' : 'none';
    if (on) setText(dream.rtext, t.station(station()) + t.sep() + t.radioStatus(Radio.state));
    // With the screen off at once (the default) a verse would never be seen: it stays.
    var minutes = S.saver !== SAVER.PRAYER && S.radioDark === 0 ? -1 : S.radioDark;
    var due = on && minutes >= 0 && realMs - dream.start >= minutes * 60000;
    if (due !== dream.dark) {
      dream.dark = due;
      dream.group.style.visibility = due ? 'hidden' : '';
    }
    setBarsLive(dream.bars, on && !due && Radio.state === Radio.PLAYING);
    if (verse.on) return verseTick(realMs, due, d || dayAt(realMs + home.shift));
    if (!due && realMs - dream.lastDrift >= DRIFT_MS) drift();
  }

  // Radio off ends the black screen (ScreenOffActivity finishes), and the dim screen it brought.
  Radio.listeners.push(function () { if (!Radio.wanted && (offv.on || dream.on)) wake(); });

  // ---------------------------------------------------------------- the dim screen's verses (AfnonDream, Mushaf)

  /**
   * Settings → Display → Dim screen: the Quran's verses instead of the arch, one after another from where they stopped
   * (first surah to last, or in the order of revelation), or one verse all day. Each has a spot of its own, and the
   * verse of the day a new one every minute, so nothing burns in. at is when it came up (0 while none is, or one
   * fades), keep how long it stays, darkAt when the screen went black (that time doesn't count).
   */
  var verse = { on: false, at: 0, keep: 0, darkAt: 0, gen: 0, surah: 1, ayah: 1, turned: 0, up: false };
  var VERSE_H = 1080 - 2 * 56, VERSE_SIZES = [76, 68, 60, 54, 48, 43, 39, 35, 31], DAILY_ROOM = 160;
  /** A reading time: this long to begin with and this much a word, between these ends. */
  var READ_START_MS = 6000, READ_WORD_MS = 500, READ_MIN_MS = 20000, READ_MAX_MS = 120000;

  /** Where the chosen order goes on from: [surah, ayah]. */
  function verseAt() {
    var v = String(S.saver === SAVER.REVELATION ? S.verseRev : S.verse).split(':');
    return [Math.max(1, Math.min(Q.SURAHS, v[0] | 0)), Math.max(1, v[1] | 0)];
  }
  function saveVerse(surah, ayah) {
    S[S.saver === SAVER.REVELATION ? 'verseRev' : 'verse'] = surah + ':' + ayah;
    saveSettings();
  }

  function versesUp() {
    if (!S.saver) return;
    verse.on = true;
    verse.at = verse.darkAt = 0;
    var gen = ++verse.gen;
    if (!verse.el) {
      var g = verse.el = el('div', 'vgroup', dream.el);
      verse.basmala = el('div', 'vbasmala', g);
      verse.arabic = el('div', 'varabic', g);
      verse.ref = el('div', 'vref', g);
      verse.rule = el('div', 'vrule', g);
      verse.foot = el('div', 'vfoot', g);
      verse.fast = el('div', 'vfast', g);
    }
    verse.el.style.opacity = '0';
    verse.el.style.display = '';
    dream.group.style.display = 'none';
    Q.load(function (ok) {
      if (gen !== verse.gen) return;
      if (!ok) {
        // Without its text the next prayer shows, as before.
        note('the Quran text could not be read');
        versesDown();
        return;
      }
      var v = verseAt();
      verse.surah = v[0];
      verse.ayah = v[1];
      verse.turned = 0;
      verse.up = true;
      dream.minute = -1;
      showVerse();
    });
  }
  function versesDown() {
    // The verses go on from here next time; their text is dropped (1.4 MB).
    if (verse.up && S.saver !== SAVER.DAY) saveVerse(verse.surah, verse.ayah);
    verse.up = false;
    Q.drop();
    verse.on = false;
    verse.gen++;
    clearTimeout(verse.timer);
    if (verse.el) verse.el.style.display = 'none';
    dream.group.style.display = '';
  }

  /**
   * Quranic text as it is set, never changed: each pause mark hangs on its word, lowered to the letters, and it (or the
   * sajdah sign) never starts a line.
   */
  function setQuran(e, s) {
    e.textContent = '';
    s.replace(/ (?=[\u06D6-\u06DC\u06E9])/g, '\u00A0').split(/(\u00A0[\u06D6-\u06DC])/).forEach(function (part) {
      if (/^\u00A0[\u06D6-\u06DC]$/.test(part)) el('span', 'pm', e, part);
      else if (part) e.appendChild(document.createTextNode(part));
    });
  }

  /** Lines of even length, so no word is left alone on the last: the narrowest width that keeps the height. */
  function balance(e) {
    e.style.width = '';
    var h = e.offsetHeight, hi = e.offsetWidth, lo = Math.floor(hi / 2);
    if (!h) return;
    while (hi - lo > 8) {
      var mid = (hi + lo) >> 1;
      e.style.width = mid + 'px';
      if (e.offsetHeight > h || e.scrollWidth > mid + 1) lo = mid; else hi = mid;
    }
    e.style.width = hi + 'px';
  }
  /** The verse as large as fits, in a spot of its own. */
  function showVerse() {
    var daily = S.saver === SAVER.DAY;
    if (daily) {
      var w = clock.wall(Date.now() + home.shift), of = Q.ofDay(Math.floor(w.getTime() / 86400000));
      verse.surah = of[0];
      verse.ayah = of[1];
    }
    var v = Q.get(verse.surah, verse.ayah);
    verse.surah = v.surah;
    verse.ayah = v.ayah;
    // Kept every few verses and at the end, not at each: the TV's flash is written for it.
    if (!daily && ++verse.turned % 10 === 0) saveVerse(v.surah, v.ayah);
    verse.arabic.style.width = '';
    setQuran(verse.basmala, v.basmala || '');
    verse.basmala.style.display = v.basmala ? '' : 'none';
    setQuran(verse.arabic, v.arabic);
    setText(verse.ref, t.verseRef(v.surah, v.ayah));
    verseLines(Date.now(), dream.day || dayAt(Date.now() + home.shift));
    var room = VERSE_H - (daily ? DAILY_ROOM : 0);
    for (var i = 0; i < VERSE_SIZES.length; i++) {
      verse.arabic.style.fontSize = VERSE_SIZES[i] + 'px';
      verse.basmala.style.fontSize = Math.round(VERSE_SIZES[i] * 0.55) + 'px';
      if (verse.el.offsetHeight <= room) break;
    }
    balance(verse.arabic);
    var x = 96 + Math.random() * Math.max(0, 1920 - 192 - verse.el.offsetWidth);
    var y = 56 + Math.random() * Math.max(0, VERSE_H - verse.el.offsetHeight);
    verse.el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    verse.keep = daily ? DRIFT_MS : Math.max(READ_MIN_MS, Math.min(READ_MAX_MS, READ_START_MS + READ_WORD_MS * v.arabic.split(' ').length));
    verse.at = Date.now();
    verse.el.style.opacity = dream.dark ? '0' : '1';
  }

  /** Every second while the verses are up; due: the screen is black for the radio, so no verse goes by unseen. */
  function verseTick(nowMs, due, d) {
    verseLines(nowMs, d);
    if (due) {
      if (!verse.darkAt) { verse.darkAt = nowMs; verse.el.style.opacity = '0'; }
      return;
    }
    if (verse.darkAt) {
      if (verse.at) { verse.at += nowMs - Math.max(verse.darkAt, verse.at); verse.el.style.opacity = '1'; }
      verse.darkAt = 0;
    }
    if (!verse.at || nowMs - verse.at < verse.keep) return;
    verse.at = 0;
    verse.el.style.opacity = '0';
    var gen = verse.gen;
    verse.timer = setTimeout(function () {
      if (gen !== verse.gen) return;
      if (S.saver !== SAVER.DAY) {
        var n = Q.next(verse.surah, verse.ayah, S.saver === SAVER.REVELATION);
        verse.surah = n[0];
        verse.ayah = n[1];
      }
      showVerse();
    }, FADE_MS);
  }
  /** Under the verse: the time and the next prayer, and a coming fast (Settings turns them off). */
  function verseLines(nowMs, d) {
    verse.rule.style.display = verse.foot.style.display = S.saverTime ? '' : 'none';
    if (!Time.valid) {
      setText(verse.foot, t.clockWrongTitle());
      setText(verse.fast, '');
      return;
    }
    var left = Math.ceil(Text.secondsUntil(d.nextTime, nowMs + home.shift) / 60);
    setText(verse.foot, clockText(nowMs + home.shift) + t.sep() + names(d)[d.nextIndex] + ' ' + clockText(d.nextTime) + (t.ar ? ' ' : ', ') +
      t.inMinutes(left, Text.duration(left * 60, false)));
    var fast = S.saverTime ? fastUpcoming(d, nowMs + home.shift) : null;
    setText(verse.fast, fast ? t.fastHome(fast.kind, fast.day, fastWeekday(d, fast), fast.tomorrow) + t.sep() + t.suhoorEnds(clockText(fast.suhoor)) : '');
    verse.fast.style.display = fast ? '' : 'none';
  }

  // ---------------------------------------------------------------- the clock

  /**
   * Whether the TV's clock is set. After a power cut the TV starts with a wrong date (1 January) until LG's time
   * server answers, sometimes minutes later, and Afnon may open before that: it showed the wrong next prayer
   * (Fajr) until its next once-a-minute look. Now, while the clock isn't set (getSystemTime's timeValid), Home
   * says so instead of times and nothing is called or spoken; the moment it is set, or jumps, everything is
   * worked out again and the service is told, so it reschedules the adhan.
   */
  var Time = { valid: true, lastTick: 0, badSince: 0, bridges: [] };
  function lunaSubscribe(uri, params, cb) {
    if (!TV) return;
    var b = new PalmServiceBridge();
    Time.bridges.push(b);   // kept, or the subscription would end with it
    b.onservicecallback = function (m) { try { cb(JSON.parse(m)); } catch (e) { /* not JSON */ } };
    b.call(uri, JSON.stringify(params));
  }
  lunaSubscribe('luna://com.palm.systemservice/time/getSystemTime', { subscribe: true }, function (r) {
    if (r.timeValid === undefined) return;
    var valid = r.timeValid !== false;
    if (valid === Time.valid) return;
    Time.valid = valid;
    note('clock ' + (valid ? 'set: ' + new Date().toISOString() : 'not set yet'));
    clockChanged();
  });
  /** The clock was set or jumped: the day, the watch and the service's schedule from the new time. */
  function clockChanged() {
    home.lastMinute = -1;
    home.day = null;
    watch.day = null;
    day.lastMinute = -1;
    watchArm(Date.now());
    if (Time.valid) configureService(500);
    tick(true);
  }

  var tickTimer = 0, toldMinute = -1;
  function tick(force) {
    clearTimeout(tickTimer);
    if (document.hidden) { Time.lastTick = 0; return; }
    // The next second is set before anything is drawn: an error below costs that second, not the clock and the adhan.
    tickTimer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    var nowMs = Date.now();
    // A jump of more than a minute between seconds: the clock was set (or changed by hand).
    if (Time.lastTick && Math.abs(nowMs - Time.lastTick - 1000) > 60000) {
      note('clock jumped ' + Math.round((nowMs - Time.lastTick) / 1000) + ' s');
      Time.lastTick = nowMs;
      return clockChanged();
    }
    Time.lastTick = nowMs;
    streamWatch();
    // Until the clock is set: no times on Home, nothing called or spoken.
    home.el && home.el.classList.toggle('notime', !Time.valid);
    if (!Time.valid) {
      if (screen === home && home.arch) {
        // A minute on, it isn't coming by itself soon: what is paused, and the way to set it by hand.
        if (!Time.badSince) Time.badSince = nowMs;
        var stuck = Math.abs(nowMs - Time.badSince) > 60000;
        setText(home.arch.label, stuck ? t.clockWrongTitle() : t.settingTime());
        setText(home.arch.name, '');
        setText(home.arch.count, '');
        setText(home.arch.sub, stuck ? t.clockWrongBody() : '');
        // Its button is the TV's settings from the first second: Today's prayers would be worked out from the wrong clock.
        if (!home.setClock) {
          home.setClock = true;
          setText(home.footText, t.clockSet());
          if (cur === home.foot) cur._focus();
        }
        home.arch.sub2.style.display = 'none';
        home.lastMinute = -1;
      }
      if (dream.on) renderDream(nowMs);
      return;
    }
    if (Time.badSince) {
      Time.badSince = 0;
      home.setClock = false;
      if (home.footText) setText(home.footText, t.today());
      if (cur === home.foot) cur._focus();
    }
    if (Math.floor(nowMs / 60000) !== toldMinute) { toldMinute = Math.floor(nowMs / 60000); tellService(true); }
    // Under the black or dim screen the screen beneath is left alone; it catches up when it shows again.
    if (dream.on) renderDream(nowMs);
    else if (offv.on) { /* nothing to draw */ }
    else if (screen === home) {
      renderHome(force === true);
      // The card outlived its prayer (the call took over, or the time passed).
      if (home.card && Text.secondsUntil(home.cardFor, nowMs) === 0) { dismissReminder(); settle(GONE_MS); }
    } else if (screen === day) renderDay(force === true);
    else if (screen === dt) renderDayTimes();
    if (!waiting) watchTick(nowMs);
    if (!dream.on && !offv.on && Radio.wanted && screen !== now && nowMs - lastInput >= IDLE_MS) showDream();
  }

  // ---------------------------------------------------------------- keys

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    // Volume belongs to the TV, and 1536+ are the Magic Remote pointer's own events: neither counts as a key.
    if (k === 447 || k === 448 || k === 449 || k >= 1536) return;
    // Desktop preview: Escape and Backspace are Back.
    if (k === 27 || k === 8) k = KEY.BACK;
    lastInput = Date.now();
    // Any other key brings the screen back from off or dim, and does nothing else.
    if (offv.on || dream.on) { e.preventDefault(); wake(); return; }
    if (k !== KEY.LEFT && k !== KEY.RIGHT && k !== KEY.UP && k !== KEY.DOWN && k !== KEY.OK && k !== KEY.BACK) return;
    e.preventDefault();
    // Held keys repeat: OK and Back act once, so holding Back does not run back through every screen and out.
    if ((k === KEY.OK || k === KEY.BACK) && e.repeat) return;
    key(k);
  });

  // The pointer, when it really moves, counts as using Afnon (and wakes the screen).
  var mouseAt = null, restsAt = null;
  function near(e, at, px) { return !!at && Math.abs(e.screenX - at[0]) + Math.abs(e.screenY - at[1]) < px; }
  document.addEventListener('mousemove', function (e) {
    restsAt = [e.screenX, e.screenY];
    if (ch.on && ch.under && !near(e, ch.under, 24)) { ch.under = null; point(e.target); }
    if (mouseAt && Math.abs(e.screenX - mouseAt[0]) + Math.abs(e.screenY - mouseAt[1]) < 24) return;
    mouseAt = [e.screenX, e.screenY];
    lastInput = Date.now();
    // Not the black screen: it was turned off by hand, the hand that then puts the remote down. A key or a click ends it.
    if (dream.on) wake();
  });

  function key(k) {
    layOut();
    lastInput = Date.now();
    if (DEV) DEV.detail('key ' + k + ' on ' + nameOf(screen) + ' ' + describe(cur));
    if (wake() || pauseFor || k === KEY.OK && settling()) return;
    if (ch.on) return chooserKey(k);
    if (screen === home) homeKey(k);
    else if (screen === day) dayKey(k);
    else if (screen === dt) dayTimesKey(k);
    else if (screen === set) settingsKey(k);
    else if (screen === now) nowKey(k);
  }

  // The Magic Remote's pointer: hovering focuses, clicking is OK. Not when a list or a screen comes up under one at rest:
  // that is "over" to the browser too. A list waits until the pointer really moves (24px, ch.under), as a hand trembles: the
  // adhan voices, opened with a click, played the one that came under it.
  stage.addEventListener('mouseover', function (e) {
    clearTimeout(set.restTimer);
    if (!near(e, restsAt, 1) && !(ch.on && near(e, ch.under, 24))) point(e.target);
  });
  /** now: at once (a click, or the pointer has rested). */
  function point(x, now) {
    while (x && x !== stage && !(x.classList && x.classList.contains('t'))) x = x.parentNode;
    if (!x || x === stage || x === cur || pauseFor) return;
    // An open list has the pointer to itself (over Settings its rows could be neither lit nor clicked).
    if (ch.on) return x.parentNode === ch.list ? focus(x) : undefined;
    if (day.picker && day.picker.on) return;
    // With the reminder or fasting card up, only the card's buttons; while a Settings row is edited, nothing else.
    if (screen === home && home.card && !home.card.contains(x)) return;
    if (screen === set && (set.editing || set.size)) return;
    if (screen === set) {
      for (var s = 0; s < SECTIONS; s++) if (set.nav[s] === x) {
        // Another section opens once the pointer rests on it: on its way to a row it crosses several, and the last one opened.
        if (set.section !== s && !now) return void (set.restTimer = setTimeout(point, 200, x, true));
        if (set.section !== s) showSection(s);
        return focusNav();
      }
      var rows = set.rows[set.section];
      for (var i = 0; i < rows.length; i++) if (rows[i].el === x) return focusRow(i);
      return;
    }
    if (usable(x)) focus(x);
  }
  stage.addEventListener('click', function (e) {
    lastInput = Date.now();
    if (wake() || settling()) return;
    // Settings: − / + and a choice's segments act at once under the pointer.
    if (screen === set && !ch.on && pointerSetting(e.target)) return;
    // What's new has nothing that lights: a press in it is being in it, and on its line about a newer version OK.
    if (screen === set && !ch.on && set.section === NEWS_S && set.news.contains(e.target)) {
      focusNews();
      if (set.updLine.contains(e.target)) key(KEY.OK);
      return;
    }
    if (!ch.on && screen === dt && clickTab(e)) return;
    // What has nothing to point at takes a click anywhere as OK: the live video in full (its quality list), the day in detail
    // (its next look) and the room's direction.
    if (!ch.on && (screen === dt || day.picker && day.picker.on || screen === home && Live.full && !home.card)) return key(KEY.OK);
    // Elsewhere only what is under the pointer: a click on an empty place opened whatever had the focus. In a list that came up
    // under the pointer, the first click on a row that isn't lit only lights it.
    var lights = ch.on && ch.under && cur && !cur.contains(e.target);
    ch.under = null;
    clearTimeout(set.restTimer);
    point(e.target, true);
    if (!lights && cur && cur.contains(e.target)) key(KEY.OK);
  });
  // The Magic Remote's wheel turns what doesn't fit on one screen: a list, What's new.
  var wheelAt = 0;
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    lastInput = Date.now();
    if (wake() || !e.deltaY || Date.now() - wheelAt < 100) return;
    wheelAt = Date.now();
    var d = e.deltaY > 0 ? 1 : -1;
    if (ch.on) chooserWheel(d, e.target);
    else if (screen === set && set.section === NEWS_S) set.news.scrollTop += d * 240;
  });

  // ---------------------------------------------------------------- leaving and coming back

  /**
   * Behind the app or the input that was on when the service brought Afnon up. Only deactivate goes back to it (seen on webOS 5):
   * platformBack opens the TV's Home, and an app that closes leaves the TV on its last input. They are for a TV where Afnon is still in
   * front after it. cold: Afnon was started for this.
   */
  var stepping = 0;
  function toBackground(cold) {
    if (document.hidden) return;   // it is there already
    luna(SVC + 'visible', { visible: false });
    if (PS.deactivate) PS.deactivate();
    stepping = setTimeout(function () { if (cold) exitApp(); else if (PS.platformBack) PS.platformBack(); }, 1500);
  }
  function exitApp() {
    liveStop();
    radioStop();
    stopSound();
    var done = false, waits = sendWaiting();
    function close() { if (!done) { done = true; window.close(); } }
    luna(SVC + 'visible', { visible: false }, close);
    // It answers in order, so by then it has the change; it may have to start first.
    setTimeout(close, waits ? 3000 : 400);
  }

  /** When Afnon last came to the front. */
  var seenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      clearTimeout(stepping);
      // Leaving Afnon (Home, another app) ends the call, as NowActivity.onStop does, and stops the radio and any
      // preview: nothing of Afnon's keeps playing behind another app.
      wake();
      if (now.ctx) leaveCall();
      if (ch.on) closeChooser(null);
      showTheme(S.theme);   // a scheme only looked at in the list
      stopPreview();
      radioStop();
      liveStop();
      sendWaiting();
    }
    tellService();
    if (!document.hidden) {
      seenAt = Date.now();
      // A call that brought Afnon to the front (leaving Afnon ends one): seen from now on.
      if (now.ctx) pauseKeys(now.play);
      // The service looked after anything that came due while Afnon was behind another app.
      watchArm(Date.now());
      tick(true);
      // Once a day at most: a newer version in the LG Content Store?
      checkUpdate(false);
    }
  });

  /**
   * Tells the service whether Afnon is in front and on Home, where it shows the reminder card and says the
   * spoken lines itself (the service then leaves out its toast and voice). Sent on every change and once a
   * minute; the service trusts it for only a few minutes, so a page that died can't silence the reminders.
   */
  var told = '';
  function tellService(force) {
    // Under the black or dim screen the reminder waits, as Android's does for its screensaver: no toast either.
    var v = !document.hidden, h = v && (screen === home || dream.on || offv.on);
    var key = v + '|' + h;
    if (!force && key === told) return;
    told = key;
    luna(SVC + 'visible', { visible: v, home: h });
  }

  // ---------------------------------------------------------------- the service

  var configTimer = 0, configNow = null;
  /** What the service needs to schedule on its own, sent when Afnon opens and (debounced) when a setting changes. */
  function configureService(delay) {
    clearTimeout(configTimer);
    configNow = function () {
      configNow = null;
      luna(SVC + 'configure', {
        visible: !document.hidden,
        settings: {
          city: S.city, method: method(), madhab: S.madhab, adjust: S.adjust, bells: S.bells, adhan: S.adhan, remind: S.remind,
          endRemind: S.endRemind, fasts: S.fasts, hijri: S.hijri | 0,
          remindVoice: S.remindVoice, announce: S.announce, ar: t.ar, id: t.id, eastern: t.eastern, h24: h24
        }
      }, function (r) {
        if (r.next) note('scheduled ' + r.next.kind + ' p' + r.next.prayer + ' at ' + new Date(r.next.at).toISOString() + (r.persist ? ' (persist)' : ''));
      });
    };
    configTimer = setTimeout(configNow, delay == null ? 1500 : delay);
  }
  /**
   * Afnon closes, or is left and may be closed there: a change that still waits goes to the service now. It plays by what it
   * heard last, so an adhan switched off just before Back, Back still sounded. Returns whether there was one.
   */
  function sendWaiting() {
    var send = configNow;
    clearTimeout(configTimer);
    if (send) send();
    return !!send;
  }

  // ---------------------------------------------------------------- updates from the LG Content Store

  /**
   * The TV updates its store apps by itself (with its automatic updates on); an app can't install anything, and
   * LG offers no way to open the store at one app's page. So once a day Afnon reads which version the LG Content
   * Store has (store.json in the GitHub repository, raised by the maintainer once LG has published a release) and,
   * when that is newer than this one, says so: a gold dot on Settings and on What's new, and a line at the top of
   * What's new whose OK opens the LG Content Store, where Afnon can be updated.
   */
  var STORE_JSON = 'https://raw.githubusercontent.com/alequab/afnon-webos/main/store.json';
  var STORE_ID = 'com.webos.app.discovery', UPDATE_KEY = 'afnon-update', UPDATE_EVERY_MS = 24 * 3600000;
  var Update = { mine: '', store: '' };

  /** "1.10.0" is newer than "1.9.2": part by part, as numbers. */
  function newerVersion(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (+x[i] || 0) - (+y[i] || 0);
      if (d) return d > 0;
    }
    return false;
  }
  function updateReady() { return !DEV && !!(Update.mine && Update.store && newerVersion(Update.store, Update.mine)); }

  function getJson(url, cb) {
    var x = new XMLHttpRequest();
    x.timeout = 15000;
    x.onload = function () { var o = null; try { o = JSON.parse(x.responseText); } catch (e) { /* not JSON */ } cb(o); };
    x.onerror = x.ontimeout = function () { cb(null); };
    try { x.open('GET', url); x.send(); } catch (e) { cb(null); }
  }

  /** now: whenever the last look was (test=update); pretend: a store version to show, for testing. */
  function checkUpdate(now, pretend) {
    // The GitHub package updates from GitHub, not from the store.
    if (DEV) return DEV.look(now);
    // This version, from the app's own appinfo.json.
    if (!Update.mine) return getJson('appinfo.json', function (a) {
      if (a && a.version) { Update.mine = String(a.version); checkUpdate(now, pretend); }
    });
    var last = {};
    try { last = JSON.parse(localGet(UPDATE_KEY) || '{}') || {}; } catch (e) { last = {}; }
    if (pretend) { Update.store = String(pretend); return showUpdate(); }
    if (!Update.store && last.store) { Update.store = last.store; showUpdate(); }
    if (!now && Date.now() - (last.checked || 0) < UPDATE_EVERY_MS) return;
    getJson(STORE_JSON + '?d=' + Math.floor(Date.now() / UPDATE_EVERY_MS), function (o) {
      var v = o && typeof o.version === 'string' && /^\d+(\.\d+)*$/.test(o.version) ? o.version : '';
      note('LG Content Store has ' + (v || '(no answer)') + ', this is ' + Update.mine);
      // No answer (offline): tried again the next time Afnon comes to the front.
      if (!v) return;
      Update.store = v;
      localSet(UPDATE_KEY, JSON.stringify({ checked: Date.now(), store: v }));
      showUpdate();
    });
  }

  /** The dots on Settings and What's new, and What's new's own line, as things stand. */
  function showUpdate() {
    var on = updateReady();
    var dev = !!DEV && DEV.waiting();
    if (home.gear) home.gear.classList.toggle('upd', on || dev);
    if (set.nav) set.nav[NEWS_S].classList.toggle('upd', on);
    if (set.nav && DEV) set.nav[DEV_S].classList.toggle('upd', dev);
    if (set.updLine) {
      set.updLine.style.display = on ? '' : 'none';
      if (on) {
        setText(set.updHead, t.updateReady(t.newsVersion(Update.store)));
        setText(set.updHow, t.updateHow());
      }
    }
  }

  function openStore() {
    note('opening the LG Content Store');
    luna('luna://com.webos.applicationManager/launch', { id: STORE_ID }, function (r) {
      if (!r.returnValue) note('store launch failed: ' + (r.errorText || ''));
    });
  }

  // ---------------------------------------------------------------- launch params and test hooks

  /**
   * Whether a call that the service asks for is one: its adhan is on here, the page hasn't called it already (and was left for another
   * app since), and it isn't long past. A TV may open its last app as it was opened then, hours later.
   */
  var CALL_LATE_MS = 5 * 60000;
  function callWanted(prayer, time) {
    return adhanIsOn(prayer) && now.lastKey !== prayer + ':' + time && Date.now() - time < CALL_LATE_MS;
  }

  /**
   * ares-launch --device lg tv.afnon.lg -p key=value …
   *   call=<index> time=<ms>          (from the service) the call screen
   *   test=call|reminder|announce|voice  the service fires it through the Activity Manager after `seconds`
   *                                    (8 by default; prayer=<index>, clip=<name>, mtype=<type> optional;
   *                                    friday=1 with prayer=2 takes it as Jumu'ah)
   *   test=card                       Home's own reminder card at once (Android's test=reminder)
   *   test=friday|ramadan|now         Home's clock jumps to Friday 10:30, 15 Ramadan 16:30, or back
   *   at=<ISO time>                   Home's clock jumps to that moment
   *   test=radio                      the radio on or off;  station=<id> picks a station first
   *   test=screenoff                  Home's Screen off button (radio on, the black screen); any key comes back
   *   test=dream                      the dim screen now (radio on);  idle=<seconds> its idle time, this session
   *   test=update                     checks the LG Content Store version now (version=<x.y.z> pretends it)
   *   test=fast&fast=0..7            the fasting card of that kind;  test=clock  the TV's clock not set, or set again
   *   test=dim                        the dim screen now, without the radio
   *   test=mem                        logs the page's memory
   *   live=makkah|madinah|off         the live video on Home;  quality=<height> first;  full=1 full screen
   *   set=key:value,…                 changes saved settings (callClose:10, night:1, radioDark:15 …)
   *   locale=ar|en|id|system digits=eastern|western clock=12|24|system
   *   open=day|daytimes|settings|size               opens a screen;  keys=down,ok,back,…  presses keys 450 ms apart
   */
  function params(p, relaunch) {
    // Language, digits and clock were applied before anything was built; a relaunch starts the page again.
    if (relaunch && displayParams(p)) {
      try { sessionStorage.setItem('afnon-return', JSON.stringify({ home: true, radio: Radio.wanted })); } catch (e) { /* */ }
      location.reload();
      return;
    }
    if (p.station) {
      for (var i = 0; i < DATA.STATIONS.length; i++) if (DATA.STATIONS[i].id === p.station) radioSwitch(i);
    }
    if (+p.idle > 0) { IDLE_MS = +p.idle * 1000; lastInput = Date.now(); note('idle time ' + p.idle + ' s'); }
    if (p.set) applySettings(String(p.set));
    // The day in detail's look (0 half circle, 1 one prayer at a time, 2 day band).
    if (p.look != null && p.look !== '') S.dayShape = Math.max(0, Math.min(2, +p.look | 0));
    if (p.call != null && p.call !== '') {
      // The TV has brought Afnon up already when it hears of the launch: it was behind something until just now.
      var prayer = +p.call, time = +p.time || Date.now(), hidden = relaunch && (document.hidden || Date.now() - seenAt < 3000);
      if (+p.test === 1 || callWanted(prayer, time)) {
        if (PS.activate) PS.activate();
        openCall(prayer, time, { cold: !relaunch, hidden: hidden, test: +p.test === 1 });
        return;
      }
      note('call p' + prayer + ' of ' + new Date(time).toISOString() + ' is not for now');
      if (relaunch) { if (hidden) toBackground(); return; }
      // Started only for a prayer switched off here: back to what was on, and the service hears what is on here.
      if (Date.now() - time < CALL_LATE_MS) { configureService(); sendWaiting(); return toBackground(true); }
    }
    if (p.open === 'size') { set.section = DISPLAY_S; set.onNav = false; set.rowIndex = 0; show('settings'); openSize(); }
    else if (p.open === 'day') openDay();
    else if (p.open === 'daytimes') openDayTimes();
    else if (p.open === 'settings') openSettings();
    var kind = p.test;
    if (kind === 'reminder' || kind === 'call' || kind === 'announce' || kind === 'voice') {
      luna(SVC + 'test', { kind: kind, seconds: p.seconds == null ? 8 : +p.seconds, prayer: p.prayer == null ? null : +p.prayer, clip: p.clip, mtype: p.mtype, friday: !!+p.friday }, function (r) {
        note('test ' + kind + ' scheduled: ' + JSON.stringify(r).slice(0, 200));
      });
    } else if (kind === 'screenoff') {
      screenOff(true);
    } else if (kind === 'dream') {
      if (!Radio.wanted) radioStart();
      showDream();
    } else if (kind === 'card') {
      // Android's test=reminder: Home's own reminder card, now.
      if (screen !== home) show('home');
      showReminder();
    } else if (kind === 'fast') {
      // test=fast&fast=0..7 (Prayer's kinds): the fasting card with a sample date of that kind, now; &both on a
      // Monday (one fast, both intentions), &short as after its first card, &pinned as from Home's chip.
      if (screen !== home) show('home');
      var fk = (+p.fast | 0) % 8, sample = P.FAST_SAMPLE[fk];
      var fw = p.both || fk === P.MONDAY ? 1 : fk === P.THURSDAY ? 4 : 3;
      var tf = P.fastInfo(fk, { day: sample[0], month: sample[1], year: 1448 }, fw, 'test');
      tf.tomorrow = true;
      tf.suhoor = dayAt(Date.now()).suhoorEnd;
      showFast(tf, p.pinned ? 'pinned' : p.short ? 'short' : null);
    } else if (kind === 'friday' || kind === 'ramadan' || kind === 'now') shiftTo(kind);
    else if (kind === 'radio') radioToggle();
    else if (kind === 'update') checkUpdate(true, p.version);
    else if (kind === 'mem') memNote('mem');
    // at=<ISO time>: Home's clock jumps there (e.g. a winter night in London, for a 12-hour countdown).
    if (p.at && !isNaN(Date.parse(p.at))) {
      home.shift = Date.parse(p.at) - Date.now();
      home.day = null;
      // With open=, that screen at the moved clock (the day in detail follows it); otherwise Home.
      if (p.open) show(nameOf(screen));
      else if (screen !== home) show('home');
      tick(true);
    }
    // test=clock: the TV's clock not set for over a minute, or set again; test=dim: the dim screen without the radio.
    if (kind === 'clock') { Time.valid = !Time.valid; Time.badSince = Time.valid ? Time.badSince : 1; clockChanged(); }
    if (kind === 'dim') showDream();
    if (p.live) {
      if (screen !== home) show('home');
      if (+p.quality > 0) { S.liveQuality = +p.quality; saveSettings(); }
      var which = ['makkah', 'madinah'].indexOf(String(p.live));
      if (which < 0) liveStop();
      else { liveStart(which); focus(home.lFull); if (+p.full) liveFull(true); }
    }
    if (p.keys) pressKeys(String(p.keys).split(','));
  }

  /**
   * Test only: set=key:value,… changes saved settings without the remote (numbers, true/false, 1/0 for a switch),
   * e.g. set=callClose:10,night:0. Only keys Afnon has; language, digits and clock have their own params.
   */
  function applySettings(list) {
    var done = [];
    list.split(',').forEach(function (kv) {
      var i = kv.indexOf(':'), k = kv.slice(0, i), v = kv.slice(i + 1);
      if (i < 0 || !(k in DEFAULTS) || k === 'locale' || k === 'digits' || k === 'clock' || typeof DEFAULTS[k] === 'object') return;
      var d = DEFAULTS[k];
      S[k] = typeof d === 'boolean' ? (v === '1' || v === 'true') : typeof d === 'number' ? +v : v;
      done.push(k + '=' + JSON.stringify(S[k]));
    });
    if (!done.length) return;
    if ('night' in S) setNight(S.night);
    changed(true);
    note('set ' + done.join(' '));
  }

  /** Test only: Home's clock jumps to the coming Friday 10:30 or to 15 Ramadan 16:30; "now" puts it back. */
  function shiftTo(kind) {
    var nowMs = Date.now(), target = nowMs;
    function at(dayStart, h, m) { return dayStart + (h * 60 + m) * 60000; }
    if (kind === 'friday') {
      for (var d = 0; d < 7; d++) {
        var s = clock.dayStart(nowMs, d);
        if (clock.wall(s + 43200000).getUTCDay() === 5) { target = at(s, 10, 30); break; }
      }
    } else if (kind === 'ramadan') {
      for (var k = 0; k < 400; k++) {
        var s2 = clock.dayStart(nowMs, k), w = clock.wall(s2 + 43200000);
        var h = hijriOf(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate());
        if (h.month === 8 && h.day === 15) { target = at(s2, 16, 30); break; }
      }
    }
    home.shift = kind === 'now' ? 0 : target - nowMs;
    home.day = null;
    if (screen !== home) show('home');
    tick(true);
    note('shift ' + kind + ' -> ' + new Date(nowMs + home.shift).toISOString());
  }

  /** Home laid out and measured, once: when its fonts are in, or at once if a key or a launch comes before them. */
  function layOut() {
    if (!waiting) return;
    waiting = false;
    stage.style.display = '';
    if (!home.arch) return;
    fitHome();
    // The countdown's place was measured in the fallback's digits.
    home.arch.head = null;
    setArchFocused(home.archFocused);
    // A card or a call that was due meanwhile.
    tick();
  }

  var NAMES = { left: KEY.LEFT, right: KEY.RIGHT, up: KEY.UP, down: KEY.DOWN, ok: KEY.OK, back: KEY.BACK };
  function describe(e) {
    if (!e) return '-';
    var s = (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return (e.className.baseVal || e.className).replace(/\bt\b|\bf\b|\br\d\b/g, '').trim().split(' ')[0] + '[' + s + ']';
  }
  function pressKeys(list) {
    var out = [];
    function next(i) {
      if (i >= list.length) { note('keys: ' + out.join(' > ')); return; }
      var k = NAMES[list[i].trim()];
      if (k) key(k);
      out.push(list[i].trim() + '=' + nameOf(screen) + (ch.on ? '+chooser' : '') + (day.picker && day.picker.on ? '+picker' : '') + ':' + describe(cur));
      setTimeout(function () { next(i + 1); }, 450);
    }
    setTimeout(function () { next(0); }, 600);
  }

  /**
   * Today's prayers and Settings are built while Home rests, one at a time, so the first opening is as quick as the next
   * ones. Never while someone is using the remote, nor behind another app; the day in detail (a whole screen's canvas) and
   * the call still wait to be opened.
   */
  function prepare() {
    var next = ['day', 'settings'].filter(function (n) { return !screens[n].built; })[0];
    if (!next) return;
    if (document.hidden || screen !== home || ch.on || home.card || Live.place >= 0 || Date.now() - lastInput < 2000) return void setTimeout(prepare, document.hidden ? 30000 : 2000);
    screens[next].build();
    screens[next].built = true;
    setTimeout(prepare, 500);
  }

  function memNote(why) {
    var m = window.performance && performance.memory;
    note(why + ': js heap ' + (m ? Math.round(m.usedJSHeapSize / 1048576) + '/' + Math.round(m.totalJSHeapSize / 1048576) + ' MB' : '?') +
      ', dom ' + document.getElementsByTagName('*').length + ' nodes, screen ' + nameOf(screen));
  }

  function launchParams() {
    try { return JSON.parse(PS.launchParams || '{}') || {}; } catch (e) { return {}; }
  }

  document.addEventListener('webOSRelaunch', function (e) {
    layOut();
    var p = ours((e && e.detail) || launchParams());
    if (!(p.call != null && p.call !== '') && PS.activate) PS.activate();
    params(p, true);
  });

  /**
   * The launch params that are Afnon's own: plain words and numbers. LG adds objects of its own when the TV
   * itself opens the app (its On Timer sent {"locale":{"country":…}}, which was saved as the language).
   */
  function ours(p) {
    var o = {};
    for (var k in p) if (p[k] === null || typeof p[k] !== 'object') o[k] = p[k];
    return o;
  }

  function displayParams(p) {
    if (LOCALES.indexOf(p.locale) < 0) delete p.locale;
    if (!(p.locale || p.digits || p.clock)) return false;
    if (p.locale) S.locale = p.locale;
    if (p.digits) S.digits = p.digits === 'auto' ? '' : p.digits;
    if (p.clock) S.clock = p.clock;
    saveSettings();
    return true;
  }

  // ---------------------------------------------------------------- start

  var first = ours(launchParams());
  var back = null;
  try { back = JSON.parse(sessionStorage.getItem('afnon-return') || 'null'); sessionStorage.removeItem('afnon-return'); } catch (e) { back = null; }
  if (!back) displayParams(first);
  derive();
  // The stage is 1920×1080. A UHD TV gives the app 1920×1080; an FHD one 1280×720, and the desktop preview whatever
  // the window is: there the stage is scaled to fit. shot=1: a 1920×1080 screenshot, unscaled.
  if (!first.shot && window.innerWidth && window.innerWidth !== 1920) {
    var k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = 'scale(' + k + ')';
    // The page is narrower than 1920 here; in Arabic it would otherwise scroll to the right end.
    html.style.width = document.body.style.width = window.innerWidth + 'px';
    html.style.height = document.body.style.height = window.innerHeight + 'px';
  }

  // The first screen appears whole: the faces it uses load first (1.5 s at most), so no
  // screen shows its shapes without its words while the fonts are still being read.
  var revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    layOut();
    stage.style.opacity = '';
    if (now.ctx) pauseKeys(now.play);
  }
  // Until then Home, opened by itself, isn't laid out at all: it was laid out again for each font that came, and for each
  // size its times were tried at, before anyone saw it. Other starts (a call, a list, a test) measure as they open.
  waiting = !back && !Object.keys(first).length && !(FRESH && TV);
  if (waiting) stage.style.display = 'none';
  stage.style.opacity = '0';
  try {
    var faces = ['400 26px Alexandria', '500 26px Alexandria', '600 26px Alexandria', '400 32px Amiri',
      rtl ? '700 88px Amiri' : '400 88px Marcellus'];
    if (rtl && marcellusDigits()) faces.push('400 88px Marcellus');
    Promise.all(faces.map(function (f) { return document.fonts.load(f); })).then(reveal, reveal);
  } catch (e) { reveal(); }
  setTimeout(reveal, 1500);

  // at= (a test) before the first screen is drawn, or it and the fasting card show the real day.
  if (first.at && !isNaN(Date.parse(first.at))) home.shift = Date.parse(first.at) - Date.now();
  watchArm(Date.now());
  if (back && back.home) show('home');
  else if (back) {
    // Back from a language or digits change: Settings again, where it was; the launch params were done.
    set.section = back.section | 0;
    set.onNav = false;
    set.rowIndex = back.row | 0;
    show('settings');
  } else {
    if (!(first.call != null && first.call !== '')) show('home');
    params(first, false);
  }
  if (!screen) show('home');
  if (back && back.radio) radioStart();
  // The very first start: the text size for this screen and seat, once (Back keeps it as designed).
  if (FRESH && TV && screen === home) {
    saveSettings();
    set.section = DISPLAY_S;
    set.onNav = false;
    set.rowIndex = 0;
    show('settings');
    openSize();
  }
  setTimeout(prepare, 4000);
  // From the engine starting the page to the first screen built (scripts parsed, fonts not yet necessarily).
  var timing = window.performance && performance.timing;
  var readyMs = Date.now() - (timing && timing.navigationStart ? timing.navigationStart : started);
  configureService(2500);
  // After the first screen has settled: the LG Content Store's version (once a day; the last answer at once).
  setTimeout(function () { checkUpdate(false); }, 15000);
  var fontsMs = 0;
  if (window.document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsMs = Date.now() - started; });
  setTimeout(function () {
    var zone = '';
    try { zone = new Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* */ }
    memNote('first screen ' + readyMs + ' ms after the page started, fonts ' + (fontsMs || '?') + ' ms; zone ' + zone +
      ' ' + (-new Date().getTimezoneOffset()) + ' min, ' + (clock.useDevice ? 'the TV\'s' : 'the city\'s (' + city.zone + ')') + ' clock');
  }, 3000);
  window.afnon = { key: key, show: show, openCall: openCall, showReminder: showReminder, S: S, radio: Radio, time: Time,
    showDream: showDream, screenOff: screenOff, drift: drift, showFast: showFast };
  if (DEV) DEV.attach({
    changed: function () { showUpdate(); if (screen === set) refreshSettings(); },
    reload: function () { relaunch(); },
    /** Behind another app with nothing playing and no prayer within three minutes: a new version may start there. */
    quiet: function () {
      var at = Date.now();
      return document.hidden && Time.valid && !now.ctx && !Radio.wanted && dayAt(at).nextTime - at > 180000 &&
        dayAt(at).times.every(function (x) { return Math.abs(x - at) > 180000; });
    },
    restart: function () {
      try { sessionStorage.setItem('afnon-return', JSON.stringify({ home: true })); } catch (e) { /* */ }
      location.reload();
    },
    openStore: function () { openStore(); }
  });
})();
