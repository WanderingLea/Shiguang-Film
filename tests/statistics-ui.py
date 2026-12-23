"""User-facing stats entry, approved demo operations, cancellation, persistence and themes."""
from pathlib import Path
from urllib.parse import urlparse
import os,json,sys
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root/'scripts'))
from theme_tool import bundle
out=root/'app/build/qa-statistics';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER']);ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def route(r):
        f=root/'app/src/main/assets'/urlparse(r.request.url).path.lstrip('/')
        if f.is_file():r.fulfill(path=str(f))
        else:r.fulfill(status=404,body='missing')
    ctx.route('https://app.local/**',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html');page.evaluate('ThemeKit.ready');page.evaluate("screen='home';render()")
    page.locator('[data-action=statistics]').click();expect(page.locator('.statistics-empty')).to_be_visible()
    page.locator('[data-action=statisticsBack]').click();assert page.evaluate("screen==='home'")
    page.evaluate("setTrashPreference('app');model.state.excluded=[];start('year',model.groups('year')[0][0]);model.decide('delete');model.decide('delete');model.decide('move',allAlbums().find(a=>a.key!==model.current().albumKey));model.decide('keep');model.decide('skip');render()")
    expected=page.evaluate("({deleteBytes:model.executionPlan().filter(d=>d.kind==='delete').reduce((n,d)=>n+d.source.size,0),moveBytes:model.executionPlan().find(d=>d.kind==='move').source.size})")
    page.locator('[data-action=review]').last.click();assert page.evaluate('!model.state.statistics')
    page.locator('[data-action=confirm]').click();page.locator('#cancelDialog').click();assert page.evaluate('!model.state.statistics')
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    assert page.evaluate('model.state.statistics.totals.delete.count')==2
    assert page.evaluate('model.state.statistics.totals.delete.bytes')==expected['deleteBytes']
    assert page.evaluate('model.state.statistics.totals.move.bytes')==expected['moveBytes']
    page.evaluate('openStatistics()');expect(page.locator('.statistics-card.stat-delete .statistics-number')).to_have_text('2项次')
    page.reload();page.evaluate("screen='home';render()");page.locator('[data-action=statistics]').click()
    expect(page.locator('.statistics-card.stat-move .statistics-number')).to_have_text('1项次')
    page.evaluate("openTrash();trashSelection.add(trashPhotos[0].id);syncTrashSelection()")
    page.locator('[data-action=purge]').click();page.locator('#confirmDialog').click()
    assert page.evaluate('model.state.statistics.totals.purge.count')==1
    page.evaluate("trashSelection.add(trashPhotos[0].id);syncTrashSelection()")
    page.locator('[data-action=restoreTrash]').click();page.locator('#confirmDialog').click()
    assert page.evaluate('model.state.statistics.totals.restore.count')==1
    assert page.evaluate('model.state.statistics.totals.delete.count')==2
    snapshot=page.evaluate('model.state.statistics')
    # Long destination names, large counts and all built-ins plus an imported theme.
    page.evaluate("model.state.statistics.recent.find(r=>r.kind==='move').album='旅行与珍藏的回忆 · 很长的相册名称';model.state.statistics.totals.move.count=345678;model.state.statistics.totals.move.photos=345678")
    geometry=[]
    for design in ['classic','museum','viewer','imported']:
        page.evaluate('ThemeKit.reset()')
        if design=='imported':page.evaluate('b=>ThemeKit.preview(b)',bundle(root/'themes/night-signal'))
        else:page.evaluate('d=>Appearance.setDesign(d)',design)
        for width in [320,390,500]:
            page.set_viewport_size({'width':width,'height':844})
            for palette in ['light','dark','black']:
                page.evaluate("value=>{Appearance.setMode(value);screen='home';render()}",palette)
                page.locator('[data-action=statistics]').click()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(design,width,palette)
                expect(page.locator('.statistics-card')).to_have_count(4)
                expect(page.locator('.statistics-record')).to_have_count(4)
                if width==390:page.screenshot(path=str(out/f'{design}-{palette}.png'),full_page=True)
                geometry.append([design,width,palette])
                page.locator('[data-action=statisticsBack]').click();assert page.evaluate("screen==='home'")
        page.evaluate("screen='settings';settingsTab='appearance';render()")
        page.locator('[data-action=statistics]').click();page.locator('[data-action=statisticsBack]').click();assert page.evaluate("screen==='settings'&&settingsTab==='appearance'")
    # Actual stats page consumes native snapshots and live completions, never demo totals.
    native=ctx.new_page();native.on('pageerror',lambda e:errors.append(str(e)))
    native.add_init_script("window.Android={readState:()=> '{}',saveState:()=>true,readPerformance:()=> '{}',refresh:()=>{},readStatistics:()=>JSON.stringify("+json.dumps(snapshot)+")};")
    native.goto('https://app.local/index.html');native.evaluate('ThemeKit.ready');native.evaluate("screen='settings';render()");native.locator('[data-action=statistics]').click()
    expect(native.locator('.statistics-card.stat-delete .statistics-number')).to_have_text('2项次')
    native.evaluate("onNativeStatistics({error:'测试：记录暂不可读'})");expect(native.locator('[role=alert]')).to_have_text('测试：记录暂不可读')
    expect(native.locator('.statistics-card')).to_have_count(0)
    native.locator('[data-action=statisticsRefresh]').click();expect(native.locator('.statistics-card')).to_have_count(4)
    assert not errors,errors
    (out/'results.json').write_text(json.dumps({'layouts':geometry,'expectedBytes':expected,'errors':errors},indent=2),encoding='utf-8')
    browser.close()
print('PASS: approved-only counters, cancellation, bytes, purge/restore separation, restart, 36 themed layouts, both entries, native snapshots and read-error recovery.')
