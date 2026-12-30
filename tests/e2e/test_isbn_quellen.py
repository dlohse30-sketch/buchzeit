"""30.12.: QuellenKette für ISBN (Open Library → Google Books → DNB SRU als letzter Rückfall), Frist je Abfrage,
einheitliche Normalisierung; Cover-Rückfall für Lesebücher (gedruckt, E-Book, Kindle): Foto aufnehmen oder
Screenshot/Bild wählen, über die Cover-Vorbereitung, sonst „Ohne Cover speichern“. Netz nur als Attrappe (page.route)."""
import json
import os
import struct
import zlib

import pytest

CORS = {'Access-Control-Allow-Origin': '*'}
ISBN = '9783453317789'
OL = 'https://openlibrary.org/api/books*'
GB = 'https://www.googleapis.com/books/v1/**'
DNB = 'https://services.dnb.de/sru/**'
DNB_XML = """<?xml version="1.0" encoding="UTF-8"?>
<searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version><numberOfRecords>1</numberOfRecords>
<records><record><recordSchema>oai_dc</recordSchema><recordPacking>xml</recordPacking><recordData>
<dc xmlns:dnb="http://d-nb.de/standards/dnbterms" xmlns="http://www.openarchives.org/OAI/2.0/oai_dc/"
    xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Die Lügen des Locke Lamora : Band 1 - Roman / Scott Lynch</dc:title>
<dc:creator>Lynch, Scott [Verfasser]</dc:creator><dc:creator>Herrmann-Nytko, Ingrid [Übersetzer]</dc:creator>
<dc:publisher>München : Heyne, W</dc:publisher><dc:date>2016</dc:date><dc:language>ger</dc:language>
<dc:identifier xsi:type="tel:ISBN">978-3-453-31778-9 : EUR 10.30 (AT), EUR 9.99 (DE)</dc:identifier>
<dc:identifier xsi:type="dnb:IDN">1079166203</dc:identifier><dc:format>848 S.</dc:format>
</dc></recordData><recordPosition>1</recordPosition></record></records></searchRetrieveResponse>"""
DNB_LEER = ('<searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version>'
            '<numberOfRecords>0</numberOfRecords></searchRetrieveResponse>')


def _png(w=120, h=180):
    """kleines, unruhiges PNG (über 800 Byte, damit es nicht als Platzhalter gilt)"""
    roh = b''.join(b'\x00' + bytes(((x * 7 + y * 13) ^ (x * y)) & 255 for x in range(w * 3)) for y in range(h))
    def blk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + blk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
            + blk(b'IDAT', zlib.compress(roh)) + blk(b'IEND', b''))


def _json(r, o, status=200):
    r.fulfill(status=status, content_type='application/json', headers=CORS, body=json.dumps(o))


def _netz(pg, ol=None, gb=None, dnb=None, bild=None):
    """Attrappen: Wert None = nichts gefunden, 'abort' = Netz-/CORS-Fehler, 'haengt' = nie beantwortet, int = HTTP-Status"""
    haengen = []
    def mach(wert, leer, xml=False):
        def h(r):
            if wert == 'abort':
                return r.abort('failed')
            if wert == 'haengt':
                return haengen.append(r)
            if isinstance(wert, int):
                return r.fulfill(status=wert, headers=CORS, body='')
            if xml:
                return r.fulfill(status=200, content_type='application/xml', headers=CORS, body=wert or leer)
            return _json(r, wert if wert is not None else leer)
        return h
    pg.route(OL, mach(ol, {}))
    pg.route(GB, mach(gb, {'totalItems': 0}))
    pg.route(DNB, mach(dnb, DNB_LEER, xml=True))
    png = _png()
    pg.route('https://covers.openlibrary.org/**', lambda r: r.fulfill(status=404, headers=CORS, body='') if not bild
             else r.fulfill(status=200, content_type='image/png', headers=CORS, body=png))
    pg.route('https://books.google.com/books/content*', lambda r: r.fulfill(status=200, content_type='image/png', headers=CORS, body=png))
    return haengen


def _suche(pg, isbn=ISBN):
    return pg.ev(f"(async () => {{ const t = await bz.isbnSuche('{isbn}'); return {{t, p: bz.letzteSuche()}} }})()")


