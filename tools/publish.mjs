// Prepares the public copy in ../_github/heartbeat-the-game: branch main = source without the 4K files, branch gh-pages = the
// built game. Commits both, pushes nothing. Usage: node tools/publish.mjs "<message>"
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('..', import.meta.url)), out = path.resolve(src, '../_github/heartbeat-the-game'), msg = process.argv[2] ?? 'Update', KEEP = ['.git', 'node_modules', 'dist'], sh = (c, a, env) => execFileSync(c, a, { cwd: out, env: { ...process.env, ...env }, encoding: 'utf8', shell: c === 'npx', maxBuffer: 1e8 }).trim();
fs.mkdirSync(out, { recursive: true }); if (!fs.existsSync(path.join(out, '.git'))) { sh('git', ['init', '-b', 'main']); sh('git', ['remote', 'add', 'origin', 'https://github.com/xMrLeen/heartbeat-the-game.git']); }
for (const f of fs.readdirSync(out)) if (!KEEP.includes(f)) fs.rmSync(path.join(out, f), { recursive: true });
const skip = p => { const r = path.relative(src, p).replaceAll('\\', '/'); return /^(node_modules|dist|test\/shots|\.git)(\/|$)/.test(r) || /_4k\.\w+$/.test(r) || /\.log$/.test(r); };
fs.cpSync(src, out, { recursive: true, filter: p => !skip(p) });
// nothing private may slip in
const bad = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (KEEP.includes(e.name) || e.name === 'licenses.txt') continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(m?js|json|md|html|css|py|bat|txt|yml)$/.test(e.name) && /[A-Z]:[\\/]+Users[\\/]|@(proton|gmail|outlook)/i.test(fs.readFileSync(p, 'utf8'))) bad.push(p); } })(out); if (bad.length) throw new Error('private data in ' + bad.join(', '));
if (!fs.existsSync(path.join(out, 'node_modules'))) fs.symlinkSync(path.join(src, 'node_modules'), path.join(out, 'node_modules'), 'junction'); console.log(sh('npx', ['vite', 'build']).split('\n').at(-1));
const commit = m => { if (sh('git', ['status', '--porcelain'])) sh('git', ['commit', '-q', '-m', m]); }; sh('git', ['add', '-A']); commit(msg);
const idx = { GIT_INDEX_FILE: path.join(out, '.git/pages-index'), GIT_WORK_TREE: path.join(out, 'dist'), GIT_DIR: path.join(out, '.git') }; fs.rmSync(idx.GIT_INDEX_FILE, { force: true }); sh('git', ['add', '-A', '-f', '.'], idx); const tree = sh('git', ['write-tree'], idx); let parent = []; try { parent = ['-p', sh('git', ['rev-parse', '--verify', '-q', 'gh-pages'])]; } catch { /* first time */ } sh('git', ['update-ref', 'refs/heads/gh-pages', sh('git', ['commit-tree', tree, ...parent, '-m', msg])]);
console.log(sh('git', ['log', '--oneline', '-2', '--all'])); console.log('Push with: git -C', out, 'push origin main gh-pages');
