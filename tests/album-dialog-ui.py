"""Album dialog regression checks; isolated demo data only."""
from pathlib import Path
from urllib.parse import urlparse
import os
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ['SHIGUANG_TEST_BROWSER'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce',has_touch=True)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://app.local/**',lambda route:route.fulfill(path=str(root/'app/src/main/assets'/urlparse(route.request.url).path.lstrip('/'))))
    page.goto('https://app.local/index.html')
    page.evaluate("model.start('random',null,6);screen='clean';render()")
    page.locator('[data-action=chooseAlbum]').click()
    page.locator('#dialogNew').click()
    page.locator('#albumInput').fill('新建回归测试')
    page.locator('#confirmDialog').click()
    expect(page.locator('#dialog')).not_to_be_visible()
    assert page.evaluate("allAlbums().some(a=>a.name==='新建回归测试')")
    expect(page.locator('.album-chip').filter(has_text='新建回归测试')).to_be_visible()
    def hold(locator,move=False):
        locator.scroll_into_view_if_needed();box=locator.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
        page.mouse.move(x,y);page.mouse.down()
        if move:page.mouse.move(x+25,y)
        page.wait_for_timeout(650);page.mouse.up()
    before=page.evaluate('JSON.stringify(model.state.draft)')
    hold(page.locator('.album-chip').filter(has_text='新建回归测试'))
    expect(page.locator('#albumInput')).to_have_value('新建回归测试')
    assert page.evaluate('JSON.stringify(model.state.draft)')==before
    page.locator('#albumInput').fill('置顶改名');page.locator('#confirmDialog').click();page.locator('#confirmDialog').click()
    expect(page.locator('.album-chip').filter(has_text='置顶改名')).to_be_visible()
    key=page.evaluate("allAlbums().find(a=>a.name==='置顶改名').key")
    assert key.endswith('|Pictures/置顶改名/')
    # Long press on the chooser must not accidentally stage a move.
    page.locator('[data-action=chooseAlbum]').click()
    hold(page.locator('[data-action=dialogMove]').filter(has_text='置顶改名'))
    page.locator('#albumInput').fill('选择器改名');page.locator('#confirmDialog').click();page.locator('#confirmDialog').click()
    assert page.evaluate('JSON.stringify(model.state.draft)')==before
    # Settings rows, including excluded albums, support the same gesture.
    page.evaluate("screen='settings';settingsTab='exclude';render()")
    row=page.locator('.setting-row[data-album-key]').filter(has_text='截图')
    old_excluded=page.evaluate('JSON.stringify(model.state.excluded)')
    hold(row)
    page.locator('#albumInput').fill('截图显示名称');page.locator('#confirmDialog').click();page.locator('#confirmDialog').click()
    assert page.evaluate('JSON.stringify(model.state.excluded)')==old_excluded.replace('Pictures/截图/','Pictures/截图显示名称/')
    expect(page.locator('.setting-row').filter(has_text='截图显示名称')).to_be_visible()
    # Dragging a label cancels the hold timer; navigation still uses a normal short click.
    row=page.locator('.setting-row[data-album-key]').filter(has_text='截图显示名称')
    hold(row,move=True);expect(page.locator('#dialog')).not_to_be_visible()
    page.reload()
    assert page.evaluate("allAlbums().some(a=>a.name==='截图显示名称')")
    page.evaluate("screen='home';mode='album';render()")
    group=page.locator('.group[data-album-key]').first
    hold(group);expect(page.locator('#albumInput')).to_be_visible()
    page.locator('#cancelDialog').click()
    expect(page.locator('.home-page')).to_be_visible()
    page.evaluate("model.start('random',null,6);screen='clean';render()")
    # Old queued close events must not cancel a newly opened confirmation.
    page.evaluate("""()=>{
      window.confirmed=0;window.cancelled=0;
      dialog('第一层','测试','继续',()=>dialog('第二层','测试','确认',()=>confirmed++,false,()=>cancelled++));
    }""")
    page.locator('#confirmDialog').click()
    page.locator('#confirmDialog').click()
    assert page.evaluate('confirmed===1&&cancelled===0')
    # Many registered targets and repeated transitions must not break creation.
    page.evaluate("""()=>{for(let i=0;i<130;i++){const path='Pictures/批量'+i+'/';model.state.customAlbums.push({name:'批量'+i,path,volume:'external_primary',key:Gallery.albumKey('external_primary',path)});}render();}""")
    for i in range(3):
        page.locator('[data-action=chooseAlbum]').click()
        page.locator('#dialogNew').click()
        page.locator('#albumInput').fill('错误/路径')
        page.locator('#confirmDialog').click()
        expect(page.locator('#albumError')).to_contain_text('有效相册名')
        page.locator('#albumInput').fill('连续创建'+str(i))
        page.locator('#albumInput').press('Enter')
        expect(page.locator('#dialog')).not_to_be_visible()
        assert page.evaluate(f"allAlbums().some(a=>a.name==='连续创建{i}')")
    assert not errors,errors
    print('PASS: create target from cleanup modal and immediately show pinned target.')
    browser.close()
