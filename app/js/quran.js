/*
 * The Quran for the dim screen's verses (Afnon's Mushaf.java): the whole Arabic text exactly as Tanzil publishes it
 * (quran/quran-simple.txt, the "simple" edition, CC BY 3.0: never edited, its notice kept, tanzil.net). ES5.
 */
(function (root) {
  'use strict';

  /** Surah numbers in the order they were revealed (Tanzil's metadata, the traditional order by first verses). */
  var REVELATION = [
    96, 68, 73, 74, 1, 111, 81, 87, 92, 89, 93, 94, 103, 100, 108, 102, 107, 109, 105, 113, 114, 112, 53, 80,
    97, 91, 85, 95, 106, 101, 75, 104, 77, 50, 90, 86, 54, 38, 7, 72, 36, 25, 35, 19, 20, 56, 26, 27, 28, 17,
    10, 11, 12, 15, 6, 37, 31, 34, 39, 40, 41, 42, 43, 44, 45, 46, 51, 88, 18, 16, 71, 14, 21, 23, 32, 52, 67,
    69, 70, 78, 79, 82, 84, 30, 29, 83, 2, 8, 3, 33, 60, 4, 99, 57, 47, 13, 55, 76, 65, 98, 59, 24, 22, 63, 58,
    49, 66, 64, 61, 62, 48, 5, 9, 110
  ];
  /** The ayahs in the whole Quran, as Tanzil counts them, and the surahs. */
  var AYAHS = 6236, SURAHS = 114;

  var surahs = null, waiting = null;

  /** "surah|ayah|text" lines into each surah's ayahs; null if anything is missing or out of order. */
  function parse(text) {
    var out = [], count = 0, lines = String(text).split('\n');
    for (var i = 0; i < SURAHS; i++) out.push([]);
    for (i = 0; i < lines.length; i++) {
      var l = lines[i].replace(/\r$/, ''), a = l.indexOf('|'), b = a < 0 ? -1 : l.indexOf('|', a + 1);
      if (b < 0 || l.charAt(0) === '#') continue;                          // Tanzil's notice at the end
      var s = out[+l.slice(0, a) - 1];
      if (!s || s.length !== +l.slice(a + 1, b) - 1) return null;
      s.push(l.slice(b + 1));
      count++;
    }
    return count === AYAHS ? out : null;
  }

  /** Reads the text once (about 1.3 MB) and tells cb whether it is all there. */
  function load(cb) {
    if (surahs) return cb(true);
    if (waiting) { waiting.push(cb); return; }
    waiting = [cb];
    function done(text) {
      var all = waiting;
      waiting = null;
      surahs = text ? parse(text) : null;
      all.forEach(function (f) { f(!!surahs); });
    }
    var x = new XMLHttpRequest();
    x.open('GET', 'quran/quran-simple.txt');
    x.overrideMimeType('text/plain; charset=utf-8');
    x.onload = function () { done(x.responseText); };
    x.onerror = function () { done(null); };
    try { x.send(); } catch (e) { done(null); }
  }

  /** Lets the text go until it is asked for again. */
  function drop() { surahs = null; }

  /**
   * One ayah: { surah, ayah, basmala, arabic }. Tanzil writes the basmala before each surah's first ayah (it is ayah 1
   * of Al-Fatihah; At-Tawbah has none): there it is shown above the ayah, else null.
   */
  function get(surah, ayah) {
    if (!surahs[surah - 1] || !surahs[surah - 1][ayah - 1]) { surah = 1; ayah = 1; }
    var text = surahs[surah - 1][ayah - 1], basmala = null;
    if (ayah === 1 && surah !== 1 && surah !== 9) {
      var words = text.split(' ');
      basmala = words.slice(0, 4).join(' ');
      text = words.slice(4).join(' ');
    }
    return { surah: surah, ayah: ayah, basmala: basmala, arabic: text };
  }

  /** The verse of a day (days since 1970): one ayah each day, first surah to last, round to the start. */
  function ofDay(day) {
    var n = ((day % AYAHS) + AYAHS) % AYAHS, s = 0;
    while (n >= surahs[s].length) n -= surahs[s++].length;
    return [s + 1, n + 1];
  }

  /** The ayah after this one: the next in the surah, else the next surah's first, round to the start at the end. */
  function next(surah, ayah, byRevelation) {
    if (ayah < surahs[surah - 1].length) return [surah, ayah + 1];
    if (!byRevelation) return [surah % SURAHS + 1, 1];
    return [REVELATION[(REVELATION.indexOf(surah) + 1) % SURAHS], 1];
  }

  root.AfnonQuran = { load: load, get: get, ofDay: ofDay, next: next, SURAHS: SURAHS, REVELATION: REVELATION, drop: drop, parse: parse };
})(window);
