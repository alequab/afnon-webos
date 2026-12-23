'use strict';
// The Umm al-Qura month lengths in shared/prayer.js (UMM), read from this Node's ICU, and a check of every day from
// 1300 to 1600 AH against it. Run after changing the table or hijriOf:
//   node tools/hijri-table.js          checks
//   node tools/hijri-table.js table    prints the table and its first day
const P = require('../app/js/prayer.js');
const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' });
function icu(day) {
  const o = {};
  fmt.formatToParts(new Date(day * 86400000 + 43200000)).forEach((p) => { o[p.type] = parseInt(p.value, 10); });
  return o;
}
let first = Math.floor(Date.UTC(1882, 10, 1) / 86400000);
while (icu(first).year < 1300) first++;
const years = {};
let days = 0, wrong = 0;
for (let d = first, o; (o = icu(d)).year <= 1600; d++, days++) {
  const y = years[o.year] = years[o.year] || [];
  y[o.month - 1] = Math.max(y[o.month - 1] || 0, o.day);
  if (process.argv[2] === 'table') continue;
  const h = P.hijriOf(1970, 0, 1 + d);
  if (h.year !== o.year || h.month !== o.month - 1 || h.day !== o.day) {
    if (++wrong <= 5) console.log('wrong', new Date(d * 86400000).toISOString().slice(0, 10), h, o);
  }
}
if (process.argv[2] === 'table') {
  console.log(first);
  console.log(Object.keys(years).map((y) => years[y].reduce((bits, n, m) => bits | (n === 30 ? 1 << m : 0), 0).toString(16).padStart(3, '0')).join(''));
} else {
  console.log(`${days} days checked, ${wrong} wrong`);
  process.exitCode = wrong ? 1 : 0;
}
