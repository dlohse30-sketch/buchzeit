"""Plattform-Schicht: Teilen, Zwischenablage, Speichern und Google-Anmeldung an einer Stelle."""


def test_teilen_und_kopieren(app):
    pg = app()
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    # ohne Teilen-Menü: Text wird kopiert
    assert pg.ev("(navigator.share=undefined, hp.PF.teilen({text:'Hallo'}))") == 'kopiert'
    assert pg.ev("navigator.clipboard.readText()") == 'Hallo'
    # mit Teilen-Menü: geteilt bzw. abgebrochen
    pg.ev("window.__geteilt=null; void 0; navigator.share=o=>{window.__geteilt=o; return Promise.resolve()}; navigator.canShare=()=>true")
    assert pg.ev("hp.PF.teilen({text:'T', files:[hp.PF.bildDatei(new Blob(['x']),'a.png')]})") == 'geteilt'
    assert pg.ev("[window.__geteilt.text, window.__geteilt.files[0].name, window.__geteilt.files[0].type]") == ['T', 'a.png', 'image/png']
    pg.ev("void (navigator.share=()=>Promise.reject(Object.assign(new Error('x'),{name:'AbortError'})))")
    assert pg.ev("hp.PF.teilen({text:'T'})") == 'abgebrochen'
    # Datei speichern
    with pg.expect_download() as d:
        pg.ev("hp.PF.speichern('test.json','{}')")
    assert d.value.suggested_filename == 'test.json'


def test_google_anmeldung_ueber_plattform(app, drive):
    pg = app()
    z = pg.ev("hp.PF.googleZugang('id','scope')")
    assert z['token'] == 'T' and z['ablauf'] > 0
