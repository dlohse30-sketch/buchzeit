"""Etappe 19: Aufräumen – Knopf „Stand“, Zwischenüberschriften im Monat, 📖-Platzhalter."""
from conftest import add_books
from test_merkliste import ym


def test_stand_knopf_passt_sich_an(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Nur Lesen', 'medium': 'lese', 'umfang': 400, 'stand': 10, 'status': 'run', **ym(pg, 0)}])
    pg.ev("bz.menue('stand')"); pg.wait_for_timeout(100)
    assert 'Heute gelesen' in pg.ev("document.querySelector('#sh2 h3').textContent")
    assert not pg.ev("!!document.querySelector('[data-stmed]')")          # nur ein Medium: kein Umschalter
    pg.ev("bz.closeSheet2()")
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, 'stand': 60, 'status': 'run', **ym(pg, 0)}])
    pg.ev("bz.menue('stand')"); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#sh2 h3').textContent").startswith('📖')   # zuletzt benutzt: Lesen
    pg.click('[data-stmed=hoer]'); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#sh2 h3').textContent").startswith('Hörstand')
    assert 'Nur Lesen' not in pg.ev("document.getElementById('hsb').textContent")    # Hörstand ohne Lesebücher
    pg.ev("bz.closeSheet2()"); pg.ev("bz.menue('stand')"); pg.wait_for_timeout(100)
    assert pg.ev("document.querySelector('#sh2 h3').textContent").startswith('Hörstand')   # merkt sich Hören


def test_zwischenueberschriften_nur_bei_beiden(app):
    pg = app()
    add_books(pg, [{'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)},
                   {'id': 'h2', 'title': 'Hörbuch 2', 'umfang': 120, **ym(pg, 1)}])
    pg.ev("bz.render()")
    assert pg.ev("document.querySelectorAll('#list .mg').length") == 0
    add_books(pg, [{'id': 'l1', 'title': 'Lesebuch', 'medium': 'lese', 'umfang': 352, **ym(pg, 0)}])
    pg.ev("bz.render()")
    t = pg.ev("[...document.querySelectorAll('#list .mg')].map(x => x.textContent)")
    assert t == ['🎧 Hörbücher · 1 · noch 10 Std.', '📖 Lesen · 1 · noch 352 S.']
    # Platzhalter
    pg.ev("bz.S.pcov = true; bz.render()")
    assert pg.ev("document.querySelector('.row[data-id=l1] .cvn').textContent") == '📖'
    assert pg.ev("document.querySelector('.row[data-id=h1] .cvn').textContent") == '🎧'
