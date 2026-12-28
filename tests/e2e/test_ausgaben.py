"""Etappe 18: Preis & Ausgaben – Preis im Buch, Abo-Kosten (Audible, Spotify), Kachel in der Statistik."""
from conftest import add_books
from test_merkliste import ym

MEHR = "document.querySelectorAll('.fmore').forEach(d => d.open = true)"


def test_preise_lesen(app):
    pg = app()
    assert pg.ev("bz.preisAus('12,99')") == 1299
    assert pg.ev("bz.preisAus('12.99 €')") == 1299
    assert pg.ev("bz.preisAus('€ 9')") == 900
    assert pg.ev("bz.preisAus('1.234,50')") == 123450
    assert pg.ev("bz.preisAus('')") == 0 and pg.ev("bz.preisAus('abc')") == 0
    assert pg.ev("bz.euro(1299)") == '12,99 €'


def test_preis_im_buch_und_kachel(app):
    pg = app()
    add_books(pg, [{'id': 'a', 'title': 'Gekauft', 'medium': 'lese', 'umfang': 300, 'stand': 300, 'status': 'done',
                    'done': pg.ev('bz.today()'), **ym(pg, 0)},
                   {'id': 'h', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("bz.openSheet('a')"); pg.ev(MEHR)
    pg.fill('#f_pr', '14,99'); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("bz.find('a').preis") == 1499
    pg.ev("bz.openSheet('a')"); pg.ev(MEHR)
    assert pg.ev("document.getElementById('f_pr').value") == '14,99'
    pg.ev("bz.closeSheet()")
    pg.ev("bz.S.kosten = {aud: 995, spo: 0}")
    k = pg.ev("bz.curK()")
    z = pg.ev(f"bz.ausgaben({k}, {k}, 'beide')")
    assert (z['buecher'], z['aud'], z['summe'], z['fertig'], z['proBuch']) == (1499, 995, 2494, 1, 2494)
    assert pg.ev(f"bz.ausgaben({k}, {k}, 'lese').summe") == 1499              # Lesen: ohne Abo
    assert pg.ev(f"bz.ausgaben({k}, {k}, 'hoer').summe") == 995               # Hören: Abo, Lesebuch nicht
    assert pg.ev(f"bz.ausgaben({k + 1}, {k + 3}, 'hoer').summe") == 0         # Zukunft: kein Abo
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert 'Ausgaben:' in pg.ev("document.getElementById('vstats').textContent")


def test_abo_pause_und_einstellung(app):
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)}])
    k = pg.ev("bz.curK()")
    pg.ev(f"bz.S.kosten = {{aud: 995, spo: 1099}}; bz.S.cpz = {{a: {k - 1}, b: {k - 1}}}")
    z = pg.ev(f"bz.ausgaben({k - 2}, {k}, 'hoer')")
    assert (z['nAud'], z['nSpo']) == (2, 3)                                      # pausierter Monat ohne Audible
    pg.ev("bz.showTab('set'); document.getElementById('srcset').closest('details').open = true; bz.render()")
    assert pg.ev("document.getElementById('kaud').value") == '9,95'
    pg.fill('#kspo', '5,99'); pg.dispatch_event('#kspo', 'change'); pg.wait_for_timeout(150)
    assert pg.ev("bz.S.kosten.spo") == 599
    j = pg.ev("JSON.parse(bz.exportText())")
    assert j['set']['kosten'] == {'aud': 995, 'spo': 599}
    assert 'Ausgaben' not in pg.ev("bz.S.books.length ? '' : 'x'")


def test_ohne_angaben_keine_kachel(app):
    pg = app()
    add_books(pg, [{'id': 'h', 'title': 'Hörbuch', 'umfang': 600, **ym(pg, 0)}])
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(150)
    assert 'Ausgaben:' not in pg.ev("document.getElementById('vstats').textContent")
    assert 'preis' not in pg.ev("JSON.stringify(bz.find('h'))")              # alte Bücher im JSON unverändert
