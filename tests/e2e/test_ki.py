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
    pg.ev(f"localStorage.setItem('buchzeit.ki', '1'); {'sessionStorage' if sitzung else 'localStorage'}.setItem('buchzeit.kikey', '{key}'); 0")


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
    _einstellung_offen(pg)
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'aus'
    assert pg.ev("document.getElementById('kiw').classList.contains('hide')")
    # Schlüssel vorhanden, Schalter aus → weiterhin ohne KI
    pg.ev(f"localStorage.setItem('buchzeit.kikey', '{TEST_KEY}'); 0")
    pg.ev('bz.openSuche()'); pg.wait_for_timeout(200)
    assert not pg.ev("!!document.getElementById('kibild')")
    assert not any(u.endswith('/js/ki.js') for u in req), [u for u in req if 'ki' in u]
    assert not any('generativelanguage' in u for u in req)
    assert pg.ev("localStorage.getItem('buchzeit.ki')") is None
    assert not pg.errors


def test_schluessel_speichern_sitzung_loeschen_nie_in_sicherung(app):
    pg = app(ruhig=True)
    _einstellung_offen(pg)
    pg.check('#kian')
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
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'an'
    pg.click('#kidel')
    assert pg.ev("sessionStorage.getItem('buchzeit.kikey')") is None and pg.ev("localStorage.getItem('buchzeit.kikey')") is None
    assert pg.ev("document.getElementById('kistat').textContent") == 'Schlüssel gelöscht.'
    assert pg.ev("document.getElementById('sv_ki').textContent") == 'an, kein Schlüssel'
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
