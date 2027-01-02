"""Etappe 16: Pull-List – Reihe folgen, „Bald erscheint“, am Erscheinungstag auf Merkliste/Wunschliste, Kalender, Erinnerung."""
from conftest import add_books, gruppen_auf


def _reihe(pg):
    add_books(pg, [
        {'id': 'b1', 'title': 'Saga #60', 'series': 'Saga 60', 'medium': 'lese', 'umfang': 32, 'status': 'done',
         'done': '2026-11-01', 'year': 2026, 'month': 11},
        {'id': 'b2', 'title': 'Saga #61', 'series': 'Saga 61', 'medium': 'lese', 'umfang': 32, 'rel': '2027-02-10',
         'year': 2027, 'month': 2},
        {'id': 'b3', 'title': 'Saga #62', 'series': 'Saga 62', 'medium': 'lese', 'umfang': 32, 'rel': '2027-03-10',
         'year': 2027, 'month': 3},
        {'id': 'x1', 'title': 'Einzeln', 'rel': '2027-01-20', 'umfang': 600, 'year': 2027, 'month': 1}])


def test_bald_erscheint_und_folgen(app):
    pg = app()
    _reihe(pg)
    assert [b['id'] for b in pg.ev("JSON.parse(JSON.stringify(bz.baldListe('2027-01-01')))")] == ['x1', 'b2', 'b3']
    pg.ev("bz.showTab('series')"); pg.wait_for_timeout(150)
    t = pg.ev("document.getElementById('vser').textContent")
    assert 'Bald erscheint' in t and 'Saga #61' in t
    pg.ev("document.querySelector('#vser details.srow').open = true")
    pg.select_option('#vser select[data-abo="Saga"]', 'merk'); pg.wait_for_timeout(200)
    assert pg.ev("bz.S.serSt['Saga'].abo") == 'merk'
    assert pg.ev("!!document.querySelector('[data-nband=\"Saga\"]')")
    # Kalender
    with pg.expect_download() as d:
        pg.click('[data-relics=b2]')
    assert d.value.suggested_filename.endswith('.ics')


def test_am_erscheinungstag_auf_merkliste_und_wunschliste(app):
    pg = app()
    _reihe(pg)
    pg.ev("bz.folgen('Saga', 'merk')")
    assert pg.ev("bz.ankunft('2027-02-09').length") == 0
    assert [b['id'] for b in pg.ev("JSON.parse(JSON.stringify(bz.ankunft('2027-02-10')))")] == ['b2']
    pg.ev("bz.ankunftAusfuehren('2027-02-10')")
    assert pg.ev("bz.isWish(bz.find('b2'))") and not pg.ev("bz.find('b2').gift")
    assert pg.ev("bz.ankunft('2027-02-11').length") == 0                       # nur einmal
    pg.ev("bz.folgen('Saga', 'wunsch')")
    pg.ev("bz.ankunftAusfuehren('2027-03-10')")
    assert pg.ev("bz.isWish(bz.find('b3')) && bz.find('b3').gift")
    assert pg.ev("bz.find('b2').gift")                                          # schon auf der Merkliste → jetzt Wunsch
    # nicht gefolgte Reihe bleibt, wo sie ist
    pg.ev("bz.ankunftAusfuehren('2027-01-20')")
    assert not pg.ev("bz.isWish(bz.find('x1'))")
    # selbst umgeplant: nicht noch einmal verschieben
    pg.ev("bz.change(() => { const b = bz.find('b3'); b.year = 2027; b.month = 5; b.pinned = false; b.gift = false })")
    assert pg.ev("bz.ankunft('2027-03-12').length") == 0


def test_naechster_band_und_feld(app):
    pg = app()
    _reihe(pg)
    p = pg.ev("bz.naechsterBand('Saga')")
    assert p['series'] == 'Saga 63' and p['medium'] == 'lese'
    pg.ev("bz.openSheet('b2')")
    assert pg.ev("document.getElementById('f_rel').value") == '2027-02-10'
    gruppen_auf(pg); pg.fill('#f_rel', '2027-02-17'); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("bz.find('b2').rel") == '2027-02-17'


def test_folgen_in_sicherung_und_erinnerung(app):
    pg = app()
    _reihe(pg)
    pg.ev("bz.folgen('Saga', 'merk'); bz.S.erin = {an: true, rueck: true, spo: true, aud: true, abo: true}")
    j = pg.ev("JSON.parse(bz.exportText())")
    assert j['set']['serSt']['Saga']['abo'] == 'merk'
    L = [e for e in pg.ev("bz.erinnerungen('2027-02-08')") if e['art'] == 'abo']
    assert [e['tag'] for e in L] == ['2027-02-10', '2027-03-10']
    assert [b['rel'] for b in pg.ev("JSON.parse(JSON.stringify(bz.S.books.filter(b => b.rel)))")]
    # rückgängig nimmt das Folgen zurück
    pg.ev("bz.folgen('Saga', '')")
    assert pg.ev("bz.S.serSt['Saga'].abo") is None
