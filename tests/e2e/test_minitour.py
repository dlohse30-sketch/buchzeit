""".42: Mini-Touren – beim ersten Öffnen eines Bereichs (einmal, eine je Öffnen), bestehende Nutzer nur Neues
(Stichtag), nach dem Umstellen von Einfach alle, mit Beispieldaten alle; Schalter und „Alle Touren zurücksetzen“
(auch über Drive); große Tour nach dem Update noch einmal für alle; 320 px in DE/EN/RU."""
from conftest import add_books

BUCH = [{'id': 'a', 'title': 'A', 'umfang': 600, 'year': 2026, 'month': 12, 'status': 'done', 'stand': 600, 'done': '2026-12-01', 'rating': 5},
        {'id': 'b', 'title': 'B', 'umfang': 600, 'year': 2027, 'month': 1}]


def offen(pg):
    return pg.ev("document.getElementById('tourb') ? document.getElementById('tourt').textContent : ''")


def bereit(pg, neu=True):
    """neuer Nutzer (nach der Einrichtung): Touren an, große Tour schon gesehen"""
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, BUCH)
    pg.ev(f"window.__bzNoTour=false;bz.S.onb=true;bz.S.hint.trT=Date.UTC(2026,11,29,10,30);bz.S.hint.tour=bz.TOUR_FASSUNG;{'bz.S.hint.tp=[];' if neu else ''}bz.change(()=>{{}},'')")
    pg.wait_for_timeout(1300); pg.ev("bz.closeSheet2()")


def test_beim_ersten_oeffnen_einmal(app):
    pg = app(); bereit(pg)
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(1000)
    assert offen(pg) == 'Bereiche der Statistik'
    assert pg.ev("bz.S.hint.tp").count('stats') == 1
    pg.click('#tourw'); pg.wait_for_timeout(150)
    assert offen(pg) == 'Zeitraum'
    pg.click('#tourw'); pg.wait_for_timeout(150)
    assert offen(pg) == ''
    # nicht noch einmal; anderer Bereich: eigene Mini-Tour
    pg.ev("bz.showTab('plan')"); pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(1000)
    assert offen(pg) == ''
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(1000)
    assert offen(pg) == 'Einstellung suchen'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    # Tier-Listen (neu seit .41): Vorlagen
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('[data-ssub=tier]').click()"); pg.wait_for_timeout(1000)
    assert offen(pg) == '🏅 Tier-Listen'
    assert not pg.errors


def test_erst_grosse_tour_dann_alle_minis(app):
    """.43: Mini-Touren erst nach der großen Tour – dann alle, auch für bestehende Nutzer (Stichtag aufgehoben)."""
    pg = app(); bereit(pg, neu=False)
    pg.ev("bz.S.hint.tour=0;bz.S.hint.tp=[];bz.S.hint.tb='2026.12.29.40';bz.S.hint.trT=Date.now()")
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(1000)
    assert offen(pg) == ''                                                     # große Tour noch offen: keine Minis
    pg.ev("bz.tourStart()"); pg.wait_for_timeout(150)
    assert pg.ev("bz.S.hint.tb") == '-'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.ev("bz.showTab('ach')"); pg.wait_for_timeout(1000)
    assert offen(pg) == '🏆 Erfolge'
    pg.keyboard.press('Escape')
    # von Einfach auf alle umgestellt: alle Bereiche frei
    pg.ev("bz.S.hint.tb='2026.12.29.40';bz.setMode('simple')"); pg.ev("bz.setMode('all')"); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.hint.tb") == '-'
    assert not pg.errors


