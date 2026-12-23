"""Real pointer input across gestures, transport and redraws; synthetic photos only."""
from pathlib import Path
from urllib.parse import urlparse
import json, os, statistics
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'app/build/qa-responsiveness';out.mkdir(parents=True,exist_ok=True)
baseline=os.environ.get('SHIGUANG_RESPONSE_BASELINE')=='1'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference')
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#90a99a"/></svg>')
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("window.Android={readState:()=> '{}',refresh:()=>{},queueState:()=>{},saveState:()=>true,statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=>'{\"level\":2,\"preload\":2,\"previewEdge\":2560}',closeApp:()=>{}}")
    page.goto('https://app.local/index.html');checks={}
    def reset(design='classic',count=8):
        page.evaluate("""([design,count])=>{filmAnimations.forEach(a=>a.finish());pageAnimation?.cancel();Appearance.setDesign(design);Appearance.setMode('light');model=new Gallery.Model();const albums=Array.from({length:300},(_,i)=>({key:'external_primary|Pictures/A'+i+'/',path:'Pictures/A'+i+'/',name:'相册'+i,volume:'external_primary'}));const a=albums[0];model.setLibrary(Array.from({length:count},(_,i)=>({id:'p'+i,name:i+'.jpg',mime:'image/jpeg',size:2000,date:1780000000000,taken:1780000000000,added:1780000000000,albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,fingerprint:'fp'+i})),albums);model.state.pins=albums.slice(1,101).map(a=>a.key);loaded=true;access='full';start('album',a.key);pageAnimation?.cancel();} """,[design,count])
    def pause_transport():
        page.evaluate("document.querySelector('[data-action=keep]').click();filmAnimations.forEach(a=>a.pause())")
    def end_transport():
        page.evaluate('filmAnimations.forEach(a=>a.finish())');page.wait_for_function('()=>!advancing&&!navigationDraining')
    def click_at(selector,edge=False,hold=0):
        b=page.locator(selector).first.bounding_box();page.mouse.move(b['x']+(.5 if edge else b['width']/2),b['y']+(1 if edge else b['height']/2));page.mouse.down()
        if hold:page.wait_for_timeout(hold)
        page.mouse.up()
    def swipe():
        field=page.locator('.setting-intro');data={'pointerId':31,'clientY':330,'isPrimary':True,'pointerType':'touch'}
        field.dispatch_event('pointerdown',{**data,'clientX':285});field.dispatch_event('pointerup',{**data,'clientX':100})
    reset();page.evaluate("screen='settings';settingsTab='exclude';render();pageAnimation?.cancel()")
    swipe();click_at('[data-action=settingsBack]');checks['fresh_tap_after_tab_swipe']=page.evaluate("screen==='home'")
    page.evaluate("screen='settings';settingsTab='exclude';render();pageAnimation?.cancel()")
    swipe();page.locator('[data-action=settingsBack]').dispatch_event('click',{'detail':1})
    checks['same_swipe_click_does_not_activate']=page.evaluate("screen==='settings'")
    page.evaluate("settingsTab='exclude';render()")
    click_at('[data-action=settingsTab][data-value=performance]',edge=True,hold=100)
    checks['button_edge_remains_clickable']=page.evaluate("settingsTab==='performance'")
    for design in ['classic','museum','viewer']:
        reset(design);pause_transport();click_at('[data-action=delete]')
        checks[design+'_tap_during_transport']=page.evaluate("model.state.draft.p1?.kind==='delete'&&Object.keys(model.state.draft).length===2")
        end_transport()
        reset(design);pause_transport()
        b=page.locator('[data-action=delete]').bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down()
        page.evaluate("window.heldButton=document.querySelector('[data-action=delete]');filmAnimations.forEach(a=>a.finish())")
        page.wait_for_function('()=>!advancing');checks[design+'_held_button_survives_redraw']=page.evaluate("heldButton===document.querySelector('[data-action=delete]')")
        page.mouse.up();checks[design+'_tap_released_after_redraw']=page.evaluate("model.state.draft.p1?.kind==='delete'")
        end_transport()
        reset(design);pause_transport();click_at('[data-action=review]')
        checks[design+'_review_during_transport']=page.evaluate("screen==='review'")
        end_transport()
    reset();page.evaluate("document.querySelector('[data-action=next]').click();filmAnimations.forEach(a=>a.pause());document.querySelector('[data-action=next]').click();onNativeBack()")
    end_transport();checks['back_stops_queued_transport']=page.evaluate("screen==='home'&&Object.keys(model.state.draft).length===0")
    # Touch uses implicit capture on Android/WebView, so also exercise real touch events.
    client=context.new_cdp_session(page)
    def touch(selector):
        b=page.locator(selector).first.bounding_box();point={'x':b['x']+b['width']/2,'y':b['y']+b['height']/2,'id':1}
        client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point]})
        client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    reset('viewer');touch('[data-action=keep]');touch('[data-action=delete]');touch('[data-action=skip]');end_transport()
    checks['three_touch_taps_each_apply_once']=page.evaluate("Object.keys(model.state.draft).length===3&&model.state.draft.p0.kind==='keep'&&model.state.draft.p1.kind==='delete'&&model.state.draft.p2.kind==='skip'")
    reset();pause_transport();b=page.locator('[data-action=delete]').bounding_box()
    client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':b['x']+b['width']/2,'y':b['y']+b['height']/2,'id':1}]})
    end_transport();client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});end_transport()
    checks['touch_release_after_redraw']=page.evaluate("model.state.draft.p1?.kind==='delete'")
    # No actual file operation is submitted by those taps; only staged decisions change.
    checks['file_operations_remain_staged']=page.evaluate("screen==='clean'&&taskRun===null")
    reset(count=1);pause_transport()
    b=page.locator('.proceed-bar [data-action=review]').bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down()
    end_transport();page.mouse.up();checks['held_review_at_last_frame']=page.evaluate("screen==='review'")
    # Scrolling a control is not a click, and normal keyboard activation still works.
    reset();page.evaluate("screen='settings';settingsTab='exclude';render();pageAnimation?.cancel()")
    button=page.locator('[data-action=settingsTab][data-value=pins]');b=button.bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down();page.mouse.move(5,500,steps=6);page.mouse.up()
    checks['drag_does_not_activate']=page.evaluate("settingsTab==='exclude'")
    button.focus();page.keyboard.press('Enter');checks['keyboard_activation']=page.evaluate("settingsTab==='pins'")
    # Large-library render comparison, not a phone/frame-rate claim.
    reset(count=50000);page.wait_for_timeout(200)
    measured=page.evaluate("""()=>{const samples=[];let calls=0;const original=allAlbums;allAlbums=()=>{calls++;return original()};for(let i=0;i<11;i++){const t=performance.now();render();samples.push(performance.now()-t);}allAlbums=original;return {samples,albumBuildsPerRender:calls/11};}""")
    report={'baseline':baseline,'checks':checks,'renderMedianMs':round(statistics.median(measured['samples']),2),'albumBuildsPerRender':measured['albumBuildsPerRender'],'fixture':'50,000 synthetic photos; 300 albums; 100 pins; desktop Chromium','errors':errors}
    (out/('baseline.json' if baseline else 'current.json')).write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
    browser.close()
    if not baseline:
        assert all(checks.values()),[key for key,ok in checks.items() if not ok]
        assert not errors,errors
