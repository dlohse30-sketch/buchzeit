// Typ-Absicherung (Etappe 11): node tests/typen.test.mjs
// 1. Die Kern-Module haben kein stilles any (strenge Prüfung „noImplicitAny“).
// 2. In allen anderen Modulen darf die Zahl der stillen any nicht wachsen (Sperrklinke).
//    Wird eine Datei genauer typisiert, sinkt die Zahl: dann GRENZE unten herabsetzen, damit es so bleibt.
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.join(here, '..');
const ts = createRequire(path.join(here, 'package.json'))('typescript');
const KERN = [
  'ansicht.ts',
  'bibliothek.ts',
  'fenster.ts',
  'grundlagen.ts',
  'karte.ts',
  'modell.ts',
  'planer.ts',
  'plattform.ts',
  'speichern.ts',
  'statistik.ts',
  'typen.ts',
  'zustand.ts'
];
const GRENZE = 832;
const cfg = ts.getParsedCommandLineOfConfigFile(
  path.join(root, 'tsconfig.json'),
  {},
  {...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {}}
);
const p = ts.createProgram({rootNames: cfg.fileNames, options: {...cfg.options, noEmit: true, noImplicitAny: true}});
const d = ts.getPreEmitDiagnostics(p).filter(x => x.file && x.code >= 7000 && x.code < 8000);
let fail = 0;
for (const x of d) {
  const f = path.basename(x.file.fileName);
  if (!KERN.includes(f)) continue;
  const {line} = x.file.getLineAndCharacterOfPosition(x.start);
  console.log(`FAIL  ${f}:${line + 1}  ${ts.flattenDiagnosticMessageText(x.messageText, ' ')}`);
  fail++;
}
const rest = d.length - fail;
if (rest > GRENZE) {
  console.log(`FAIL  ${rest} stille any außerhalb des Kerns (höchstens ${GRENZE}) – neue Stellen bitte typisieren`);
  fail++;
}
if (fail) process.exit(1);
console.log(`ok    Kern (${KERN.length} Module) ohne stilles any; übrige Module: ${rest} von höchstens ${GRENZE}`);
