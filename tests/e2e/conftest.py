"""Gemeinsame Hilfen für die Browser-Tests (pytest + Playwright).
Startet einen lokalen Webserver für das Projekt, ersetzt Google (Anmeldung, Drive) durch eine Attrappe
und stellt `app()` bereit: eine frische App-Seite mit leerem Speicher. Im Browser ist alles Nötige unter `bz` erreichbar."""
import json, os, re, socket, subprocess, sys, time, urllib.parse
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIX = ROOT / 'tests' / 'fixtures'
DIST = ROOT / 'dist'   # gebaute App (node tests/bau.mjs); die Tests prüfen genau das, was veröffentlicht wird
# Feste Uhr für alle Tests (Monatsmitte), damit Monatsrückblick und Monatsaufgaben nicht je nach Kalendertag
# dazwischenkommen. Gegenprobe an anderen Tagen: BZ_UHR=2026-12-31T12:00:00+03:00 python3 -m pytest tests/e2e
UHR = os.environ.get('BZ_UHR', '2026-11-15T12:00:00+03:00')
HEUTE = UHR[:10]   # dasselbe Datum für Testdaten, die in Python gebaut werden
# Bereit nach dem Start: der einzige Start-Timer der App (stand.ts: setTimeout(fabAusweichen, 300)) hat den
# ＋-Knopf über die Reiterleiste gesetzt (--fy). Ohne Reiterleiste oder Knopf läuft er nicht – dann sofort bereit.
BEREIT = ("(() => { const f = document.getElementById('menuk'); "
          "return !f || !document.querySelector('nav.tabs') || f.style.getPropertyValue('--fy') !== ''; })()")
# app(ruhig=True): schreibt vor dem Start der App in den Gerätespeicher, was die App selbst dort ablegt –
# gam:false (Monatsaufgaben aus) und recap (Rückblick bis zu diesem Monat gesehen). buchzeit.demo wird beim
# Start der Beispieldaten neu geschrieben, deshalb nach jedem Neuladen nachtragen. Die App bleibt unverändert.
RUHIG = """(() => { try {
  for (const k of ['buchzeit.v1', 'buchzeit.demo']) {
    const roh = localStorage.getItem(k);
    if (roh === null && k === 'buchzeit.demo') continue;
    const d = roh === null ? {books: []} : JSON.parse(roh);
    d.gam = false; d.recap = 999999;
    localStorage.setItem(k, JSON.stringify(d));
  }
} catch (e) {} })();"""

GIS = ("window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>"
       "o.callback({access_token:'T',expires_in:3600}),10)}),revoke:()=>{}}}};")


