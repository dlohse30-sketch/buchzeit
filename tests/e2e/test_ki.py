"""ki-mvp: optionale KI-Hilfe mit eigenem Gemini-Key (BYOK). Netz nur als Attrappe (page.route), kein echter Key –
TEST_KEY ist ein Platzhalter. Prüft: Aus-Zustand ohne ki.js und ohne Anfragen, Key-Speicherung (Gerät/Sitzung, nie in
Sicherung), Testen, Entwurf aus Bild → Buchformular (nichts gespeichert), Fehlerarten ohne Wiederholen, 320 px DE/EN/RU."""
import json
import struct
import zlib

import pytest

TEST_KEY = 'TEST_nicht_echt_0123456789abcdef'
API = 'https://generativelanguage.googleapis.com/**'
CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'}


def _png(w=300, h=450):
    roh = b''.join(b'\x00' + bytes(((x * 5 + y * 11) ^ (x * y)) & 255 for x in range(w * 3)) for y in range(h))
    def blk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + blk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + blk(b'IDAT', zlib.compress(roh)) + blk(b'IEND', b''))


def _antwort(d):
    return {'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': json.dumps(d)}]}}]}


ENTWURF = {'title': 'Die Lügen des Locke Lamora', 'author': 'Lynch, Scott', 'isbn': '978-3-453-31778-9', 'seiten': 848,
           'reihe': 'Gentleman Bastard', 'band': 1, 'jahr': 2016}


def _api(pg, antwort=None, status=200, art=None):
    """art: None (Antwort), 'abort' (Netz/CORS), 'haengt' (nie beantwortet), 'text' (antwort als roher Text)"""
    log = []
    haengen = []
    def h(r):
        if r.request.method == 'OPTIONS':
            return r.fulfill(status=204, headers=CORS, body='')
        log.append({'url': r.request.url, 'method': r.request.method, 'key': r.request.headers.get('x-goog-api-key'),
                    'body': r.request.post_data})
        if art == 'abort':
            return r.abort('failed')
        if art == 'haengt':
            return haengen.append(r)
        if art == 'text':
            return r.fulfill(status=200, content_type='application/json', headers=CORS,
                             body=json.dumps({'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': antwort}]}}]}))
        return r.fulfill(status=status, content_type='application/json', headers=CORS,
                         body=json.dumps(antwort if antwort is not None else {'name': 'models/gemini-flash-lite-latest'}))
    pg.route(API, h)
    return log


def _anfragen(pg):
    L = []
    pg.on('request', lambda r: L.append(r.url))
    return L


def _einschalten(pg, key=TEST_KEY, sitzung=False):
    pg.ev(f"localStorage.setItem('buchzeit.ki18', '1'); localStorage.setItem('buchzeit.ki', '1'); {'sessionStorage' if sitzung else 'localStorage'}.setItem('buchzeit.kikey', '{key}'); 0")


def _einstellung_offen(pg):
    pg.ev("bz.setMode('all')")   # erweiterte Einstellung: im Einfach-Modus ausgeblendet
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(150)
    pg.ev("(() => { const d = document.getElementById('kid'); d.closest('details.bereich').open = true; d.open = true; })(); 0")
    pg.wait_for_timeout(150)


def test_aus_zustand_ohne_ki_js_und_ohne_anfragen(app):
    pg = app(ruhig=True)
    req = _anfragen(pg)
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(300)
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert not pg.ev("!!document.getElementById('kibild')")                 # kein KI-Knopf
    assert not pg.ev("!!document.getElementById('kiweb')")                  # keine Web-Suche
    _einstellung_offen(pg)
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aus'
    assert pg.ev("document.getElementById('kiw').classList.contains('hide')")
    # Schlüssel vorhanden, Schalter aus → weiterhin ohne KI
    pg.ev(f"localStorage.setItem('buchzeit.kikey', '{TEST_KEY}'); 0")
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert not pg.ev("!!document.getElementById('kibild')") and not pg.ev("!!document.getElementById('kiweb')")
    assert not any(u.endswith('/js/ki.js') for u in req), [u for u in req if 'ki' in u]
    assert not any('generativelanguage' in u for u in req)
    assert pg.ev("localStorage.getItem('buchzeit.ki')") is None
    assert not pg.errors


