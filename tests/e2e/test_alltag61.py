"""Etappe 61: weitere Ausgaben, Tempo-Fenster, ähnliche Bücher beim Import"""
import pytest
from conftest import add_books
from test_merkliste import ym


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_ausgaben_ohne_doppelzaehlung_320px(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'p', 'title': 'Mit Preis', 'umfang': 300, 'preis': 1000, **ym(pg, 0)},
                   {'id': 'o', 'title': 'Ohne Preis', 'umfang': 300, **ym(pg, 0)}])
    summe = "(() => { const k = bz.curK(); return bz.ausgaben(k, k, 'beide').summe; })()"
    assert pg.ev(summe) == 1000
    guth = pg.ev("bz.S.cred.n")
    pg.ev("bz.buchungsFenster()"); pg.wait_for_selector('#bu_c')
    pg.fill('#bu_c', '24,95'); pg.click('#bu_ok')
    assert pg.ev(summe) == 3495 and pg.ev("bz.S.cred.n") == guth + 3
    pg.click('[data-buart=audible]'); pg.fill('#bu_c', '7,95'); pg.select_option('#bu_b', 'p'); pg.click('#bu_ok')
    assert pg.ev(summe) == 3495                                # Preis steht schon beim Buch
    pg.fill('#bu_c', '5'); pg.select_option('#bu_b', 'o'); pg.click('#bu_ok')
    assert pg.ev(summe) == 3995
    pg.click('#bu_ok'); assert pg.ev("bz.S.buchungen.length") == 3      # ohne Betrag nichts
    assert pg.ev("document.documentElement.scrollWidth") == 320
    assert pg.ev("[...document.querySelectorAll('#sh2 button, #sh2 input, #sh2 select')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= 320.5; })")
    pg.click('[data-buweg] >> nth=0'); assert pg.ev("bz.S.buchungen.filter(x => x.weg).length") == 1
    # Sicherung nimmt die Einträge mit
    assert len(pg.ev("JSON.parse(bz.exportText()).set.buchungen")) == 3
    assert not pg.errors


def test_drive_alte_version_verliert_keine_ausgaben(app):
    pg = app(ruhig=True)
    pg.ev("bz.S.buchungen = [{id: 'a', art: 'extern', d: bz.today(), c: 500, t: 5}]")
    pg.ev("bz.driveMerge({k: 3, books: bz.S.books, settings: {}})")
    assert pg.ev("bz.S.buchungen.length") == 1
    pg.ev("bz.driveMerge({k: 4, books: bz.S.books, settings: {buchungen: [{id: 'a', t: 9, weg: true}]}})")
    assert pg.ev("bz.S.buchungen[0].weg") is True


def test_tempo_fenster_statt_jahresschnitt(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'a', 'title': 'Lang', 'umfang': 3000, 'stand': 1200, 'status': 'run', **ym(pg, 0)}])
    pg.ev("bz.S.log = {[bz.today()]: 60}; bz.S.statMed = 'hoer'; bz.showTab('stats')"); pg.wait_for_timeout(200)
    assert pg.ev("document.querySelector('.fc').textContent").count('zu wenig Daten') == 1
    pg.ev("""(() => { const o = {}; for (let i = 0; i < 20; i++) { const d = new Date(Date.parse(bz.today() + 'T12:00:00Z') - i * 864e5); o[d.toISOString().slice(0, 10)] = 60; } bz.S.log = o; bz.render(); })()""")
    t = pg.ev("document.querySelector('.fc').textContent")
    assert 'letzte 20 Tage' in t and 'fertig' in t
    pg.click('[data-tf="14"]'); assert 'letzte 14 Tage' in pg.ev("document.querySelector('.fc').textContent")
    assert pg.ev("localStorage.getItem('buchzeit.tempofenster')") == '14'
    assert not pg.errors


