"""Photo tools and sound bridge checks using synthetic media and mocked Android callbacks."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
import os,json

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-photo-tools';out.mkdir(parents=True,exist_ok=True)
metadata={'name':'TEST.jpg','size':4567890,'width':1800,'height':1200,'mime':'image/jpeg','path':'DCIM/Camera/','volume':'external_primary','albumName':'相机','added':1780000000000,'taken':1779999990000,'modified':1780000000000,'orientation':6,'colorSpace':'sRGB','locationState':'permission','camera':[{'label':'光圈','tag':'FNumber','value':'28/10'},{'label':'曝光时间','tag':'ExposureTime','value':'1/250'},{'label':'白平衡','tag':'WhiteBalance','value':'0'},{'label':'备注','value':'<script>bad()</script>'}]}
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce');errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        u=urlparse(route.request.url);path=root/'app/src/main/assets'/u.path.lstrip('/')
        if path.is_file():return route.fulfill(path=str(path))
        if u.path.startswith('/photo-info/'):return route.fulfill(json=metadata)
        if u.path.startswith('/detail/'):return route.fulfill(status=403)
        route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1200"><rect width="1800" height="1200" fill="#9ba899"/><circle cx="900" cy="600" r="330" fill="#e7d0a1"/></svg>')
    page.route('https://app.local/**',serve)
    page.add_init_script('''window.calls=[];window.Android={readState:()=> '{}',saveState:()=>true,refresh:()=>{},statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=> '{}',readTaskPreferences:()=> '{"sound":true,"background":false,"volume":80}',setTaskPreferences:(...args)=>{calls.push(['prefs',...args]);return true;},previewTaskSound:(finished)=>{calls.push(['sound',finished]);onNativeSoundFeedback({message:'试听中'});},editPhoto:(...args)=>calls.push(['edit',...args]),sharePhoto:(...args)=>calls.push(['share',...args]),requestPhotoLocation:token=>{calls.push(['permission',token]);onNativePhotoLocationPermission({token,granted:window.allowGPS===true});},queryPhotoPlace:(...args)=>calls.push(['place',...args]),openPhotoMap:(...args)=>calls.push(['map',...args])};''')
    page.goto('https://app.local/index.html')
    page.evaluate("""()=>{const a={key:'external_primary|DCIM/Camera/',name:'相机',path:'DCIM/Camera/',volume:'external_primary'};model.setLibrary(Array.from({length:5},(_,i)=>({id:'photo'+i,fingerprint:'fp'+i,name:'TEST'+i+'.jpg',mime:'image/jpeg',albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,size:12345,taken:1780000000000,added:1780000000000,date:1780000000000})),[a]);loaded=true;access='full';start('album',a.key);} """)
    def hold(selector):
        b=page.locator(selector).bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down();page.wait_for_timeout(650);page.mouse.up()
    hold('.photo-stage');expect(page.locator('#photoToolsDialog')).to_be_visible();expect(page.locator('#dialog')).to_be_hidden()
    expect(page.locator('[data-photo-tool=edit]')).to_have_count(1)
    page.locator('[data-photo-tool=edit]').click();assert page.evaluate("calls.some(c=>c.join(',')==='edit,photo0,fp0')")
    # Movement cancels the hold and changes the current item once, without opening a menu.
    b=page.locator('.photo-stage').bounding_box();x=b['x']+b['width']*.75;y=b['y']+b['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-120,y,steps=8);page.wait_for_timeout(650);page.mouse.up();page.wait_for_function('()=>!advancing')
    expect(page.locator('#photoToolsDialog')).to_be_hidden();assert page.evaluate('model.state.cursor')==1
    page.locator('.light-surface').click();expect(page.locator('#dialog')).to_be_visible()
    # Two real touch pointers must not open the long-press menu while pinching.
    client=page.context.new_cdp_session(page);b=page.locator('.preview-viewer').bounding_box();cx=b['x']+b['width']/2;cy=b['y']+b['height']/2
    client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx-35,'y':cy,'id':1}]})
    client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx-35,'y':cy,'id':1},{'x':cx+35,'y':cy,'id':2}]})
    client.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx-60,'y':cy,'id':1},{'x':cx+60,'y':cy,'id':2}]})
    page.wait_for_timeout(650);client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});expect(page.locator('#photoToolsDialog')).to_be_hidden()
    assert page.evaluate('previewController.zoom.scale')>1
    hold('.preview-viewer');page.locator('[data-photo-tool=share]').click();assert page.evaluate("calls.some(c=>c.join(',')==='share,photo1,fp1')")
    hold('.preview-viewer');page.locator('[data-photo-tool=info]').click()
    expect(page.locator('.photo-detail-body')).to_contain_text('f/2.8');expect(page.locator('.photo-detail-body')).to_contain_text('1/250 秒')
    expect(page.locator('.photo-detail-body')).to_contain_text('自动');assert page.locator('#photoToolsDialog script').count()==0
    page.locator('[data-photo-tool=permission]').click();expect(page.locator('[data-photo-tool=permission]')).to_be_visible()
    metadata['locationState']='available';metadata['gps']={'latitude':0,'longitude':0,'altitude':-4.5};page.evaluate('allowGPS=true')
    page.locator('[data-photo-tool=permission]').click();expect(page.locator('.photo-detail-body')).to_contain_text('0.000000°')
    assert page.evaluate("calls.filter(c=>c[0]==='place').length") == 0  # Reading EXIF never initiates a network lookup.
    page.locator('[data-photo-tool=locate]').click();expect(page.locator('[data-photo-tool=locate]')).to_be_disabled()
    page.evaluate("onNativePhotoPlace({token:calls.filter(c=>c[0]==='place').at(-1)[3],error:'系统服务暂不可用'})")
    expect(page.locator('#photoPlaceResult')).to_have_text('系统服务暂不可用');expect(page.locator('[data-photo-tool=locate]')).to_be_enabled()
    page.locator('[data-photo-tool=locate]').click();page.evaluate("onNativePhotoPlace({token:calls.filter(c=>c[0]==='place').at(-1)[3],address:'合成测试地点'})")
    expect(page.locator('#photoPlaceResult')).to_have_text('合成测试地点')
    page.locator('[data-photo-tool=map]').click();assert page.evaluate("calls.some(c=>c[0]==='map'&&c[1]==='photo1')")
    old_token=page.evaluate("calls.filter(c=>c[0]==='place').at(-1)[3]")
    page.locator('[data-photo-tool=back]').click();page.locator('[data-photo-tool=info]').click()
    page.evaluate("token=>onNativePhotoPlace({token,address:'不应出现的旧结果'})",old_token)
    expect(page.locator('#photoPlaceResult')).to_have_text('尚未查询')
    # All theme/palette combinations keep the app's own dialogs and readable narrow-screen details.
    for design in ['classic','museum','viewer']:
        for palette in ['light','dark','black']:
            page.evaluate("([d,p])=>{Appearance.setDesign(d);Appearance.setMode(p)}",[design,palette])
            for width in [320,390,500]:
                page.set_viewport_size({'width':width,'height':844})
                assert page.locator('#photoToolsDialog').evaluate('d=>d.scrollWidth<=d.clientWidth')
            page.set_viewport_size({'width':390,'height':844})
            page.screenshot(path=str(out/f'{design}-{palette}-details.png'))
    page.evaluate('onNativeBack()');expect(page.locator('[data-photo-tool=edit]')).to_be_visible()
    page.evaluate('onNativeBack()');expect(page.locator('#photoToolsDialog')).to_be_hidden();expect(page.locator('#dialog')).to_be_visible()
    page.locator('#closePreview').click()
    page.evaluate("screen='settings';settingsTab='performance';render()")
    page.locator('[data-action=soundPreview][data-value=start]').click();page.locator('[data-action=soundPreview][data-value=complete]').click()
    assert page.evaluate("calls.filter(c=>c[0]==='sound').map(c=>c[1])")==[False,True]
    page.locator('#soundVolume').fill('35');page.locator('#soundVolume').dispatch_event('change');assert page.evaluate('TaskUI.preferences.volume')==35
    assert page.evaluate("calls.filter(c=>c[0]==='prefs').at(-1)[3]")==35
    metadata.pop('gps');metadata['locationState']='missing'
    page.evaluate("PhotoTools.open(model.current())");page.locator('[data-photo-tool=info]').click();expect(page.locator('.photo-detail-body')).to_contain_text('没有记录可读取的拍摄坐标')
    assert not errors,errors
    browser.close()
print('PASS: hold/swipe/pinch isolation, editor/share routing, EXIF formatting/escaping, GPS permission/absence/zero coordinates, explicit lookup/map, stale replies, 27 detail layouts, native sound audition and volume.')
