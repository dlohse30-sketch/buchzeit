""".37: Zurücksetzen und erneutes Abhaken verschieben keine Hörzeit im Hörkalender (Fall aus den Sicherungen vom
28./29.12.2026: „The Horse and His Boy“, fertig am 25.12., am 28.12. zurückgesetzt und wieder abgehakt)."""
from conftest import add_books


def _setup(pg):
    h = pg.ev('bz.today()')
    pg.ev(f"bz.change(() => {{bz.S.log = {{}}; bz.S.log[bz.dAdd('{h}', -4)] = 114; bz.S.log[bz.dAdd('{h}', -1)] = 165}}, '')")
    vor4 = pg.ev(f"bz.dAdd('{h}', -4)")
    add_books(pg, [{'id': 'hb', 'title': 'The Horse and His Boy', 'umfang': 280, 'stand': 280, 'status': 'done',
                    'done': vor4, 'upd': vor4, 'year': int(vor4[:4]), 'month': int(vor4[5:7])}])
    return h, vor4


def test_zuruecksetzen_und_wieder_abhaken(app):
    pg = app(); h, vor4 = _setup(pg)
    vorher = pg.ev("JSON.stringify(bz.S.log)")
    pg.ev("bz.change(() => {const b = bz.find('hb'); b.status = 'open'; b.stand = 0}, '')")     # zurücksetzen
    assert pg.ev("JSON.stringify(bz.S.log)") == vorher, 'Zurücksetzen darf keine Hörzeit wegnehmen'
    assert pg.ev("bz.find('hb').doneVor") == vor4
    pg.ev("bz.change(() => {const b = bz.find('hb'); b.status = 'done'; b.stand = 280; b.done = bz.today()}, '')")
    assert pg.ev("JSON.stringify(bz.S.log)") == vorher, 'erneutes Abhaken darf nicht doppelt zählen'
    assert pg.ev("bz.find('hb').done") == vor4 and pg.ev("bz.find('hb').doneVor") is None
    assert not pg.errors


def test_heute_versehentlich_abgehakt_wird_wieder_abgezogen(app):
    pg = app(); h = pg.ev('bz.today()')
    add_books(pg, [{'id': 'x', 'title': 'X', 'umfang': 300, 'stand': 100, 'status': 'run', 'upd': h, 'year': int(h[:4]), 'month': int(h[5:7])}])
    pg.ev("bz.change(() => {bz.S.log = {}}, '')")
    pg.ev("bz.change(() => {const b = bz.find('x'); b.status = 'done'; b.stand = 300; b.done = bz.today()}, '')")
    assert pg.ev("bz.S.log[bz.today()]") == 200
    pg.ev("bz.change(() => {const b = bz.find('x'); b.status = 'run'; b.stand = 100}, '')")
    assert pg.ev("bz.S.log[bz.today()]") is None                                                  # wieder weg


def test_im_buchfenster_zuruecksetzen_und_abhaken(app):
    """Derselbe Fall über das Buch-Fenster (Status-Knöpfe), in DE/EN/RU."""
    for lang in ('de', 'en', 'ru'):
        pg = app(); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=false'); h, vor4 = _setup(pg)
        vorher = pg.ev("JSON.stringify(bz.S.log)")
        pg.ev("bz.openSheet('hb')"); pg.ev("document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)")
        pg.ev("document.querySelector('#f_st [data-st=open]').click()"); pg.ev("document.getElementById('f_save').click()"); pg.wait_for_timeout(150)
        pg.ev("bz.openSheet('hb')"); pg.ev("document.querySelectorAll('#shc details.fmore').forEach(d => d.open = true)")
        pg.ev("document.querySelector('#f_st [data-st=done]').click()"); pg.ev("document.getElementById('f_save').click()"); pg.wait_for_timeout(150)
        assert pg.ev("JSON.stringify(bz.S.log)") == vorher, lang
        assert pg.ev("bz.find('hb').done") == vor4
        assert not pg.errors


def _aufgabe_tage(pg, c):
    """Tage-Aufgabe für den laufenden Monat mit Ziehung am Tag c."""
    pg.ev(f"""bz.change(() => {{const k = bz.curK(); bz.S.qst[k] = {{v: 2, c: '{c}', per: 18, R: 2000, avg: 120, sh: 0.6, ids: [],
        a: [{{l: 3, t: 'days'}}], off: [], ch: 0, sw: [], rr: 0, dz: false, dr: false, res: null, pop: true, pz: false, st: {{}}, nm: {{}}}}}}, '')""")