def test_treffer_bei_open_library_mit_cover(app):
    pg = app()
    _netz(pg, ol={f'ISBN:{ISBN}': {'title': 'Die Lügen des Locke Lamora', 'subtitle': 'Roman', 'authors': [{'name': 'Scott Lynch'}],
                                    'number_of_pages': 848, 'publish_date': 'Juni 2016',
                                    'cover': {'medium': 'http://covers.openlibrary.org/b/id/1-M.jpg'}}}, bild=True)
    r = _suche(pg)
    assert r['t'] == {'title': 'Die Lügen des Locke Lamora: Roman', 'author': 'Scott Lynch', 'umfang': 848, 'isbn': ISBN,
                      'cover': 'https://covers.openlibrary.org/b/id/1-M.jpg', 'jahr': '2016'}
    assert r['p']['quelle'] == 'openlibrary' and r['p']['protokoll'] == [{'q': 'openlibrary', 'ergebnis': 'treffer'}]
    assert not pg.errors


def test_ohne_cover_holt_google_das_cover(app):
    pg = app()
    _netz(pg, ol={f'ISBN:{ISBN}': {'title': 'Testbuch', 'authors': [{'name': 'Erika Muster'}]}},
          gb={'items': [{'volumeInfo': {'title': 'Testbuch', 'imageLinks': {'thumbnail': 'http://books.google.com/books/content?id=x&edge=curl'}}}]})
    r = _suche(pg)
    assert r['t']['title'] == 'Testbuch' and r['t']['cover'] == 'https://books.google.com/books/content?id=x'
    assert [x['ergebnis'] for x in r['p']['protokoll']] == ['treffer', 'cover']
    assert not pg.errors


def test_dnb_als_letzter_rueckfall_normalisiert(app):
    pg = app()
    _netz(pg, dnb=DNB_XML)
    r = _suche(pg)
    assert r['t'] == {'title': 'Die Lügen des Locke Lamora: Band 1 - Roman', 'author': 'Scott Lynch', 'umfang': 848,
                      'isbn': ISBN, 'cover': '', 'jahr': '2016'}
    assert r['p']['quelle'] == 'dnb'
    assert [x['ergebnis'] for x in r['p']['protokoll']] == ['nichts', 'nichts', 'treffer']
    assert not pg.errors


def test_netz_cors_und_http_fehler_fuehren_zur_naechsten_quelle(app):
    pg = app()
    _netz(pg, ol='abort', gb=500, dnb=DNB_XML)
    r = _suche(pg)
    assert r['t']['title'].startswith('Die Lügen des Locke Lamora')
    assert [x['ergebnis'] for x in r['p']['protokoll']] == ['netz', 'http 500', 'treffer']
    # alles gestört: kein Treffer, kein Absturz
    pg.unroute(DNB); pg.route(DNB, lambda r: r.abort('failed'))
    r = _suche(pg)
    assert r['t'] is None and [x['ergebnis'] for x in r['p']['protokoll']] == ['netz', 'http 500', 'netz']
    assert not pg.errors


def test_frist_bricht_haengende_quelle_ab(app):
    pg = app()
    pg.ev('window.__bzSuchFrist = 400')
    _netz(pg, ol='haengt', gb={'items': [{'volumeInfo': {'title': 'Schnell da', 'authors': ['A B'], 'pageCount': 99}}]})
    import time
    t0 = time.time()
    r = _suche(pg)
    assert time.time() - t0 < 3
    assert r['t']['title'] == 'Schnell da' and r['p']['protokoll'][0] == {'q': 'openlibrary', 'ergebnis': 'frist'}
    assert pg.ev('bz.KETTE.quellen.map(q => q.name)') == ['openlibrary', 'google', 'dnb']
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_nichts_gefunden_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    _netz(pg, ol='abort', gb='abort', dnb='abort')
    pg.ev('bz.openSuche()'); pg.fill('#sq', ISBN); pg.click('#sqb')
    pg.wait_for_function("document.querySelector('#sres .box')")
    t = pg.ev("document.getElementById('sres').innerText")
    soll = pg.ev(f"(() => {{ const d = document.createElement('div'); d.innerHTML = bz.tr('sc.isbnNichts', {{c: '{ISBN}'}}); return d.textContent }})()")
    assert soll in t and ISBN in t, (lang, soll, t)
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


COV = {'de': ('Kein Cover gefunden', 'Foto aufnehmen', 'Screenshot oder Bild wählen', 'Ohne Cover speichern'),
       'en': ('No cover found', 'Take photo', 'Choose screenshot or picture', 'Save without cover'),
       'ru': ('Обложка не найдена', 'Сделать фото', 'Выбрать скриншот или изображение', 'Сохранить без обложки')}


def _anlegen(pg, med='lese'):
    """Treffer ohne Cover (DNB) über die Suche anlegen; liefert die Buch-ID"""
    _netz(pg, dnb=DNB_XML)
    pg.ev('bz.openSuche()'); pg.fill('#sq', ISBN); pg.click('#sqb')
    pg.wait_for_function("document.querySelector('[data-sadd=monat]')")
    if med == 'hoer':
        pg.click('[data-smed=hoer]')
    pg.click('[data-sadd=monat]')
    pg.wait_for_function("bz.S.books.some(b => b.isbn === '%s')" % ISBN)
    return pg.ev("bz.S.books.find(b => b.isbn === '%s').id" % ISBN)


