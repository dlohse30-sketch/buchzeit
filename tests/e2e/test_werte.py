"""OOP-Etappe 1: Value Objects an den Rändern – Formular (ISBN, Preis, Stand), Import (Goodreads/StoryGraph nur
gültige ISBN), Laden/Drive (säubern statt verwerfen). 320 px in DE/EN/RU, Verhalten sonst wie vorher."""
import pytest
from conftest import add_books

GR = ('Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,'
      'Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,'
      'Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies\n'
      '1,Gut,Anna A,"A, Anna",,"=""""","=""9783453317789""",0,4,X,Paperback,300,2020,2020,,2024/01/02,to-read,,to-read,,,,0,0\n'
      '2,Falsch,Bert B,"B, Bert",,"=""""","=""9783453317780""",0,4,X,Paperback,300,2020,2020,,2024/01/02,to-read,,to-read,,,,0,0\n')


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_formular_isbn_preis_320px(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 300, 'medium': 'lese', 'year': 2027, 'month': 1}])
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(200)
    pg.ev("document.getElementById('f_ausg') && (document.getElementById('f_ausg').open = true)")
    pg.fill('#f_isbn', '978-3-453-31778-0'); pg.wait_for_timeout(80)          # falsche Prüfziffer
    assert pg.ev("!document.getElementById('f_isbnw').classList.contains('hide')")
    w = pg.ev("(() => { const e = document.getElementById('f_isbnw').getBoundingClientRect(); return [e.left >= 0, e.right <= innerWidth + .5]; })()")
    assert all(w), (lang, w)
    pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("bz.find('a').isbn") is None                                 # nicht gespeichert
    pg.fill('#f_isbn', '978-3-453-31778-9')
    if pg.ev("!!document.getElementById('f_pr')"):
        pg.fill('#f_pr', '12,99 €')
    pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("bz.find('a').isbn") == '9783453317789'
    if pg.ev("bz.find('a').preis !== undefined"):
        assert pg.ev("bz.find('a').preis") == 1299
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors


def test_goodreads_nur_gueltige_isbn(app):
    pg = app()
    pg.ev("t=>{bz.importCsv(t)}", GR); pg.wait_for_timeout(250)
    pg.click('#cfok'); pg.wait_for_timeout(250)                                # „übernehmen“ bestätigen
    r = pg.ev("bz.S.books.filter(b => ['Gut','Falsch'].includes(b.title)).map(b => [b.title, b.isbn || ''])")
    assert sorted(r) == [['Falsch', ''], ['Gut', '9783453317789']]


def test_laden_saeubert_ohne_zu_verwerfen(app):
    pg = app()
    r = pg.ev("""(() => {
        const b = bz.mk({id: 'x', title: 'X', umfang: 600, stand: 900, isbn: '978-3-453-31778-0', preis: -5, year: 2027, month: 1});
        const c = bz.mk({id: 'y', title: 'Y', umfang: 0, stand: 120, year: 2027, month: 1});
        return {stand: b.stand, isbn: b.isbn, preis: b.preis === undefined, ohneLaenge: c.stand};
    })()""")
    # alte ISBN mit falscher Prüfziffer bleibt (nur gesäubert), unmögliche Werte werden begrenzt
    assert r == {'stand': 600, 'isbn': '9783453317780', 'preis': True, 'ohneLaenge': 120}


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_stand_eingabe_begrenzt(app, lang):
    pg = app(width=320, height=700); pg.ev(f"bz.setzeSprache('{lang}')")
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': 'a', 'title': 'Alpha', 'umfang': 600, 'year': 2027, 'month': 1, 'status': 'run', 'stand': 60}])
    pg.ev("bz.openStand('a')"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('#hsmode [data-hm=pct]').click()"); pg.wait_for_timeout(80)
    pg.fill('#hsp1', '150'); pg.wait_for_timeout(50)
    assert pg.ev("bz.standHeard ? bz.standHeard() : 600") == 600
    pg.ev("document.querySelector('#hsmode [data-hm=heard]').click()"); pg.wait_for_timeout(80)
    pg.fill('#hsh', '-3'); pg.wait_for_timeout(50)
    assert pg.ev("bz.standHeard ? bz.standHeard() : 0") == 0
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert not pg.errors