def test_zwang_einmal_fuer_alle(app):
    """.43: mit dem Update einmal alle Touren als „nicht gesehen“ – danach nicht noch einmal; Drive bringt Altes nicht zurück."""
    pg = app()
    add_books(pg, BUCH)
    r = pg.ev("""(() => {const S = bz.S; S.hint.tour = 2; S.hint.tp = ['stats', 'wish']; S.hint.trT = 0;
        const z = Date.UTC(2026, 11, 29, 10, 30), a = S.hint.tourenZwang(z), b = S.hint.tourenZwang(z);
        const alt = S.hint.tourenZusammen({tour: 2, tp: ['stats'], trT: 0});
        return {a, b, tour: S.hint.tour, tp: S.hint.tp, alt}})()""")
    assert r['a'] is True and r['b'] is False and r['tour'] == 0 and r['tp'] == []
    assert r['alt']['tp'] == [] and 'tour' not in r['alt']


def test_grosse_tour_endet_mit_touren_steuern(app):
    pg = app(); bereit(pg)
    pg.ev("bz.tourStart()"); pg.wait_for_timeout(150)
    for _ in range(12):
        if pg.ev("document.getElementById('tourt').textContent").startswith('🔁'):
            break
        pg.click('#tourw'); pg.wait_for_timeout(250)
    pg.wait_for_timeout(200)
    assert pg.ev("bz.tab") == 'set' and pg.ev("document.getElementById('hilfd').open")
    assert pg.ev("(() => {const h = document.getElementById('tourhl').getBoundingClientRect(), b = document.querySelector('#vset .tour-box').getBoundingClientRect(); return Math.abs(h.top + 6 - b.top) < 2})()")
    pg.click('#tourw'); pg.wait_for_timeout(250)
    assert pg.ev("bz.tab") == 'plan' and pg.ev("!document.getElementById('tourb')")
    assert not pg.errors


