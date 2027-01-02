"""Etappe 54: das Buch-Fenster in vier Gruppen – zugeklappt mit Kurzfassung, gemerkt, nichts geht beim Speichern verloren."""
import pytest
from conftest import add_books

B = {'id': 'a', 'title': 'Der Turm', 'author': 'A. Autor', 'narrator': 'S. Sprecherin', 'series': 'Turmsaga 2', 'genre': 'Fantasy', 'umfang': 900,
     'stand': 300, 'status': 'run', 'year': 2026, 'month': 11, 'src': 'aud', 'owned': True, 'preis': 995, 'rel': '2024-05-06', 'isbn': '9783453317789',
     'lang': 'en', 'pinned': True, 'note': 'Notiz', 'thought': 'Gedanke', 'rating': 3.5, 'eindr': ['spannend', 'episch'], 'tags': ['Urlaub'],
     'zitate': [{'t': 'Ein Satz.', 's': '12'}], 'trackFreitext': '7', 'merkhilfe': 'X'}


def start(app, **k):
    pg = app(ruhig=True, **k); pg.ev("bz.setMode('all')"); add_books(pg, [B])
    return pg


def test_gruppen_zugeklappt_mit_kurzfassung_und_gemerkt(app):
    pg = start(app); pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100)
    g = pg.ev("[...document.querySelectorAll('#shc .fgr')].map(d=>[d.dataset.fg,d.open,d.querySelector('.fgk').textContent])")
    assert [x[0] for x in g] == ['angaben', 'quelle', 'meinung', 'ordnen'] and not any(x[1] for x in g), g
    assert 'Turmsaga 2 · Fantasy' in g[0][2] and 'Audible' in g[1][2] and 'episch' in g[2][2] and 'Urlaub' in g[3][2], g
    for s in ['#f_t', '#f_a', '#f_n', '#f_dh', '#f_m', '#f_st', '#f_hh', '#f_r', '#f_save']:
        assert pg.is_visible(s), s                                              # das Wichtige steht offen da
    assert not pg.is_visible('#f_g')
    pg.click('#shc [data-fg=angaben] > summary'); pg.wait_for_timeout(100); assert pg.is_visible('#f_g')
    pg.click('#f_cancel'); pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100)
    assert pg.is_visible('#f_g') and not pg.is_visible('#f_th')                  # gemerkt: nur diese Gruppe
    assert not pg.errors


@pytest.mark.parametrize('modus', ['all', 'simple'])
def test_speichern_ohne_aenderung_laesst_alles_wie_es_ist(app, modus):
    pg = start(app); pg.ev(f"bz.setMode('{modus}')")
    vor = pg.ev("JSON.stringify(bz.find('a'))")
    pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100); pg.click('#f_save'); pg.wait_for_timeout(200)
    assert pg.ev("JSON.stringify(bz.find('a'))") == vor


def test_falsche_isbn_klappt_die_gruppe_auf(app):
    pg = start(app); pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(100)
    pg.ev("document.querySelector('#f_isbn').value='9783453317780'"); pg.click('#f_save'); pg.wait_for_timeout(100)
    assert pg.is_visible('#f_isbn') and pg.ev('document.activeElement.id') == 'f_isbn'


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
@pytest.mark.parametrize('med', ['hoer', 'lese'])
def test_buchfenster_320px(app, lang, med):
    pg = start(app, width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}');bz.openSheet('a')")
    if med == 'lese': pg.click('[data-med=lese]')
    pg.ev("document.querySelectorAll('#shc details').forEach(d=>d.open=true)"); pg.wait_for_timeout(100)
    r = pg.ev("""({breit: document.documentElement.scrollWidth, raus: [...document.querySelectorAll('#shc *')].filter(e => e.offsetParent && !e.closest('.chips:not(.wrap)') && e.getBoundingClientRect().right > innerWidth + .5).map(e => e.id || e.className || e.tagName)})""")
    assert r == {'breit': 320, 'raus': []}, (lang, r)
    assert not pg.errors
