#!/bin/sh
# Schnelle Prüfung ohne Browser (unter einer Minute): Formatierung, Code-Prüfung, Typprüfung, Parser- und Rechen-Tests.
# Die Browser-Tests laufen bei GitHub (in Gruppen parallel); alles zusammen: sh tests/run.sh
cd "$(dirname "$0")/.." || exit 1
[ -d tests/node_modules ] || (cd tests && npm install --silent) || exit 1
(cd tests && npm run --silent format:check) || { echo 'Formatierung: erst „cd tests && npm run format“'; exit 1; }
node tests/bau.mjs || exit 1
node tests/lint.test.mjs || exit 1
node tests/parser.test.mjs || exit 1
node tests/rechnen.test.mjs || exit 1
node tests/typen.test.mjs || exit 1
node tests/zyklen.test.mjs || exit 1
node tests/store.test.mjs || exit 1
node tests/neues.test.mjs || exit 1
node tests/schatten.test.cjs || exit 1
echo 'Schnelle Prüfung: alles grün'