def test_schluessel_speichern_sitzung_loeschen_nie_in_sicherung(app):
    pg = app(ruhig=True)
    _einstellung_offen(pg)
    pg.check('#ki18'); pg.check('#kian')
    assert not pg.ev("document.getElementById('kiw').classList.contains('hide')")
    assert pg.ev("localStorage.getItem('buchzeit.ki')") == '1'
    pg.fill('#kikey', 'zu kurz'); pg.click('#kisave')
    assert pg.ev("document.getElementById('kistat').textContent") == 'Das sieht nicht wie ein API-Schlüssel aus.'
    assert pg.ev("localStorage.getItem('buchzeit.kikey')") is None
    pg.fill('#kikey', TEST_KEY); pg.click('#kisave')
    assert pg.ev("localStorage.getItem('buchzeit.kikey')") == TEST_KEY
    stat = pg.ev("document.getElementById('kistat').textContent")
    assert stat.endswith('cdef') and TEST_KEY not in stat                        # nur maskiert sichtbar
    assert pg.ev("document.getElementById('kikey').type") == 'password' and pg.ev("document.getElementById('kikey').value") == ''
    # nie in Sicherung, Plan-Speicher oder Export
    assert TEST_KEY not in pg.ev('bz.exportText()')
    assert TEST_KEY not in (pg.ev("localStorage.getItem('buchzeit.v1')") or '')
    assert pg.ev("Object.keys(localStorage).filter(k => (localStorage.getItem(k) || '').includes('%s'))" % TEST_KEY) == ['buchzeit.kikey']
    # nur für diese Sitzung: Ort wechselt, Gerät leer
    pg.check('#kisitz'); pg.click('#kisave')
    assert pg.ev("localStorage.getItem('buchzeit.kikey')") is None and pg.ev("sessionStorage.getItem('buchzeit.kikey')") == TEST_KEY
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aktiv · Sitzung'
    pg.click('#kidel')
    assert pg.ev("sessionStorage.getItem('buchzeit.kikey')") is None and pg.ev("localStorage.getItem('buchzeit.kikey')") is None
    assert pg.ev("document.getElementById('kistat').textContent") == 'Schlüssel gelöscht.'
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aktiv · kein Schlüssel'
    assert not pg.errors


def test_testen_mit_key_im_header(app):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg)
    _einstellung_offen(pg)
    pg.click('#kitest')
    pg.wait_for_function("document.getElementById('kistat').textContent === bz.tr('ki.testOk')")
    assert 'ohne Bild' in pg.ev("document.getElementById('kistat').textContent")     # Testen prüft nicht die Bilderkennung
    assert len(log) == 1 and log[0]['method'] == 'GET' and log[0]['key'] == TEST_KEY
    assert log[0]['url'].endswith('/v1beta/models/gemini-flash-lite-latest') and TEST_KEY not in log[0]['url']
    assert not pg.errors


def _bild(pg, tmp_path):
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    f = tmp_path / 'cover.png'; f.write_bytes(_png())
    pg.set_input_files('#sh2 #kibild', str(f))


