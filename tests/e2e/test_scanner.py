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
    pg.click('#fab'); pg.click('#fabsuch')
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
