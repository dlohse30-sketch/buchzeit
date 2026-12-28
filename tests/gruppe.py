"""Browser-Tests auf N Gruppen verteilen (für parallele Läufe bei GitHub): python tests/gruppe.py N i
Gibt die Testdateien der Gruppe i (1..N) aus. Verteilt nach gemessener Dauer (tests/dauer.json, Sekunden je Datei),
damit die Gruppen etwa gleich lang laufen. Neue Dateien ohne Messung zählen 5 Sekunden.
Neu messen: pytest --durations=0 tests/e2e und die Sekunden je Datei in dauer.json eintragen."""
import json
import pathlib
import sys

n, i = int(sys.argv[1]), int(sys.argv[2])
e2e = pathlib.Path(__file__).parent / 'e2e'
dateien = sorted(e2e.glob('test_*.py'))
dauer = json.loads((pathlib.Path(__file__).parent / 'dauer.json').read_text(encoding='utf-8'))
gewicht = {d: dauer.get(d.name, 5) for d in dateien}
gruppen = [[] for _ in range(n)]
last = [0] * n
for d in sorted(dateien, key=lambda d: (-gewicht[d], d.name)):
    j = last.index(min(last))
    gruppen[j].append(d)
    last[j] += gewicht[d]
print(' '.join(f'tests/e2e/{d.name}' for d in sorted(gruppen[i - 1])))
