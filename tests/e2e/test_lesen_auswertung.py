"""Etappe 14b: Statistik je Medium, Lese-Stufen, Lese-Abzeichen, Wortwahl bei Geschenken."""
from conftest import add_books
from test_merkliste import ym


def _buecher(pg):
    td = pg.ev('bz.today()')
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, 'stand': 600, 'status': 'done', 'done': td, **ym(pg, 0)},
                   {'id': 'l1', 'title': 'Roman', 'medium': 'lese', 'umfang': 1200, 'stand': 1200, 'status': 'done', 'done': td, **ym(pg, 0)},
                   {'id': 'e1', 'title': 'E-Book', 'medium': 'lese', 'fmt': 'ebook', 'umfang': 300, 'stand': 100, 'status': 'run', **ym(pg, 0)}])


def test_statistik_je_medium(app):
    pg = app()
    _buecher(pg)
    pg.click('[data-tab=stats]')
    assert pg.ev("!!document.getElementById('smed')")
    pg.click('#smed [data-smed=lese]')
    t = pg.ev("document.getElementById('vstats').innerText")
    assert '1.300 S.' in t and 'gelesen von 1.500 S.' in t and 'Std.' not in t.split('Bücher fertig')[0]
    pg.click('#smed [data-smed=beide]')
    t = pg.ev("document.getElementById('vstats').innerText")
    assert '2 / 3' in t and '10 Std.' in t and '1.300 S.' in t
    assert '1 · 0 · 1' in t            # fertig: gedruckt · E-Book · Hörbuch
    pg.click('#smed [data-smed=hoer]')
    assert '10 Std.' in pg.ev("document.getElementById('vstats').innerText")


def test_lese_stufen_und_abzeichen(app):
    pg = app()
    _buecher(pg)
    assert pg.ev("bz.LESE_STUFEN.von(1200).name") == 'Seitenwender'
    a = pg.ev("Object.fromEntries(bz.achAll().filter(a => a.cat === 'Lesen').map(a => [a.id, a.ok]))")
    assert a['lp1000'] is True and a['lp5000'] is False and a['lb1'] is True and a['ls7'] is False
    pg.click('[data-tab=ach]')
    assert 'Lese-Stufe 2' in pg.ev("document.getElementById('vach').innerText")


def test_ohne_lesen_keine_lese_teile(app):
    pg = app()
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)}])
    assert not pg.ev("bz.achAll().some(a => a.cat === 'Lesen')")
    pg.click('[data-tab=stats]')
    assert not pg.ev("!!document.getElementById('smed')")


def test_wortwahl_geschenke(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Roman', 'medium': 'lese', 'umfang': 300, 'stand': 300, 'status': 'done',
                    'done': pg.ev('bz.today()'), 'giftFrom': 'Christina', 'giftAt': '2026-12-01', **ym(pg, 0)}])
    t = pg.ev("bz.tellText('Christina', [bz.find('l1')])")
    assert 'fertig gelesen' in t and 'gehört' not in t
    t2 = pg.ev("bz.giftText([bz.find('l1')], {})")
    assert 'Buch-Wünsche' in t2
