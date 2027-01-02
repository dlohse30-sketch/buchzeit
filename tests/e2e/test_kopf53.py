"""Etappe 53: einheitlicher blauer Kopf in allen Reitern, ☰ statt ＋, „Stand“ und „Umplanen“."""
import pytest
from conftest import add_books

TABS = ['plan', 'wish', 'stats', 'series', 'ach']
B = ([{'id': f'd{m}', 'title': f'Saga der langen Nächte {m}', 'series': 'Saga der langen Nächte', 'umfang': 700, 'stand': 700, 'year': 2026, 'month': m,
       'status': 'done', 'done': f'2026-{m:02d}-10', 'rating': 4} for m in range(1, 11)]
     + [{'id': 'a', 'title': 'Laufendes Buch', 'umfang': 1200, 'stand': 300, 'status': 'run', 'year': 2026, 'month': 11},
        {'id': 'z', 'title': 'Späteres Buch', 'umfang': 900, 'year': 2027, 'month': 1}])
HOCH = "document.getElementById('hero').getBoundingClientRect().height"


def start(app, lang='de', **k):
    pg = app(ruhig=True, **k)
    pg.ev(f"bz.setzeSprache('{lang}')"); pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, B); pg.ev("bz.S.gam=false;bz.closeSheet2()")
    return pg


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
@pytest.mark.parametrize('groesse', [(320, 640), (740, 360), (1280, 800)])
def test_kopf_ueberall_gleich_hoch(app, lang, groesse):
    pg = start(app, lang, width=groesse[0], height=groesse[1])
    for offen in [False, True]:
        pg.ev(f"bz.KOPF.umschalten({str(offen).lower()})")
        h = {}
        for t in TABS:
            pg.ev(f"bz.showTab('{t}')"); pg.wait_for_timeout(60)
            r = pg.ev("""(() => { const z = s => document.querySelector(s), v = e => !!e && !!e.offsetParent;
                return {breit: document.documentElement.scrollWidth, ort: z('#heroort').textContent, zeile: z('#heroz').textContent,
                  claim: v(z('.claim')), zu: z('#heroz').getBoundingClientRect().height, auf: z('#herok').getAttribute('aria-expanded'),
                  nan: /NaN|undefined/.test(z('#hero').textContent), balken: v(z('#hero .track')),
                  raus: [...document.querySelectorAll('#hero .ib')].filter(v).filter(e => e.getBoundingClientRect().right > innerWidth).length}; })()""")
            assert r['breit'] <= groesse[0] and not r['nan'] and r['raus'] == 0 and r['balken'], (t, r)
            assert r['claim'] is offen and r['auf'] == str(offen).lower() and ' · ' in r['ort'], (t, r)
            h[t] = round(pg.ev(HOCH))
        if not offen:
            assert len(set(h.values())) == 1 and h['plan'] <= 115, h      # eingeklappt: überall dieselbe feste Höhe
        else:
            assert min(h.values()) >= 225, h
    assert not pg.errors


def test_kopf_zustand_wird_gemerkt_und_hauptwert(app):
    pg = start(app)
    assert pg.ev("document.querySelector('#hero').classList.contains('zu')")
    # 900 Min. offen, 15. bis 30. November = 16 Tage → 57 Min. pro Tag
    assert pg.ev("document.querySelector('#heroz').textContent") == 'November 2026 · noch 15 Std. · 57 Min. pro Tag'
    assert pg.ev("!document.getElementById('standb') && !document.getElementById('replanb')")
    pg.click('#herok')
    assert pg.ev("document.querySelector('#mname').offsetParent && document.querySelectorAll('#pace > div').length") <= 2
    pg.click('#next'); pg.click('#next')
    assert pg.ev("document.querySelector('#rem').textContent").startswith('noch 15 Std.')
    pg.reload(); pg.wait_for_function('window.bz&&bz.S')
    assert not pg.ev("document.querySelector('#hero').classList.contains('zu')")
    # leerer Monat: 0 von 0 statt NaN
    pg.ev("bz.view.y=2031;bz.render()")
    assert pg.ev("document.querySelector('#tfill').style.width") == '0%'
    # Mehr: schlichter Kopf
    pg.ev("bz.showTab('set')")
    assert pg.ev("document.querySelector('#hero').classList.contains('schlicht') && !document.querySelector('#hero .track').offsetParent")
    assert pg.ev("document.querySelector('#heroort').textContent") == ' · Mehr'
    assert not pg.errors


