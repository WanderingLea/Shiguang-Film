"""Browser-side native-bridge contract simulation, not real Android consent testing."""
from pathlib import Path
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
out=root/'app/build/qa-0.9.1';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[];requests={}
    page.on('pageerror',lambda error:errors.append(str(error)))
    def route(request):
        path=urlparse(request.request.url).path
        if path.startswith('/trash-thumb/'):
            requests[path]=requests.get(path,0)+1
            if path.endswith('/0') and requests[path]==1:
                request.fulfill(status=503,body='retry');return
            request.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><rect width="180" height="180" fill="#829b84"/></svg>');return
        file=root/'app/src/main/assets'/path.lstrip('/')
        if file.exists():request.fulfill(path=str(file))
        else:request.fulfill(status=404,body='missing')
    page.route('https://app.local/**',route)
    page.add_init_script('''
      window.bridgeCalls=[];window.nativeRows=Array.from({length:125},(_,i)=>({id:String(i),fingerprint:'fp'+i,name:'IMG_'+i+'.jpg',size:1000,added:1780000000000,path:'DCIM/Camera/',volume:'external_primary',albumKey:'external_primary|DCIM/Camera/',mime:'image/jpeg',trashed:true}));
      let pending=null,sequence=0;
      window.Android={readState:()=> '{}',saveState:()=>true,statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=>JSON.stringify({level:2,cacheMb:64,preload:2,previewEdge:2560}),
        refresh(){queueMicrotask(()=>onNativeLibrary({photos:[],albums:[],results:[],access:'full'}));},
        refreshTrash(){bridgeCalls.push('refresh');queueMicrotask(()=>onNativeTrash({photos:nativeRows,access:'full'}));},
        purge(json){pending={token:'test-'+(++sequence),items:JSON.parse(json)};bridgeCalls.push(['purge',pending.items.length]);onNativeConfirm({token:pending.token,title:'彻底删除 '+pending.items.length+' 项？',message:'这些照片已在回收站，彻底删除后无法恢复。\\n所选照片一起交给系统确认。',yes:'继续彻底删除'});},
        resolveConfirmation(token,ok){bridgeCalls.push(['resolve',token,ok]);if(!pending||token!==pending.token)return;const current=pending;pending=null;if(!ok)return;onNativeBusy('正在提交全部选择');const remove=current.items;const ids=new Set(remove.map(x=>x.id));nativeRows=nativeRows.filter(x=>!ids.has(x.id));queueMicrotask(()=>{onNativeTrashDone({message:'模拟系统返回：完成 '+remove.length+' 项'});onNativeTrash({photos:nativeRows,access:'full'});});}
      };
    ''')
    page.goto('https://app.local/index.html')
    page.evaluate("screen='home';render();openTrash();")
    # First row must load without any tap; transient failure retries exactly once.
    page.wait_for_function("()=>[...document.querySelectorAll('.trash-thumb')].slice(0,12).every(img=>img.complete&&img.naturalWidth>0)")
    assert requests['/trash-thumb/0']==2
    first=page.locator('.trash-thumb').first
    page.evaluate("window.firstThumb=document.querySelector('.trash-thumb')")
    page.locator('[data-action=trashSelect]').click()
    expect(page.locator('[data-action=purge]')).to_contain_text('125')
    assert page.evaluate("firstThumb===document.querySelector('.trash-thumb')")
    page.locator('[data-action=purge]').click()
    expect(page.locator('#dialog')).to_be_visible()
    assert page.locator('#dialog').evaluate('(e)=>getComputedStyle(e).backgroundImage')!='none'
    page.locator('#dialog').evaluate('(e)=>Promise.all(e.getAnimations().map(a=>a.finished))')
    page.screenshot(path=str(out/'native-confirmation-themed.png'))
    page.locator('#cancelDialog').click()
    page.wait_for_function("()=>bridgeCalls.some(x=>Array.isArray(x)&&x[0]==='resolve'&&x[2]===false)")
    assert page.evaluate('nativeRows.length')==125
    page.locator('[data-action=purge]').click()
    page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy && trashLoaded && trashPhotos.length===0')
    expect(page.locator('[data-action=purge]')).to_be_disabled()
    # A later independent selection also submits every item; it is not a leftover batch.
    page.evaluate("""()=>{nativeRows=Array.from({length:175},(_,i)=>({id:'new'+i,fingerprint:'newfp'+i,name:'NEW_'+i+'.jpg',size:1000,added:1780000000000,path:'DCIM/Camera/',volume:'external_primary',albumKey:'external_primary|DCIM/Camera/',mime:'image/jpeg',trashed:true}));onNativeTrash({photos:nativeRows,access:'full'});}""")
    page.wait_for_function("()=>[...document.querySelectorAll('.trash-thumb')].slice(0,12).every(img=>img.complete&&img.naturalWidth>0)")
    page.locator('[data-action=trashSelect]').click()
    expect(page.locator('[data-action=purge]')).to_contain_text('175')
    page.locator('[data-action=purge]').click()
    page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy && trashLoaded && trashPhotos.length===0')
    # An unrelated normal library result cannot start another recycle-bin refresh.
    before=page.evaluate("bridgeCalls.filter(x=>x==='refresh').length")
    page.evaluate("onNativeLibrary({photos:[],albums:[],results:[],access:'full'})")
    assert page.evaluate("bridgeCalls.filter(x=>x==='refresh').length")==before
    assert not errors,errors
    print('PASS: first-paint thumbnails, transient retry, all 125 selected, stable image nodes, themed native confirmations, cancel, consecutive purge callbacks and no refresh cascade.')
    browser.close()
