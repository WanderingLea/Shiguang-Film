"""Actual frontend/demo tests plus a synthetic native bridge. No real files or Android consent."""
from pathlib import Path
from urllib.parse import urlparse
import os,json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.11.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><rect width="180" height="180" fill="#829b84"/></svg>')
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html');page.evaluate("screen='settings';render()")
    # All settings tabs retain the same header, title region and navigation position.
    geometry=[]
    for width in [320,390,500]:
        page.set_viewport_size({'width':width,'height':844})
        for theme in ['light','dark','black']:
            page.evaluate('(theme)=>Appearance.setMode(theme)',theme)
            tops=[]
            for tab in ['exclude','pins','performance','appearance','recycle']:
                page.evaluate("(tab)=>{settingsTab=tab;screen='settings';render();window.scrollTo(0,0)}",tab)
                expect(page.locator('.top .clean-title')).to_have_text('应用设置')
                assert '长按' not in page.locator('#app').inner_text()
                assert page.locator('.register-heading').inner_text().strip()
                assert page.locator('.setting-intro').inner_text().strip()
                tops.append(page.locator('.setting-segment').bounding_box()['y'])
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                for button in page.locator('.setting-segment button').all():
                    assert button.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
                if width==390 and tab in ['exclude','performance','appearance','recycle']:
                    page.screenshot(path=str(out/f'settings-{tab}-{theme}.png'),full_page=True)
            assert max(tops)-min(tops)<1,(width,theme,tops)
            geometry.append({'width':width,'theme':theme,'tabTop':tops})
    (out/'settings-geometry.json').write_text(json.dumps(geometry,indent=2),encoding='utf-8')
    page.set_viewport_size({'width':390,'height':844});page.evaluate("Appearance.setMode('light');settingsTab='recycle';render()")
    page.locator('[data-action=trashPreference][data-value=app]').click()
    assert page.evaluate("trashDestination==='app'&&localStorage.getItem('shiguang-trash-destination')==='app'")
    # Exercise actual demo cleanup and restart, with 237 selected photos and 63 unselected.
    page.evaluate('''()=>{const base=model.photos.find(p=>!model.state.excluded.includes(p.albumKey));window.sample=base;model.state.excluded=[];model.state.reviewed={};model.state.draft={};model.photos=Array.from({length:300},(_,i)=>({...base,id:'demo:bulk'+i,fingerprint:'bulkfp'+i,name:'IMG_'+i+'.jpg'}));model.prune();model.start('album',base.albumKey);for(let i=0;i<237;i++)model.decide('delete');screen='review';saveDemoPhotos();save();render()}''')
    expect(page.locator('.delete-group .destination-note')).to_contain_text('应用回收站')
    page.locator('[data-action=confirm]').click();page.locator('#cancelDialog').click()
    assert page.evaluate('model.executionPlan().length===237 && model.photos.length===300')
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    assert page.evaluate("readDemoTrash('app').length===237&&readDemoTrash('system').length===0&&model.photos.length===63&&model.executionPlan().length===0")
    page.reload();page.evaluate("screen='home';render();openTrash()")
    assert page.evaluate("trashSource==='app'&&trashPhotos.length===237")
    assert page.locator('[data-action=moreTrash]').count()==0
    assert page.locator('.contact-cell').count()==100
    page.wait_for_function("()=>[...document.querySelectorAll('.trash-thumb')].slice(0,12).every(i=>i.complete&&i.naturalWidth>0)")
    page.evaluate("window.firstImage=document.querySelector('.trash-thumb');window.scroller=document.querySelector('.review-scroll')")
    page.locator('[data-action=trashSelect]').click()
    expect(page.locator('[data-action=restoreTrash]')).to_contain_text('237')
    expect(page.locator('[data-action=purge]')).to_contain_text('237')
    # Infinite append: same scroll container, no jump, selected state on new cells, no replaced images.
    page.evaluate("scroller.scrollTop=scroller.scrollHeight;window.oldOffset=scroller.scrollTop")
    page.wait_for_function("()=>document.querySelectorAll('.contact-cell').length===200")
    assert page.evaluate("scroller===document.querySelector('.review-scroll')&&scroller.scrollTop>=oldOffset-1&&firstImage===document.querySelector('.trash-thumb')")
    assert page.locator('.contact-cell.selected').count()==200
    page.evaluate('scroller.scrollTop=scroller.scrollHeight;window.oldOffset=scroller.scrollTop')
    page.wait_for_function("()=>document.querySelectorAll('.contact-cell').length===237")
    assert page.evaluate('scroller.scrollTop>=oldOffset-1')
    assert page.locator('.contact-cell.selected').count()==237
    page.evaluate('scroller.scrollTop=scroller.scrollHeight')
    page.wait_for_function("()=>[...document.querySelectorAll('.trash-thumb')].slice(-5).every(i=>i.complete&&i.naturalWidth>0)")
    page.evaluate('scroller.scrollTop=0');page.screenshot(path=str(out/'app-trash-selected.png'))
    # Separate sources, stale selections cleared, changing future destination never migrates records.
    page.locator('[data-action=trashSource][data-value=system]').click()
    assert page.evaluate('trashPhotos.length===0&&trashSelection.size===0')
    page.locator('[data-action=trashSource][data-value=app]').click()
    page.locator('[data-action=trashSelect]').click()
    page.locator('[data-action=restoreTrash]').click();page.locator('#cancelDialog').click()
    assert page.evaluate('trashPhotos.length===237')
    page.locator('[data-action=restoreTrash]').click();page.locator('#confirmDialog').click()
    assert page.evaluate("model.photos.length===300&&readDemoTrash('app').length===0&&Object.keys(model.state.reviewed).length===0&&model.eligible().length===300")
    page.reload();assert page.evaluate('model.photos.length===300&&model.eligible().length===300')
    # Retained long-press functionality; no text hint needed.
    page.evaluate("screen='settings';settingsTab='pins';render()")
    row=page.locator('.setting-row[data-album-key]').first
    row.dispatch_event('pointerdown',{'pointerId':1,'clientX':100,'clientY':400,'button':0,'isPrimary':True,'pointerType':'touch'})
    expect(page.locator('#dialog')).to_be_visible(timeout=3000)
    expect(page.locator('#dialog')).to_contain_text('重命名相册')
    page.locator('#cancelDialog').click()
    # Native bridge preferences, restoration, stale mode replies, unavailable-source protection.
    native=context.new_page();native.on('pageerror',lambda e:errors.append(str(e)))
    native.add_init_script('''
      window.preference='system';window.failPreference=false;window.bridgeCalls=[];window.restored=[];
      window.Android={readState:()=> '{}',saveState:s=>{window.savedState=JSON.parse(s);return true;},readPerformance:()=> '{}',statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},refresh:()=>{},
        readTrashPreference:()=>JSON.stringify({mode:preference}),setTrashPreference(mode){bridgeCalls.push(['preference',mode]);if(failPreference)return '{}';preference=mode;return JSON.stringify({mode});},
        refreshTrashMode(mode){bridgeCalls.push(['refresh',mode]);},restoreAppTrash(json){restored=JSON.parse(json);},purge(json){bridgeCalls.push(['purge',JSON.parse(json)]);}};
    ''')
    native.goto('https://app.local/index.html')
    native.evaluate("screen='settings';settingsTab='recycle';render();failPreference=true")
    native.locator('[data-action=trashPreference][data-value=app]').click()
    assert native.evaluate("trashDestination==='system'")
    native.evaluate('failPreference=false')
    native.locator('[data-action=trashPreference][data-value=app]').click()
    native.locator('[data-action=trash]').click()
    native.evaluate('''()=>{window.mock={id:'external_primary:image:1',fingerprint:'fp',name:'example.jpg',mime:'image/jpeg',albumKey:'external_primary|Pictures/Test/',trashed:true,unavailable:true};onNativeTrash({mode:'system',photos:[mock]});}''')
    assert native.evaluate('!trashLoaded&&trashPhotos.length===0')
    native.evaluate('onNativeTrash({mode:"app",photos:[mock]})')
    native.locator('[data-action=trashSelect]').click()
    expect(native.locator('[data-action=purge]')).to_be_disabled()
    expect(native.locator('[data-action=restoreTrash]')).to_be_enabled()
    native.locator('[data-action=restoreTrash]').click()
    assert native.evaluate("restored.length===1&&restored[0].fingerprint==='fp'")
    native.evaluate("model.state.reviewed[mock.id]='fp';onNativeTrashDone({mode:'app',restored:[mock.id],message:'恢复完成'});onNativeTrash({mode:'app',photos:[]})")
    assert native.evaluate('!savedState.reviewed[mock.id]')
    native.evaluate("onNativeTrash({mode:'app',photos:[{...mock,unavailable:false}]})")
    native.locator('[data-action=trashSelect]').click();native.locator('[data-action=purge]').click()
    assert native.evaluate("bridgeCalls.filter(x=>x[0]==='purge').length===1")
    assert not errors,errors
    print('PASS: settings alignment at 320/390/500 in all themes; logical demo add/restart/restore/cancel; 237-item infinite scroll preserves offset/nodes/selection; retained long press; native settings failure/stale replies/restore/unavailable-original refusal.')
    browser.close()