def test_menue_je_reiter(app):
    pg = start(app)
    soll = {'plan': ['stand', 'buch', 'umplanen'], 'wish': ['stand', 'buch', 'zufall'], 'stats': ['stand', 'buch'],
            'series': ['stand', 'buch'], 'ach': ['stand', 'buch'], 'set': ['stand', 'buch']}
    zu = "document.querySelector('#menul').classList.contains('hide')"
    for t, ids in soll.items():
        pg.ev(f"bz.showTab('{t}')"); pg.wait_for_timeout(50)
        pg.click('#menuk')
        assert pg.ev("[...document.querySelectorAll('#menul [data-sd]')].map(x=>x.dataset.sd)") == ids, t
        assert pg.ev("document.querySelector('#menuk').getAttribute('aria-expanded')") == 'true'
        pg.keyboard.press('Escape')
        assert pg.ev(zu) and pg.ev('document.activeElement.id') == 'menuk', t
    pg.ev("bz.showTab('plan')"); pg.click('#menuk'); pg.mouse.click(8, 300); assert pg.ev(zu)            # daneben
    pg.click('#menuk'); pg.click('#tab-stats'); assert pg.ev(zu) and pg.ev('bz.V.tab') == 'stats'         # Reiter-Wechsel
    pg.click('#menuk'); pg.ev("bz.openSheet('a')"); pg.wait_for_timeout(50); assert pg.ev(zu)             # Fenster geht auf
    assert not pg.errors


def test_buch_hinzufuegen_mit_ziel(app):
    pg = start(app)
    pg.ev("bz.view.y=2027;bz.view.m=3;bz.render()")
    pg.click('#menuk'); pg.click('#sd-buch')
    assert pg.ev("document.querySelector('#hzziel').selectedOptions[0].textContent") == 'November 2026'   # laufender Monat
    pg.select_option('#hzziel', label='Februar 2027'); pg.click('#hzneu'); pg.wait_for_timeout(100)
    pg.fill('#f_t', 'Neu im Februar'); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("(b=>[b.year,b.month])(bz.S.books.find(b=>b.title==='Neu im Februar'))") == [2027, 2]
    pg.ev("bz.showTab('wish')"); pg.click('#menuk'); pg.click('#sd-buch')
    assert pg.ev("document.querySelector('#hzziel').value") == 'merk'
    pg.click('#hzneu'); pg.wait_for_timeout(100)
    pg.fill('#f_t', 'Für irgendwann'); pg.click('#f_save'); pg.wait_for_timeout(150)
    assert pg.ev("bz.isWish(bz.S.books.find(b=>b.title==='Für irgendwann'))")
    pg.wait_for_timeout(50)
    assert '1 gemerkt' in pg.ev("document.querySelector('#heroz').textContent")
    assert not pg.errors


@pytest.mark.parametrize('lang', ['de', 'en', 'ru'])
def test_scrollen_und_abstand_unten(app, lang):
    """In jedem Reiter bis ganz unten: nichts ragt seitlich heraus, der letzte Inhalt liegt über dem ☰; Menü passt ins Bild."""
    pg = start(app, lang, width=320, height=480)
    for t in TABS + ['set']:
        pg.ev(f"bz.showTab('{t}');window.scrollTo(0,0)"); pg.wait_for_timeout(50)
        pg.ev('window.scrollTo(0,document.documentElement.scrollHeight)'); pg.wait_for_timeout(120)
        r = pg.ev("""(() => { const k = document.querySelector('#menuk').getBoundingClientRect(), f = document.querySelector('.foot').getBoundingClientRect();
            return {frei: f.bottom <= k.top + 1 || scrollY === 0, breit: document.documentElement.scrollWidth, da: k.width > 0}; })()""")
        assert r == {'frei': True, 'breit': 320, 'da': True}, (t, r)
        pg.click('#menuk'); pg.wait_for_timeout(50)
        m = pg.ev("(r=>[r.left>=0,r.right<=innerWidth,r.top>=0])(document.querySelector('#menul').getBoundingClientRect())")
        assert m == [True, True, True], (t, m)
        pg.keyboard.press('Escape')
    assert not pg.errors


def test_erste_schritte_nur_im_plan(app):
    pg = app(); pg.ev("bz.S.onb=1;bz.render()")
    sicht = "!!document.querySelector('#fsb').offsetParent"
    assert pg.ev(sicht)
    for t in ['wish', 'stats', 'set']:
        pg.ev(f"bz.showTab('{t}')"); assert not pg.ev(sicht), t
    pg.ev("bz.showTab('plan')"); pg.click('[data-fs=weg]')
    assert not pg.ev(sicht)
    pg.ev('bz.render()'); assert not pg.ev(sicht)


def test_sync_symbol(app):
    pg = start(app)
    assert pg.ev("document.querySelector('#syncb').classList.contains('hide')")          # nicht verbunden
    pg.ev("bz.DRV.on=true;bz.DRV.st='err';bz.renderDrive&&bz.renderDrive()")
    pg.ev("bz.KOPF.sync({art:'warnung',text:'Google Drive · Fehler'})")
    assert pg.ev("document.querySelector('#syncb').getAttribute('aria-label')") == 'Google Drive · Fehler'
    pg.ev("bz.DRV.on=false"); pg.click('#syncb'); pg.wait_for_timeout(150)
    assert pg.ev('bz.V.tab') == 'set'
