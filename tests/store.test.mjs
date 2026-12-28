// Store-Vorbereitung prüfen (Etappe 12): node tests/store.test.mjs
// Manifest vollständig, Symbole und Bildschirmfotos vorhanden und in der angegebenen Größe, Kurzbefehle gültig,
// Store-Versionsnummer passt zur Version.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0,
  fail = 0;
const ok = (c, t) => {
  n++;
  if (!c) {
    fail++;
    console.log('FAIL  ' + t);
  }
};
/* Bildgröße aus PNG- bzw. JPEG-Kopf */
function size(f) {
  const b = fs.readFileSync(path.join(root, f));
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  for (let i = 2; i < b.length;) {
    const m = b[i + 1],
      l = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + l;
  }
  return [0, 0];
}
const M = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
for (const k of ['id', 'name', 'short_name', 'description', 'start_url', 'scope', 'display', 'icons', 'theme_color'])
  ok(M[k], 'Manifest: ' + k + ' fehlt');
ok(M.short_name.length <= 12, 'Manifest: short_name höchstens 12 Zeichen');
ok(M.categories && M.categories.includes('books'), 'Manifest: Kategorie books');
for (const i of M.icons) {
  ok(fs.existsSync(path.join(root, i.src)), 'Symbol fehlt: ' + i.src);
  if (fs.existsSync(path.join(root, i.src))) ok(size(i.src).join('x') === i.sizes, `Symbol ${i.src}: Größe ${i.sizes}`);
}
ok(
  M.icons.some(i => i.sizes === '512x512' && !i.purpose),
  'Symbol 512 px (normal) fehlt'
);
ok(
  M.icons.some(i => i.purpose === 'maskable'),
  'maskierbares Symbol fehlt'
);
for (const s of M.screenshots || []) {
  ok(fs.existsSync(path.join(root, s.src)), 'Bildschirmfoto fehlt: ' + s.src);
  if (fs.existsSync(path.join(root, s.src)))
    ok(size(s.src).join('x') === s.sizes, `Bildschirmfoto ${s.src}: ${s.sizes}`);
}
ok((M.screenshots || []).length >= 2, 'mindestens 2 Bildschirmfotos');
const REITER = ['plan', 'wish', 'stats', 'series', 'ach', 'set'];
for (const s of M.shortcuts || []) {
  const t = new URL(s.url, 'https://x/').searchParams.get('tab');
  ok(REITER.includes(t), 'Kurzbefehl mit unbekanntem Reiter: ' + s.url);
}
const ctx = {self: {}};
vm.runInNewContext(fs.readFileSync(path.join(root, 'version.js'), 'utf8'), ctx);
const V = ctx.self.HP_VERSION,
  C = ctx.self.HP_CODE;
ok(/^\d{4}\.\d\d\.\d\d\.\d{1,2}$/.test(V), 'Version im Format JJJJ.MM.TT.n: ' + V);
const [y, mo, d, i] = V.split('.');
ok(C === +(y + mo + d + i.padStart(2, '0')), `Store-Nummer ${C} passt zu ${V}`);
ok(
  Number.isInteger(C) && C > 0 && C <= 2100000000,
  'Store-Nummer im erlaubten Bereich (Play: höchstens 2 100 000 000)'
);
if (fail) process.exit(1);
console.log(`ok    Store-Vorbereitung: ${n} Prüfungen`);