def test_hinweis_in_fenstern(app):
    pg = app(); bereit(pg)
    # Stand: Hinweis höchstens dreimal, Antippen startet die Mini-Tour im Fenster
    for i in range(3):
        pg.ev("bz.openStand()"); pg.wait_for_timeout(200)
        assert pg.ev("!!document.querySelector('#sh2 .tour-hinweis')"), i
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(150)
    pg.ev("bz.openStand()"); pg.wait_for_timeout(200)
    assert pg.ev("!document.querySelector('#sh2 .tour-hinweis')")                     # viertes Mal: nicht mehr
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(150)
    # ＋: antippen → Tour im Fenster, endet beim Schließen
    pg.ev("document.getElementById('fab').click()"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('[data-fhgo]').click()"); pg.wait_for_timeout(200)
    assert offen(pg) == 'Per Screenshot' and pg.ev("!document.getElementById('tourb').classList.contains('hide')")
    pg.click('#tourw'); pg.wait_for_timeout(150)
    assert offen(pg) == 'Suchen oder scannen'
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(200)
    assert offen(pg) == ''
    pg.ev("document.getElementById('fab').click()"); pg.wait_for_timeout(200)
    assert pg.ev("!document.querySelector('#sh2 .tour-hinweis')")                     # gesehen
    pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(150)
    # Buch-Fenster: ✕ blendet aus
    pg.ev("bz.openSheet('b')"); pg.wait_for_timeout(200)
    pg.ev("document.querySelector('#shc [data-fhx]').click()"); pg.wait_for_timeout(100)
    assert pg.ev("!document.querySelector('#shc .tour-hinweis')") and 'f:buch' in pg.ev("bz.S.hint.tp")
    pg.ev("bz.closeSheet()"); pg.wait_for_timeout(150)
    # Umplanen
    pg.ev("document.getElementById('replanb') ? document.getElementById('replanb').click() : 0"); pg.wait_for_timeout(250)
    if pg.ev("!!document.querySelector('#sh2 #rpmode')"):
        assert pg.ev("!!document.querySelector('#sh2 .tour-hinweis')")
    assert not pg.errors


def test_schalter_und_zuruecksetzen(app):
    pg = app(); bereit(pg)
    pg.ev("bz.showTab('set');document.getElementById('hilfd').open=true"); pg.wait_for_timeout(1000)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.click('#mtan'); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.hint.minisAn") is False
    pg.ev("bz.showTab('ach')"); pg.wait_for_timeout(1000)
    assert offen(pg) == ''
    pg.ev("bz.showTab('set');document.getElementById('hilfd').open=true"); pg.wait_for_timeout(200)
    pg.click('#mtan'); pg.click('#tourreset'); pg.wait_for_timeout(150)
    pg.click('#cfok'); pg.wait_for_timeout(1400)
    assert pg.ev("bz.S.hint.tp") == [] and pg.ev("bz.S.hint.tour") == 2                # große Tour läuft gleich wieder
    assert pg.ev("bz.tab") == 'plan' and offen(pg) == 'Dein Monat auf einen Blick'
    assert not pg.errors


def test_drive_zusammen(app):
    pg = app()
    r = pg.ev("""(() => {const S = bz.S; S.hint.tour = 2; S.hint.tp = ['stats', 'wish'];
        const a = S.hint.tourenZusammen({tour: 1, tp: ['ach']});
        S.hint.trT = 0; const b = S.hint.tourenZusammen({tour: 0, tp: [], trT: Date.now()});
        return {a, b}})()""")
    assert r['a']['tour'] == 2 and sorted(r['a']['tp']) == ['ach', 'stats', 'wish']
    assert r['b']['tp'] == [] and 'tour' not in r['b']                                # später zurückgesetzt: gilt


def test_grosse_tour_nach_update_fuer_alle(app):
    pg = app()
    add_books(pg, BUCH)
    pg.ev("bz.S.gam=false;bz.S.hint.tour=1;window.__bzNoTour=false;bz.tourAuto()"); pg.wait_for_timeout(300)
    for _ in range(3):
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(500)
    pg.wait_for_timeout(1600)
    assert offen(pg) == 'Dein Monat auf einen Blick'


def test_mit_beispieldaten_tour_und_minis(app, base_url):
    pg = app()
    pg.ev("window.__bzNoTour=false"); pg.goto(base_url + '?probe=1')
    pg.wait_for_function("document.body.classList.contains('demo')", timeout=8000)
    pg.ev("window.__bzNoTour=false;bz.tourAuto()"); pg.wait_for_timeout(300)
    for _ in range(4):
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(500)
    pg.wait_for_timeout(1600)
    assert offen(pg) == 'Dein Monat auf einen Blick'
    assert pg.ev("bz.S.tiers.length") == 2
    pg.ev("document.getElementById('tourx') && document.getElementById('tourx').click()")
    pg.ev("bz.showTab('wish')"); pg.wait_for_timeout(1000)
    assert offen(pg) == 'Deine Listen'                                                  # mit Beispieldaten: alle
    pg.ev("document.getElementById('demoend').click()"); pg.wait_for_timeout(1500)


def test_minitour_320px_drei_sprachen(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320, height=640); pg.ev(f"bz.setzeSprache('{lang}')"); bereit(pg)
        pg.ev("bz.openStand()"); pg.wait_for_timeout(200)
        pg.ev("document.querySelector('[data-fhgo]').click()"); pg.wait_for_timeout(200)
        while pg.ev("!!document.getElementById('tourb')"):
            r = pg.ev("""(() => {const b = document.getElementById('tourb').getBoundingClientRect();
                return [b.left >= 0, b.right <= innerWidth + .5, b.top >= 0, b.bottom <= innerHeight + .5]})()""")
            assert all(r), (lang, 'stand', r)
            pg.click('#tourw'); pg.wait_for_timeout(250)
        pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(150)
        for tab in ('wish', 'set'):
            pg.ev(f"bz.showTab('{tab}')"); pg.wait_for_timeout(1000)
            while pg.ev("!!document.getElementById('tourb')"):
                r = pg.ev("""(() => {const b = document.getElementById('tourb').getBoundingClientRect();
                    return [b.left >= 0, b.right <= innerWidth + .5, b.top >= 0, b.bottom <= innerHeight + .5, document.documentElement.scrollWidth <= 320]})()""")
                assert all(r), (lang, tab, r)
                pg.click('#tourw'); pg.wait_for_timeout(250)
        assert not pg.errors
