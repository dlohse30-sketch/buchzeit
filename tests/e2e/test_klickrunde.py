"""Klickrunde: öffnet die wichtigsten Fenster und Ansichten mit Beispieldaten und achtet auf Fehler im Browser."""

FENSTER = [
    "bz.showTab('plan');document.querySelector('#replanb').click()",          # Umplanen-Vorschau
    "bz.showTab('plan');document.querySelector('#standb').click()",           # Hörstand
    "bz.showTab('plan');document.querySelector('#nextb')&&document.querySelector('#nextb').click()",
    "bz.showTab('plan');document.querySelector('#achb').click()",
    "bz.showTab('plan');document.querySelector('#next').click();document.querySelector('#prev').click()",
    "bz.showTab('ach');document.querySelector('.qinfo, [data-rules], .qrules')&&0",
    "bz.showTab('set');document.querySelector('#pasteb').click()",
    "bz.showTab('set');bz.openOnboard()",
    "bz.showTab('plan');bz.openSheet(bz.S.books.find(b=>b.status==='done').id)",
    "bz.showTab('plan');bz.openSheet(null,{year:2027,month:3})",
]


def test_klickrunde(app):
    pg = app()
    pg.ev('bz.demoStart()'); pg.wait_for_function('window.bz && bz.S.books.length>20'); pg.ev('bz.closeSheet2()')
    for js in FENSTER:
        pg.ev(js); pg.wait_for_timeout(250)
        pg.ev("bz.closeSheet2();document.querySelector('#ov')&&document.querySelector('#ov').classList.add('hide')")
    # Unter-Reiter in Statistik, Reihen, Erfolge durchklicken
    for t in ['stats', 'series', 'ach']:
        pg.ev(f"bz.showTab('{t}')")
        n = pg.ev("document.querySelectorAll('main [role=tab], main .seg button, main .chip').length")
        for i in range(min(n, 14)):
            pg.ev(f"(()=>{{const b=document.querySelectorAll('main [role=tab], main .seg button, main .chip')[{i}];if(b&&!b.closest('.hide'))b.click()}})()")
            pg.wait_for_timeout(80)
            pg.ev('bz.closeSheet2()')
    # Kalender, Statistik-Zeiträume, Ausgabe als Liste
    pg.ev("bz.showTab('stats')")
    for sel in ['[data-cal]', '#calb', '.calopen', '[data-per]']:
        pg.ev(f"(()=>{{for(const b of document.querySelectorAll('{sel}'))b.click()}})()"); pg.wait_for_timeout(120); pg.ev('bz.closeSheet2()')
    pg.ev("bz.showTab('set');document.querySelectorAll('details').forEach(d=>d.open=true)")
    pg.ev("document.querySelector('#outl')&&document.querySelector('#outl').click()"); pg.wait_for_timeout(300); pg.ev('bz.closeSheet2()')
