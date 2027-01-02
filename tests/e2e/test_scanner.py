"""Etappe 14d: ISBN/UPC erkennen, Buch suchen (mit vorgegebenen Antworten statt Netz), übernehmen."""
import os
from conftest import add_books

STUB = """window.__bzSuche = {
  isbn: c => c === '9783453321304' ? {title: 'Der Astronaut', author: 'Andy Weir', umfang: 512, isbn: c, cover: '', jahr: '2014'} : null,
  titel: q => /batman/i.test(q) ? [{title: 'Batman #125', author: 'James Tynion IV', umfang: 32, isbn: '', cover: '', jahr: '2022'}]
            : /^7619/.test(q) ? [] : [{title: 'Treffer zu ' + q, author: 'A', umfang: 100, isbn: '', cover: '', jahr: ''}]
};"""


def test_codes_erkennen(app):
    pg = app()
    assert pg.ev("bz.codeAus('978-3-453-32130-4')") == {'art': 'isbn', 'code': '9783453321304'}
    assert pg.ev("bz.codeAus('3453321308')") == {'art': 'isbn', 'code': '9783453321304'}      # ISBN-10
    assert pg.ev("bz.codeAus('9783453321305')") is None                                           # falsche Prüfziffer
    assert pg.ev("bz.codeAus('761941341820')")['art'] == 'upc'                                    # UPC-A
    assert pg.ev("bz.codeAus('76194134182012511')")['art'] == 'upc'                               # mit Heft-Zusatz
    assert pg.ev("bz.codeAus('hallo')") is None


def test_isbn_suchen_und_in_den_monat(app):
    pg = app()
    pg.ev(STUB)
    pg.ev("bz.menue('buch')"); pg.click('#hzsuch')
    pg.fill('#sq', '978-3-453-32130-4'); pg.click('#sqb'); pg.wait_for_timeout(200)
    t = pg.ev("document.getElementById('sres').textContent")
    assert 'Der Astronaut' in t and '512 Seiten' in t
    pg.click('[data-sadd=monat]'); pg.wait_for_timeout(200)
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Der Astronaut')))")
    assert b['medium'] == 'lese' and b['umfang'] == 512 and b['isbn'] == '9783453321304'
    assert (b['year'], b['month']) == (pg.ev('bz.view.y'), pg.ev('bz.view.m'))
    # zweites Mal: „Habe ich das schon?“
    pg.ev("bz.openSuche()"); pg.fill('#sq', '9783453321304'); pg.click('#sqb'); pg.wait_for_timeout(200)
    assert 'Habe ich das schon?' in pg.ev("document.getElementById('sres').textContent")


def test_merkliste_wunschliste_und_hoerbuch(app):
    pg = app()
    pg.ev(STUB)
    pg.ev("bz.change(() => { bz.S.gl['glx'] = bz.Wunschliste.neu('Oma') })")
    pg.ev("bz.openSuche()"); pg.fill('#sq', 'Hail Mary'); pg.click('#sqb'); pg.wait_for_timeout(200)
    pg.click('[data-smed=hoer]')
    pg.click('[data-sadd=wunsch][data-gl=glx]'); pg.wait_for_timeout(200)
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Treffer zu Hail Mary')))")
    assert b['medium'] == 'hoer' and b['umfang'] == 0 and b['gift']
    assert pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Treffer zu Hail Mary'))")
    assert pg.ev(f"bz.S.gl.glx.has('{b['id']}')")
    pg.ev("bz.openSuche()"); pg.fill('#sq', 'Noch eins'); pg.click('#sqb'); pg.wait_for_timeout(200)
    pg.click('[data-sadd=merk]'); pg.wait_for_timeout(200)
    m = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Treffer zu Noch eins')))")
    assert not m['gift'] and pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Treffer zu Noch eins'))")


def test_upc_weiche_comic(app):
    pg = app()
    pg.ev(STUB)
    pg.ev("bz.openSuche()"); pg.fill('#sq', '76194134182012511'); pg.click('#sqb'); pg.wait_for_timeout(200)
    t = pg.ev("document.getElementById('sres').textContent")
    assert 'Comic-Heft-Code (UPC)' in t
    assert pg.ev("document.getElementById('upcm').href") == 'https://metron.cloud/issue/?upc=76194134182012511'
    assert 'leagueofcomicgeeks.com/search?keyword=76194134182012511' in pg.ev("document.getElementById('upcg').href")
    assert pg.ev("document.getElementById('sq').value") == ''                 # Feld frei für Titel und Heftnummer
    pg.fill('#sq', 'Batman 125'); pg.click('#sqb'); pg.wait_for_timeout(200)
    assert 'Bei Metron ansehen' in pg.ev("document.getElementById('sres').textContent")   # Links bleiben
    pg.click('[data-sadd=merk]'); pg.wait_for_timeout(200)
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Batman #125')))")
    assert b['isbn'] == '76194134182012511'


def test_nicht_gefunden_selbst_anlegen(app):
    pg = app()
    pg.ev(STUB)
    pg.ev("bz.openSuche()"); pg.fill('#sq', '9780000000002'); pg.click('#sqb'); pg.wait_for_timeout(200)
    assert 'nichts gefunden' in pg.ev("document.getElementById('sres').textContent")
    pg.click('#sneu'); pg.wait_for_timeout(200)
    assert pg.ev("!!document.getElementById('f_t')")


