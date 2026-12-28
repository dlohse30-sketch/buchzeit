"""Etappe 20: Deutsch / Englisch – Erkennung, Umschalter, feste Texte, Einheiten, Monate."""
from conftest import add_books
from test_merkliste import ym


def test_erkennung(app):
    pg = app()
    assert pg.ev("bz.erkennen(['de-DE'])") == 'de'
    assert pg.ev("bz.erkennen(['de-AT', 'en'])") == 'de'
    assert pg.ev("bz.erkennen(['fr-FR'])") == 'en'
    assert pg.ev("bz.erkennen(['en-US'])") == 'en'
    assert pg.ev("bz.erkennen([])") == 'en'
    assert pg.ev("bz.sprache()") == 'de'                         # Testbrowser: de-DE


def test_umschalten_und_zurueck(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Buch', 'umfang': 90, **ym(pg, 0)}])
    pg.ev("bz.showTab('set')")
    pg.click('#langseg [data-lang=en]'); pg.wait_for_timeout(150)
    assert pg.ev("document.documentElement.lang") == 'en'
    assert pg.ev("document.getElementById('tab-stats').textContent") == 'Stats'
    assert pg.ev("document.getElementById('standb').textContent") == 'Progress'
    assert pg.ev("document.getElementById('q').placeholder") == 'Search title, author, narrator'
    assert pg.ev("bz.fmt(90)") == '1 h 30 min'
    assert 'January' in pg.ev("bz.MN.join(' ')")
    pg.reload(); pg.wait_for_function('window.bz && bz.S')
    assert pg.ev("bz.sprache()") == 'en'                         # gemerkt
    assert pg.ev("document.getElementById('tab-stats').textContent") == 'Stats'
    pg.ev("bz.setzeSprache('de')")
    assert pg.ev("document.getElementById('tab-stats').textContent") == 'Statistik'
    assert pg.ev("bz.fmt(90)") == '1 Std. 30 Min.'
    assert pg.ev("bz.MN[2]") == 'März'
    assert not pg.errors


def test_csv_englisch_hin_und_zurueck(app):
    """Englische Tabelle: Kopf, Komma-Trenner, Punkt als Dezimalzeichen, ISO-Datum – und sie lässt sich wieder laden (auch auf Deutsch)."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Way of Kings', 'author': 'Sanderson', 'umfang': 90, 'stand': 90,
                    'status': 'done', 'done': '2026-12-01', 'owned': True, **ym(pg, 0)}])
    pg.ev("bz.setzeSprache('en')")
    csv = pg.ev("bz.outCsv({w: 'plan'})")
    kopf = csv.lstrip('\ufeff').split('\r\n')[0]
    assert kopf.startswith('Area,List,Year,Month,Title,Author')
    zeile = csv.split('\r\n')[1]
    assert 'Way of Kings' in zeile and '1.50' in zeile and 'listened' in zeile and '2026-12-01' in zeile and ',yes,' in zeile
    # wieder einlesen: Stand und Datum gehen nicht verloren
    pg.ev("bz.setzeSprache('de')")
    pg.ev("t => { bz.S.books[0].stand = 0; bz.S.books[0].status = 'open'; bz.S.books[0].done = ''; bz.importCsv(t) }", csv)
    pg.wait_for_timeout(200)
    pg.click('#cfok'); pg.wait_for_timeout(200)
    b = pg.ev("bz.S.books[0]")
    assert b['status'] == 'done' and b['stand'] == 90 and b['done'] == '2026-12-01' and b['owned']
    assert not pg.errors


def test_sprachwahl_auch_im_einfachen_modus(app):
    """Der Umschalter Deutsch / English steht unter „Mein Profil“ – auch in der einfachen Ansicht."""
    pg = app()
    pg.ev("bz.setMode('simple')")
    pg.ev("bz.showTab('set')")
    assert pg.ev("document.body.classList.contains('simple')")
    assert pg.is_visible('#langseg [data-lang=en]')
    pg.click('#langseg [data-lang=en]'); pg.wait_for_timeout(150)
    assert pg.ev("bz.sprache()") == 'en'
    assert not pg.errors


def test_ansichten_auf_englisch(app):
    """Plan, Merkliste, Wunschliste, Erfolge und Reihen zeichnen sich auf Englisch ohne Fehler und ohne deutsche Reste."""
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Band Eins', 'series': 'Saga 1', 'umfang': 600, 'status': 'done', 'done': pg.ev("bz.today()"), **ym(pg, 0)},
                   {'id': 'b', 'title': 'Band Zwei', 'series': 'Saga 2', 'umfang': 600, **ym(pg, 1)}])
    pg.ev("bz.setzeSprache('en')")
    for tab, sec, wort, nicht in [('ach', 'ach', 'Level', 'Stufe'), ('series', 'ser', 'series', 'Reihen'), ('wish', 'wish', 'Wishlist', 'Merkliste'), ('stats', 'stats', 'Overview', 'Überblick')]:
        pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(100)
        txt = pg.ev(f"document.querySelector('#v{sec}').innerText")
        assert wort in txt, (tab, txt[:300])
        assert nicht not in txt, (tab, txt[:300])
    pg.ev("bz.setzeSprache('de')")
    assert not pg.errors
