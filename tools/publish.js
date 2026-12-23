/*
 * Puts a version where TVs with the GitHub version look for it: builds the bundle and pushes it to the `updates` branch.
 *   node tools/publish.js 1.0.2 [--dry]          the stable channel, and the test one unless it has something newer
 *   node tools/publish.js 1.0.3-dev.1 [--dry]    the test channel only
 *
 * --dry commits the bundle here and pushes nothing. The code published is the one in this folder, so it must be committed.
 * TVs look for a version every six hours (stable) or every hour (test).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const version = process.argv[2] || '', dry = process.argv.includes('--dry');
if (!/^\d+\.\d+\.\d+(-dev\.\d+)?$/.test(version)) { console.error('usage: node tools/publish.js <1.0.2 | 1.0.3-dev.1> [--dry]'); process.exit(1); }
const root = path.join(__dirname, '..'), dir = path.join(root, 'out', 'dev', 'updates');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
const has = ref => { try { git(root, 'rev-parse', '--verify', '--quiet', ref); return true; } catch (e) { return false; } };

if (git(root, 'status', '--porcelain')) { console.error('Commit first: a published version must be one that git has.'); process.exit(1); }
const from = git(root, 'rev-parse', '--short', 'HEAD');

// out/dev/updates becomes a checkout of the branch.
git(root, 'fetch', '-q', 'origin');
fs.rmSync(dir, { recursive: true, force: true });
git(root, 'worktree', 'prune');
if (has('origin/updates')) git(root, 'worktree', 'add', '-q', '-B', 'updates', dir, 'origin/updates');
else {
  if (has('refs/heads/updates')) git(root, 'branch', '-q', '-D', 'updates');
  git(root, 'worktree', 'add', '-q', '--detach', dir);
  git(dir, 'checkout', '-q', '--orphan', 'updates');
  git(dir, 'rm', '-rfq', '.');
}
if (fs.existsSync(path.join(dir, 'afnon-' + version + '.json'))) { console.error(version + ' is published already: use the next number.'); process.exit(1); }

execFileSync(process.execPath, [path.join(__dirname, 'build-dev.js'), version], { stdio: 'inherit' });
fs.rmSync(path.join(dir, 'store.json'), { force: true });      // only for the preview: TVs read main's
git(dir, 'add', '-A');
git(dir, 'commit', '-q', '-m', '\u2067الإصدار ' + version + '\u200f · Version ' + version + '\u200e\u2069\n\nBuilt from ' + from + '.');
if (dry) console.log('Not pushed (--dry). To push: git push origin updates');
else { git(root, 'push', '-q', 'origin', 'updates'); console.log('Published ' + version + ' from ' + from + '.'); }
