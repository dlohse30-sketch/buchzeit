/* Etappe 20: Übersetzungsfunktion t() darf nicht von einer lokalen Variable „t“ verdeckt werden.
   (Typprüfung findet das nicht, wenn die lokale Variable den Typ any hat – dann käme „t is not a function“ erst im Browser.) */
const path = require('node:path');
const root = path.join(__dirname, '..');
const ts = require(path.join(__dirname, 'node_modules/typescript'));
const cfg = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.json'), {}, {...ts.sys, onUnRecoverableConfigFileDiagnostic() {}});
const prog = ts.createProgram(cfg.fileNames, cfg.options),
  ch = prog.getTypeChecker(),
  fehler = [];
for (const sf of prog.getSourceFiles()) {
  if (!sf.fileName.includes('/src/') || sf.fileName.includes('node_modules')) continue;
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
      const s = ch.getSymbolAtLocation(node.expression),
        d = s && s.declarations && s.declarations[0];
      if (!d || !(ts.isImportSpecifier(d) || (ts.isFunctionDeclaration(d) && sf.fileName.endsWith('sprache.ts'))))
        fehler.push(sf.fileName.split('/src/')[1] + ':' + (sf.getLineAndCharacterOfPosition(node.getStart()).line + 1));
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
if (fehler.length) {
  console.log('FAIL  t() wird von einer lokalen Variable „t“ verdeckt: ' + fehler.join(', '));
  process.exit(1);
}
console.log('ok    t() nirgends verdeckt');
