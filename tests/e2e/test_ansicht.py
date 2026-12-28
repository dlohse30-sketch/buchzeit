"""Ansichten als Komponenten (Etappe 8): jeder Reiter ist ein Ansicht-Objekt."""
from conftest import add_books
from test_merkliste import ym


def _buecher(pg):
    add_books(pg, [{'id': 'a', 'title': 'Elantris', 'series': 'Cosmere', 'umfang': 600, 'status': 'done', 'done': pg.ev('hp.today()'), **ym(pg, 0)},
                   {'id': 'b', 'title': 'Warbreaker', 'series': 'Cosmere', 'umfang': 700, **ym(pg, 1)}])



def test_reiter_sind_ansichten(app):
    pg = app()
    _buecher(pg)
    assert pg.ev("[...hp.ANSICHTEN.keys()]") == ['plan', 'wish', 'stats', 'series', 'ach', 'set']
    assert pg.ev("[...hp.ANSICHTEN.values()].every(a => a instanceof hp.Ansicht)")
    # nur die sichtbare Ansicht wird gezeichnet
    vorher = pg.ev("Object.fromEntries([...hp.ANSICHTEN].map(([k,a]) => [k, a.gezeichnet]))")
    pg.click('[data-tab=series]')
    nach = pg.ev("Object.fromEntries([...hp.ANSICHTEN].map(([k,a]) => [k, a.gezeichnet]))")
    assert nach['series'] > vorher['series']
    assert nach['stats'] == vorher['stats'] and nach['wish'] == vorher['wish']
    # Umblenden: genau ein Bereich sichtbar
    assert pg.ev("[...hp.ANSICHTEN.values()].filter(a => !a.el.classList.contains('hide')).map(a => a.tab)") == ['series']


def test_klicks_in_eigenen_ansichten(app):
    pg = app()
    _buecher(pg)
    pg.click('[data-tab=ach]')
    subs = pg.ev("[...document.querySelectorAll('#vach .asub [data-asub]')].map(b => b.dataset.asub)")
    assert len(subs) >= 2
    pg.click(f'#vach .asub [data-asub="{subs[1]}"]')
    assert pg.ev(f"document.querySelector('#vach .asub [data-asub=\"{subs[1]}\"]').getAttribute('aria-selected')") == 'true'
    pg.click('[data-tab=series]')
    if pg.ev("!!document.querySelector('#vser [data-rsub]')"):
        n = pg.ev("hp.ANSICHTEN.get('series').gezeichnet")
        pg.click('#vser .asub [data-rsub]:not(.on) >> nth=0')
        assert pg.ev("hp.ANSICHTEN.get('series').gezeichnet") >= n


def test_laenge_je_medium(app):
    pg = app()
    assert pg.ev("hp.Book.prototype.laenge.call({umfang: 750, medium: 'hoer'})") == '12:30 Std.'
    assert pg.ev("hp.Book.prototype.laenge.call({umfang: 1240, medium: 'lese'})") == '1.240 S.'


def test_kurzbefehl_oeffnet_reiter(app, base_url):
    """Store-Vorbereitung: ein Kurzbefehl (./?tab=wish) öffnet die App direkt im Reiter; die Adresse wird wieder sauber."""
    pg = app()
    pg.goto(base_url + '?tab=wish')
    pg.wait_for_function('window.hp && window.hp.S')
    pg.wait_for_timeout(300)
    assert pg.ev('hp.V.tab') == 'wish'
    assert not pg.ev("document.getElementById('vwish').classList.contains('hide')")
    assert '?' not in pg.url
    pg.goto(base_url + '?tab=quatsch')
    pg.wait_for_function('window.hp && window.hp.S')
    assert pg.ev('hp.V.tab') == 'plan'