def test_aufgabe_zeigt_seit_und_welche_tage(app):
    for lang, seit, welche in (('de', 'seit', 'Welche Tage?'), ('en', 'since', 'Which days?'), ('ru', 'с ', 'Какие дни?')):
        pg = app(); pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev('bz.S.gam=true'); pg.ev("bz.setMode('all')")
        h = pg.ev('bz.today()'); c = pg.ev(f"bz.dAdd('{h}', -3)")
        if c[:7] != h[:7]:
            c = h[:8] + '01'
        pg.ev(f"bz.change(() => {{bz.S.log = {{}}; bz.S.log['{c}'] = 60; bz.S.log['{h}'] = 30}}, '')")
        add_books(pg, [{'id': 'q', 'title': 'Q', 'umfang': 600, 'year': int(h[:4]), 'month': int(h[5:7])}])
        _aufgabe_tage(pg, c)
        pg.ev("bz.showTab('ach')"); pg.wait_for_timeout(200)
        t = pg.ev("document.getElementById('vach').textContent")
        assert seit in t and welche in t, (lang, t[:300])
        n = pg.ev("document.querySelectorAll('#vach .qpl li').length")
        assert n >= 2 and pg.ev("document.querySelectorAll('#vach .qpl li.gone').length") == n - 2, lang
        assert not pg.errors


def test_korrigieren_vom_naechsten_tag_nehmen(app):
    pg = app(); h = pg.ev('bz.today()')
    a, b = pg.ev(f"bz.dAdd('{h}', -4)"), pg.ev(f"bz.dAdd('{h}', -3)")
    pg.ev(f"bz.change(() => {{bz.S.log = {{}}; bz.S.log['{b}'] = 357}}, '')")
    assert pg.ev(f"bz.S.naechsterHoertag('{a}', '{h}')") == b
    pg.ev(f"bz.S.tagKorrigieren('{a}', 114, true, '{h}')")
    assert pg.ev(f"bz.S.log['{a}']") == 114 and pg.ev(f"bz.S.log['{b}']") == 243               # 357 − 114
    pg.ev(f"bz.S.tagKorrigieren('{a}', 120, false, '{h}')")
    assert pg.ev(f"bz.S.log['{b}']") == 243                                                      # ohne Häkchen unverändert


def test_verteilen_beim_stand(app):
    pg = app(); h = pg.ev('bz.today()')
    v3 = pg.ev(f"bz.dAdd('{h}', -3)")
    pg.ev(f"bz.change(() => {{bz.S.log = {{}}; bz.S.log['{v3}'] = 100; bz.S.log['{h}'] = 301}}, '')")
    l = pg.ev(f"bz.S.hoerLuecke('{h}')")
    assert l['vor'] == v3 and len(l['tage']) == 2
    pg.ev(f"bz.S.hoerzeitVerteilen('{h}', {l['tage']})")
    assert [pg.ev(f"bz.S.log['{k}']") for k in l['tage']] == [100, 100] and pg.ev(f"bz.S.log['{h}']") == 101
    pg.ev(f"bz.S.hint.vt = '{v3}|{h}'")
    assert pg.ev(f"bz.S.hoerLuecke('{h}')") is None                                              # nur einmal fragen
    pg.ev(f"bz.change(() => {{bz.S.log = {{}}; bz.S.log[bz.dAdd('{h}', -9)] = 100; bz.S.log['{h}'] = 50}}, '')")
    assert pg.ev(f"bz.S.hoerLuecke('{h}')") is None                                              # über 6 Tage: nicht fragen


def test_statistik_startet_auf_beides(app):
    pg = app(); h = pg.ev('bz.today()'); y = int(h[:4]); m = int(h[5:7])
    add_books(pg, [{'id': 'h', 'title': 'H', 'umfang': 60, 'year': y, 'month': m},
                   {'id': 'l', 'title': 'L', 'umfang': 60, 'medium': 'lese', 'year': y, 'month': m}])
    assert pg.ev("bz.statMedium()") == 'beide'
    pg.ev("bz.showTab('stats')"); pg.ev("document.querySelector('[data-smed=hoer]').click()")
    assert pg.ev("bz.S.statMed") == 'hoer' and pg.ev("bz.S.extras().statMed") == 'hoer'
    pg.ev("bz.STAT_Z.medium = ''")
    assert pg.ev("bz.statMedium()") == 'hoer'                                                    # gemerkt
    assert pg.ev("new bz.Statistik([{medium: 'hoer'}]).startMedium('beide')") == 'hoer'
    assert pg.ev("new bz.Statistik([{medium: 'lese'}]).startMedium()") == 'lese'