def test_entwurf_aus_bild_fuellt_formular_ohne_speichern(app, tmp_path):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, antwort=_antwort(ENTWURF))
    n = pg.ev('bz.S.books.length')
    _bild(pg, tmp_path)
    pg.wait_for_function("!document.querySelector('#ov').classList.contains('hide') && !!document.getElementById('f_t')", timeout=8000)
    f = pg.ev("['f_t', 'f_a', 'f_isbn', 'f_dp', 'f_s'].map(i => (document.getElementById(i) || {}).value)")
    assert f == ['Die Lügen des Locke Lamora', 'Scott Lynch', '9783453317789', '848', 'Gentleman Bastard 1'], f
    assert pg.ev('bz.S.books.length') == n                                          # nichts gespeichert
    t = pg.ev("document.getElementById('toast').textContent")
    assert 'bitte prüfen' in t and '2016' in t
    # Anfrage: Modell, Key im Header (nie in der Adresse), Bild als JPEG, Schema, ein einziger Aufruf
    assert len(log) == 1
    r = log[0]
    assert r['url'].endswith('/models/gemini-flash-lite-latest:generateContent') and TEST_KEY not in r['url'] and r['key'] == TEST_KEY
    b = json.loads(r['body'])
    teile = b['contents'][0]['parts']
    assert teile[1]['inline_data']['mime_type'] == 'image/jpeg' and len(teile[1]['inline_data']['data']) > 100
    assert b['generationConfig']['responseMimeType'] == 'application/json' and 'properties' in b['generationConfig']['responseSchema']
    assert not pg.errors


FEHLER = [('401', dict(status=401, antwort={'error': {}}), 'key'),
          ('400-key', dict(status=400, antwort={'error': {'details': [{'reason': 'API_KEY_INVALID'}]}}), 'key'),
          ('404', dict(status=404, antwort={}), 'modell'),
          ('429', dict(status=429, antwort={}), 'limit'),
          ('503', dict(status=503, antwort={}), 'ueberlastet'),
          ('netz', dict(art='abort'), 'netz'),
          ('kaputt', dict(art='text', antwort='das ist kein JSON'), 'antwort'),
          ('leer', dict(antwort=_antwort({'title': None, 'author': None, 'isbn': None, 'seiten': None, 'reihe': None,
                                          'band': None, 'jahr': None})), 'leer')]


@pytest.mark.parametrize('name,kw,art', FEHLER, ids=[f[0] for f in FEHLER])
def test_fehlerarten_ohne_absturz_und_ohne_wiederholen(app, tmp_path, name, kw, art):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, **kw)
    n = pg.ev('bz.S.books.length')
    _bild(pg, tmp_path)
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.ev("document.getElementById('kifehler').dataset.art") == art
    soll = pg.ev(f"bz.tr('ki.f.{art}')")
    assert soll in pg.ev("document.getElementById('kifehler').textContent")
    pg.wait_for_timeout(500)
    assert len(log) == 1                                                             # kein Wiederholen
    assert pg.ev('bz.S.books.length') == n and pg.ev("document.querySelector('#ov').classList.contains('hide')")
    assert not pg.errors


def test_frist_bei_haengendem_dienst(app, tmp_path):
    pg = app(ruhig=True)
    _einschalten(pg)
    pg.ev('window.__bzKiFrist = 400; 0')
    _api(pg, art='haengt')
    _bild(pg, tmp_path)
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.ev("document.getElementById('kifehler').dataset.art") == 'frist'
    assert not pg.errors