def _fenster(pg):
    """wartet, bis „Kein Cover gefunden“ offen ist und seine Datei-Knöpfe im offenen Fenster stehen"""
    pg.wait_for_function("!document.querySelector('#ov2').classList.contains('hide') && !!document.getElementById('scovohne')", timeout=8000)
    pg.wait_for_selector('#sh2 #scovbild', state='attached', timeout=8000)
    pg.wait_for_selector('#sh2 #scovfoto', state='attached', timeout=8000)


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_cover_rueckfall_fenster_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    bid = _anlegen(pg)
    _fenster(pg)
    t = pg.ev("document.getElementById('sh2').innerText")
    for w in COV[lang]:
        assert w in t, (lang, w, t)
    assert 'Locke Lamora' in t
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 .btn, #sh2 h2, #sh2 p')].filter(e => e.getBoundingClientRect().right > innerWidth + .5
               || e.scrollWidth > e.clientWidth + 1).length}))()""")
    assert r == {'breit': 320, 'ueber': 0}, (lang, r)
    assert pg.ev("document.getElementById('scovfoto').getAttribute('capture')") == 'environment'
    assert pg.ev("document.getElementById('scovbild').hasAttribute('capture')") is False   # Screenshot/Bild aus der Galerie
    # „Ohne Cover speichern“: Fenster zu, Buch bleibt, kein Cover
    pg.click('#scovohne')
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    assert pg.ev(f"!!bz.find('{bid}') && !bz.covOf('{bid}')")
    assert not pg.errors


def test_cover_per_screenshot_oder_foto(app, tmp_path):
    """Screenshot/Bild (E-Book/Kindle) und Foto laufen über die Cover-Vorbereitung; unlesbar → ohne Cover, mit Hinweis"""
    pg = app(ruhig=True)   # kein Monatsrückblick / keine Monatsaufgabe, die das Fenster neu zeichnen
    bid = _anlegen(pg)
    _fenster(pg)
    bild = tmp_path / 'kindle.png'; bild.write_bytes(_png(400, 700))
    pg.set_input_files('#sh2 #scovbild', str(bild))
    pg.wait_for_function(f"!!bz.covOf('{bid}')", timeout=8000)
    assert pg.ev(f"bz.covOf('{bid}')").startswith('data:image/jpeg')
    # Das Cover steht schon im Speicher, bevor covSet fertig ist (danach lädt es noch drive.js nach) – erst dann schließt
    # das Fenster. Unter Last dauert das messbar: auf das Schließen warten statt sofort zu prüfen.
    pg.wait_for_function("document.querySelector('#ov2').classList.contains('hide')", timeout=8000)
    # zweites Buch: kaputtes Foto → Rückfall: Buch ohne Cover, Hinweis
    pg.ev(f"bz.change(() => {{ bz.S.books = bz.S.books.filter(b => b.id !== '{bid}') }})")
    bid2 = _anlegen(pg)
    _fenster(pg)
    kaputt = tmp_path / 'foto.jpg'; kaputt.write_bytes(b'kein bild')
    pg.set_input_files('#sh2 #scovfoto', str(kaputt))
    pg.wait_for_function("document.querySelector('#ov2').classList.contains('hide')", timeout=8000)
    assert pg.ev(f"!!bz.find('{bid2}') && !bz.covOf('{bid2}')")
    assert pg.ev("bz.tr('sc.covNichtLesbar')") in pg.ev("document.getElementById('toast').textContent")
    assert not pg.errors


def test_hoerbuch_bekommt_keinen_cover_rueckfall(app):
    pg = app()
    bid = _anlegen(pg, med='hoer')
    pg.wait_for_timeout(800)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide') || !document.getElementById('scovohne')")
    assert pg.ev(f"bz.find('{bid}').medium") == 'hoer'
    assert not pg.errors


NEU = {'de': ('Deutsche Nationalbibliothek', 'Ohne Cover'), 'en': ('German National Library', 'without a cover'),
       'ru': ('Немецкую национальную библиотеку', 'без обложки')}


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_2_sichtbar_320px(app, lang):
    from conftest import add_books
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.30.2'))")
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.1')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    assert NEU[lang][0] in t and NEU[lang][1].lower() in t.lower() and '30.2' in t, (lang, t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length}))()""")
    assert r == {'breit': 320, 'ueber': 0}, (lang, r)
    assert not pg.errors
