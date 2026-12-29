"""Statistik: Hörtempo-Verlauf, Wochentage, Highlights mit Bestenliste, Geschwindigkeitsverlauf."""
from test_barrierefrei import demo


def test_tempo_wochentage_highlights(app):
    pg = app()
    demo(pg)
    pg.ev("bz.S.gam=false;bz.STAT_Z.medium='hoer';bz.showTab('stats');document.querySelector('[data-ssub=ver]').click()"); pg.wait_for_timeout(200)
    assert pg.ev("!!document.querySelector('.tline .tl')")   # .37: mit Hören und Lesen startet sie auf „Beides“ – hier Hören
    pg.ev("document.querySelectorAll('[data-tw]')[5].dispatchEvent(new MouseEvent('click',{bubbles:true}))"); pg.wait_for_timeout(150)
    assert 'pro Tag' in pg.ev("document.querySelector('.tline').parentElement.querySelectorAll('.colsel')[1].textContent")
    pg.ev("document.querySelector('[data-ssub=vt]').click()"); pg.wait_for_timeout(150)
    assert pg.ev("document.querySelectorAll('[data-wd]').length") == 7
    pg.ev("document.querySelector('[data-wd=\"2\"]').click()"); pg.wait_for_timeout(150)
    assert 'Mittwoch' in pg.ev("document.querySelector('[data-wd]').closest('.cols').nextElementSibling.textContent")
    # Highlights
    pg.ev("""bz.change(()=>{const d=bz.S.books.filter(b=>b.status==='done');d[0].rating=5;d[0].thought='Wunderbar erzählt';d[1].rating=4;d[2].rating=3},'')""")
    pg.ev("bz.showTab('stats');document.querySelector('[data-ssub=hl]').click()"); pg.wait_for_timeout(150)
    t = pg.ev("document.querySelector('#vstats').textContent")
    assert 'Wunderbar erzählt' in t
    n = pg.ev("document.querySelectorAll('.hli').length")
    assert n == pg.ev("bz.S.books.filter(b=>b.status==='done'&&b.rating>=4&&!b.reOf).length")
    y = pg.ev("document.querySelectorAll('[data-hly]')[1].dataset.hly")
    pg.ev(f"document.querySelector('[data-hly=\"{y}\"]').click()"); pg.wait_for_timeout(150)
    pg.ev("document.querySelector('[data-hlcard]').click()"); pg.wait_for_timeout(1500)
    assert pg.ev("!!document.querySelector('#sh2 img.cardimg')")
    assert pg.errors == []


def test_geschwindigkeit_wird_mitgeschrieben(app):
    pg = app()
    pg.ev("bz.showTab('set');document.querySelectorAll('details').forEach(d=>d.open=true)")
    pg.ev("(()=>{const r=document.querySelector('#spd');r.value='1.5';r.dispatchEvent(new Event('input',{bubbles:true}))})()")
    h = pg.ev('bz.S.spdH')
    assert h[-1][1] == 1.5 and len(h) >= 1
