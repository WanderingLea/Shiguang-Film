"""Native bridge contract simulation; does not replace Android document-provider testing."""
from pathlib import Path
from urllib.parse import urlparse
import os,json
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def serve(route):
        path=urlparse(route.request.url).path
        file=root/'app/src/main/assets'/path.lstrip('/')
        if file.is_file():route.fulfill(path=str(file))
        else:route.fulfill(content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="#829b84"/></svg>')
    page.route('https://app.local/**',serve)
    page.add_init_script('''
      window.calls=[];window.stored='{}';window.failRename=false;window.renameRecord=null;
      window.rows=[{id:'1',name:'one.jpg',fingerprint:'old-1',path:'Pictures/旧相册/',albumKey:'external_primary|Pictures/旧相册/',albumName:'旧相册',volume:'external_primary',size:100,mime:'image/jpeg',taken:1000,date:1000}];
      let pending=null;
      window.Android={readState:()=>stored,saveState(s){stored=s;calls.push('save');return true;},statusInset:()=>0,statusBarIcons:()=>{},surface:()=>{},readPerformance:()=> '{}',
       refresh(){queueMicrotask(()=>onNativeLibrary({access:'full',photos:rows,albums:rows.map(p=>({key:p.albumKey,name:p.albumName,path:p.path,volume:p.volume})),albumRename:renameRecord}));},
       renameAlbum(key,name){calls.push(['rename',key,name]);pending={key,name};onNativeConfirm({token:'confirm',title:'重命名真实相册？',message:'请选择相册的上一级目录',yes:'授权并改名'});},
       resolveConfirmation(token,approved){calls.push(['confirm',approved]);if(!approved){pending=null;return;}onNativeBusy('模拟系统文件夹授权');if(failRename){onNativeRename({message:'选取的文件夹不正确',record:null});return;}
        const from={key:rows[0].albumKey,path:rows[0].path,name:rows[0].albumName,volume:rows[0].volume};const path='Pictures/'+pending.name+'/';const to={key:from.volume+'|'+path,path,name:pending.name,volume:from.volume};
        renameRecord={token:'rename-1',from,to,photos:structuredClone(rows)};rows=rows.map(p=>({...p,id:'new-'+p.id,albumName:to.name,albumKey:to.key,path:to.path,fingerprint:'new-1'}));onNativeRename({record:renameRecord,message:'已改名'});
       },
       acknowledgeAlbumRename(token){calls.push(['ack',token]);if(!JSON.parse(stored).appliedRenames.includes(token))throw Error('ack before durable save');renameRecord=null;}
      };
    ''')
    page.goto('https://app.local/index.html')
    page.wait_for_function('loaded')
    page.evaluate("model.state.pins=[model.albums[0].key];model.start('album',model.albums[0].key);model.decide('delete');save();screen='settings';render();renameAlbum(model.albums[0].key)")
    page.locator('#albumInput').fill('新相册');page.locator('#confirmDialog').click()
    expect(page.locator('#dialog h2')).to_have_text('重命名真实相册？')
    page.locator('#cancelDialog').click()
    assert page.evaluate("model.albums[0].name==='旧相册'&&model.state.draft['1'].kind==='delete'")
    # A wrong folder result must leave draft and names unchanged and dismiss the busy overlay.
    page.evaluate("failRename=true;renameAlbum(model.albums[0].key)")
    page.locator('#albumInput').fill('新相册');page.locator('#confirmDialog').click();page.locator('#confirmDialog').click()
    expect(page.locator('#dialog p')).to_contain_text('选取的文件夹不正确')
    assert page.evaluate("!busy&&model.albums[0].name==='旧相册'")
    page.locator('#confirmDialog').click()
    # Successful callback migrates identity, preserves deletion, then acknowledges persisted state.
    page.evaluate("failRename=false;renameAlbum(model.albums[0].key)")
    page.locator('#albumInput').fill('新相册');page.locator('#confirmDialog').click();page.locator('#confirmDialog').click()
    page.wait_for_function("loaded&&model.albums[0].name==='新相册'")
    assert page.evaluate("model.state.draft['new-1'].kind==='delete'&&model.state.draft['new-1'].source.path==='Pictures/新相册/'")
    assert page.evaluate("model.state.pins[0]==='external_primary|Pictures/新相册/'&&Object.keys(model.state.pendingRenamedPhotos).length===0")
    assert page.evaluate("calls.some(x=>Array.isArray(x)&&x[0]==='ack')")
    assert not errors,errors
    print('PASS: native rename request, cancellation, wrong-folder feedback, fresh media-ID migration, draft/pin preservation and durable acknowledgement.')
    browser.close()
