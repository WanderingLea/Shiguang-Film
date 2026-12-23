"""Accepted actions, swipe/click parity, mute, rapid navigation and actual offline WAV playback."""
from pathlib import Path
from urllib.parse import urlparse
import os,json,wave,struct,math,zipfile
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-feedback';out.mkdir(parents=True,exist_ok=True)
sounds=list((root/'app/src/main/assets/sounds').glob('*.wav'))
assert len(sounds)==90
for f in sounds:
    with wave.open(str(f)) as w:
        assert w.getnchannels()==1 and w.getsampwidth()==2 and w.getframerate()==24000
        values=struct.unpack('<'+'h'*w.getnframes(),w.readframes(w.getnframes()))
        assert .09<len(values)/24000<.6 and max(map(abs,values))<20000
        assert values[0]==values[-1]==0 and math.sqrt(sum(x*x for x in values)/len(values))>500
apk=root/'dist/Shiguang-Film-0.27.0-beta.1.apk'
if apk.exists():
    with zipfile.ZipFile(apk) as z:
        for f in sounds:
            item=z.getinfo('assets/sounds/'+f.name)
            assert item.compress_type==zipfile.ZIP_STORED,'SoundPool openFd needs uncompressed assets'
            assert z.read(item)==f.read_bytes()

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="#90a99a"/></svg>')
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='no-preference')
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""window.calls=[];window.Android={readState:()=> '{}',refresh:()=>{},queueState:()=>{},saveState:()=>true,statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=>'{"level":2,"preload":2,"previewEdge":2560}',closeApp:()=>{},readInteractionPreferences:()=>localStorage.getItem('qa-feedback')||'{}',setInteractionPreferences:(sound,volume,motion)=>{localStorage.setItem('qa-feedback',JSON.stringify({sound,volume,motion}));return true},playInteractionSound:(theme,cue)=>calls.push({theme,cue,at:performance.now()}),stopInteractionSounds:()=>{},previewInteractionSound:(theme,selected)=>calls.push({theme,cue:'preview',selected})};""")
    page.goto('https://app.local/index.html')
    def reset(design):
        page.evaluate("""d=>{finishFilmTransport();pageAnimation?.cancel();Appearance.setDesign(d);model=new Gallery.Model();const a={key:'external_primary|Pictures/QA/',path:'Pictures/QA/',name:'QA',volume:'external_primary'},b={...a,key:'external_primary|Pictures/Target/',path:'Pictures/Target/',name:'目标'};model.setLibrary(Array.from({length:12},(_,i)=>({id:'qa'+i,name:i+'.jpg',mime:'image/jpeg',size:2000,date:1780000000000,taken:1780000000000,added:1780000000000,albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,fingerprint:'fp'+i})),[a,b]);model.state.pins=[b.key];loaded=true;access='full';start('album',a.key);pageAnimation?.cancel();calls=[];}""",design)
    def settle():page.wait_for_function('()=>!advancing&&!navigationDraining')
    results=[]
    for design in ['classic','museum','viewer']:
        reset(design)
        page.locator('[data-action=keep]').click();settle()
        assert page.evaluate("calls.filter(x=>x.cue==='keep').length===1&&model.state.cursor===1")
        assert page.evaluate('calls.every(x=>x.theme===Appearance.design)')
        page.locator('[data-action=delete]').click();settle()
        page.locator('[data-action=move]').first.click();settle()
        assert page.evaluate("calls.map(x=>x.cue).join(',')==='keep,delete,move'")
        assert page.evaluate("model.executionPlan().length===2"),'staging must remain unchanged'
        page.locator('[data-action=undo]').click();settle()
        page.evaluate('navigateFrame(-1)');settle()
        page.evaluate('calls=[]')
        for _ in range(6):page.evaluate('navigateFrame(1)')
        settle();assert page.evaluate("calls.length<=6&&calls.every(x=>['transport','press'].includes(x.cue))")
        # Cancelled pointer gestures never make a sound.
        page.evaluate('calls=[]')
        page.locator('[data-action=keep]').dispatch_event('pointerdown',{'pointerId':1,'clientX':40,'clientY':700,'isPrimary':True})
        page.locator('[data-action=keep]').dispatch_event('pointercancel',{'pointerId':1})
        assert page.evaluate('calls.length===0')
        page.evaluate("screen='settings';settingsTab='appearance';render();pageAnimation?.cancel()")
        for palette in ['light','dark','black']:
            page.evaluate('mode=>Appearance.setMode(mode)',palette)
            page.locator('.feedback-settings').scroll_into_view_if_needed()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if palette=='light':page.screenshot(path=str(out/(design+'-settings.png')))
        page.evaluate("screen='settings';settingsTab='exclude';render();pageAnimation?.cancel();calls=[]")
        intro=page.locator('.setting-intro')
        intro.dispatch_event('pointerdown',{'pointerId':8,'clientX':290,'clientY':330,'isPrimary':True,'pointerType':'touch'})
        intro.dispatch_event('pointerup',{'pointerId':8,'clientX':90,'clientY':330,'isPrimary':True,'pointerType':'touch'})
        page.wait_for_function("()=>settingsTab==='pins'")
        assert page.evaluate("pageAnimation===null&&calls.filter(x=>x.cue==='tab').length===1")
        results.append({'theme':design,'acceptedActions':True,'swipeSound':True,'noPageAnimationOnTab':True})
    # Specialized sounds come from ordinary controls, not just audition calls.
    reset('classic')
    page.evaluate("screen='settings';settingsTab='pins';render();pageAnimation?.cancel();calls=[]")
    page.wait_for_timeout(150)
    pin=page.locator('[data-action=pin][data-key="external_primary|Pictures/QA/"]')
    pin.click();page.wait_for_timeout(80);page.locator('[data-action=pin][data-key="external_primary|Pictures/QA/"]').click()
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='pin,unpin'")
    page.wait_for_timeout(80);page.evaluate('calls=[]')
    search=page.locator('[data-album-search=settings]');search.fill('Q');search.fill('QA')
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='search'"),'typing stays silent'
    page.wait_for_timeout(80);page.locator('[data-album-search-clear=settings]').click()
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='search,clear'")
    page.wait_for_timeout(150);page.evaluate('calls=[]')
    page.locator('[data-action=newAlbum]').first.click();page.wait_for_timeout(100)
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='create'")
    page.locator('#confirmDialog').click();page.wait_for_timeout(80)
    assert page.evaluate("calls.length===1&&document.querySelector('#dialog').open"),'invalid input is not confirmed'
    page.locator('#albumInput').fill('温暖测试');page.locator('#confirmDialog').click();page.wait_for_timeout(100)
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='create,confirm'")
    reset('viewer');page.wait_for_timeout(150);page.evaluate('calls=[]')
    page.locator('[data-action=preview]').click();page.wait_for_timeout(120)
    assert page.evaluate("calls.map(x=>x.cue).join(',')==='zoomIn'")
    page.locator('.preview-viewer').dblclick();page.wait_for_timeout(100)
    assert page.evaluate("calls.filter(x=>x.cue==='zoomIn').length===2")
    page.locator('#resetZoom').click();page.wait_for_timeout(160)
    assert page.evaluate("calls.at(-1).cue==='zoomOut'")
    page.locator('#closePreview').click();page.wait_for_timeout(100)
    assert page.evaluate("calls.at(-1).cue==='close'")
    page.evaluate("screen='settings';settingsTab='appearance';render();pageAnimation?.cancel();calls=[]")
    page.locator('#feedbackVolume').fill('50');page.locator('#feedbackVolume').dispatch_event('change');page.wait_for_timeout(100)
    assert page.evaluate("calls.length===1&&calls[0].cue==='slider'")
    # Settings survive reload and do not suppress functional taps.
    page.evaluate("Feedback.setPreferences({sound:false,motion:'off',volume:35})")
    page.reload();assert page.evaluate("!Feedback.preferences.sound&&Feedback.off&&Feedback.preferences.volume===35")
    reset('viewer');page.locator('[data-action=keep]').click();settle()
    assert page.evaluate('model.state.cursor===1&&calls.length===0&&filmAnimations.length===0')
    page.evaluate("Feedback.setPreferences({sound:true,motion:'full',volume:0});calls=[]")
    page.locator('[data-action=next]').click();settle();assert page.evaluate('calls.length===0')
    page.emulate_media(reduced_motion='reduce');assert page.evaluate('Feedback.reduced')
    page.evaluate("Feedback.setPreferences({volume:45})");page.locator('[data-action=keep]').click();settle()
    assert page.evaluate('filmAnimations.length===0')
    page.evaluate("screen='settings';settingsTab='appearance';render();Feedback.setPreferences({sound:false});calls=[]")
    page.locator('.foley-choice summary').click();page.locator('[data-foley-cue=create]').click();page.locator('[data-action=foleyPreview]').click();assert page.evaluate("calls.length===1&&calls[0].cue==='preview'&&calls[0].selected==='create'")
    assert not errors,errors
    context.close()
    # Browser fallback decodes and plays the same WAV, including embedded single-file demo.
    context=browser.new_context(viewport={'width':390,'height':844})
    context.route('https://app.local/**',serve);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("window.audioStarts=[];const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){audioStarts.push(this.buffer?.duration);return start.apply(this,a)}")
    page.goto('https://app.local/index.html');page.evaluate("screen='settings';settingsTab='appearance';render()")
    for theme in ['classic','museum','viewer']:
        page.evaluate('d=>Appearance.setDesign(d)',theme)
        count=page.evaluate('audioStarts.length');page.locator('[data-action=foleyPreview]').click();print('audio preview',theme,count,flush=True)
        try:page.wait_for_function('n=>audioStarts.length>n',arg=count,timeout=5000)
        except Exception:
            print(page.evaluate('({calls:audioStarts,prefs:Feedback.preferences,hidden:document.hidden,toast:document.getElementById("toast").textContent})'),flush=True);raise
    assert page.evaluate('audioStarts.every(d=>d>0&&d<.6)')
    from importlib.machinery import SourceFileLoader
    tool=SourceFileLoader('theme_tool',str(root/'scripts/theme_tool.py')).load_module()
    offline=out/'offline.html';offline.write_text(tool.core_demo(),encoding='utf-8')
    page.goto(offline.as_uri());page.evaluate("screen='settings';settingsTab='appearance';render()")
    page.locator('[data-action=foleyPreview]').click();page.wait_for_function('()=>audioStarts.length>0')
    assert not errors,errors
    (out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    browser.close()
print('PASS: 90 WAVs, packaged native samples, three-theme action feedback, mute/persistence, gestures, reduced motion and actual web/offline playback.')
