// Schutz: Browser-Tests dürfen keine festen Texte aus älteren „Was ist neu“-Einträgen erwarten.
// Das Fenster zeigt nur die letzten 10 Versionen – ein alter Text fällt mit jeder neuen Version heraus
// (so geschehen bei .21, .23 und .24). Tests nehmen ihre Erwartung aus bz.NEWS (z. B. den neuesten Eintrag).
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'src/neues.ts'), 'utf8');
/* alle Punkt-Texte der Einträge (t: '…' bzw. t: `…`) */
const texte = [...src.matchAll(/\bt:\s*(['`])((?:\\.|(?!\1).)*)\1/g)].map(m => m[2]);
/* daraus Bruchstücke ab 15 Zeichen, wie ein Test sie erwarten könnte */
const stuecke = new Set();
for (const t of texte)
  for (const s of t.split(/[.:;!?–(),„“"]+/).map(x => x.trim())) if (s.length >= 15) stuecke.add(s);
/* Texte, die auch sonst in der App stehen (Knöpfe, Überschriften), sind keine „Was ist neu“-Texte */
const app = [
  readFileSync(join(root, 'index.html'), 'utf8'),
  ...readdirSync(join(root, 'src'))
    .filter(f => f.endsWith('.ts') && f !== 'neues.ts')
    .map(f => readFileSync(join(root, 'src', f), 'utf8')),
  /* Sprachdateien: dort stehen jetzt die Oberflächen-Texte */
  ...readdirSync(join(root, 'src/lang'))
    .filter(f => f.endsWith('.ts'))
    .map(f => readFileSync(join(root, 'src/lang', f), 'utf8')),
  /* neues.ts ohne die Eintragstexte (dort stehen auch Überschriften wie „Technische Änderungen“) */
  src.replace(/\b(t|en|ru):\s*(['`])((?:\\.|(?!\2).)*)\2/g, '')
].join('\n');
const nurNeues = s => !app.includes(s);
const dir = join(root, 'tests/e2e');
const fehler = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.py'))) {
  const py = readFileSync(join(dir, f), 'utf8').replace(/"""[\s\S]*?"""/g, ''); /* Docstrings zählen nicht */
  for (const m of py.matchAll(/(['"])((?:\\.|(?!\1).){15,})\1/g)) {
    const s = m[2];
    for (const x of stuecke)
      if ((s.includes(x) && nurNeues(x)) || (x.includes(s) && nurNeues(s))) {
        fehler.push(`${f}: „${s.slice(0, 60)}“ steht in „Was ist neu“`);
        break;
      }
  }
}
if (fehler.length) {
  console.log('FAIL  Tests erwarten feste Texte aus „Was ist neu“ (die Liste zeigt nur 10 Versionen):');
  for (const x of fehler) console.log('      ' + x);
  console.log('      → Erwartung aus bz.NEWS holen, z. B. bz.NEWS.find(bz.newsUser).p[0].t');
  process.exit(1);
}
console.log(`ok    keine festen „Was ist neu“-Texte in den Browser-Tests (${stuecke.size} Bruchstücke geprüft)`);
