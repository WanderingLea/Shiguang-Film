"""Theme installation uses the actual file input and persisted store; demo media only."""
from pathlib import Path
from urllib.parse import urlparse
import os, json, sys
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
from theme_tool import bundle
out=root/'app/build/qa-themes';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get('SHIGUANG_TEST_BROWSER'))
    ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        p=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if p.is_file():route.fulfill(path=str(p))
        else:route.abort()
    ctx.route('https://app.local/**',serve)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html');page.evaluate('ThemeKit.ready')
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    with page.expect_file_chooser() as chooser:page.locator('[data-theme-action=import]').click()
    chooser.value.set_files(str(root/'dist/night-signal-1.0.0.sgtheme'))
    expect(page.locator('#installTheme')).to_be_visible()
    page.locator('#installTheme').click()
    page.wait_for_function("()=>ThemeKit.active?.id==='night-signal'&&!document.querySelector('#dialog').open")
    page.reload();page.evaluate('ThemeKit.ready')
    assert page.evaluate("ThemeKit.active?.id==='night-signal'")
    sizes=[]
    for width,height in [(320,640),(390,844),(500,900)]:
        page.set_viewport_size({'width':width,'height':height})
        for palette in ['light','dark','black']:
            page.evaluate("v=>{Appearance.setMode(v);screen='home';render()}",palette)
            for surface in ['home','clean','review','trash','settings','cover']:
                page.evaluate("v=>{if(v==='clean')start('random');else if(v==='trash')openTrash();else{screen=v;settingsTab='appearance';render()}}",surface)
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,palette,surface)
                if surface=='clean':
                    box=page.locator('.proceed-bar').bounding_box()
                    assert box['y']+box['height']<=height+1,(width,height,palette,box)
                    assert page.locator('.sg-console>.sg-controls>.actions').count()==1
                    assert page.locator('.photo-stage .slide-frame:not([aria-hidden]) img').count()==1
                if width==390 and palette=='dark':page.screenshot(path=str(out/f'{surface}.png'),full_page=True)
                sizes.append([width,height,palette,surface])
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("Appearance.setMode('dark');start('random');window.firstPhoto=model.current().id")
    page.locator('[data-action=delete]').click()
    page.locator('.viewer-nav.previous').click()
    target=page.evaluate('model.state.pins.find(k=>k!==model.current().albumKey)')
    page.locator(f'.album-chip[data-key="{target}"]').click()
    assert page.evaluate("model.state.draft[firstPhoto].kind==='move'")
    page.locator('[data-action=review]').click()
    page.locator('[data-action=confirm]').click()
    expect(page.locator('#dialog')).to_have_attribute('open','')
    assert page.locator('#dialog .sg-dialog-body').count()==1
    page.locator('#cancelDialog').click()
    assert page.evaluate('model.pending().length===1')
    # Invalid theme input must not replace the running theme.
    data=bundle(root/'themes/night-signal')
    malicious=json.loads(json.dumps(data));malicious['files']['layout.json']['data']='[{"screen":"home","select":".viewer-home","template":"<img src=x onerror=alert(1)>"}]'
    result=page.evaluate("b=>{try{ThemeKit.prepare(b);return false}catch(e){return true}}",malicious)
    assert result and page.evaluate("ThemeKit.active.id==='night-signal'")
    malicious=json.loads(json.dumps(data));malicious['files']['theme.css']['data']='body { background:url(https://example.com/tracker); }'
    assert page.evaluate("b=>{try{ThemeKit.prepare(b);return false}catch(e){return true}}",malicious)
    # Removing a theme returns to a working built-in design and persists.
    page.evaluate("screen='settings';settingsTab='appearance';render()")
    page.locator('[data-theme-action=remove]').click();page.locator('#removeTheme').click()
    page.wait_for_function('()=>!ThemeKit.active&&ThemeKit.catalog.length===0')
    page.reload();page.evaluate('ThemeKit.ready');assert page.evaluate('!ThemeKit.active')
    assert not errors,errors
    (out/'results.json').write_text(json.dumps({'surfaces':sizes,'errors':errors},indent=2),encoding='utf-8')
    # The shipped standalone workbench must work offline and render every surface.
    work=ctx.new_page();work.on('pageerror',lambda e:errors.append(str(e)))
    work.goto((root/'dist/night-signal-preview.html').as_uri())
    frame=work.frame_locator('#phone')
    expect(frame.locator('.sg-dashboard')).to_be_visible()
    work.locator('#page').select_option('review')
    expect(frame.locator('[data-action=confirm]')).to_be_visible()
    work.locator('#page').select_option('clean')
    expect(frame.locator('.sg-console')).to_be_visible()
    assert not errors,errors
    browser.close()
print('Theme ZIP install, persistence, 54 layouts, live controls, dialog, invalid input, removal and offline preview passed.')
