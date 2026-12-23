"""Actual WebView frontend with demo media and controlled native callbacks, never real photos."""
from pathlib import Path
from urllib.parse import urlparse
import os,json
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1];out=root/'app/build/qa-0.12.0';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#97ada0"/><circle cx="300" cy="120" r="65" fill="#e6d8b4"/></svg>')
    context.route('https://app.local/**',serve)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://app.local/index.html');page.evaluate("screen='settings';settingsTab='appearance';render()")
    expect(page.locator('.design-choice')).to_have_count(3)
    page.locator('[data-action=design][data-value=museum]').click()
    page.wait_for_function("()=>Appearance.design==='museum'")
    assert page.evaluate("Appearance.design==='museum'")
    page.reload();assert page.evaluate("Appearance.design==='museum'")
    geometry=[]
    for width in [320,390,500]:
        page.set_viewport_size({'width':width,'height':844})
        for design in ['classic','museum']:
            for theme in ['light','dark','black']:
                page.evaluate('([design,theme])=>{Appearance.setDesign(design);Appearance.setMode(theme)}',[design,theme])
                tops=[]
                for tab in ['exclude','pins','performance','appearance','recycle']:
                    page.evaluate("tab=>{screen='settings';settingsTab=tab;render();window.scrollTo(0,0)}",tab)
                    tops.append(page.locator('.setting-segment').bounding_box()['y'])
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,design,theme,tab)
                    expect(page.locator('.top .clean-title')).to_have_text('应用设置')
                    if width==390 and design=='museum' and tab in ['exclude','appearance','performance']:
                        page.screenshot(path=str(out/f'museum-{tab}-{theme}.png'),full_page=True)
                assert max(tops)-min(tops)<1,(width,design,theme,tops)
                geometry.append([width,design,theme,tops])
                for screen in ['home','cover']:
                    page.evaluate("screenValue=>{screen=screenValue;render();window.scrollTo(0,0)}",screen)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,design,theme,screen)
                    if width==390 and design=='museum':page.screenshot(path=str(out/f'museum-{screen}-{theme}.png'),full_page=True)
    (out/'geometry.json').write_text(json.dumps(geometry,indent=2),encoding='utf-8')
    page.set_viewport_size({'width':390,'height':844});page.evaluate("Appearance.setDesign('museum');Appearance.setMode('light');screen='home';mode='month';render()")
    page.locator('[data-action=group]').first.click();page.screenshot(path=str(out/'museum-clean-light.png'))
    page.evaluate("Appearance.setMode('black')");page.screenshot(path=str(out/'museum-clean-black.png'))
    page.evaluate("screen='review';render()");page.screenshot(path=str(out/'museum-review-black.png'))
    def swipe(selector,x1=290,x2=100,dy=0):
        target=page.locator(selector).first
        target.dispatch_event('pointerdown',{'pointerId':11,'clientX':x1,'clientY':400,'isPrimary':True,'pointerType':'touch'})
        target.dispatch_event('pointerup',{'pointerId':11,'clientX':x2,'clientY':400+dy,'isPrimary':True,'pointerType':'touch'})
    page.evaluate("screen='settings';settingsTab='exclude';render()")
    swipe('.setting-intro');assert page.evaluate("settingsTab==='pins'")
    swipe('.setting-intro');assert page.evaluate("settingsTab==='performance'")
    swipe('#performanceBudget');assert page.evaluate("settingsTab==='performance'")
    swipe('.setting-intro',dy=200);assert page.evaluate("settingsTab==='performance'")
    swipe('.setting-intro',x1=80,x2=280);assert page.evaluate("settingsTab==='pins'")
    page.evaluate("screen='home';mode=timeMode='month';render()")
    swipe('.time-tabs');assert page.evaluate("mode==='week'")
    swipe('.cleanup-modes');assert page.evaluate("mode==='album'")
    swipe('.cleanup-modes');assert page.evaluate("mode==='random'")
    swipe('.cleanup-modes',x1=80,x2=280);assert page.evaluate("mode==='album'")
    swipe('.cleanup-modes',x1=80,x2=280);assert page.evaluate("mode==='week'")
    assert page.evaluate("pageAnimation===null")
    page.locator('.cleanup-mode.active').focus();page.keyboard.press('ArrowRight');assert page.evaluate("mode==='album'")
    page.keyboard.press('ArrowRight');assert page.evaluate("mode==='random'")
    page.keyboard.press('ArrowRight');assert page.evaluate("mode==='random'")
    for design in ['classic','viewer']:
        page.evaluate("d=>{Appearance.setDesign(d);screen='home';mode=timeMode='month';render()}",design)
        swipe('.cleanup-modes');assert page.evaluate("mode==='random'")
        swipe('.cleanup-modes');assert page.evaluate("mode==='album'")
    page.evaluate("Appearance.setDesign('museum')")
    # Trash tabs are not styled as secondary buttons, and a blank-area gesture changes sources.
    page.evaluate("openTrash();Appearance.setMode('light')")
    expect(page.locator('.trash-tab')).to_have_count(2)
    assert page.locator('.trash-sources .secondary').count()==0
    page.evaluate("switchTrash('app')");swipe('.review-hero');assert page.evaluate("trashSource==='system'")
    page.screenshot(path=str(out/'museum-trash-light.png'))
    # Actual asynchronous demo: navigate and stage a new item while the first plan is running.
    page.evaluate('''()=>{TaskUI.setPreferences({background:true,sound:false});const base=model.photos.find(p=>!model.state.excluded.includes(p.albumKey));model.state.excluded=[];model.state.reviewed={};model.state.draft={};model.photos=Array.from({length:500},(_,i)=>({...base,id:'task'+i,fingerprint:'t'+i,name:i+'.jpg'}));model.prune();model.start('album',base.albumKey);for(let i=0;i<300;i++)model.decide('delete');screen='review';render()}''')
    page.wait_for_timeout(500)
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    page.wait_for_function('()=>taskRun&&TaskUI.active')
    page.evaluate("window.runningId=taskRun.id;window.hud=document.getElementById('taskHud');repeatCleanup();model.decide('keep');window.newDecision=model.state.draft['task300'].token;save();render()")
    assert page.evaluate("screen==='clean'&&model.inFlight.size===300&&model.eligible().length===200")
    page.wait_for_function('()=>!taskRun',timeout=15000)
    assert page.evaluate("screen==='clean'&&model.state.draft['task300'].token===newDecision&&model.photos.length===200&&hud===document.getElementById('taskHud')")
    expect(page.locator('.task-title')).to_have_text('整理已完成')
    assert page.evaluate("TaskUI.active===null&&readDemoTrash().length===300")
    page.screenshot(path=str(out/'background-complete.png'))
    # Controlled native bridge: real app callbacks, not a simulated claim of Android file IO.
    native=context.new_page();native.on('pageerror',lambda e:errors.append(str(e)))
    native.add_init_script('''window.calls=[];window.Android={readState:()=> '{}',saveState:s=>{calls.push(['commit',JSON.parse(s)]);return true;},queueState:s=>calls.push(['queue',JSON.parse(s)]),readPerformance:()=> '{}',statusInset:()=>24,statusBarIcons:()=>{},surface:()=>{},refresh:()=>calls.push(['refresh']),readTaskPreferences:()=> '{"background":true,"sound":false}',setTaskPreferences:()=>true,readTrashPreference:()=>'{"mode":"app"}',execute:s=>calls.push(['execute',JSON.parse(s)])};''')
    native.goto('https://app.local/index.html')
    native.evaluate('''()=>{const a={key:'external_primary|Pictures/A/',name:'A',path:'Pictures/A/',volume:'external_primary'};window.al=a;const photos=Array.from({length:800},(_,i)=>({id:'external_primary:image:'+i,fingerprint:'fp'+i,name:i+'.jpg',albumKey:a.key,albumName:a.name,path:a.path,volume:a.volume,mime:'image/jpeg',date:Date.now(),size:100}));onNativeLibrary({access:'full',photos,albums:[a]});start('album',a.key);for(let i=0;i<200;i++)model.decide('delete');window.submitted=model.executionPlan();screen='review';render();confirm();}''')
    assert native.evaluate("calls.at(-1)[0]==='execute'&&calls.at(-2)[0]==='commit'")
    native.evaluate('''()=>{onNativeTask({id:'native-1',start:true,background:true,items:submitted,segments:[{kind:'delete',label:'加入应用回收站',total:200,done:0}],message:'核对中'});onNativeBusy('正在保存应用回收站记录');repeatCleanup();model.decide('move',{key:al.volume+'|Pictures/B/',path:'Pictures/B/',name:'B',volume:al.volume});window.newId=model.queue()[0].id;window.newToken=model.state.draft[newId].token;save();render();onNativeTask({id:'native-1',background:true,segments:[{kind:'delete',label:'加入应用回收站',total:200,done:70}],message:'正在核对结果'});}''')
    assert native.evaluate("!busy&&screen==='clean'&&model.inFlight.size===200")
    expect(native.locator('[role=progressbar]')).to_have_attribute('aria-valuenow','70')
    native.screenshot(path=str(out/'native-background-running.png'))
    native.evaluate('''()=>{window.refreshCount=calls.filter(c=>c[0]==='refresh').length;onNativeDone({taskId:'native-1',background:true,success:199,remaining:1,results:submitted.map((d,i)=>({id:d.id,token:d.token,ok:i!==3,message:i===3?'系统取消':'完成'})),removed:submitted.filter((d,i)=>i!==3).map(d=>d.id),updated:[],message:'已完成 199 项，1 项未完成'});}''')
    assert native.evaluate("screen==='clean'&&model.state.draft[newId].token===newToken&&model.state.draft[submitted[3].id].failure.message==='系统取消'&&model.photos.length===601")
    assert native.evaluate("calls.filter(c=>c[0]==='refresh').length===refreshCount&&!busy&&model.inFlight.size===0")
    expect(native.locator('.task-title')).to_have_text('整理已结束 · 有未完成项')
    native.screenshot(path=str(out/'native-background-partial.png'))
    # Saved async snapshot still includes new decisions; completion does not change current route.
    native.wait_for_timeout(150)
    assert native.evaluate("calls.filter(c=>c[0]==='queue').at(-1)[1].draft[newId].token===newToken")
    # Navigation easing is deliberately slower, and reduced motion disables page travel.
    native.emulate_media(reduced_motion='no-preference')
    assert native.evaluate("(()=>{screen='settings';render();return pageAnimation.effect.getTiming().duration})()") == 420
    native.evaluate("TaskUI.update({id:'mixed',start:true,background:true,segments:[{kind:'move',label:'移动照片',total:4,done:1},{kind:'delete',label:'加入应用回收站',total:6,done:2}],message:'正在整理照片'})")
    expect(native.locator('[role=progressbar]')).to_have_count(2)
    native.evaluate("window.progressNode=document.querySelector('.task-move');TaskUI.update({id:'mixed',segments:[{kind:'move',label:'移动照片',total:4,done:2},{kind:'delete',label:'加入应用回收站',total:6,done:3}]})")
    assert native.evaluate("progressNode===document.querySelector('.task-move')")
    assert native.evaluate("[...document.querySelectorAll('.task-segment')].map(e=>e.dataset.kind).join(',')==='move,delete'")
    bars=native.locator('.task-segment').all()
    left,right=[bar.bounding_box() for bar in bars]
    assert left['height']==3 and right['height']==3
    assert abs(left['x']+left['width']-right['x'])<.1
    assert abs(left['width']/(left['width']+right['width'])-.4)<.01
    native.wait_for_timeout(3150)
    assert native.evaluate("!document.getElementById('taskHud').classList.contains('expanded')")
    assert abs(native.locator('.task-strip').bounding_box()['y']-24)<1
    native.screenshot(path=str(out/'segmented-progress-collapsed.png'))
    native.evaluate("TaskUI.finish({taskId:'mixed',remaining:5,message:'已停止，未完成项已保留'})")
    native.wait_for_timeout(550)
    assert native.evaluate("document.getElementById('taskHud').classList.contains('expanded')")
    expect(native.locator('.task-move')).to_have_attribute('aria-valuenow','2')
    native.screenshot(path=str(out/'segmented-progress-expanded.png'))
    # Notification is one rectangular, clickable surface with the 3px strip attached.
    card=native.locator('.task-card');strip=native.locator('.task-strip')
    card_box=card.bounding_box();strip_box=strip.bounding_box()
    assert abs(card_box['y']+card_box['height']-strip_box['y'])<.1
    assert card.evaluate("e=>getComputedStyle(e).borderRadius")=='0px'
    assert native.locator('.task-review').count()==0
    assert native.locator('.task-message').is_visible()  # Partial results keep the explanation.
    native.evaluate("TaskUI.update({id:'success',start:true,segments:[{kind:'delete',label:'加入应用回收站',total:42,done:0}]});TaskUI.finish({taskId:'success',remaining:0,message:'整理完成。已核对完成42项，未完成0项。'})")
    native.wait_for_timeout(550)
    assert native.locator('.task-message').is_hidden()
    native.screenshot(path=str(out/'task-success-compact.png'))
    native.evaluate("window.reviewOpens=0;addEventListener('taskreview',()=>reviewOpens++)")
    native.locator('.task-title').click();assert native.evaluate('reviewOpens')==1
    # Running tasks collapse to their strip; completed notifications can be dismissed.
    for dx,dy in [(0,-100),(-120,0),(120,0)]:
        native.evaluate("TaskUI.update({id:'swipe'+Math.random(),start:true,segments:[{kind:'move',label:'移动照片',total:10,done:1}]})")
        native.wait_for_timeout(550);b=card.bounding_box();x=b['x']+b['width']/2;y=b['y']+b['height']/2
        native.mouse.move(x,y);native.mouse.down();native.mouse.move(x+dx,y+dy,steps=8);native.mouse.up()
        native.wait_for_timeout(550)
        assert native.evaluate("!document.querySelector('#taskHud').classList.contains('expanded')&&TaskUI.active!==null&&reviewOpens===1")
        assert abs(strip.bounding_box()['y']-24)<1
    assert not errors,errors
    print('PASS: independent themes x palettes x widths, stable settings geometry, blank-area gestures, controls excluded, asynchronous tasks, concurrent drafts, partial results, durable submit, no full rescan, persistent progress HUD, 420ms navigation. Android IO/phone not tested.')
    browser.close()