class DriveMock:
    """Dateien im versteckten App-Ordner, wie Google Drive sie liefern würde (Plan und Cover getrennt)."""
    NAMES = {'F1': 'buchzeit.json', 'F2': 'buchzeit-cover.json', 'F3': 'hoerplan.json', 'F4': 'hoerplan-cover.json'}

    def __init__(self):
        self.files = {}     # id → Inhalt
        self.vers = {}      # id → Version
        self.fail = []      # Fehler für die nächsten Drive-Aufrufe, z. B. [500, 429, (403, 'rateLimitExceeded')]
        self.calls = 0

    # Kompatibilität: .file / .ver meinen die Plan-Datei
    @property
    def file(self):
        return self.files.get('F1')

    @file.setter
    def file(self, v):
        self.files['F1'] = v

    @property
    def ver(self):
        return self.vers.get('F1', 0)

    @ver.setter
    def ver(self, v):
        self.vers['F1'] = v

    def data(self, fid='F1'):
        return json.loads(self.files[fid]) if self.files.get(fid) else None

    def _id(self, name):
        return next(k for k, v in self.NAMES.items() if v == name)

    def handle(self, route, req):
        u, m = req.url, req.method
        if 'gsi/client' in u:
            return route.fulfill(status=200, content_type='application/javascript', body=GIS)
        if 'googleapis.com' in u:
            self.calls += 1
            if self.fail:
                f = self.fail.pop(0)
                st, body = f if isinstance(f, tuple) else (f, '{}')
                return route.fulfill(status=st, content_type='application/json', body=body)
        ok = lambda d: route.fulfill(status=200, content_type='application/json', body=json.dumps(d))
        if 'upload/drive/v3/files' in u:
            body = req.post_data or ''
            if m == 'POST':
                meta = json.loads(body.split('\r\n\r\n')[1].split('\r\n--')[0])
                fid = self._id(meta['name'])
                self.files[fid] = body.split('\r\n\r\n')[2].rsplit('\r\n--', 1)[0]
            else:
                fid = re.search(r'/files/(F\d)', u).group(1)
                self.files[fid] = body
            self.vers[fid] = self.vers.get(fid, 0) + 1
            return ok({'id': fid, 'version': str(self.vers[fid])})
        if 'drive/v3/files' in u and m == 'DELETE':
            fid = re.search(r'/files/(F\d)', u).group(1)
            self.files.pop(fid, None)
            return route.fulfill(status=204, body='')
        if 'drive/v3/files' in u:
            mm = re.search(r'/files/(F\d)', u)
            if mm:
                fid = mm.group(1)
                if self.files.get(fid) is None:
                    return route.fulfill(status=404, body='{}')
                if 'alt=media' in u:
                    return route.fulfill(status=200, content_type='application/json', body=self.files[fid])
                return ok({'id': fid, 'version': str(self.vers.get(fid, 0))})
            q = urllib.parse.unquote(u)
            name = re.search(r"name='([^']+)'", q).group(1)
            fid = self._id(name)
            if self.files.get(fid) is None:
                return ok({'files': []})
            return ok({'files': [{'id': fid, 'version': str(self.vers.get(fid, 0))}]})
        return route.fulfill(status=200, body='')  # alle anderen fremden Adressen (z. B. Schriften): leer


def _free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


