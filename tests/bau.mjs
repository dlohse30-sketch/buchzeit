// BuchZeit bauen: node tests/bau.mjs  →  dist/ (das, was veröffentlicht wird)
// 1. alle statischen Dateien unverändert nach dist/ kopieren (index.html, sw.js, version.js, vendor/ocr/, Bilder …)
// 2. tsc übersetzt src/*.ts 1:1 nach dist/js/*.js – kein Bundler, gleiche Dateinamen und Pfade wie bisher.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.join(here, '..'),
  dist = path.join(root, 'dist');
/* nicht veröffentlichen: Quellen, Werkzeuge, Tests */
const OHNE = new Set([
  '.git',
  '.github',
  '.gitignore',
  '.prettierrc.json',
  '.pytest_cache',
  'README.md',
  'dist',
  'docs',
  'src',
  'tests',
  'tsconfig.json',
  'types',
  '__pycache__'
]);
fs.rmSync(dist, {recursive: true, force: true});
fs.mkdirSync(dist);
for (const e of fs.readdirSync(root))
  if (!OHNE.has(e)) fs.cpSync(path.join(root, e), path.join(dist, e), {recursive: true, preserveTimestamps: true});
const tsc = path.join(here, 'node_modules', 'typescript', 'bin', 'tsc');
try {
  execFileSync(process.execPath, [tsc, '-p', path.join(root, 'tsconfig.json')], {stdio: 'inherit'});
} catch (e) {
  console.error('Übersetzen fehlgeschlagen');
  process.exit(1);
}
/* Module für node (Unit-Tests) als ES-Module kennzeichnen */
fs.copyFileSync(path.join(root, 'src', 'package.json'), path.join(dist, 'js', 'package.json'));
for (const f of ['index.html', 'sw.js', 'version.js', 'js/main.js'])
  if (!fs.existsSync(path.join(dist, f))) {
    console.error('fehlt in dist: ' + f);
    process.exit(1);
  }
console.log('gebaut: dist/');