def test_kaputtes_bild_ohne_anfrage(app, tmp_path):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, antwort=_antwort(ENTWURF))
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    f = tmp_path / 'kaputt.png'; f.write_bytes(b'kein bild')
    pg.set_input_files('#sh2 #kibild', str(f))
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.ev("document.getElementById('kifehler').dataset.art") == 'bild' and log == []
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_320px_drei_sprachen(app, tmp_path, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    _einschalten(pg)
    _api(pg, status=429, antwort={})
    _einstellung_offen(pg)
    pg.ev("document.querySelector('#kid .kianl').open = true; 0")
    t = pg.ev("document.getElementById('kid').innerText")
    for k in ('ki.titel', 'ki.schalter', 'ki.anl4', 'ki.sitzung', 'ki.testen', 'ki.loeschen'):
        assert pg.ev(f"bz.tr('{k}')") in t, (lang, k)
    ueber = """(sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + .5
               || e.scrollWidth > e.clientWidth + 1)).map(e => e.id || e.className || e.tagName)"""
    assert pg.evaluate(ueber, '#kid .btn, #kid label, #kid input, #kid p, #kid li') == [], lang
    # Zeilen-Überschriften (summary mit ›-Pfeil) wie in allen Einstellungen: nichts ragt sichtbar heraus, Titel nicht abgeschnitten
    r = pg.ev("""[...document.querySelectorAll('#kid summary')].map(s => [s.getBoundingClientRect().right <= innerWidth + .5,
        [...s.querySelectorAll('.st')].every(e => e.scrollWidth <= e.clientWidth + 1)])""")
    assert all(a and b for a, b in r), (lang, r)
    assert pg.ev("document.documentElement.scrollWidth") == 320
    _bild(pg, tmp_path)
    assert pg.ev(f"bz.tr('ki.knopf')") in pg.ev("document.getElementById('sh2').innerText")
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.evaluate(ueber, '#sh2 .btn, #sh2 .box, #sh2 p') == [], lang
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_4_sichtbar_320px(app, lang):
    from conftest import add_books
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.30.4'))")
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.3')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.4').p[0]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
    assert soll[:30] in t and '30.4' in t, (lang, soll[:30], t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: !!document.querySelector('#sh2 [data-ngo]')}))()""")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': True}, (lang, r)
    assert not pg.errors


# ---------- ki-web-suche: Web-Suche mit Grounding (Google Search) ----------
WEB_JSON = {'titel': {'original': 'Wind and Truth', 'de': 'Wind und Wahrheit'}, 'reihe': {'name': 'The Stormlight Archive', 'band': '5'},
            'status': 'erschienen', 'erscheinungsterminEn': '2024-12-06', 'erscheinungsterminDe': '2025-03',
            'formate': {'print': 'Hardcover', 'ebook': 'gleichzeitig', 'hoerbuch': 'deutsch in zwei Teilen'}, 'hinweis': None}
GM = {'webSearchQueries': ['Wind and Truth'],
      'searchEntryPoint': {'renderedContent': '<style>.c{color:#333}</style><div class="c"><a href="https://www.google.com/search?q=wind">wind and truth</a></div>'},
      'groundingChunks': [{'web': {'uri': 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AAA', 'title': 'heyne.de'}},
                          {'web': {'uri': 'javascript:alert(1)', 'title': 'böse'}}]}


def _web(text, gm=GM):
    return {'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': text}]}, 'groundingMetadata': gm}]}


def _websuche(pg, frage='Sturmlicht Band 5'):
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    pg.fill('#sq', frage)
    pg.click('#sh2 #kiweb')


def test_web_suche_nur_auf_klick_mit_quellen_aus_grounding(app):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, antwort=_web('```json\n' + json.dumps(WEB_JSON) + '\n```\nMehr unter https://fremd.example/x'))
    req = _anfragen(pg)
    n = pg.ev('bz.S.books.length')
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    pg.fill('#sq', 'Sturmlicht Band 5'); pg.press('#sq', 'a'); pg.wait_for_timeout(400)   # Tippen löst nichts aus
    assert log == [] and not any(u.endswith('/js/ki.js') for u in req)
    pg.click('#sh2 #kiweb')
    pg.wait_for_function("!!document.getElementById('kiwebres')", timeout=8000)
    t = pg.ev("document.getElementById('kiwebres').innerText")
    for w in ('Wind and Truth', 'Wind und Wahrheit', 'The Stormlight Archive', 'erschienen', '2024-12-06', '2025-03', 'deutsch in zwei Teilen'):
        assert w in t, (w, t)
    links = pg.ev("[...document.querySelectorAll('#kiwebres .kiq a')].map(a => [a.textContent, a.href, a.target, a.rel])")
    assert links == [['heyne.de', 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AAA', '_blank', 'noopener noreferrer']]
    assert 'fremd.example' not in pg.ev("document.getElementById('kiwebres').innerHTML").split('kiroh')[0]
    f = pg.ev("(() => { const i = document.querySelector('#kiwebres iframe.kisv'); return i && [i.getAttribute('sandbox'), i.srcdoc.includes('wind and truth')] })()")
    assert f == ['allow-popups allow-popups-to-escape-sandbox', True]                 # Suchvorschläge ohne Skripte
    # Anfrage: Grounding-Werkzeug, kein JSON-Modus, Key nur im Header, genau ein Aufruf; nichts gespeichert
    assert len(log) == 1
    b = json.loads(log[0]['body'])
    assert b['tools'] == [{'google_search': {}}] and 'generationConfig' not in b
    assert 'Sturmlicht Band 5' in b['contents'][0]['parts'][0]['text']
    assert log[0]['url'].endswith('/models/gemini-flash-lite-latest:generateContent') and TEST_KEY not in log[0]['url'] and log[0]['key'] == TEST_KEY
    assert pg.ev('bz.S.books.length') == n
    assert not pg.errors


def test_web_suche_rohtext_rueckfall_und_ohne_quellen(app):
    pg = app(ruhig=True)
    _einschalten(pg)
    _api(pg, antwort=_web('Band 5 erschien <b>2024</b>, die deutsche Ausgabe folgt.', gm={}))
    _websuche(pg)
    pg.wait_for_function("!!document.getElementById('kiwebres')", timeout=8000)
    assert pg.ev("document.querySelector('#kiwebres .kiroh').textContent") == 'Band 5 erschien <b>2024</b>, die deutsche Ausgabe folgt.'
    assert not pg.ev("!!document.querySelector('#kiwebres .kiroh b')")                   # Rohtext escaped
    assert pg.ev("bz.tr('kw.keineQuellen')") in pg.ev("document.getElementById('kiwebres').innerText")
    assert not pg.ev("!!document.querySelector('#kiwebres iframe')")
    assert not pg.errors


def test_web_suche_gesperrt_waehrend_der_anfrage(app):
    pg = app(ruhig=True)
    _einschalten(pg)
    pg.ev('window.__bzKiFrist = 1500; 0')
    log = _api(pg, art='haengt')
    _websuche(pg)
    pg.wait_for_function("document.getElementById('kiweb').disabled && !!document.getElementById('kiweblauf')")
    assert pg.ev("document.getElementById('kiweb').getAttribute('aria-busy')") == 'true'
    pg.ev("document.getElementById('kiweb').click(); document.getElementById('kiweb').click(); 0")   # Doppelklick
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.ev("document.getElementById('kifehler').dataset.art") == 'frist'
    assert len(log) == 1                                                                # kein zweiter Aufruf, kein Retry
    assert not pg.ev("document.getElementById('kiweb').disabled")
    assert not pg.errors


def test_web_suche_leeres_feld_ohne_anfrage(app):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, antwort=_web('{}'))
    _websuche(pg, frage='')
    pg.wait_for_function("!!document.getElementById('kiwebleer')")
    assert log == []
    assert not pg.errors


WEBFEHLER = [('429', dict(status=429, antwort={}), 'limit', 'ki.f.limitWeb'),
             ('503', dict(status=503, antwort={}), 'ueberlastet', 'ki.f.ueberlastet'),
             ('403', dict(status=403, antwort={}), 'key', 'ki.f.key'),
             ('404', dict(status=404, antwort={}), 'modell', 'ki.f.modell'),
             ('netz', dict(art='abort'), 'netz', 'ki.f.netz'),
             ('kaputt', dict(antwort={'candidates': 'quatsch'}), 'leer', 'ki.f.leer')]


@pytest.mark.parametrize('name,kw,art,text', WEBFEHLER, ids=[f[0] for f in WEBFEHLER])
def test_web_suche_fehlerarten(app, name, kw, art, text):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, **kw)
    _websuche(pg)
    pg.wait_for_function("!!document.getElementById('kifehler')", timeout=8000)
    assert pg.ev("document.getElementById('kifehler').dataset.art") == art
    assert pg.ev(f"bz.tr('{text}')") in pg.ev("document.getElementById('kifehler').textContent")
    pg.wait_for_timeout(400)
    assert len(log) == 1
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_web_suche_320px_drei_sprachen(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    _einschalten(pg)
    _api(pg, antwort=_web(json.dumps(WEB_JSON)))
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    for k in ('kw.knopf', 'kw.info'):
        assert pg.ev(f"bz.tr('{k}')") in pg.ev("document.getElementById('sh2').innerText"), (lang, k)
    pg.fill('#sq', 'Stormlight 5'); pg.click('#sh2 #kiweb')
    pg.wait_for_function("!!document.getElementById('kiwebres')", timeout=8000)
    t = pg.ev("document.getElementById('kiwebres').innerText")
    for k in ('kw.reihe', 'kw.status', 'kw.terminEn', 'kw.terminDe', 'kw.hoerbuch', 'kw.quellen', 'kw.pruefen', 'kw.st.erschienen'):
        assert pg.ev(f"bz.tr('{k}')") in t, (lang, k)
    ueber = """(sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + .5
               || e.scrollWidth > e.clientWidth + 1)).map(e => e.id || e.className || e.tagName)"""
    assert pg.evaluate(ueber, '#sh2 .btn, #kiwebres, #kiwebres li, #kiwebres p, #kiwebres iframe') == [], lang
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


def test_neues_key_format_aq_wird_angenommen(app):
    """Google-Keys im neueren Format „AQ.…“ (hier ein erfundener Platzhalter) werden wie „AIza…“ angenommen"""
    pg = app(ruhig=True)
    _einstellung_offen(pg)
    pg.check('#ki18'); pg.check('#kian')
    aq = 'AQ.' + 'Ab8TEST_nicht_echt.0123456789-abc_def'
    pg.fill('#kikey', '  ' + aq + '  '); pg.click('#kisave')
    assert pg.ev("localStorage.getItem('buchzeit.kikey')") == aq
    assert pg.ev("document.getElementById('kistat').textContent") != pg.ev("bz.tr('ki.ungueltig')")
    assert not pg.errors



@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_5_sichtbar_320px(app, lang):
    from conftest import add_books
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.30.5'))")
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.4')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.5').p[0]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
    assert soll[:30] in t and '30.5' in t, (lang, soll[:30], t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: !!document.querySelector('#sh2 [data-ngo]')}))()""")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': True}, (lang, r)
    assert not pg.errors



