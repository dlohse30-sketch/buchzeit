// Import-Kreise (Etappe 54): Zahl der Module in Kreisen darf nicht wieder wachsen. Aufrufe „nach oben“ gehören in
// src/anschluss.ts. Sinkt der Wert, hier nachziehen. Typ-Importe zählen nicht.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const GRENZE = {module: 22, groesster: 7};
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const G = new Map();
for (const f of fs.readdirSync(src).filter(x => x.endsWith('.ts')))
  G.set(
    f.slice(0, -3),
    [...fs.readFileSync(path.join(src, f), 'utf8').matchAll(/^import (?!type)[^;]*?from '\.\/([^'/]+)\.js';/gm)].map(
      m => m[1]
    )
  );
/* Tarjan: stark zusammenhängende Teile */
const nr = new Map(),
  tief = new Map(),
  stapel = [],
  kreise = [];
let n = 0;
const besuch = x => {
  nr.set(x, n);
  tief.set(x, n++);
  stapel.push(x);
  for (const y of G.get(x) || []) {
    if (!G.has(y)) continue;
    if (!nr.has(y)) {
      besuch(y);
      tief.set(x, Math.min(tief.get(x), tief.get(y)));
    } else if (stapel.includes(y)) tief.set(x, Math.min(tief.get(x), nr.get(y)));
  }
  if (tief.get(x) === nr.get(x)) {
    const k = stapel.splice(stapel.indexOf(x));
    if (k.length > 1) kreise.push(k);
  }
};
for (const x of G.keys()) if (!nr.has(x)) besuch(x);
const module = kreise.reduce((s, k) => s + k.length, 0),
  groesster = Math.max(0, ...kreise.map(k => k.length));
if (module > GRENZE.module || groesster > GRENZE.groesster) {
  console.log(
    `FAIL  ${module} von ${G.size} Modulen in Import-Kreisen (höchstens ${GRENZE.module}), größter Kreis ${groesster}`
  );
  for (const k of kreise) console.log('      ' + k.sort().join(' · '));
  process.exit(1);
}
console.log(`ok    ${module} von ${G.size} Modulen in Import-Kreisen, größter Kreis ${groesster}`);
