"""Theme, persistence, system appearance and visual checks using synthetic demo media."""
from pathlib import Path
from urllib.parse import urlparse
import os,json
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.10.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},color_scheme='light',reduced_motion='reduce')
    errors=[]
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(status=404,body='missing')
    context.route('https://app.local/**',serve)
    page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto('https://app.local/index.html')
    assert page.evaluate("Appearance.mode==='system'&&Appearance.theme==='light'")
    page.evaluate("screen='home';render()")
    page.locator('[data-action=settings]').first.click();page.locator('[data-action=settingsTab][data-value=appearance]').click()
    expect(page.locator('.appearance-option')).to_have_count(4)
    page.locator('[data-action=appearance][data-value=dark]').click()
    expect(page.locator('html')).to_have_attribute('data-theme','dark')
    expect(page.locator('[data-action=appearance][data-value=dark]')).to_have_attribute('aria-pressed','true')
    page.screenshot(path=str(out/'dark-appearance.png'))
    # Every page is themed, including retained dialogs and their input values.
    for theme in ['dark','black']:
        page.evaluate('(theme)=>Appearance.setMode(theme)',theme)
        for tab in ['exclude','pins','performance','appearance']:
            page.evaluate("tab=>{screen='settings';settingsTab=tab;render();}",tab)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if theme=='black':
                assert page.locator('.binder-sheet').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(0, 0, 0)'
            if tab=='exclude':page.screenshot(path=str(out/f'{theme}-albums.png'))
        page.evaluate("screen='home';mode='month';render()")
        page.screenshot(path=str(out/f'{theme}-home.png'))
        page.evaluate("mode='random';render()")
        page.screenshot(path=str(out/f'{theme}-random.png'))
        page.evaluate("screen='settings';settingsTab='exclude';render();newAlbum()")
        page.locator('#albumInput').fill('保存这段输入')
        page.evaluate('(theme)=>Appearance.setMode(theme===\'dark\'?\'black\':\'dark\')',theme)
        expect(page.locator('#albumInput')).to_have_value('保存这段输入')
        page.evaluate('(theme)=>Appearance.setMode(theme)',theme)
        assert page.locator('#dialog h2').evaluate('(e)=>getComputedStyle(e).color')=='rgb(222, 219, 210)'
        page.screenshot(path=str(out/f'{theme}-dialog.png'))
        page.locator('#cancelDialog').click()
        page.evaluate("model.start('random','',10);screen='clean';render()")
        before=page.evaluate("({state:JSON.stringify(model.state),src:document.querySelector('.slide-frame:not([aria-hidden]) img').getAttribute('src')})")
        page.evaluate("Appearance.setMode('light')")
        page.evaluate('(theme)=>Appearance.setMode(theme)',theme)
        after=page.evaluate("({state:JSON.stringify(model.state),src:document.querySelector('.slide-frame:not([aria-hidden]) img').getAttribute('src')})")
        assert before==after
        assert page.locator('.slide-frame:not([aria-hidden]) img').evaluate('(e)=>getComputedStyle(e).filter')=='none'
        assert page.locator('.proceed').evaluate('(e)=>getComputedStyle(e).backgroundImage')!='none'
        if theme=='black':assert page.locator('.clean').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(0, 0, 0)'
        page.screenshot(path=str(out/f'{theme}-light-table.png'))
        page.evaluate('showPhoto(model.current())');page.screenshot(path=str(out/f'{theme}-preview.png'))
        page.locator('#closePreview').click()
        page.evaluate("model.decide('delete');model.decide('move',model.albums.find(a=>a.key!==model.current().albumKey&&a.volume===model.current().volume));screen='review';render()")
        page.screenshot(path=str(out/f'{theme}-review.png'))
        if theme=='black':assert page.locator('.review-scroll').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(0, 0, 0)'
        page.evaluate("trashPhotos=model.photos.slice(0,15).map(p=>({...p,trashed:true}));trashLoaded=true;screen='trash';render()")
        page.screenshot(path=str(out/f'{theme}-trash.png'))
        page.evaluate("onNativeBusy('正在核对结果')")
        if theme=='black':assert page.locator('#busy').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(0, 0, 0)'
        page.evaluate("busy=false;document.querySelector('#busy').remove();screen='cover';render()")
        page.screenshot(path=str(out/f'{theme}-cover.png'))
    # The persisted explicit black setting wins even when OS light/dark switches.
    page.reload();expect(page.locator('html')).to_have_attribute('data-theme','black')
    page.emulate_media(color_scheme='dark');expect(page.locator('html')).to_have_attribute('data-theme','black')
    page.evaluate("Appearance.setMode('system')");expect(page.locator('html')).to_have_attribute('data-theme','dark')
    page.emulate_media(color_scheme='light');expect(page.locator('html')).to_have_attribute('data-theme','light')
    # Four settings tabs and choice cards fit small Android widths, in every palette.
    for width in [320,390,500]:
        page.set_viewport_size({'width':width,'height':844})
        for theme in ['light','dark','black']:
            page.evaluate("theme=>{Appearance.setMode(theme);screen='settings';settingsTab='appearance';render();}",theme)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert page.locator('.setting-segment').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
    # Native uiMode must override WebView's potentially-light prefers-color-scheme.
    native_page=context.new_page();native_page.on('pageerror',lambda e:errors.append(str(e)))
    native_page.add_init_script('''
      window.themeWrites=[];window.failAppearance=false;window.Android={
        readAppearance:()=>JSON.stringify({mode:'black',systemDark:false}),
        setAppearance(mode){if(failAppearance)return '{}';themeWrites.push(mode);return JSON.stringify({mode,systemDark:true});},
        readState:()=> '{}',saveState:()=>true,readPerformance:()=> '{}',statusInset:()=>0,
        statusBarIcons:(dark)=>themeWrites.push(['icons',dark]),surface:()=>{},refresh:()=>{}
      };
    ''')
    native_page.goto('https://app.local/index.html')
    expect(native_page.locator('html')).to_have_attribute('data-theme','black')
    native_page.evaluate("screen='settings';settingsTab='appearance';render()")
    native_page.locator('[data-action=appearance][data-value=system]').click()
    expect(native_page.locator('html')).to_have_attribute('data-theme','dark')
    assert native_page.evaluate("themeWrites.includes('system')")
    native_page.evaluate("onNativeAppearance({mode:'system',systemDark:false})")
    expect(native_page.locator('html')).to_have_attribute('data-theme','light')
    native_page.evaluate('failAppearance=true')
    native_page.locator('[data-action=appearance][data-value=black]').click()
    expect(native_page.locator('html')).to_have_attribute('data-theme','light')
    expect(native_page.locator('#toast')).to_contain_text('保存失败')
    assert not errors,errors
    print('PASS: light/dark/AMOLED, persistence, OS changes, native preference bridge, failed save, all pages/dialogs, unchanged media/drafts and 320/390/500px layout.')
    browser.close()
