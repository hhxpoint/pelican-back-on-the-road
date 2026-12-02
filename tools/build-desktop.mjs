// Build the Windows desktop client: a portable Electron folder.
// The runtime is read from .electron/ or the local Electron cache; no network.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const runtime = path.join(root, '.electron');
const dist = path.join(root, 'dist');
const out = path.join(root, 'release', 'pelican-road-win32-x64');
const exeName = process.platform === 'win32' ? 'PelicanRoad.exe' : 'PelicanRoad';

function findRuntime() {
  const candidate = path.join(runtime, process.platform === 'win32' ? 'electron.exe' : 'electron');
  if (fs.existsSync(candidate)) return candidate;
  if (process.platform !== 'win32') throw new Error('desktop: .electron runtime missing (see docs/BUILD.md)');
  const cache = path.join(os.homedir(), 'AppData', 'Local', 'electron', 'Cache');
  const zips = [];
  if (fs.existsSync(cache)) {
    for (const ent of fs.readdirSync(cache, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        for (const f of fs.readdirSync(path.join(cache, ent.name))) if (f.endsWith('.zip')) zips.push(path.join(cache, ent.name, f));
      } else if (ent.name.endsWith('.zip')) zips.push(path.join(cache, ent.name));
    }
  }
  const wanted = process.env.ELECTRON_VERSION || '33.4.11';
  const preferred = zips.find((z) => z.includes(`electron-v${wanted}-`));
  const zip = preferred || zips.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  if (!zip) throw new Error('desktop: no Electron runtime found. Put an unpacked runtime in .electron/ (docs/BUILD.md).');
  console.log(`desktop: using cached runtime ${path.basename(zip)}`);
  fs.rmSync(runtime, { recursive: true, force: true });
  fs.mkdirSync(runtime, { recursive: true });
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${runtime.replace(/'/g, "''")}' -Force`], { stdio: 'inherit' });
  const nested = fs.readdirSync(runtime).map((n) => path.join(runtime, n)).find((p) => fs.existsSync(path.join(p, 'electron.exe')));
  if (nested) {
    for (const n of fs.readdirSync(nested)) fs.renameSync(path.join(nested, n), path.join(runtime, n));
    fs.rmdirSync(nested);
  }
  if (!fs.existsSync(candidate)) throw new Error('desktop: could not unpack Electron');
  return candidate;
}

findRuntime();
execFileSync(process.execPath, [path.join(root, 'tools/build-web.mjs')], { stdio: 'inherit', cwd: root });
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(runtime, out, { recursive: true });
const appDir = path.join(out, 'resources', 'app');
fs.mkdirSync(appDir, { recursive: true });
fs.copyFileSync(path.join(root, 'desktop', 'main.cjs'), path.join(appDir, 'main.cjs'));
fs.copyFileSync(path.join(root, 'desktop', 'launch.cmd'), path.join(out, 'Play-Pelican.cmd'));
fs.copyFileSync(path.join(root, 'desktop', 'README.txt'), path.join(out, 'README.txt'));
fs.cpSync(dist, path.join(appDir, 'dist'), { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify({ name: 'pelican-road', productName: '鹈鹕再上路', version: pkg.version, main: 'main.cjs', description: '鹈鹕再上路 · The Pelican, Back on the Road', author: 'hhxpoint', license: 'MIT' }, null, 2),
);
for (const n of fs.readdirSync(out)) {
  if (n === 'electron.exe') fs.renameSync(path.join(out, n), path.join(out, 'PelicanRoadCore.exe'));
}
// A tiny native launcher gives the player one obvious PelicanRoad.exe to
// double-click while still passing --no-sandbox to the Chromium runtime.
const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
if (fs.existsSync(csc)) {
  execFileSync(csc, [
    '/nologo',
    '/target:winexe',
    '/optimize+',
    '/r:System.Windows.Forms.dll',
    `/out:${path.join(out, exeName)}`,
    path.join(root, 'desktop', 'launcher.cs'),
  ], { stdio: 'inherit' });
} else {
  // Fallback for a machine without the framework compiler: keep a launchable
  // core and the .cmd beside it.
  fs.copyFileSync(path.join(out, 'PelicanRoadCore.exe'), path.join(out, exeName));
  console.log('desktop: csc not found; exe is the core runtime (use Play-Pelican.cmd for --no-sandbox)');
}
let total = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f);
    else total += fs.statSync(f).size;
  }
};
walk(out);
console.log(`desktop: ${path.relative(root, out)} (${(total / 1024 / 1024).toFixed(0)} MB) — ${exeName} is portable`);