@pytest.fixture(scope='session')
def base_url():
    if not os.environ.get('BZ_NOBAU'):   # parallel.sh baut einmal vorab, die Gruppen bauen dann nicht noch einmal
        subprocess.run(['node', str(ROOT / 'tests' / 'bau.mjs')], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    port = _free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=DIST,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try:
            socket.create_connection(('127.0.0.1', port), 0.2).close(); break
        except OSError:
            time.sleep(0.1)
    yield f'http://127.0.0.1:{port}/'
    srv.terminate()


@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def drive():
    return DriveMock()


# Diagnose (30.12.): Bei einem fehlgeschlagenen Test schreibt die Vorrichtung je geöffneter Seite die letzten
# Ereignisse in eine Datei (Konsole, Seitenfehler, Navigationen/Neuladen, Service Worker, fehlgeschlagene und noch
# offene Anfragen). Nur Testinfrastruktur – keine Assertion hängt davon ab. Ordner: BZ_DIAG (Standard /tmp/buchzeit-diag).
DIAG = Path(os.environ.get('BZ_DIAG', '/tmp/buchzeit-diag'))


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    out = yield
    rep = out.get_result()
    setattr(item, 'rep_' + rep.when, rep)
    if rep.failed:   # Fehlerzeile im Test (nicht in Playwright) + Meldung + Diagnose-Datei sichern
        zeilen = []
        try:
            for e in rep.longrepr.reprtraceback.reprentries:
                loc = getattr(e, 'reprfileloc', None)
                if loc and '/tests/e2e/' in ('/' + str(loc.path)) and not str(loc.path).endswith('conftest.py'):
                    zeilen.append(f'{loc.path}:{loc.lineno}')
            crash = rep.longrepr.reprcrash.message.splitlines()[0][:300]
        except Exception:
            crash = str(rep.longrepr).splitlines()[-1][:300] if rep.longrepr else ''
        DIAG.mkdir(parents=True, exist_ok=True)
        diag = DIAG / (re.sub(r'[^\w.-]+', '_', item.nodeid) + '.log')
        with (DIAG / 'fehler.txt').open('a', encoding='utf8') as o:
            o.write(f'{item.nodeid} [{rep.when}] bei {" → ".join(zeilen) or "?"}: {crash}\n    Diagnose: {diag}\n')


def _diag_an(pg, ctx):
    t0 = time.time()
    pg.diag, pg.offen = [], {}
    def log(art, text):
        pg.diag.append(f'{time.time() - t0:7.3f}s {art:9} {text}'[:400])
        del pg.diag[:-400]
    pg.on('console', lambda m: log('konsole', f'{m.type}: {m.text}'))
    pg.on('pageerror', lambda e: log('fehler', str(e)))
    pg.on('framenavigated', lambda f: f == pg.main_frame and log('navigiert', f.url))
    pg.on('load', lambda: log('geladen', pg.url))
    pg.on('domcontentloaded', lambda: log('dom', pg.url))
    pg.on('crash', lambda: log('absturz', ''))
    def anfang(r):
        pg.offen[id(r)] = r.url
    def ende(r, art=None):
        pg.offen.pop(id(r), None)
        if art:
            log(art, f'{r.url} {r.failure or ""}')
    pg.on('request', anfang)
    pg.on('requestfinished', lambda r: ende(r))
    pg.on('requestfailed', lambda r: ende(r, 'anfrage✗'))
    ctx.on('serviceworker', lambda w: log('sw', w.url))


def _diag_schreiben(name, seiten):
    DIAG.mkdir(parents=True, exist_ok=True)
    f = DIAG / (re.sub(r'[^\w.-]+', '_', name) + '.log')
    with f.open('w', encoding='utf8') as o:
        for i, pg in enumerate(seiten):
            o.write(f'=== Seite {i + 1}: {pg.url}\n')
            o.write('\n'.join(getattr(pg, 'diag', [])) + '\n')
            o.write('offene Anfragen: ' + ', '.join(getattr(pg, 'offen', {}).values()) + '\n')
            try:
                o.write('Zustand: ' + str(pg.evaluate(
                    "({ready: document.readyState, bz: !!window.bz, sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), ov2: !!document.querySelector('#ov2')})")) + '\n')
            except Exception as e:
                o.write(f'Zustand nicht lesbar: {e}\n')
    print(f'\n[diag] {f}')


@pytest.fixture
def app(request, browser, base_url, drive):
    """app() öffnet eine neue App-Seite (eigener Speicher je Aufruf, gemeinsames Drive)."""
    opened = []

    def make(width=390, height=844, time=None, ruhig=False):
        ctx = browser.new_context(viewport={'width': width, 'height': height}, timezone_id='Europe/Moscow', locale='de-DE')
        ctx.route(re.compile(r'https://.*'), drive.handle)
        ctx.add_init_script('window.__bzNoBk = true; window.__bzNoFrage = true; window.__bzNoTour = true')   # Hinweis „noch nicht gesichert“ nur in seinem eigenen Test
        if ruhig:   # vor jedem Laden: Monatsaufgaben aus, Monatsrückblick gilt als gesehen (auch in den Beispieldaten)
            ctx.add_init_script(RUHIG)
        pg = ctx.new_page()
        _diag_an(pg, ctx)
        pg.clock.install(time=time or UHR)   # vorgestellte Uhr: eigene Zeit des Tests, sonst die feste Test-Uhr
        pg.errors = []
        pg.on('pageerror', lambda e: pg.errors.append(str(e)))
        pg.goto(base_url)
        pg.wait_for_function('window.bz && window.bz.S')
        pg.wait_for_function(BEREIT)   # statt fester 300 ms: Start-Timer der App ist gelaufen
        pg.evaluate('bz.closeSheet2()')
        pg.ev = lambda js, *a: pg.evaluate(js, *a)
        opened.append(pg)
        return pg

    yield make
    rep = getattr(request.node, 'rep_call', None)
    if (rep is not None and rep.failed) or any(pg.errors for pg in opened):
        _diag_schreiben(request.node.nodeid, opened)
    for pg in opened:
        assert pg.errors == [], pg.errors
        pg.context.close()


def ocr_text(name):
    return (FIX / 'ocr' / name).read_text(encoding='utf8')


def gruppen_auf(pg):
    """Buch-Fenster (Etappe 54): alle Gruppen und Klappen aufklappen"""
    pg.ev("document.querySelectorAll('#shc details').forEach(d => { d.open = true; })")


def add_books(pg, books):
    """Bücher anlegen: Liste von dicts (Felder wie im Datenmodell)."""
    pg.evaluate("bs=>bz.change(()=>{for(const b of bs)bz.S.books.push(bz.mk(b))},'')", books)
    pg.evaluate('bz.closeSheet2()')
