""".39: Tour – Schritte je Ansicht, Weiter/Zurück/Überspringen, einmal von selbst, wiederholbar, 320 px DE/EN/RU."""
from conftest import add_books


def ids(pg):
    return pg.ev("bz.tourSchritte().map(s => s.id)")


def test_schritte_je_ansicht(app):
    pg = app()
    pg.ev("bz.setMode('simple')")
    assert ids(pg) == ['rem', 'stand', 'wish', 'stats', 'touren']          # Einfach: vier kurze Schritte + Touren steuern
    pg.ev("bz.setMode('all')")
    assert ids(pg) == ['rem', 'stand', 'fab', 'wish', 'stats', 'series', 'ach', 'set', 'touren']
    pg.ev("bz.setMode('custom');bz.S.uiF=['erfolge'];bz.render()")
    assert ids(pg) == ['rem', 'stand', 'fab', 'wish', 'stats', 'ach', 'set', 'touren']


def test_weiter_zurueck_ueberspringen(app):
    pg = app()
    pg.ev("bz.setMode('simple');bz.showTab('wish')")
    pg.ev("bz.tourStart()"); pg.wait_for_timeout(150)
    assert pg.ev("bz.tab") == 'plan' and pg.ev("document.activeElement.id") == 'tourw'
    assert pg.ev("document.querySelector('#tourb .tour-nr').textContent") == '1 von 5'
    assert pg.ev("bz.S.hint.tour") == pg.ev("bz.TOUR_FASSUNG") == 2
    pg.click('#tourw'); pg.wait_for_timeout(100)
    assert pg.ev("document.getElementById('tourt').textContent") == 'Stand eintragen'
    pg.click('#tourz'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#tourb .tour-nr').textContent") == '1 von 5'
    pg.click('#tourw'); pg.click('#tourw'); pg.click('#tourw'); pg.wait_for_timeout(100)
    pg.click('#tourw'); pg.wait_for_timeout(300)                          # .43: letzter Schritt in Mehr → Hilfe
    assert pg.ev("document.getElementById('tourt').textContent").startswith('🔁') and pg.ev("!document.getElementById('tourx')")
    assert pg.ev("bz.tab") == 'set'
    pg.click('#tourw'); pg.wait_for_timeout(200)
    assert pg.ev("!document.getElementById('tourb') && !document.getElementById('tourhl')") and pg.ev("bz.tab") == 'plan'
    pg.ev("bz.tourStart()"); pg.wait_for_timeout(100)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    assert pg.ev("!document.getElementById('tourb')")
    pg.ev("bz.tourStart()"); pg.click('#tourx'); pg.wait_for_timeout(100)
    assert pg.ev("!document.getElementById('tourb')")
    # wiederholen unter Mehr → Hilfe
    pg.ev("bz.showTab('set');document.getElementById('hilfd').open=true"); pg.wait_for_timeout(100)
    pg.click('#tourgo'); pg.wait_for_timeout(150)
    assert pg.ev("!!document.getElementById('tourb')")
    assert not pg.errors


def test_einmal_von_selbst_nach_fenstern(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2027, 'month': 1}])
    pg.ev("bz.S.gam=false;window.__bzNoTour=false;bz.openStand()")
    pg.ev("bz.tourAuto()"); pg.wait_for_timeout(300)
    assert pg.ev("!document.getElementById('tourb')")                     # wartet, solange ein Fenster offen ist
    for _ in range(3):                                                    # auch die Monatsaufgaben-Wahl schließen
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(600)
    pg.wait_for_timeout(1600)
    assert pg.ev("!!document.getElementById('tourb')")
    pg.click('#tourx'); pg.ev("bz.tourAuto()"); pg.wait_for_timeout(300)
    assert pg.ev("!document.getElementById('tourb')")                     # nur einmal
    # neue Nutzer ohne Einrichtung und Bücher: keine Tour
    pg2 = app()
    pg2.ev("window.__bzNoTour=false;bz.tourAuto()"); pg2.wait_for_timeout(300)
    assert pg2.ev("!document.getElementById('tourb')")
    assert not pg.errors


def test_tour_auf_320px_drei_sprachen(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320, height=640)
        pg.ev(f"bz.setzeSprache('{lang}');bz.setMode('all');bz.tourStart()"); pg.wait_for_timeout(150)
        n = 0
        while pg.ev("!!document.getElementById('tourb')") and n < 10:
            n += 1
            r = pg.ev("""(() => {const b = document.getElementById('tourb').getBoundingClientRect(),
                h = document.getElementById('tourhl').getBoundingClientRect();
                return [b.left >= 0, b.right <= innerWidth + 0.5, b.top >= 0, b.bottom <= innerHeight + 0.5,
                        !(b.top < h.bottom - 8 && b.bottom > h.top + 8), document.documentElement.scrollWidth <= 320]})()""")
            assert all(r), (lang, pg.ev("document.getElementById('tourt').textContent"), r)
            pg.click('#tourw'); pg.wait_for_timeout(350)
        assert n == len(ids(pg)) == 9, (lang, n)                       # kein Schritt verschluckt (auch nicht ＋)
        assert not pg.errors