# ---------- ki-einstellungen: eigener Bereich „KI-Hilfe“ und Kamera-Weg ----------
def test_eigener_bereich_nach_daten_vor_abos_mit_status_und_suche(app):
    pg = app(ruhig=True)
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(150)
    ids = pg.ev("[...document.querySelectorAll('#vset > details.setd.bereich')].map(d => d.id)")
    assert ids.index('kid') == ids.index('datd') + 1 and ids.index('srcd') == ids.index('kid') + 1, ids
    assert not pg.ev("!!document.querySelector('#impd #kid')")                         # nicht mehr unter „Bücher holen“
    assert pg.ev("getComputedStyle(document.getElementById('kid')).display") != 'none'  # auch im einfachen Modus sichtbar
    sv = lambda: pg.ev("document.getElementById('sv_ki').textContent")
    assert sv() == 'aus'
    pg.ev("document.getElementById('kid').open = true; 0"); pg.wait_for_timeout(100)
    pg.check('#ki18'); pg.check('#kian')
    assert sv() == 'aktiv · kein Schlüssel'
    pg.fill('#kikey', TEST_KEY); pg.click('#kisave')
    assert sv() == 'aktiv · gespeichert' and pg.ev("document.getElementById('kidauer').checked")
    pg.check('#kisitz'); pg.click('#kisave')
    assert sv() == 'aktiv · Sitzung' and pg.ev("sessionStorage.getItem('buchzeit.kikey')") == TEST_KEY
    # Unterseite: nur Schalter, Feld, Speicherort, drei Knöpfe, ein Hinweis-Satz, Kurz-Anleitung
    assert pg.ev("[...document.querySelectorAll('#kisdb button')].map(b => b.id)") == ['kisave', 'kitest', 'kidel']
    assert pg.ev("[...document.querySelectorAll('#kisdb input')].map(i => i.id)") == ['ki18', 'kian', 'kikey', 'kisitz', 'kidauer']
    assert pg.ev("document.querySelectorAll('#kisdb details.kianl').length") == 1
    # Einstellungs-Suche findet den Bereich (Suchwörter), Treffer klappt ihn auf
    for q in ('Gemini', 'API Key', 'KI'):
        pg.fill('#setq', q); pg.wait_for_timeout(150)
        assert not pg.ev("document.getElementById('kid').classList.contains('qaus')") and pg.ev("document.getElementById('kid').open"), q
    pg.fill('#setq', 'Spotify'); pg.wait_for_timeout(150)
    assert pg.ev("document.getElementById('kid').classList.contains('qaus')")
    assert not pg.errors


