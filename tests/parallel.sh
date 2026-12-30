#!/bin/sh
# Browser-Tests lokal in N Gruppen gleichzeitig (Standard 2): App einmal bauen, dann Gruppen parallel starten.
# Aufteilung wie bei GitHub über tests/gruppe.py und tests/dauer.json. Aufruf: sh tests/parallel.sh [N]
# Jeder Lauf schreibt in einen eigenen Ordner (Zeitstempel + Prozessnummer): Gruppenprotokolle und Diagnose-Logs
# werden von späteren Läufen nicht überschrieben. Bei Fehlschlägen stehen am Ende Fehlerzeile und Diagnose-Datei.
cd "$(dirname "$0")/.." || exit 1
N=${1:-2}
node tests/bau.mjs || exit 1
LAUF=$(date +%Y%m%d-%H%M%S)-$$
LOG=${TMPDIR:-/tmp}/buchzeit-laeufe/$LAUF
mkdir -p "$LOG"
START=$(date +%s)
PIDS=""
i=1
while [ "$i" -le "$N" ]; do
  BZ_NOBAU=1 BZ_DIAG="$LOG/diag" python3 -m pytest -q -p no:cacheprovider $(python3 tests/gruppe.py "$N" "$i") > "$LOG/gruppe$i.log" 2>&1 &
  PIDS="$PIDS $!"
  i=$((i + 1))
done
RC=0
for p in $PIDS; do wait "$p" || RC=1; done
i=1
while [ "$i" -le "$N" ]; do
  echo "Gruppe $i: $(tail -n 1 "$LOG/gruppe$i.log")"
  i=$((i + 1))
done
echo "Gesamtzeit: $(( $(date +%s) - START )) s – Lauf $LAUF, Protokolle in $LOG"
if [ "$RC" != 0 ]; then
  echo "Fehlschläge:"
  grep -h "^FAILED\|^ERROR" "$LOG"/gruppe*.log | sed 's/^/  /'
  echo "Fehlerzeilen und Diagnose (auch in $LOG/diag/fehler.txt):"
  sed 's/^/  /' "$LOG"/diag/fehler.txt 2>/dev/null
fi
exit $RC
