"""Synthetic native-bridge contract: large cleanup, cancellation, repeat and partial results.
No Android MediaStore calls or real photos are used here.
"""
from pathlib import Path
from urllib.parse import urlparse
import os
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
out=root/'app/build/qa-0.9.1';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        file=root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#829b84"/></svg>')
    page.route('https://app.local/**',serve)
    page.add_init_script('''
      window.calls=[];window.stored='{}';window.rows=[];window.systemOutcome='ok';window.lastResults=[];
      window.album={key:'external_primary|DCIM/Camera/',name:'相机',path:'DCIM/Camera/',volume:'external_primary'};
      let pending=null,sequence=0;
      window.Android={readState:()=>stored,saveState(s){stored=s;return true;},statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=> '{}',
        refresh(){queueMicrotask(()=>onNativeLibrary({access:'full',photos:rows,albums:[album],results:lastResults}));},
        execute(json){const items=JSON.parse(json);calls.push(['execute',items.length]);pending={token:'test'+(++sequence),items};onNativeConfirm({token:pending.token,title:'确认执行这份清单？',message:'待删除（移入系统回收站）：'+items.length+' 项。待删除项一起交给系统确认，不按数量拆分。',yes:'确认执行'});},
        resolveConfirmation(token,ok){if(!pending||pending.token!==token)return;const run=pending;pending=null;if(!ok){calls.push(['appCancel',run.items.length]);return;}
          calls.push(['systemRequest',run.items.length]);onNativeBusy('请确认移入回收站 · 共 '+run.items.length+' 项');
          window.busyNode=document.querySelector('#busy');onNativeBusy('正在核对结果');if(busyNode!==document.querySelector('#busy'))throw Error('Progress overlay was replaced');
          lastResults=run.items.map((d,i)=>({id:d.id,token:d.token,ok:systemOutcome==='ok'||systemOutcome==='partial'&&i>0,message:systemOutcome==='cancel'?'系统授权已取消':'模拟核对结果'}));
          const removed=new Set(lastResults.filter(r=>r.ok).map(r=>r.id));rows=rows.filter(p=>!removed.has(p.id));
          setTimeout(()=>onNativeDone({results:lastResults,message:'模拟结果：完成 '+removed.size+' 项'}),100);
        }
      };
    ''')
    page.goto('https://app.local/index.html')
    def stage(count,offset=0):
        page.evaluate('''({count,offset})=>{
          lastResults=[];rows=Array.from({length:count+1},(_,i)=>({id:'photo'+(offset+i),fingerprint:'fp'+(offset+i),name:'IMG_'+i+'.jpg',path:album.path,volume:album.volume,albumKey:album.key,albumName:album.name,size:1234,mime:'image/jpeg',date:1780000000000,taken:1780000000000}));
          model=new Gallery.Model();model.setLibrary(rows,[album]);model.start('album',album.key);
          for(let i=0;i<count;i++)model.decide('delete');save();loaded=true;screen='review';render();
        }''',{'count':count,'offset':offset})
    stage(150)
    expect(page.locator('[data-action=confirm]')).to_contain_text('150')
    assert page.locator('.contact-cell').count()==60  # Render window never limits the execution plan.
    page.locator('[data-action=confirm]').click()
    expect(page.locator('#dialog')).to_contain_text('150')
    page.screenshot(path=str(out/'single-cleanup-confirmation.png'))
    page.locator('#cancelDialog').click()
    assert page.evaluate("calls.filter(c=>c[0]==='systemRequest').length===0&&rows.length===151&&model.executionPlan().length===150")
    # System cancellation retains the entire plan, which can then be submitted again.
    page.evaluate("systemOutcome='cancel'")
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy&&loaded')
    assert page.evaluate('model.executionPlan().length===150&&rows.length===151')
    page.evaluate("systemOutcome='ok'")
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy&&loaded&&model.executionPlan().length===0')
    assert page.evaluate("rows.length===1&&calls.filter(c=>c[0]==='systemRequest').every(c=>c[1]===150)")
    # A second >100 selection is independent and also reaches the bridge in one request.
    stage(175,1000)
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy&&loaded&&model.executionPlan().length===0')
    assert page.evaluate("rows.length===1&&calls.filter(c=>c[0]==='systemRequest').map(c=>c[1]).join(',')==='150,150,175'")
    # Partial provider results keep the failed item without treating it as completed.
    stage(101,2000);page.evaluate("systemOutcome='partial'")
    page.locator('[data-action=confirm]').click();page.locator('#confirmDialog').click()
    page.wait_for_function('()=>!busy&&loaded&&model.executionPlan().length===1')
    assert page.evaluate('rows.length===2&&model.executionPlan()[0].id===lastResults[0].id')
    assert page.locator('#busy').count()==0
    assert not errors,errors
    print('PASS: full 150/175/101-item bridge submissions, app/system cancellation, repeat cleanup, unselected-file preservation, partial failure and stable progress UI.')
    browser.close()
