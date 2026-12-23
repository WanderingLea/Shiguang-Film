"""Compact layouts, sticky navigation and truthful trash states across built-in themes."""
from pathlib import Path
from urllib.parse import urlparse
import json,os
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-ui-refinement';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get('SHIGUANG_TEST_BROWSER') or pw.chromium.executable_path)
    context=browser.new_context(viewport={'width':411,'height':731},reduced_motion='reduce')
    def serve(route):
        path=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if path.is_file():route.fulfill(path=str(path))
        else:route.abort()
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html')
    # Android uses an inset app scroll container, not the browser's document scroll.
    page.evaluate("document.documentElement.classList.add('native-edge');onNativeInsets(24)")
    geometry=[]
    for design in ['classic','museum','viewer']:
        for theme in ['light','dark','black']:
            page.evaluate("([d,t])=>{Appearance.setDesign(d);Appearance.setMode(t);screen='home';mode='month';render();$('#app').scrollTop=0}",[design,theme])
            page.screenshot(path=str(out/f'{design}-{theme}-home.png'))
            assert page.locator('[data-action=group]').first.bounding_box()['y']<600,(design,theme)
            page.evaluate("model.start('month',Gallery.groupKey(model.eligible()[0],'month'));model.state.draft={};model.state.history=[];model.decide('delete');model.decide('move',allAlbums().find(a=>a.key!==model.current().albumKey));screen='review';render()")
            expect(page.locator('.contact-group')).to_have_count(2)
            second=page.locator('.contact-group').nth(1).locator('.contact-cell').first.bounding_box()
            footer=page.locator('.review-footer').bounding_box()
            assert second['y']+second['height']<footer['y'],(design,theme,second,footer)
            page.screenshot(path=str(out/f'{design}-{theme}-review.png'))
            for i in range(2):page.locator('.contact-remove').first.click()
            expect(page.locator('.review-footer')).to_be_hidden()
            expect(page.locator('.summary-counts')).to_have_count(0)
            page.evaluate("model.state.cursor=0;screen='clean';render();showAlbumPicker()")
            expect(page.locator('.picker-cover img').first).to_be_visible()
            assert page.locator('.picker-actions').bounding_box()['y']<731
            page.screenshot(path=str(out/f'{design}-{theme}-picker.png'))
            page.locator('#dialogCancel').click()
            for width in [320,411,500]:
                page.set_viewport_size({'width':width,'height':731});tops=[]
                for tab in ['exclude','pins','performance','appearance','recycle','about']:
                    page.evaluate("t=>{screen='settings';settingsTab=t;render();$('#app').scrollTop=0}",tab)
                    tops.append(page.locator('.setting-segment').bounding_box()['y'])
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                assert max(tops)-min(tops)<1,(design,theme,width,tops)
            page.set_viewport_size({'width':411,'height':731})
            page.evaluate("screen='settings';settingsTab='appearance';render();$('#app').scrollTop=0")
            assert page.locator('.appearance-options').bounding_box()['y']<page.locator('.theme-import-panel').bounding_box()['y']
            page.screenshot(path=str(out/f'{design}-{theme}-settings.png'))
            page.evaluate("$('#app').scrollTop=450");page.wait_for_timeout(60)
            nav=page.locator('.setting-segment').bounding_box()
            assert 23<=nav['y']<=25,(design,theme,nav)
            # A sticky label must actually receive the click, not sit under an overlay.
            page.locator('[data-action=settingsTab][data-value=performance]').click()
            assert page.evaluate("settingsTab==='performance'")
            assert page.locator('#performanceBudget').bounding_box()['y']<550
            assert 23<=page.locator('.setting-segment').bounding_box()['y']<=25
            geometry.append([design,theme,second,nav])
    # Native callbacks carry access state separately from an empty result.
    native=context.new_page();native.on('pageerror',lambda e:errors.append(str(e)))
    native.add_init_script("window.iconCalls=[];window.Android={readState:()=> '{}',refresh:()=>{},statusInset:()=>24,statusBarIcons:v=>iconCalls.push(v),surface:()=>{},readPerformance:()=> '{}'}")
    native.goto('https://app.local/index.html')
    for design in ['classic','museum','viewer']:
        for theme in ['light','dark','black']:
            for surface in ['cover','home','settings','statistics','clean','review','trash']:
                native.evaluate("([d,t,s])=>{Appearance.setDesign(d);Appearance.setMode(t);screen=s;syncStatusSurface()}",[design,theme,surface])
                expected=theme=='light' and (surface in ['clean','review','trash'] or design!='classic' and surface!='cover')
                assert native.evaluate('iconCalls.at(-1)')==expected,(design,theme,surface)
    native.evaluate("Appearance.setDesign('classic');Appearance.setMode('light');screen='trash';trashSource='system'")
    for access,title in [('full','这里没有待处理的照片'),('partial','照片访问范围受限'),('none','照片访问范围受限')]:
        native.evaluate("a=>onNativeTrash({mode:'system',access:a,photos:[]})",access)
        expect(native.locator('.trash-empty h2')).to_have_text(title)
        expect(native.locator('.review-footer')).to_be_hidden()
        assert native.locator('[data-action=permission]').count()==(0 if access=='full' else 1)
    native.evaluate("onNativeTrash({mode:'system',error:'读取失败，请重试'})")
    expect(native.locator('.trash-empty h2')).to_have_text('暂时无法读取回收站')
    expect(native.locator('.trash-empty [data-action=trashRefresh]')).to_be_visible()
    native.evaluate("trashSource='app';onNativeTrash({mode:'app',access:'none',photos:[]})")
    expect(native.locator('.trash-empty h2')).to_have_text('这里没有待处理的照片')
    expect(native.locator('[data-action=permission]')).to_have_count(0)
    native.screenshot(path=str(out/'trash-empty.png'))
    assert not errors,errors
    (out/'geometry.json').write_text(json.dumps(geometry,indent=2),encoding='utf-8')
    browser.close()
print('PASS: compact review, album covers, aligned and sticky settings, status contrast and distinct empty/limited/error trash states.')