def test_scan_bibliothek_liegt_bei(app):
    root = os.path.join(os.path.dirname(__file__), '..', '..', 'vendor', 'scan')
    for f in ['barcode-detector.js', 'zxing_reader.wasm', 'LICENSE.md']:
        assert os.path.exists(os.path.join(root, f))
    pg = app()
    pg.ev("bz.openSuche()")
    assert 'Datenschutz' in pg.ev("document.getElementById('sh2').textContent")


def test_cover_aus_der_suche_kommt_mit(app):
    """Fehler aus dem Alltag (29.12., ISBN 9783426281765): Open Library kannte das Buch, hatte aber kein Cover – und
    gefundene Cover wurden ohnehin nie ans Buch übernommen. Jetzt: Google Books als Ersatz, Cover wird gespeichert."""
    import json as _j
    pg = app()
    png = open(os.path.join(os.path.dirname(__file__), '..', '..', 'icons', 'icon-192.png'), 'rb').read()
    isbn = '9783426281765'
    pg.route('https://openlibrary.org/api/books*', lambda r: r.fulfill(status=200, content_type='application/json',
             headers={'Access-Control-Allow-Origin': '*'},
             body=_j.dumps({f'ISBN:{isbn}': {'title': 'Testbuch', 'authors': [{'name': 'Erika Muster'}], 'number_of_pages': 400}})))
    pg.route('https://www.googleapis.com/books/v1/**', lambda r: r.fulfill(status=200, content_type='application/json',
             headers={'Access-Control-Allow-Origin': '*'},
             body=_j.dumps({'items': [{'volumeInfo': {'title': 'Testbuch', 'imageLinks': {'thumbnail': 'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl'}}}]})))
    pg.route('https://books.google.com/books/content*', lambda r: r.fulfill(status=200, content_type='image/png', body=png,
             headers={'Access-Control-Allow-Origin': '*'}))
    pg.ev("bz.openSuche()"); pg.fill('#sq', isbn); pg.click('#sqb')
    pg.wait_for_function("document.querySelector('#sres img.scov')")
    assert 'edge=curl' not in pg.ev("document.querySelector('#sres img.scov').src")
    pg.click('[data-sadd=monat]')
    pg.wait_for_function("(() => { const b = bz.S.books.find(b => b.title === 'Testbuch'); return b && bz.covOf(b.id) })()", timeout=8000)
    assert pg.ev("bz.covOf(bz.S.books.find(b => b.title === 'Testbuch').id)").startswith('data:image/jpeg')
    assert not pg.errors


def test_cover_als_adresse_wenn_kopieren_verboten(app):
    """Darf das Bild nicht kopiert werden (kein CORS), merkt sich die App die https-Adresse – aber nur von Buch-Diensten,
    maskiert, und nie für Teil-Bilder (Zeichenfläche). Fremde Adressen aus einer Sicherung werden verworfen."""
    import json as _j
    pg = app()
    isbn = '9783426281765'
    pg.route('https://openlibrary.org/api/books*', lambda r: r.fulfill(status=200, content_type='application/json',
             headers={'Access-Control-Allow-Origin': '*'},
             body=_j.dumps({f'ISBN:{isbn}': {'title': 'Der Nachtzug', 'authors': [{'name': 'Sebastian Fitzek'}],
                                             'cover': {'medium': 'https://covers.openlibrary.org/b/id/15777686-M.jpg'}}})))
    pg.route('https://covers.openlibrary.org/**', lambda r: r.fulfill(status=200, content_type='image/jpeg', body=b'x' * 2000))  # ohne CORS
    pg.ev("bz.openSuche()"); pg.fill('#sq', isbn); pg.click('#sqb'); pg.wait_for_function("document.querySelector('[data-sadd=monat]')")
    pg.click('[data-sadd=monat]')
    pg.wait_for_function("(() => { const b = bz.S.books.find(b => b.title === 'Der Nachtzug'); return b && bz.covOf(b.id) })()", timeout=8000)
    assert pg.ev("bz.covOf(bz.S.books.find(b => b.title === 'Der Nachtzug').id)") == 'https://covers.openlibrary.org/b/id/15777686-M.jpg'
    assert pg.ev("bz.covUrlOk('https://covers.openlibrary.org/b/id/1-M.jpg')") and pg.ev("bz.covUrlOk('https://ia800505.us.archive.org/x.jpg')")
    assert not pg.ev("bz.covUrlOk('https://boese.example/x.jpg')") and not pg.ev("bz.covUrlOk('javascript:alert(1)')")
    assert not pg.ev("bz.covUrlOk('https://covers.openlibrary.org/x\" onerror=\"alert(1)')")
    assert pg.ev("bz.covDaten(bz.S.books.find(b => b.title === 'Der Nachtzug').id)") == ''
    # aus einer Sicherung: fremde Adresse wird nicht übernommen, erlaubte schon
    pg.ev("bz.covMerge({a: {d: 'https://boese.example/x.jpg', t: Date.now()}, b: {d: 'https://books.google.com/books/content?id=1', t: Date.now()}})")
    assert pg.ev("bz.covOf('a')") in (None, '') and pg.ev("bz.covOf('b')").startswith('https://books.google.com/')
    assert not pg.errors
