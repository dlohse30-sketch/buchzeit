#!/bin/sh
# Alle Tests: Code-Prüfung, Screenshot-Auswertung (node) und Abläufe im Browser (pytest + Playwright)
cd "$(dirname "$0")/.." || exit 1
[ -d tests/node_modules ] || (cd tests && npm install --silent) || exit 1
node tests/bau.mjs || exit 1
node tests/lint.test.mjs || exit 1
node tests/parser.test.mjs || exit 1
node tests/rechnen.test.mjs || exit 1
node tests/typen.test.mjs || exit 1
node tests/zyklen.test.mjs || exit 1
node tests/store.test.mjs || exit 1
python3 -m pytest -q tests/e2e "$@"
