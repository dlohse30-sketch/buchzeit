// Typ-Absicherung (Etappe 11): node tests/typen.test.mjs
// 1. tsconfig.json verbietet stilles any (noImplicitAny) – der Compiler bricht bei jeder neuen Stelle ab.
// 2. Sichtbare any (bewusst gesetzt, z. B. für Rohdaten oder Ereignisse) dürfen nicht mehr werden (Sperrklinke).
//    Wird genauer typisiert, sinkt die Zahl: dann GRENZE unten herabsetzen, damit es so bleibt.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.join(here, '..');
const ts = createRequire(path.join(here, 'package.json'))('typescript');
const GRENZE = 451;
let fail = 0;
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8'));
if (cfg.compilerOptions.noImplicitAny !== true) {
  console.log('FAIL  tsconfig.json: noImplicitAny muss true sein');
  fail++;
}
let n = 0;
const je = {};
for (const f of fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.ts'))) {
  const sf = ts.createSourceFile(f, fs.readFileSync(path.join(root, 'src', f), 'utf8'), ts.ScriptTarget.ES2022, true);
  (function go(x) {
    if (x.kind === ts.SyntaxKind.AnyKeyword) {
      n++;
      je[f] = (je[f] || 0) + 1;
    }
    ts.forEachChild(x, go);
  })(sf);
}
if (n > GRENZE) {
  console.log(`FAIL  ${n} sichtbare any (höchstens ${GRENZE}) – neue Stellen bitte genau typisieren`);
  fail++;
}
if (fail) process.exit(1);
console.log(`ok    kein stilles any; sichtbare any: ${n} von höchstens ${GRENZE}`);