def test_kamera_weg_und_bild_weg_gleiche_verarbeitung(app, tmp_path):
    pg = app(ruhig=True)
    _einschalten(pg)
    log = _api(pg, antwort=_antwort(ENTWURF))
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelector('#sh2 #kikamera').getAttribute('capture')") == 'environment'
    assert pg.ev("document.querySelector('#sh2 #kikamera').accept") == 'image/*'
    assert not pg.ev("document.querySelector('#sh2 #kibild').hasAttribute('capture')")   # Galerie/Screenshot bleibt
    f = tmp_path / 'kamera.png'; f.write_bytes(_png())
    pg.set_input_files('#sh2 #kikamera', str(f))
    pg.wait_for_function("!document.querySelector('#ov').classList.contains('hide') && !!document.getElementById('f_t')", timeout=8000)
    assert pg.ev("document.getElementById('f_t').value") == 'Die Lügen des Locke Lamora'
    assert len(log) == 1 and json.loads(log[0]['body'])['contents'][0]['parts'][1]['inline_data']['mime_type'] == 'image/jpeg'
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_bereich_und_kamera_320px_drei_sprachen(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    _einschalten(pg)
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(150)
    pg.ev("document.getElementById('kid').open = true; document.querySelector('#kid .kianl').open = true; 0"); pg.wait_for_timeout(100)
    t = pg.ev("document.getElementById('kid').innerText")
    for k in ('ki.titel', 'ki.anGespeichert', 'ki.hinweis', 'ki.ort', 'ki.sitzung', 'ki.dauer', 'ki.anl'):
        assert pg.ev(f"bz.tr('{k}')") in t, (lang, k)
    ueber = """(sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + .5
               || e.scrollWidth > e.clientWidth + 1)).map(e => e.id || e.className || e.tagName)"""
    assert pg.evaluate(ueber, '#kid .btn, #kid label, #kid input, #kid p, #kid li, #kid legend, #kid .st, #kid .sv') == [], lang
    assert pg.ev("document.getElementById('kid').querySelector('summary').getBoundingClientRect().right") <= 320.5
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    for k in ('ki.knopf', 'ki.kamera', 'ki.galerie'):
        assert pg.ev(f"bz.tr('{k}')") in pg.ev("document.getElementById('sh2').innerText"), (lang, k)
    assert pg.evaluate(ueber, '#sh2 .kiact .btn, #sh2 .kik') == [], lang
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_6_sichtbar_320px(app, lang):
    from conftest import add_books
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.30.6'))")
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.5')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.6').p[0]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
    assert soll[:30] in t and '30.6' in t, (lang, soll[:30], t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: !!document.querySelector('#sh2 [data-ngo]')}))()""")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': True}, (lang, r)
    assert not pg.errors


# ---------- 30.7: „Im Web nachsehen“ unter dem Suchfeld, Hinweis am Knopf, Fokus bei leerem Feld ----------

@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_web_knopf_unter_suchfeld_hinweis_am_knopf_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True)
    _einschalten(pg)
    pg.ev(f"bz.setzeSprache('{lang}')")
    log = _api(pg, antwort=_web('{}'))
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(150)
    lage = pg.ev("""(() => { const r = id => document.getElementById(id).getBoundingClientRect();
        const f = document.getElementById('sq'), k = document.getElementById('kiweb'), e = document.getElementById('kibild');
        return {unten: r('kiweb').top >= r('sq').bottom,
                folge: !!(f.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING),
                entwurfOben: !!(e.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING)} })()""")
    assert lage == {'unten': True, 'folge': True, 'entwurfOben': True}, (lang, lage)
    pg.click('#sh2 #kiweb'); pg.wait_for_timeout(250)
    r = pg.ev("""(() => { const h = document.getElementById('kiwebhw'), k = document.getElementById('kiweb');
        return {imHinweis: !!h.querySelector('#kiwebleer'), text: h.textContent, fokus: document.activeElement.id,
                abstand: Math.round(h.getBoundingClientRect().top - k.getBoundingClientRect().bottom),
                inTreffern: !!document.querySelector('#sres #kiwebleer'),
                breit: document.documentElement.scrollWidth,
                ueber: [...document.querySelectorAll('#sh2 .kiact .btn, #kiwebhw')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length} })()""")
    assert r['imHinweis'] and not r['inTreffern'], (lang, r)
    assert r['text'] == pg.ev("bz.tr('kw.leer')"), (lang, r)
    assert r['fokus'] == 'sq' and 0 <= r['abstand'] <= 24, (lang, r)
    assert r['breit'] == 320 and r['ueber'] == 0, (lang, r)
    pg.type('#sq', 'Sturmlicht'); pg.wait_for_timeout(100)
    assert pg.ev("document.getElementById('kiwebhw').textContent") == ''
    assert log == []   # leeres Feld: keine Anfrage
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_7_sichtbar_320px(app, lang):
    from conftest import add_books
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.6')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.7').p[0]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
    assert soll[:30] in t and '30.7' in t, (lang, soll[:30], t[:400])
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


def test_ki_nur_ab_18(app):
    """30.9: ohne Altersbestätigung bleibt die KI-Hilfe aus – auch wenn sie vorher an war; Schlüssel bleibt erhalten."""
    pg = app(width=320, ruhig=True)
    pg.ev(f"localStorage.setItem('buchzeit.ki', '1'); localStorage.setItem('buchzeit.kikey', '{TEST_KEY}'); 0")
    log = _api(pg)
    knoepfe = "!!document.getElementById('kibild') || !!document.getElementById('kiweb')"
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert not pg.ev(knoepfe)
    pg.ev('bz.closeSheet2()')
    _einstellung_offen(pg)
    assert pg.ev("document.getElementById('kian').disabled && !document.getElementById('kian').checked")
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aus'
    assert 'ohne KI-Hilfe' in pg.ev("document.getElementById('ki18i').textContent")
    pg.check('#ki18')
    assert pg.ev("document.getElementById('kian').checked && !document.getElementById('kian').disabled")
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aktiv · gespeichert'
    assert 'ki18' not in pg.ev('bz.exportText()')
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert pg.ev(knoepfe)
    pg.ev('bz.closeSheet2()')
    pg.uncheck('#ki18')
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aus'
    assert pg.ev("localStorage.getItem('buchzeit.kikey')") == TEST_KEY       # nichts wird ungefragt gelöscht
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert not pg.ev(knoepfe) and log == []
    pg.ev('bz.closeSheet2()')
    for l in ('de', 'en', 'ru'):
        pg.ev(f"bz.setzeSprache('{l}')"); _einstellung_offen(pg)
        assert pg.ev("document.documentElement.scrollWidth") <= 320, l
    assert not pg.errors
