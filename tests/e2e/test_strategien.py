"""OOP-Etappe 4: Screenshot-Erkennung als Pipeline (Vorverarbeitung → Texterkennung → Quell-Parser),
Umplanen mit Tempo-Strategien und unveränderlichem Vorschau-Ergebnis, einheitliche Import-Vorschau."""
from conftest import add_books


def test_pipelines_und_parser(app):
    pg = app()
    r = pg.ev("""(async () => {
        const E = bz.ERKENNUNG, f = new File(['x'], 's.png', {type: 'image/png'});
        window.__ocrStub = ['Kapitel 1 1 Std. 2 Min.\\nKapitel 2 45 Min.'];
        const t = await E.buchseite.lauf([f]);
        window.__ocrStub = ['a', 'b']; let abgebrochen = false;
        const ctl = new AbortController(); ctl.abort();
        try { await E.buecher.lauf([f, f], ctl.signal); } catch (e) { abgebrochen = e && e.code === 'cancelled'; }
        window.__ocrStub = [];
        return {arten: Object.values(E).map(p => p.parser.art), text: t.startsWith('Kapitel 1'), abgebrochen,
                letzter: (window.lastOcrText || '').includes('Kapitel 2')};
    })()""")
    assert r == {'arten': ['audible-liste', 'player', 'sammelband', 'buchseite'], 'text': True, 'abgebrochen': True,
                 'letzter': True}


def test_umplanen_tempo_strategie_und_unveraenderliche_vorschau(app):
    pg = app()
    pg.ev("bz.S.gam=false;bz.setMode('all')")
    add_books(pg, [{'id': f'b{i}', 'title': f'Buch {i}', 'umfang': 900, 'year': 2027, 'month': 1} for i in range(4)])
    pg.ev("document.getElementById('replanb').click()"); pg.wait_for_timeout(200)
    r = pg.ev("""(() => {
        const p = bz.computePlan ? bz.computePlan() : null;
        const fz = p && Object.isFrozen(p) && Object.isFrozen(p.moved) && Object.isFrozen(p.res);
        let schreibt = true; try { p.moved.push(1); } catch (e) { schreibt = false; }
        return {fz, schreibt};
    })()""")
    assert r == {'fz': True, 'schreibt': False}
    # Tempo-Art wechseln: eigener Wert → Kopf zeigt die Beschriftung aus der Sprachdatei
    pg.ev("document.querySelector('#sh2 [data-pm=own]') && document.querySelector('#sh2 [data-pm=own]').click()")
    pg.wait_for_timeout(150)
    assert pg.ev("bz.V.rp && bz.V.rp.d.pm") == 'own'
    pg.ev("bz.closeSheet2()")
    assert not pg.errors
