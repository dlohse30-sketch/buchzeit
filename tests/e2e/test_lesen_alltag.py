"""Etappe 14c (1): Leihfrist mit Kalender, „Habe ich das schon?“, Reihen-Merker, Einrichtungsfrage, Sicherung mit Leihfrist."""
import datetime
from conftest import add_books
from test_merkliste import ym


def _tag(pg, n):
    return pg.ev(f"(() => {{ const d = new Date(); d.setDate(d.getDate() + {n}); return `${{d.getFullYear()}}-${{String(d.getMonth()+1).padStart(2,'0')}}-${{String(d.getDate()).padStart(2,'0')}}` }})()")


def test_leihfrist_hinweis_planer_und_kalender(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Ohne Frist', 'medium': 'lese', 'umfang': 300, **ym(pg, 0)},
                   {'id': 'b', 'title': 'Leihbuch', 'medium': 'lese', 'src': 'bib', 'rueck': _tag(pg, 2), 'umfang': 300, **ym(pg, 1)}])
    assert pg.ev("bz.find('b').rueck") == _tag(pg, 2)
    assert pg.ev("bz.rueckHinweise()") == ['Rückgabe in 2 Tagen: „Leihbuch“']
    pg.ev("bz.render()")
    assert 'Rückgabe in 2 Tagen' in pg.ev("document.getElementById('rueckw').textContent")
    # Umplanen: Leihbuch vor das Buch ohne Frist
    r = pg.ev("bz.computePlan(60).res.filter(x => x.b.medium === 'lese').map(x => x.b.id)")
    assert r[0] == 'b'
    # Kalender-Datei
    ics = pg.ev(f"bz.icsText({{titel: 'Rückgabe: Leihbuch', datum: '{_tag(pg, 2)}', vorher: 2}})")
    assert 'BEGIN:VEVENT' in ics and 'DTSTART;VALUE=DATE:' + _tag(pg, 2).replace('-', '') in ics and 'BEGIN:VALARM' in ics
    # Rückgabe nur bei Bücherei/geliehen
    assert pg.ev("bz.mk({medium: 'lese', src: 'kauf', rueck: '2027-01-01'}).rueck") == ''


def test_rueckgabe_im_fenster(app):
    pg = app()
    pg.ev("bz.openSheet(null, {medium: 'lese'})")
    pg.ev("document.querySelectorAll('.fmore').forEach(d => d.open = true)")
    assert pg.ev("document.getElementById('f_rw').classList.contains('hide')")
    pg.click('#f_src [data-src=bib]')
    assert not pg.ev("document.getElementById('f_rw').classList.contains('hide')")
    pg.fill('#f_t', 'Aus der Bücherei')
    pg.fill('#f_rk', '2027-01-15')
    with pg.expect_download() as d:
        pg.click('#f_ics')
    assert d.value.suggested_filename.endswith('.ics')
    pg.click('#f_save')
    assert pg.ev("bz.S.books.find(b => b.title === 'Aus der Bücherei').rueck") == '2027-01-15'


def test_habe_ich_das_schon(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Der Name des Windes', 'medium': 'lese', 'umfang': 800, 'stand': 800,
                    'status': 'done', 'done': '2026-05-03', 'year': 2026, 'month': 5},
                   {'id': 'b', 'title': 'Die Furcht des Weisen', 'umfang': 900, **ym(pg, 2)}])
    h = pg.ev("bz.schonHTML('des')")
    assert 'schon gelesen am 3.5.2026' in h and 'steht im Plan' in h
    pg.fill('#q', 'Windes')
    pg.wait_for_timeout(200)
    assert 'Habe ich das schon?' in pg.ev("document.getElementById('list').textContent")


def test_reihen_merker(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Band eins', 'series': 'Saga 1', 'umfang': 600, 'note': 'Endet mit Cliffhanger – Band 2 direkt danach', **ym(pg, 0)},
                   {'id': 'b', 'title': 'Band zwei', 'series': 'Saga 2', 'umfang': 600, **ym(pg, 1)}])
    assert pg.ev("bz.vorigerBand(bz.find('b')).id") == 'a'
    pg.ev("bz.openSheet('b')")
    assert 'Endet mit Cliffhanger' in pg.ev("document.getElementById('shc').textContent")
    pg.ev("bz.closeSheet()")
    pg.ev("bz.openSheet('a')")
    assert 'Merker' not in pg.ev("document.getElementById('shc').textContent")


def test_einrichtung_nur_lesen(app):
    pg = app()
    pg.ev("bz.openOnboard()")
    pg.click('#obnext')                                          # .38: Willkommen
    pg.click('#obmed [data-obm=lese]')
    assert not pg.ev("!!document.getElementById('obsrc')")
    assert pg.ev("!!document.getElementById('obsp') && !document.getElementById('obt')")   # Tempo auf derselben Seite
    pg.ev("bz.closeSheet2()")


def test_leihfrist_in_sicherung_und_drive(app, drive):
    A = app()
    add_books(A, [{'id': 'l1', 'title': 'Leih', 'medium': 'lese', 'src': 'leih', 'rueck': '2027-02-01', 'umfang': 200, **ym(A, 0)}])
    j = A.ev("JSON.parse(bz.exportText())")
    assert [b for b in j['books'] if b['id'] == 'l1'][0]['rueck'] == '2027-02-01'
    A.ev('bz.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('bz.driveOn()'); B.wait_for_timeout(1200)
    assert B.ev("bz.find('l1').rueck") == '2027-02-01'
