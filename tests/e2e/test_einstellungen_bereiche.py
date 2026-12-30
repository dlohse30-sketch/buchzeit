""".38: Einstellungen in sechs Bereichen (seit ki-einstellungen sieben: „KI-Hilfe“ nach „Daten & Sicherung“) – Zusammenfassung je Bereich, Suche mit Suchwörtern, Einfach/Benutzerdefiniert,
320 px in DE/EN/RU; Auswahl-Knöpfe hellblau mit ✓."""
from test_einfach import VIS

B = ['profd', 'impd', 'datd', 'kid', 'srcd', 'extd', 'hilfd']


def sichtbar(pg):
    return [b for b in B if pg.ev(f"{VIS}('#{b}')")]


def test_sechs_bereiche_je_ansicht(app):
    pg = app()
    pg.ev("bz.setMode('all');bz.showTab('set')"); pg.wait_for_timeout(100)
    assert sichtbar(pg) == B
    assert pg.ev(f"{VIS}('#rsd')") and pg.ev(f"{VIS}('#langbox')")          # Sprache immer oben sichtbar
    pg.ev("bz.setMode('simple')"); pg.wait_for_timeout(100)
    assert sichtbar(pg) == ['profd', 'impd', 'datd', 'kid', 'hilfd']      # KI-Hilfe auch im einfachen Modus
    assert not pg.ev(f"{VIS}('#rsd')") and pg.ev(f"{VIS}('#langbox')")
    pg.ev("bz.setMode('custom')"); pg.wait_for_timeout(100)
    assert 'extd' not in sichtbar(pg)
    pg.ev("bz.S.uiF=['erinnerung'];bz.render()"); pg.wait_for_timeout(100)
    assert pg.ev("bz.S.hat('erinnerung')")
    assert 'extd' in sichtbar(pg)                                         # Bereich erscheint mit seiner Gruppe
    assert not pg.errors


def test_zusammenfassung_und_suche(app):
    pg = app()
    pg.ev("bz.setMode('all');bz.showTab('set')"); pg.wait_for_timeout(150)
    p = pg.ev("document.getElementById('sv_prof').textContent")
    assert p.startswith('Alle Funktionen · ') and p.endswith('Deutsch'), p
    assert pg.ev("document.getElementById('sv_daten').textContent").endswith('noch keine Sicherung')
    assert 'Erinnerungen aus' in pg.ev("document.getElementById('sv_extra').textContent")
    # Suchwort, das nirgends als Text steht: zeigt den ganzen Bereich „Daten & Sicherung“
    pg.fill('#setq', 'backup'); pg.wait_for_timeout(100)
    assert sichtbar(pg) == ['datd'] and pg.ev("document.getElementById('datd').open")
    assert pg.ev(f"{VIS}('#outd')")
    pg.fill('#setq', 'goodreads'); pg.wait_for_timeout(100)
    assert sichtbar(pg) == ['impd']
    pg.fill('#setq', ''); pg.wait_for_timeout(100)
    assert sichtbar(pg) == B and not pg.ev("document.getElementById('datd').open")
    # „Zeigen“ öffnet einen Eintrag im Bereich samt Bereich
    pg.ev("document.getElementById('outd').open=true"); pg.wait_for_timeout(100)
    assert pg.ev("document.getElementById('datd').open")
    assert not pg.errors


def test_bereiche_auf_320px_drei_sprachen(app):
    for lang in ('de', 'en', 'ru'):
        pg = app(width=320)
        pg.ev(f"bz.setzeSprache('{lang}');bz.setMode('all');bz.showTab('set')"); pg.wait_for_timeout(150)
        pg.ev("document.querySelectorAll('#vset details').forEach(d => d.open = true)"); pg.wait_for_timeout(150)
        assert pg.ev("document.documentElement.scrollWidth") <= 320, lang
        r = pg.ev("""[...document.querySelectorAll('#vset details.bereich>summary')].map(s => {const r = s.getBoundingClientRect(),
            st = s.querySelector('.st'); return [st.textContent, r.right <= innerWidth + 0.5, st.scrollWidth <= st.clientWidth + 1]})""")
        assert len(r) == 7 and all(a and b for _, a, b in r), (lang, r)
        assert not pg.errors


def test_auswahl_hellblau_mit_haken(app):
    pg = app()
    pg.ev("bz.showTab('set')"); pg.wait_for_timeout(100)
    pg.ev("document.getElementById('profd').open=true"); pg.wait_for_timeout(100)
    c = pg.ev("""(() => {const b = document.querySelector('#uiseg [aria-pressed=true]'), s = getComputedStyle(b);
        return [s.backgroundColor, s.color, getComputedStyle(b, '::before').content]})()""")
    assert c[0] == 'rgb(228, 229, 251)' and c[1] == 'rgb(43, 45, 124)' and '✓' in c[2], c
