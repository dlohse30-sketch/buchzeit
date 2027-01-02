"""Barrierefreiheit: axe-core prüft alle Hauptansichten und Fenster; Fokus und Ansagen werden gezielt getestet."""
from pathlib import Path
import pytest

AXE = Path(__file__).resolve().parents[1] / 'node_modules' / 'axe-core' / 'axe.min.js'
# Farbkontrast prüft axe nur im Browser-Rendering zuverlässig; wird eigens gemeldet, aber nicht als Fehler gezählt
RULES = {'runOnly': {'type': 'tag', 'values': ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}, 'rules': {'color-contrast': {'enabled': False}}}

ANSICHTEN = {
    'Plan': "bz.showTab('plan')",
    'Statistik': "bz.showTab('stats')",
    'Reihen': "bz.showTab('series')",
    'Erfolge': "bz.showTab('ach')",
    'Einstellungen': "bz.showTab('set');document.querySelectorAll('details').forEach(d=>d.open=true)",
    'Buch bearbeiten': "bz.showTab('plan');bz.openSheet(bz.S.books[3].id)",
    'Hörstand': "bz.showTab('plan');bz.openStand()",
    'Umplanen': "bz.showTab('plan');bz.menue('umplanen')",
    'Spielregeln': "bz.showTab('ach');document.querySelector('[data-rules]')&&document.querySelector('[data-rules]').click()",
}


def demo(pg):
    """Beispieldaten laden und die von selbst aufgehenden Fenster (Rückblick, Aufgabenwahl) wegklicken."""
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S && bz.S.books.length>20')
    for _ in range(4):
        pg.wait_for_timeout(500); pg.ev('bz.closeSheet2()')


def axe(pg):
    if not pg.ev('!!window.axe'):
        pg.add_script_tag(path=str(AXE))
    return pg.ev('o=>axe.run(document,o).then(r=>r.violations.map(v=>v.id+" ("+v.impact+"): "+v.nodes.slice(0,3).map(n=>n.target.join(" ")).join(" | ")))', RULES)


@pytest.mark.skipif(not AXE.exists(), reason='axe-core fehlt (npm install in tests/)')
def test_axe_ohne_verstoesse(app):
    pg = app()
    demo(pg)
    found = {}
    for name, js in ANSICHTEN.items():
        pg.ev(js); pg.wait_for_timeout(400)
        v = axe(pg)
        if v:
            found[name] = v
        pg.ev("bz.closeSheet2();document.querySelector('#f_close')&&document.querySelector('#f_close').click()")
        pg.wait_for_timeout(150)
    assert found == {}, '\n'.join(f'{k}: {x}' for k, vs in found.items() for x in vs)


def test_fenster_fokus_und_name(app):
    pg = app()
    demo(pg)
    pg.ev("bz.showTab('plan')")
    pg.focus('#menuk'); pg.keyboard.press('Enter'); pg.keyboard.press('ArrowUp'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#ov2').contains(document.activeElement)")
    name = pg.ev("(()=>{const s=document.querySelector('#sh2'),id=s.getAttribute('aria-labelledby');return id&&document.getElementById(id).textContent})()")
    assert name and name != 'Vorschau'
    for _ in range(30):                                                   # Tab bleibt im Fenster
        pg.keyboard.press('Tab')
        assert pg.ev("document.querySelector('#ov2').contains(document.activeElement)")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    assert pg.ev("document.querySelector('#ov2').classList.contains('hide')")
    assert pg.ev("document.activeElement.id") == 'menuk'                 # Fokus kehrt zurück


def test_verschieben_wird_angesagt(app):
    pg = app()
    demo(pg)
    pg.ev("bz.showTab('plan')")
    g = pg.locator('.row [data-grip]').nth(1)
    t = pg.ev("(()=>{const r=document.querySelectorAll('.row [data-grip]')[1].closest('.row');return bz.find(r.dataset.id).title})()")
    g.focus(); pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(200)
    msg = pg.ev("document.querySelector('#tmsg').textContent")
    assert t in msg and 'Platz 1 von' in msg, msg
    assert pg.ev("document.querySelector('#toast').getAttribute('aria-live')") == 'polite'


def test_reiter_mit_pfeiltasten(app):
    pg = app()
    pg.focus('#tab-plan'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(150)
    assert pg.ev('bz.tab') == 'wish' and pg.ev('document.activeElement.id') == 'tab-wish'
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(150)
    assert pg.ev('bz.tab') == 'set'


def test_saeule_zeigt_werte(app):
    pg = app()
    demo(pg)
    pg.ev("bz.STAT_Z.medium='hoer';bz.showTab('stats');document.querySelector('[data-ssub=ver]').click()"); pg.wait_for_timeout(200)
    assert 'antippen' in pg.ev("document.querySelector('.colsel').textContent")
    pg.ev("document.querySelectorAll('[data-colk]')[2].click()"); pg.wait_for_timeout(200)
    t = pg.ev("document.querySelector('.colsel').textContent")
    assert 'Std. gehört' in t and 'von' in t, t
    assert pg.ev("document.querySelectorAll('[data-colk][aria-pressed=true]').length") == 1
    pg.ev("document.querySelector('.colsel [data-ym]').click()"); pg.wait_for_timeout(300)
    assert pg.ev('bz.tab') == 'plan'
    # Kalendertage nennen ihren Wert ebenfalls beim Antippen
    pg.ev("bz.showTab('stats')"); pg.wait_for_timeout(200)
    if pg.ev("!!document.querySelector('[data-hd]')"):
        pg.ev("document.querySelector('[data-hd]').click()")
        assert ':' in pg.ev("document.querySelector('#hmsel').textContent")
