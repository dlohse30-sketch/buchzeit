from conftest import add_books
def test_shot(app):
    pg = app(width=360, height=760)
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id':'a','title':'Elantris','umfang':1680,'year':2026,'month':12}])
    pg.wait_for_timeout(1200); pg.ev("bz.closeSheet2()")
    pg.ev("window.__bzNoTour=false;bz.S.onb=true;bz.S.hint.tp=[];bz.S.hint.tour=bz.TOUR_FASSUNG")
    pg.ev("bz.openStand()"); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/f1.png')
    pg.ev("document.querySelector('[data-fhgo]').click()"); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/f2.png')
    pg.ev("document.getElementById('tourw').click()"); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/f3.png')
    pg.ev("document.getElementById('tourx').click()"); pg.ev("bz.closeSheet2()"); pg.wait_for_timeout(200)
    pg.ev("bz.tourStart()")
    for i in range(12):
        if not pg.ev("!!document.getElementById('tourb')"): break
        last = pg.ev("document.getElementById('tourt').textContent")
        if last.startswith('🔁'):
            pg.wait_for_timeout(300); pg.screenshot(path='/tmp/f4.png'); break
        pg.ev("document.getElementById('tourw').click()"); pg.wait_for_timeout(300)
    print(pg.errors, last)
