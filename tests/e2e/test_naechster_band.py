"""30.12., Nächster Band – Stufe 1: nächsten Band einer Reihe im Katalog suchen (Google Books, Open Library, DNB SRU),
nur auf Klick, ohne KI; Übernehmen auf Merkliste oder Wunschliste, angekündigte Bände in „Bald erscheint“;
Prüfdatum nur auf dem Gerät. Netz nur als Attrappe (page.route). Test-Uhr: 15.11.2026."""
import json

import pytest
from conftest import add_books

CORS = {'Access-Control-Allow-Origin': '*'}
GB = 'https://www.googleapis.com/books/v1/**'
OL = 'https://openlibrary.org/search.json*'
DNB = 'https://services.dnb.de/sru/**'
LEER_DNB = ('<searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version>'
            '<numberOfRecords>0</numberOfRecords></searchRetrieveResponse>')
DNB_BAND4 = """<searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><numberOfRecords>1</numberOfRecords><records><record>
<recordData><record type="Bibliographic" xmlns="http://www.loc.gov/MARC21/slim"><leader>00000nam a2200000 c 4500</leader>
<datafield tag="020" ind1=" " ind2=" "><subfield code="a">9783453272880</subfield></datafield>
<datafield tag="041" ind1=" " ind2=" "><subfield code="a">ger</subfield></datafield>
<datafield tag="100" ind1="1" ind2=" "><subfield code="a">Sanderson, Brandon</subfield></datafield>
<datafield tag="245" ind1="1" ind2="0"><subfield code="a">Die Sturmlicht-Chroniken</subfield><subfield code="n">4</subfield>
<subfield code="p">Die Splitter der Macht</subfield></datafield>
<datafield tag="264" ind1=" " ind2="1"><subfield code="c">2027</subfield></datafield>
</record></recordData></record></records></searchRetrieveResponse>"""


def _reihe(pg, medium='lese'):
    add_books(pg, [
        {'id': 's1', 'title': 'Der Weg der Könige', 'author': 'Brandon Sanderson', 'series': 'Die Sturmlicht-Chroniken 1',
         'medium': medium, 'umfang': 1200 if medium == 'lese' else 0, 'isbn': '9783453317789' if medium == 'lese' else '',
         'status': 'done', 'done': '2026-10-01', 'year': 2026, 'month': 10},
        {'id': 's2', 'title': 'Der Pfad der Winde', 'author': 'Brandon Sanderson', 'series': 'Die Sturmlicht-Chroniken 2',
         'medium': medium, 'umfang': 1100 if medium == 'lese' else 0, 'year': 2026, 'month': 11},
        {'id': 's3', 'title': 'Die Worte des Lichts', 'author': 'Brandon Sanderson', 'series': 'Die Sturmlicht-Chroniken 3',
         'medium': medium, 'umfang': 1300 if medium == 'lese' else 0, 'year': 2026, 'month': 12}])


def _json(o):
    return lambda r: r.fulfill(status=200, content_type='application/json', headers=CORS, body=json.dumps(o))


def _netz(pg, gb=None, ol=None, dnb=None):
    """None = nichts gefunden; 'abort' = Netz/CORS; 'haengt' = nie beantwortet; sonst Antwort"""
    haengen = []
    def h(wert, leer, xml=False):
        def f(r):
            if wert == 'abort':
                return r.abort('failed')
            if wert == 'haengt':
                return haengen.append(r)
            if xml:
                return r.fulfill(status=200, content_type='application/xml', headers=CORS, body=wert or leer)
            return _json(wert if wert is not None else leer)(r)
        return f
    pg.route(GB, h(gb, {'totalItems': 0}))
    pg.route(OL, h(ol, {'docs': []}))
    pg.route(DNB, h(dnb, LEER_DNB, xml=True))
    pg.route('https://books.google.com/**', lambda r: r.fulfill(status=404, headers=CORS, body=''))
    pg.route('https://covers.openlibrary.org/**', lambda r: r.fulfill(status=404, headers=CORS, body=''))
    return haengen


GB_TREFFER = {'items': [
    {'volumeInfo': {'title': 'Die Splitter der Macht', 'subtitle': 'Die Sturmlicht-Chroniken 4', 'authors': ['Brandon Sanderson'],
                    'publishedDate': '2027-03-15', 'language': 'de', 'pageCount': 1250,
                    'industryIdentifiers': [{'type': 'ISBN_13', 'identifier': '9783453272880'}]}},
    {'volumeInfo': {'title': 'Die Worte des Lichts', 'subtitle': 'Die Sturmlicht-Chroniken 3', 'authors': ['Brandon Sanderson'],
                    'language': 'de'}},                                                  # Band 3: schon vorhanden / anderer Band
    {'volumeInfo': {'title': 'Die Sturmlicht-Chroniken 5', 'authors': ['Brandon Sanderson'], 'language': 'de'}},  # Band 5
    {'volumeInfo': {'title': 'Mistborn 4', 'authors': ['Brandon Sanderson'], 'language': 'de'}}]}                # andere Reihe


