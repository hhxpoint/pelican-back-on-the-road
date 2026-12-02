// Build all three releases, zip them, and write checksums.
//   npm run release
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const release = path.join(root, 'release');
const artifacts = path.join(release, 'artifacts');
fs.mkdirSync(artifacts, { recursive: true });

const run = (script) => execFileSync(process.execPath, [path.join(root, 'tools', script)], { cwd: root, stdio: 'inherit' });

console.log('--- web'); run('build-web.mjs');
console.log('--- wechat'); run('build-wechat.mjs');
console.log('--- desktop'); run('build-desktop.mjs');

function zip(src, outName, contentsOnly = false) {
  const out = path.join(artifacts, outName);
  fs.rmSync(out, { force: true });
  const srcAbs = path.resolve(src);
  if (!fs.existsSync(srcAbs)) throw new Error('missing ' + srcAbs);
  // bsdtar ships with Windows 10+ and writes zip with -a; much faster than
  // Compress-Archive for the 260MB Electron runtime.
  try {
    if (contentsOnly) execFileSync('tar.exe', ['-a', '-c', '-f', out, '-C', srcAbs, '.'], { stdio: 'inherit' });
    else execFileSync('tar.exe', ['-a', '-c', '-f', out, '-C', path.dirname(srcAbs), path.basename(srcAbs)], { stdio: 'inherit' });
  } catch {
    const cmd = contentsOnly
      ? `Compress-Archive -Path '${srcAbs}\\*' -DestinationPath '${out}' -Force`
      : `Compress-Archive -Path '${srcAbs}' -DestinationPath '${out}' -Force`;
    execFileSync('powershell.exe', ['-NoProfile', '-Command', cmd], { stdio: 'inherit' });
  }
  return out;
}

const web = zip(path.join(root, 'dist'), `pelican-road-web-${version}.zip`, true);
const wechat = zip(path.join(release, 'wechat'), `pelican-road-wechat-${version}.zip`, true);
const desktop = zip(path.join(release, 'pelican-road-win32-x64'), `pelican-road-win32-x64-${version}.zip`, false);

const manifest = [web, wechat, desktop].map((f) => {
  const h = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  return `${h}  ${path.basename(f)}`;
});
fs.writeFileSync(path.join(artifacts, 'SHA256SUMS.txt'), manifest.join('\n') + '\n');
const lines = [
  `鹈鹕再上路 · The Pelican, Back on the Road — v${version}`,
  '',
  'web.zip: unzip anywhere and open index.html, or serve it as a static site.',
  'wechat.zip: import this folder in WeChat DevTools as a MINI-GAME (not mini-program).',
  'desktop.zip: unzip; on older Windows or a remote desktop, run Play-Pelican.cmd.',
  '',
  'SHA256SUMS.txt lists all artifact hashes.',
].join('\n');
fs.writeFileSync(path.join(artifacts, 'README.txt'), lines);
console.log('\nrelease artifacts:');
for (const f of [web, wechat, desktop]) console.log(`  ${path.relative(root, f)}  ${(fs.statSync(f).size / 1024 / 1024).toFixed(1)} MB`);
console.log(`  ${path.relative(root, path.join(artifacts, 'SHA256SUMS.txt'))}`);
