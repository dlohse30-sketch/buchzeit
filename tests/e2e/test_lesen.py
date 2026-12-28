"""Etappe 14a: Bücher zum Lesen – anlegen, Seiten oder Prozent, Übersetzer, Quellen, Lesetagebuch, Sicherung."""
from conftest import add_books
from test_merkliste import ym

MEHR = "document.querySelectorAll('.fmore').forEach(d => d.open = true)"   # einfacher Modus: „Mehr …“ aufklappen


def test_buch_zum_lesen_anlegen(app):
    pg = app()
    pg.ev("bz.openSheet(null)")
    pg.click('#f_med [data-med=lese]')
    assert pg.ev("bz.draft.medium") == 'lese'
    assert pg.ev("!!document.getElementById('f_dp') && !document.getElementById('f_dh')")
    assert pg.ev("document.querySelector('label[for=f_n]').textContent") == 'Übersetzer·in'
    pg.ev(MEHR)
    pg.fill('#f_t', 'Der Name des Windes')
    pg.fill('#f_a', 'Patrick Rothfuss')
    pg.fill('#f_n', 'Jochen Schwarzer')
    pg.fill('#f_dp', '864')
    pg.fill('#f_sp', '200')
    pg.ev("document.getElementById('f_sp').dispatchEvent(new Event('input', {bubbles: true}))")
    assert pg.ev("document.getElementById('f_rp').value") == '664'
    pg.click('#f_src [data-src=bib]')
    pg.click('#f_save')
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Der Name des Windes')))")
    assert b['medium'] == 'lese' and b['umfang'] == 864 and b['stand'] == 200 and b['status'] == 'run'
    assert b['uebers'] == 'Jochen Schwarzer' and b['narrator'] == '' and b['src'] == 'bib' and b['fmt'] == ''


def test_ebook_in_prozent(app):
    pg = app()
    pg.ev("bz.openSheet(null, {medium: 'lese'})")
    pg.ev(MEHR)
    pg.fill('#f_t', 'Projekt Hail Mary')
    pg.fill('#f_dp', '500')
    pg.check('#f_eb')
    pg.check('#f_pc')
    pg.fill('#f_sp', '42')
    pg.ev("document.getElementById('f_sp').dispatchEvent(new Event('input', {bubbles: true}))")
    assert pg.ev("bz.draft.stand") == 210
    pg.click('#f_save')
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Projekt Hail Mary')))")
    assert b['fmt'] == 'ebook' and b['pct'] is True and b['stand'] == 210


def test_wechsel_hoeren_lesen_und_hoerbuch_unveraendert(app):
    pg = app()
    pg.ev("bz.openSheet(null)")
    pg.fill('#f_t', 'Momo')
    pg.click('#f_med [data-med=lese]')
    assert pg.ev("document.getElementById('f_t').value") == 'Momo'
    pg.click('#f_med [data-med=hoer]')
    assert pg.ev("!!document.getElementById('f_dh')")
    pg.fill('#f_dh', '6')
    pg.click('#f_save')
    b = pg.ev("JSON.parse(JSON.stringify(bz.S.books.find(b => b.title === 'Momo')))")
    assert b['medium'] == 'hoer' and b['umfang'] == 360
    assert not ({'fmt', 'pct', 'uebers'} & set(b))   # Hörbücher ohne Lese-Felder


def test_lese_felder_in_sicherung_und_drive(app, drive):
    A = app()
    add_books(A, [{'id': 'l1', 'title': 'Buch L', 'medium': 'lese', 'umfang': 300, 'stand': 30, 'status': 'run',
                   'fmt': 'ebook', 'pct': True, 'uebers': 'Ü', 'src': 'kin', **ym(A, 0)}])
    A.ev("void (bz.S.leseLog = {[bz.today()]: 30})")
    # Sicherung (JSON) enthält alles
    j = A.ev("JSON.parse(bz.exportText())")
    b = [x for x in j['books'] if x['id'] == 'l1'][0]
    assert (b['medium'], b['fmt'], b['pct'], b['uebers'], b['src']) == ('lese', 'ebook', True, 'Ü', 'kin')
    assert j['set']['leseLog'] == {A.ev('bz.today()'): 30}
    # Drive: zweites Gerät bekommt Buch und Lesetagebuch
    A.ev('bz.driveOn()'); A.wait_for_timeout(1200)
    B = app(); B.ev('bz.driveOn()'); B.wait_for_timeout(1200)
    b2 = B.ev("JSON.parse(JSON.stringify(bz.find('l1')))")
    assert (b2['medium'], b2['fmt'], b2['pct'], b2['uebers'], b2['src']) == ('lese', 'ebook', True, 'Ü', 'kin')
    assert B.ev("bz.S.leseLog") == {A.ev('bz.today()'): 30}


def test_heute_gelesen(app):
    pg = app()
    add_books(pg, [{'id': 'l1', 'title': 'Buch L', 'medium': 'lese', 'umfang': 400, 'stand': 100, 'status': 'run', **ym(pg, 0)},
                   {'id': 'e1', 'title': 'E-Book', 'medium': 'lese', 'fmt': 'ebook', 'pct': True, 'umfang': 300, 'stand': 0, **ym(pg, 0)},
                   {'id': 'h1', 'title': 'Hörbuch', 'umfang': 600, 'stand': 60, 'status': 'run', **ym(pg, 0)}])
    td = pg.ev('bz.today()')
    log0 = pg.ev('JSON.stringify(bz.S.log)')
    assert pg.ev("!document.getElementById('leseb').classList.contains('hide')")
    # Umrechnung
    assert pg.ev("bz.neuerStand({umfang: 300, stand: 0}, 'pct', 42)") == 126
    assert pg.ev("bz.neuerStand({umfang: 400, stand: 100}, 'plus', 25)") == 125
    assert pg.ev("bz.neuerStand({umfang: 400, stand: 100}, 'bis', 999)") == 400
    # über das Fenster: + 30 Seiten
    pg.click('#leseb')
    pg.click('#lsart [data-lsart=plus]')
    pg.fill('#lsw', '30')
    pg.click('#lsok')
    assert pg.ev("bz.find('l1').stand") == 130
    assert pg.ev("bz.S.leseLog")[td] == 30
    # E-Book bis 42 % → 126 Seiten, Status läuft
    pg.ev("bz.leseEintragen('e1', 'pct', 42)")
    assert pg.ev("[bz.find('e1').stand, bz.find('e1').status]") == [126, 'run']
    assert pg.ev("bz.S.leseLog")[td] == 156
    # Hörprotokoll bleibt unberührt
    assert pg.ev('JSON.stringify(bz.S.log)') == log0
    # zu Ende lesen
    pg.ev("bz.leseEintragen('l1', 'bis', 400)")
    assert pg.ev("[bz.find('l1').status, bz.find('l1').done]") == ['done', td]