def test_import_hinweis_andere_sprache(app):
    pg = app(ruhig=True)
    add_books(pg, [{'id': 'h', 'title': 'Der Hobbit', 'author': 'J. R. R. Tolkien', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("""bz.buildImport([{title: 'The Hobbit', author: 'J. R. R. Tolkien', lengthMin: 660, app: 'audible'},
      {title: 'Mort', author: 'Terry Pratchett', lengthMin: 400, app: 'audible'}])""")
    L = pg.ev("[...document.querySelectorAll('#sh2 .aehn')].map(e => e.textContent)")
    assert len(L) == 1 and 'Der Hobbit' in L[0] and 'anderen Sprache' in L[0]
    assert pg.ev("document.querySelectorAll('#sh2 [data-i]').length") == 2    # nur ein Hinweis, nichts wird gesperrt


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_neues_buch_aehnlich_und_reihe(app, lang):
    pg = app(width=320, height=700, ruhig=True); pg.ev(f"bz.setzeSprache('{lang}')")
    add_books(pg, [{'id': 'h', 'title': 'Der Hobbit', 'author': 'J. R. R. Tolkien', 'umfang': 600, **ym(pg, 0)},
                   {'id': 's', 'title': 'Scythe', 'author': 'Neal Shusterman', 'series': 'Scythe 1', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("bz.openSheet()"); pg.wait_for_selector('#f_t')
    pg.fill('#f_t', 'The Hobbit'); assert pg.text_content('#f_aehn') == ''       # ohne Autor kein Hinweis
    pg.fill('#f_a', 'J. R. R. Tolkien'); assert 'Der Hobbit' in pg.text_content('#f_aehn')
    pg.fill('#f_t', 'Scythe, Band 3'); pg.fill('#f_a', 'Neal Shusterman')
    assert pg.ev("document.querySelector('#f_s').value") == ''                   # nichts von selbst
    assert pg.ev("document.documentElement.scrollWidth") == 320
    pg.click('#f_aehn [data-reihe]')
    assert pg.ev("document.querySelector('#f_s').value") == 'Scythe 3' and not pg.ev("!!document.querySelector('[data-reihe]')")
    pg.ev("bz.closeSheet()"); pg.wait_for_timeout(300)
    pg.ev("bz.openSheet('h')"); pg.wait_for_timeout(150); assert not pg.ev("!!document.querySelector('#f_aehn')")
    assert not pg.errors


def test_spotify_stunden_frei(app):
    pg = app(width=320, height=700, ruhig=True)
    add_books(pg, [{'id': 's', 'title': 'Spotify-Buch', 'umfang': 600, 'src': 'spo', **ym(pg, 0)}])
    pg.ev("bz.showTab('set')"); pg.ev("document.querySelectorAll('#vset details').forEach(d => { d.open = true; })"); pg.wait_for_timeout(200)
    assert pg.ev("[...document.querySelectorAll('#cq option')].map(o => o.value)") == ['0', '12', '15', '27', '30', 'frei']
    assert not pg.is_visible('#cqf')
    pg.select_option('#cq', '0'); pg.wait_for_timeout(150)
    pg.ev("bz.showTab('plan')"); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.spoQ") == 0 and 'nicht gebucht' in pg.ev("[...document.querySelectorAll('#list .mb')].map(e => e.textContent).join()")
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(200)
    pg.select_option('#cq', 'frei'); assert pg.is_visible('#cqf') and pg.ev("bz.S.spoQ") == 0
    pg.fill('#cqf', '22'); pg.ev("document.querySelector('#cqf').dispatchEvent(new Event('change', {bubbles: true}))"); pg.wait_for_timeout(150)
    assert pg.ev("bz.S.spoQ") == 22 and pg.input_value('#cqf') == '22' and pg.input_value('#cq') == 'frei'
    assert pg.ev("JSON.parse(bz.exportText()).set.spoQ") == 22
    assert pg.ev("document.documentElement.scrollWidth") == 320 and not pg.errors
