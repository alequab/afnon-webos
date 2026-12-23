/*
 * Builds the GitHub version from the same source as the store's:
 *   node tools/build-dev.js <version> [--package]        version: 1.0.2-dev.1 (test channel) or 1.0.2 (stable)
 *
 *   out/dev/app, out/dev/service   what goes in the package: dev/boot.js added, index.html starting through it
 *   out/dev/updates/               <channel>.json and the bundle it names, for the `updates` branch on GitHub
 *   out/dev/*.ipk                  with --package (needs ares-package: dot-source ..\env.ps1 first)
 *
 * Nothing is uploaded. The store package (tools/release.ps1) never holds any of this.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync, execSync } = require('child_process');
/** The minifier ares-package uses, so a download runs the same code as the package. */
const { minify } = require('./npm/node_modules/terser');

/** Raise it when the page needs a newer service, sound or font: older packages then ask for the new package. */
const SERVICE = 1;
const BASE = 'https://raw.githubusercontent.com/alequab/afnon-webos/updates/';
/** Says when LG has published the app ({ inStore }). */
const STORE = 'https://raw.githubusercontent.com/alequab/afnon-webos/main/store.json';
const SCRIPTS = ['adhan', 'prayer', 'text', 'data', 'quran', 'app'];

const version = process.argv[2] || '';
const m = /^(\d+\.\d+\.\d+)(-dev\.\d+)?$/.exec(version);
if (!m) { console.error('usage: node tools/build-dev.js <1.0.2-dev.1 | 1.0.2> [--package]'); process.exit(1); }
const channel = m[2] ? 'dev' : 'stable';

const root = path.join(__dirname, '..'), out = path.join(root, 'out', 'dev');
// Without a byte order mark: in a <style> it becomes part of the first selector, and the colours were lost.
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/^\uFEFF/, '');
const once = (s, a, b) => {
  if (s.split(a).length !== 2) throw new Error('expected once in index.html: ' + a);
  return s.replace(a, () => b);
};

// shared/ is the source of prayer.js and text.js; adhan.js comes from npm through tools/sync.ps1.
for (const f of ['prayer.js', 'text.js']) for (const d of ['app/js', 'service']) fs.copyFileSync(path.join(root, 'shared', f), path.join(root, d, f));
for (const f of SCRIPTS.map(n => 'app/js/' + n + '.js').concat('dev/boot.js')) execFileSync(process.execPath, ['--check', path.join(root, f)]);

function copy(from, to, skip) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip.includes(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copy(a, b, skip); else fs.copyFileSync(a, b);
  }
}
for (const d of ['app', 'service']) fs.rmSync(path.join(out, d), { recursive: true, force: true });
copy(path.join(root, 'app'), path.join(out, 'app'), []);
copy(path.join(root, 'service'), path.join(out, 'service'), ['state.json']);

(async () => {
let html = read('app/index.html');
// The faces apart: a downloaded version replaces the stylesheet, and faces declared again there would load again.
const css = read('app/css/afnon.css'), faces = css.match(/^@font-face .*\n/gm).join(''), rest = css.replace(/^@font-face .*\r?\n/gm, '');
fs.writeFileSync(path.join(out, 'app', 'css', 'fonts.css'), faces);
fs.writeFileSync(path.join(out, 'app', 'css', 'afnon.css'), rest);
html = once(html, '<link rel="stylesheet" href="css/afnon.css">', '<link rel="stylesheet" href="css/fonts.css">\n<link rel="stylesheet" href="css/afnon.css" id="css">');
html = once(html, SCRIPTS.map(n => '<script src="js/' + n + '.js"></script>').join('\n'),
  '<script>window.AFNON_BUILD = ' + JSON.stringify({ version, service: SERVICE, base: BASE, store: STORE }) + ';</script>\n<script src="js/boot.js"></script>');
fs.writeFileSync(path.join(out, 'app', 'index.html'), html);
fs.copyFileSync(path.join(root, 'dev', 'boot.js'), path.join(out, 'app', 'js', 'boot.js'));
const info = JSON.parse(read('app/appinfo.json'));
info.version = m[1];                                                       // webOS takes only x.y.z
fs.writeFileSync(path.join(out, 'app', 'appinfo.json'), JSON.stringify(info, null, 2) + '\n');

// The bundle's CSS sits in index.html, one folder above css/.
const files = { css: rest.replace(/url\(\.\.\//g, 'url(') };
for (const n of SCRIPTS) files[n] = (await minify(read('app/js/' + n + '.js'))).code;
const body = JSON.stringify({ version, files });
let h = 0x811c9dc5;                                                        // FNV-1a, as dev/boot.js checks it
for (let i = 0; i < body.length; i++) { h ^= body.charCodeAt(i); h = Math.imul(h, 0x01000193); }
const file = 'afnon-' + version + '.json', updates = path.join(out, 'updates');
fs.mkdirSync(updates, { recursive: true });
fs.writeFileSync(path.join(updates, file), body);
const manifest = JSON.stringify({ version, file, length: body.length,
  hash: ('0000000' + (h >>> 0).toString(16)).slice(-8), service: SERVICE, date: new Date().toISOString().slice(0, 10) }, null, 2) + '\n';
fs.writeFileSync(path.join(updates, channel + '.json'), manifest);
// A finished version goes to the test channel too, unless a later test version is already there.
if (channel === 'stable') {
  const key = v => { const k = /^(\d+)\.(\d+)\.(\d+)(?:-dev\.(\d+))?$/.exec(v); return k ? [+k[1], +k[2], +k[3], k[4] ? +k[4] : Infinity] : [0, 0, 0, 0]; };
  let test = '';
  try { test = JSON.parse(fs.readFileSync(path.join(updates, 'dev.json'), 'utf8')).version; } catch (e) { /* none yet */ }
  const x = key(version), y = key(test), i = x.findIndex((n, j) => n !== y[j]);
  if (i >= 0 && x[i] > y[i]) fs.writeFileSync(path.join(updates, 'dev.json'), manifest);
}
fs.copyFileSync(path.join(root, 'store.json'), path.join(updates, 'store.json'));                   // for the preview
console.log(channel + ' ' + version + ': bundle ' + Math.round(body.length / 1024) + ' KB, out/dev/updates/' + file);

if (process.argv.includes('--package')) {
  for (const f of fs.readdirSync(out)) if (f.endsWith('.ipk')) fs.unlinkSync(path.join(out, f));
  execSync('ares-package app service -o .', { cwd: out, stdio: 'inherit' });
}
})().catch(e => { console.error(e); process.exit(1); });
