"""Etappe 24 (.36): Modus „Benutzerdefiniert“ – 9 Funktionsgruppen, zentrale Prüfung S.hat(...)."""
from conftest import add_books

VIS = "(s => {const e = document.querySelector(s); return !!e && e.offsetParent !== null})"


def _daten(pg):
    add_books(pg, [{'id': 'a', 'title': 'Mistborn 1', 'series': 'Mistborn 1', 'umfang': 600, 'year': 2027, 'month': 1},
                   {'id': 'b', 'title': 'Mistborn 2', 'series': 'Mistborn 2', 'umfang': 600, 'year': 2027, 'month': 2},
                   {'id': 'g', 'title': 'Geschenk', 'umfang': 600, 'giftFrom': 'Oma', 'giftAt': '2026-12-24', 'owned': True, 'year': 2027, 'month': 2},
                   {'id': 'm', 'title': 'Merk', 'umfang': 600, 'year': 2199, 'month': 12}])


def test_hat_je_modus(app):
    pg = app(); _daten(pg)
    pg.ev("bz.setMode('simple')")
    assert not any(pg.ev(f"bz.S.hat('{g}')") for g in ('reihen', 'erfolge', 'profi'))
    pg.ev("bz.setMode('all')")
    assert all(pg.ev(f"bz.S.hat('{g}')") for g in ('reihen', 'erfolge', 'profi'))
    pg.ev("bz.setMode('custom')")                                     # startet mit dem, was zu sehen war (alles)
    assert pg.ev("bz.S.uiF.length") == 9 and pg.ev("bz.S.simple()")
    pg.ev("bz.S.uiF = ['reihen']; bz.render()")
    assert pg.ev("bz.S.hat('reihen')") and not pg.ev("bz.S.hat('geschenke')")
    e = pg.ev("bz.S.extras()")
    assert e['ui'] == 'custom' and e['uiF'] == ['reihen']


def test_schalter_wirken_einzeln_und_ohne_datenverlust(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=true'); _daten(pg)
        pg.ev("bz.setMode('simple')"); pg.ev("bz.setMode('custom')")
        assert pg.ev("bz.S.uiF") == []
        vorher = pg.ev("JSON.stringify(bz.S.books.map(b => JSON.parse(JSON.stringify(b))))")
        pg.ev("bz.showTab('set')"); pg.wait_for_timeout(150); pg.ev("document.getElementById('profd').open = true")
        assert pg.ev("document.querySelectorAll('#uigr [data-gr]').length") == 9
        assert pg.ev("document.querySelector('#uiseg [data-ui=custom]').getAttribute('aria-pressed')") == 'true'
        assert not pg.ev(f"{VIS}('#tab-series')") and not pg.ev(f"{VIS}('#tab-ach')")
        pg.ev("document.querySelector('#uigr [data-gr=reihen]').click()"); pg.wait_for_timeout(100)
        assert pg.ev(f"{VIS}('#tab-series')") and not pg.ev(f"{VIS}('#tab-ach')"), lang
        pg.ev("document.querySelector('#uigr [data-gr=erfolge]').click()"); pg.wait_for_timeout(100)
        assert pg.ev(f"{VIS}('#tab-ach')")
        pg.ev("document.querySelector('#uigr [data-gr=abos]').click()"); pg.wait_for_timeout(100)
        assert pg.ev(f"{VIS}('#srcd')")                                       # Abo-Einstellungen sichtbar
        pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(100)
        assert not pg.ev("document.getElementById('wmode')")
        pg.ev("bz.showTab('set')"); pg.ev("document.getElementById('profd').open = true"); pg.ev("document.querySelector('#uigr [data-gr=geschenke]').click()"); pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(100)
        assert pg.ev("document.querySelectorAll('#wmode .chip').length") == 4
        pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(100)
        assert 'chk' not in pg.ev("[...document.querySelectorAll('#chips .chip')].map(c => c.dataset.f)")
        pg.ev("bz.showTab('set')"); pg.ev("document.getElementById('profd').open = true"); pg.ev("document.querySelector('#uigr [data-gr=profi]').click()"); pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(100)
        assert 'chk' in pg.ev("[...document.querySelectorAll('#chips .chip')].map(c => c.dataset.f)")
        pg.ev("bz.showTab('set')"); pg.wait_for_timeout(100)
        aus = pg.ev("""[...document.querySelectorAll('#uibox .chip, #uigr .chk')].filter(c => {const r = c.getBoundingClientRect();
            return r.width && (r.right > innerWidth + 0.5 || c.scrollWidth > c.clientWidth + 1)}).length""")
        assert aus == 0 and pg.ev("document.documentElement.scrollWidth") <= 320, lang
        pg.ev("bz.setMode('all')"); pg.ev("bz.setMode('custom')")
        assert pg.ev("bz.S.uiF.length") == 9                                  # aus „Alle“ kommend: alles an
        assert pg.ev("JSON.stringify(bz.S.books.map(b => JSON.parse(JSON.stringify(b))))") == vorher
        assert not pg.errors


def test_auswahl_kommt_ueber_drive(app):
    pg = app()
    pg.ev("bz.S.laden({ui: 'custom', uiT: Date.now() + 1000, uiF: ['statistik', 'quatsch', 'reihen']})")
    assert pg.ev("bz.S.ui") == 'custom' and pg.ev("bz.S.uiF") == ['reihen', 'statistik']