def _suche(pg):
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#vser details.srow').open = true")
    pg.click('#vser [data-nbsuch="Die Sturmlicht-Chroniken"]')
    pg.wait_for_function("bz.nbFenster() && bz.nbFenster().ergebnis", timeout=8000)


def test_treffer_band_4_und_uebernehmen_mit_erscheinungsdatum(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    _reihe(pg)
    _netz(pg, gb=GB_TREFFER, dnb=DNB_BAND4)
    _suche(pg)
    e = pg.ev("JSON.parse(JSON.stringify(bz.nbFenster().ergebnis))")
    assert len(e['kandidaten']) == 1                                   # Band 3, Band 5, andere Reihe aussortiert; Google + DNB zusammengeführt
    k = e['kandidaten'][0]
    assert k['treffer']['title'] == 'Die Splitter der Macht' and k['nummer'] == 4 and k['datum'] == '2027-03-15'
    assert k['quelle'] == 'google, dnb'
    assert [p['q'] for p in e['protokoll']] == ['google', 'openlibrary', 'dnb']
    t = pg.ev("document.getElementById('sh2').innerText")
    assert 'Band 4 von „Die Sturmlicht-Chroniken“' in t and 'erscheint am' in t and 'Quelle: google, dnb' in t
    pg.click('[data-nbadd=merk]')
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Die Splitter der Macht')))")
    assert b['series'] == 'Die Sturmlicht-Chroniken 4' and b['rel'] == '2027-03-15' and b['isbn'] == '9783453272880'
    assert b['medium'] == 'lese' and b['umfang'] == 1250 and pg.ev("bz.isWish(bz.S.books.find(b => b.title === 'Die Splitter der Macht'))")
    assert not b.get('gift')
    # Bald erscheint + Prüfdatum in der Reihe (nur auf dem Gerät)
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    v = pg.ev("document.getElementById('vser').textContent")
    assert 'Bald erscheint' in v and 'Die Splitter der Macht' in v
    assert pg.ev("bz.PRUEFUNGEN.von('Die Sturmlicht-Chroniken')") == {'am': '2026-11-15', 'n': 4, 'anzahl': 1}
    assert 'Im Katalog geprüft am' in v
    # nie in Sicherung oder Drive-Datei
    assert 'katalog' not in pg.ev("localStorage.getItem('buchzeit.v1')") and '2026-11-15' not in json.dumps(pg.ev("bz.S.serSt || {}"))
    assert pg.ev("Object.keys(JSON.parse(localStorage.getItem('buchzeit.katalog')))") == ['Die Sturmlicht-Chroniken']
    assert not pg.errors


def test_wunschliste_hoerbuch_ohne_isbn(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    _reihe(pg, medium='hoer')
    pg.ev("bz.change(() => { bz.S.gl['glx'] = bz.Wunschliste.neu('Oma') })")
    _netz(pg, gb=GB_TREFFER)
    _suche(pg)
    assert 'gedruckte Ausgabe' in pg.ev("document.getElementById('sh2').innerText")
    pg.click('[data-nbadd=wunsch][data-gl=glx]')
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Die Splitter der Macht')))")
    assert b['medium'] == 'hoer' and not b.get('isbn') and b['umfang'] == 0 and b['gift']
    assert pg.ev(f"bz.S.gl.glx.has('{b['id']}')")
    assert not pg.errors


def test_nichts_gefunden_und_selbst_anlegen(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    _reihe(pg)
    _netz(pg)
    _suche(pg)
    assert pg.ev("bz.nbFenster().ergebnis.kandidaten.length") == 0 and not pg.ev("bz.nbFenster().ergebnis.gestoert")
    assert 'nichts Passendes' in pg.ev("document.getElementById('sh2').innerText")
    assert pg.ev("bz.PRUEFUNGEN.von('Die Sturmlicht-Chroniken').anzahl") == 0
    pg.click('#nbmanu'); pg.wait_for_timeout(200)
    assert pg.ev("document.getElementById('f_t') !== null || !!document.querySelector('#sh2 input')")   # bisheriger Weg „selbst anlegen“
    assert not pg.errors


def test_alle_kataloge_gestoert(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    _reihe(pg)
    _netz(pg, gb='abort', ol='abort', dnb='abort')
    _suche(pg)
    e = pg.ev("JSON.parse(JSON.stringify(bz.nbFenster().ergebnis))")
    assert e['gestoert'] and [p['ergebnis'] for p in e['protokoll']] == ['netz', 'netz', 'netz']
    assert 'nicht erreichbar' in pg.ev("document.getElementById('sh2').innerText")
    assert pg.ev("bz.PRUEFUNGEN.von('Die Sturmlicht-Chroniken')") is None      # gestört zählt nicht als geprüft
    assert not pg.errors


def test_frist_bei_haengendem_katalog(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    pg.ev('window.__bzSuchFrist = 400')
    _reihe(pg)
    _netz(pg, gb='haengt', dnb=DNB_BAND4)
    _suche(pg)
    e = pg.ev("JSON.parse(JSON.stringify(bz.nbFenster().ergebnis))")
    assert e['protokoll'][0] == {'q': 'google', 'ergebnis': 'frist'}
    assert e['kandidaten'][0]['treffer']['title'] == 'Die Splitter der Macht' and e['kandidaten'][0]['quelle'] == 'dnb'
    assert not pg.errors


def test_beendete_reihe_ohne_knopf(app):
    pg = app(ruhig=True)   # kein Monatsrückblick dazwischen
    _reihe(pg)
    pg.ev("bz.change(() => { bz.S.serSt = {...(bz.S.serSt || {}), 'Die Sturmlicht-Chroniken': {st: 'end'}} })")
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    pg.click('#vser [data-rsub="3"]'); pg.wait_for_timeout(150)
    assert 'Die Sturmlicht-Chroniken' in pg.ev("document.getElementById('vser').textContent")
    assert not pg.ev("!!document.querySelector('[data-nbsuch]')")


TXT = {'de': ('Band 4 im Katalog suchen', 'Band 4 von', 'Auf die Merkliste', 'Nichts Passendes – selbst anlegen'),
       'en': ('Find book 4 in catalogues', 'Book 4 of', 'Move to wishlist', 'Nothing fits – add it yourself'),
       'ru': ('Найти том 4 в каталогах', 'Том 4 серии', 'В отложенное', 'Ничего не подходит – добавить вручную')}


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_320px_drei_sprachen(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    _reihe(pg)
    _netz(pg, gb=GB_TREFFER)
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('#vser details.srow').open = true")
    knopf = pg.ev("document.querySelector('[data-nbsuch]').textContent")
    assert TXT[lang][0] in knopf, (lang, knopf)
    r = pg.ev("""(() => { const b = document.querySelector('[data-nbsuch]').getBoundingClientRect();
        return {breit: document.documentElement.scrollWidth, rechts: b.right <= innerWidth + .5} })()""")
    assert r == {'breit': 320, 'rechts': True}, (lang, r)
    pg.click('#vser [data-nbsuch="Die Sturmlicht-Chroniken"]')
    pg.wait_for_function("bz.nbFenster() && bz.nbFenster().ergebnis", timeout=8000)
    t = pg.ev("document.getElementById('sh2').innerText")
    for w in TXT[lang][1:]:
        assert w in t, (lang, w, t)
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 .btn, #sh2 h2, #sh2 .meta, #sh2 b')].filter(e => e.getBoundingClientRect().right > innerWidth + .5
               || e.scrollWidth > e.clientWidth + 1).length}))()""")
    assert r == {'breit': 320, 'ueber': 0}, (lang, r)
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_was_ist_neu_30_3_sichtbar_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 300, 'year': 2026, 'month': 11}])
    assert pg.ev("bz.newsUser(bz.NEWS.find(n => n.v === '2026.12.30.3'))")
    pg.ev("bz.S.gam=false;bz.change(()=>{},'');localStorage.setItem('buchzeit.seen','2026.12.30.2')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S'); pg.wait_for_timeout(2600)
    t = pg.ev("document.querySelector('#ov2').classList.contains('hide') ? '' : document.querySelector('#sh2').innerText")
    soll = pg.ev(f"(() => {{ const p = bz.NEWS.find(n => n.v === '2026.12.30.3').p[0]; return ({{de: p.t, en: p.en, ru: p.ru}})['{lang}'] }})()")
    assert soll[:30] in t and '30.3' in t, (lang, soll[:30], t[:400])
    r = pg.ev("""(() => ({breit: document.documentElement.scrollWidth,
        ueber: [...document.querySelectorAll('#sh2 li, #sh2 button')].filter(e => e.getBoundingClientRect().right > innerWidth + .5).length,
        zeig: !!document.querySelector('#sh2 [data-ngo]')}))()""")
    assert r == {'breit': 320, 'ueber': 0, 'zeig': True}, (lang, r)
    assert not pg.errors
