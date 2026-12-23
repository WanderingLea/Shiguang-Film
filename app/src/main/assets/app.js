'use strict';
function designSettings(){
  const presets=[['classic','craft','匠作皮册','经典拾光 · 重绘','鞍革缝线 · 铜铆活页 · 琥珀灯台','拾光','preset-classic'],['museum','modern','蓝灰档案室','档案馆 · 现代','金属边无酸盒 · 灰蓝平柜 · 5000K冷光台','ACID FREE','preset-museum-modern'],['museum','craft','铜铭档案柜','档案馆 · 复古','桦木抽屉 · 黄铜铭牌 · 棉纸索引','NO.01','preset-museum'],['viewer','craft','精密观片仪','幻灯观片器 · 重绘','铸铝烤漆 · 镀膜镜框 · 滚花机械键','','preset-viewer']];
  return `<h2>界面主题</h2><div class="design-options" role="group" aria-label="界面主题">${[['classic','经典拾光','无酸底片收纳册 · D型活页'],['museum','档案馆','布面档案 · 索引片袋'],['viewer','幻灯观片器','独立片框 · 大镜片观片']].map(([value,title,note])=>`<button class="design-choice ${!ThemeKit.active&&Appearance.design===value&&!Appearance.preset?'active':''}" data-action="design" data-value="${value}" aria-pressed="${!ThemeKit.active&&Appearance.design===value&&!Appearance.preset}"><span class="design-preview design-${value}" aria-hidden="true">${value==='classic'?'拾光':value==='viewer'?'<span class="design-viewer-lens"></span>':'<span>PHOTO ARCHIVE<br>NO. 001 / 影像档案</span>'}</span><strong>${title}</strong><small>${note}</small></button>`).join('')}</div><h3 class="preset-heading">拟物重绘预设</h3><div class="preset-options" role="group" aria-label="拟物重绘预设">${presets.map(([value,presetId,title,tag,note,emblem,swatch])=>{const on=!ThemeKit.active&&Appearance.design===value&&Appearance.preset===presetId;return `<button class="preset-choice ${on?'active':''}" data-action="designPreset" data-value="${value}" data-preset="${presetId}" aria-pressed="${on}"><span class="preset-swatch ${swatch}" aria-hidden="true">${value==='viewer'?'<span class="preset-lens"></span>':`<span>${emblem}</span>`}</span><span class="preset-copy"><strong>${title}<span class="preset-tag">${tag}</span></strong><small>${note}</small></span><span class="preset-check" aria-hidden="true">${icon('check')}</span></button>`;}).join('')}</div>`;
}
function taskSettings(){const preferences=TaskUI.preferences;return `<section class="task-settings"><h2>整理任务</h2><div class="task-setting"><span>应用内后台整理<small>执行时可继续整理其他照片</small></span><button class="switch ${preferences.background?'on':''}" role="switch" aria-checked="${preferences.background}" aria-label="应用内后台整理" data-action="taskPreference" data-value="background"></button></div><div class="task-setting"><span>轻柔提示音<small>开始与完成时播放</small></span><button class="switch ${preferences.sound?'on':''}" role="switch" aria-checked="${preferences.sound}" aria-label="轻柔提示音" data-action="taskPreference" data-value="sound"></button></div><label class="sound-volume">提示音量 <output id="soundVolumeValue">${preferences.volume}%</output><input id="soundVolume" type="range" min="0" max="100" step="5" value="${preferences.volume}" aria-label="提示音量"></label><div class="sound-auditions"><button class="secondary" data-action="soundPreview" data-value="start">开始音</button><button class="secondary" data-action="soundPreview" data-value="complete">完成音</button></div></section>`;}
const $=s=>document.querySelector(s), native=typeof Android!=='undefined';
const paths={statistics:'M4 20V11h4v9z M10 20V4h4v16z M16 20V8h4v12z',back:'m15 18-6-6 6-6',arrow:'M4 12h16m-6-6 6 6-6 6',folder:'M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11H3z',photo:'M4 3h16v18H4z M4 16l5-6 5 6 3-3 3 4 M15 7h.01',settings:'M4 7h16M4 17h16M8 4v6M16 14v6',shield:'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7z m-4 9 3 3 5-6',check:'m5 12 4 4L19 6',trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',undo:'M4 10a8 8 0 1 1 1 9M4 4v6h6',skip:'m4 5 8 7-8 7z m9 0 8 7-8 7z',pin:'m8 3 8 0-1 6 4 4v2H5v-2l4-4z M12 15v7',close:'m6 6 12 12M6 18 18 6',plus:'M12 4v16M4 12h16',random:'M3 6h3c6 0 6 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m4-4c1-2 2-4 4-4h3m-4-4 4 4-4 4',info:'M12 8h.01M12 11v6 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',expand:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',play:'m8 4 12 8-12 8z'};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ThemeKit.icons[n]??(n==='folder'&&Appearance.design==='viewer'?'M3 7h18v13H3z M5 7V4h14v3 M3 11h18 M9 14h6v3H9z':paths[n]||paths.photo)}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,label,ico,cls='iconbutton')=>`<button class="${cls}" data-action="${action}" aria-label="${label}">${ico?icon(ico):''}${cls==='iconbutton'?'':label}</button>`;
let demo=!native,model=new Gallery.Model(),screen='cover',mode='month',timeMode='month',settingsTab='exclude',settingsReturn='home',loaded=false,access='none',randomCount=30,limit=40,reviewLimit=60,busy=false,advancing=false,previewContext=null,resultText='',toastTimer;
let taskRun=null,draftSaveTimer=null;
let trashPhotos=[],trashSelection=new Set(),trashReturn='home',trashLoaded=false,trashError='',trashMessage='',trashLimit=100,trashAccess='none';
function readTrashPreference(){try{const value=native&&typeof Android.readTrashPreference==='function'?JSON.parse(Android.readTrashPreference()).mode:localStorage.getItem('shiguang-trash-destination');return value==='app'?'app':'system';}catch(e){return 'system';}}
let trashDestination=readTrashPreference(),trashSource=trashDestination;
function setTrashPreference(value){
  if(!['system','app'].includes(value))return;
  try{if(native&&!demo){const result=JSON.parse(Android.setTrashPreference(value));if(result.error||result.mode!==value)throw Error(result.error||'设置未保存');}else localStorage.setItem('shiguang-trash-destination',value);
    trashDestination=value;render();toast('已保存，仅影响今后的待删除项');
  }catch(e){toast(e.message||'回收站设置保存失败');}
}
function demoTrashKey(source=trashSource){return source==='app'?'shiguang-film-demo-app-trash':'shiguang-film-demo-trash';}
function readDemoTrash(source=trashSource){const rows=JSON.parse(localStorage.getItem(demoTrashKey(source))||'[]');if(!Array.isArray(rows))throw Error('演示回收站记录无法读取');return rows;}
const performanceNames=['节省','均衡','流畅','高性能','极高'];
function demoBudget(level){level=Math.max(0,Math.min(4,Math.round(Number(level)||0)));return {level,cacheMb:[16,32,64,96,128][level],preload:[1,1,2,3,4][level],previewEdge:level===0?1920:2560,previewPixels:level===0?2000000:4000000};}
function readPerformance(){try{if(native)return JSON.parse(Android.readPerformance());return demoBudget(Number(localStorage.getItem('shiguang-performance')??2));}catch(e){return demoBudget(2);}}
let performanceBudget=readPerformance(),browseSaveTimer=null,preloadTimer=null,preloadGeneration=0;
const warmImages=new Map();let activeWarm=null;
function performancePanel(){return `<section class="performance-panel"><div class="performance-heading"><h2>照片预读与缓存</h2><span id="performanceName">${performanceNames[performanceBudget.level]}</span></div><label for="performanceBudget" class="budget-label">资源占用预算</label><input id="performanceBudget" type="range" min="0" max="4" step="1" value="${performanceBudget.level}" aria-describedby="performanceDetail"><div class="budget-stops"><span>节省</span><span>均衡</span><span>流畅</span><span>高性能</span><span>极高</span></div><p id="performanceDetail">${performanceDetail()}</p><button class="textbutton" data-action="resetPerformance">恢复推荐预算</button></section>`;}
function performanceDetail(){const p=performanceBudget;return `缓存 ${p.cacheMb} MB · 预读 ±${p.preload} 张 · ${p.previewEdge} px`;}
function commitPerformance(level){
  try{
    const next=native?JSON.parse(Android.setPerformance(Number(level))):demoBudget(level);
    if(!Number.isInteger(next.level))throw Error();
    if(!native)localStorage.setItem('shiguang-performance',next.level);
    performanceBudget=next;clearWarmImages();
    $('#performanceName').textContent=performanceNames[next.level];$('#performanceDetail').textContent=performanceDetail();$('#performanceBudget').value=next.level;
    toast('性能预算已保存并生效');
  }catch(e){$('#performanceBudget').value=performanceBudget.level;$('#performanceName').textContent=performanceNames[performanceBudget.level];toast('预算保存失败，请重试');}
}
function clearWarmImages(){clearTimeout(preloadTimer);preloadGeneration++;if(activeWarm){activeWarm.src='';activeWarm=null;}warmImages.clear();}
function warmNeighbors(){
  clearTimeout(preloadTimer);
  if(screen!=='clean'||document.hidden){clearWarmImages();return;}
  preloadTimer=setTimeout(async()=>{
    const generation=++preloadGeneration;
    if(activeWarm){activeWarm.src='';activeWarm=null;}
    const list=model.queue(),cursor=model.state.cursor,items=[];
    for(let distance=0;distance<=performanceBudget.preload;distance++)for(const index of distance?[cursor+distance,cursor-distance]:[cursor])if(list[index])items.push(list[index]);
    const urls=items.filter(p=>!isGif(p)).map(p=>imageUrl(p,true)),wanted=new Set(urls);
    for(const key of warmImages.keys())if(!wanted.has(key))warmImages.delete(key);
    for(const url of urls){
      if(generation!==preloadGeneration||screen!=='clean'||document.hidden)return;
      if(warmImages.has(url))continue;
      const img=new Image();img.decoding='async';activeWarm=img;img.src=url;
      try{await img.decode();if(generation===preloadGeneration)warmImages.set(url,img);}catch(e){}
      if(activeWarm===img)activeWarm=null;
    }
  },120);
}
function saveBrowsePosition(){clearTimeout(browseSaveTimer);browseSaveTimer=setTimeout(()=>{browseSaveTimer=null;save();},250);}
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearWarmImages();if(browseSaveTimer||draftSaveTimer)save(true);}else if(screen==='clean')warmNeighbors();});
// Android status-bar insets are physical pixels converted to CSS pixels by the bridge.
window.onNativeInsets=function(top){document.documentElement.style.setProperty('--status-inset',Math.max(0,Number(top)||0)+'px');};
if(native&&typeof Android.statusInset==='function'){document.documentElement.classList.add('native-edge');window.onNativeInsets(Android.statusInset());}
function syncStatusSurface(){
  const surface=$('#app').firstElementChild,cap=$('#statusCap'),surfBg=surface?getComputedStyle(surface).background:'';
  if(cap){
    if(screen==='cover'||!surface)cap.hidden=true;
    else{
      const capBg=ThemeKit.active?'':getComputedStyle(surface).getPropertyValue('--status-cap').trim();
      cap.style.background=capBg||surfBg;cap.hidden=false;
    }
  }
  if(!native)return;
  if(surfBg)document.body.style.background=surfBg;
  if(typeof Android.statusBarIcons==='function')Android.statusBarIcons(Appearance.theme==='light'&&(screen==='clean'||screen==='review'||screen==='trash'||(['viewer','museum'].includes(Appearance.design)&&screen!=='cover')));
}
const appearanceOptions=[['system','跟随系统','随系统深浅切换'],['light','浅色模式','暖纸与观片台'],['dark','暗黑模式','深色档案暗房'],['black','AMOLED 纯黑','纯黑低光背景']];
function appearanceStatus(){return Appearance.mode==='system'?'正在跟随系统 · '+(Appearance.theme==='light'?'浅色模式':'暗黑模式'):'当前外观 · '+appearanceOptions.find(x=>x[0]===Appearance.mode)[1];}
function updateAppearanceChoices(){
  document.querySelectorAll('[data-action="appearance"]').forEach(button=>{const active=button.dataset.value===Appearance.mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  const status=$('#appearanceStatus');if(status)status.textContent=appearanceStatus();
}
window.addEventListener('appearancechange',()=>{syncStatusSurface();updateAppearanceChoices();});
function appearanceSettings(){return `<div class="page settings-page archive-page">${binderRings()}<div class="binder-sheet">${settingsHeader('外观与反馈','主题 · 明暗 · 声效','切换主题、明暗与交互反馈')}<section class="appearance-panel">${designSettings()}${Appearance.design==='viewer'?SlideMounts.panel():''}<h2>明暗模式</h2><div class="appearance-options" role="group" aria-label="外观模式">${appearanceOptions.map(([value,title,description])=>`<button class="appearance-option ${Appearance.mode===value?'active':''}" data-action="appearance" data-value="${value}" aria-pressed="${Appearance.mode===value}"><span class="appearance-sample sample-${value}" aria-hidden="true"><i></i><b></b></span><span class="appearance-option-title">${title}</span><small>${description}</small><span class="appearance-check" aria-hidden="true">${icon('check')}</span></button>`).join('')}</div>${Feedback.panel()}${ThemeKit.panel()}</section><footer class="bottom-note">拾光 · 外观设置<span>LIGHT / DARKROOM</span></footer></div></div>`;}
const shootingCache=new Map();
const filmNavigation=new Gallery.FilmNavigation();
let navigationDraining=false,filmAnimations=[],activeFilmTransport=null;
const coverTitleMarkup="<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"17.0 -813 1910.1176470588234 918.6\" aria-hidden=\"true\"><g fill=\"currentColor\" transform=\"scale(1 -1)\"><path transform=\"translate(0 0)\" d=\"M520 260Q563 263 564.0 263.5Q565 264 614.5 263.0Q664 262 677 257L709 242Q742 226 742 205Q742 199 726.0 174.0Q710 149 698.5 137.0Q687 125 687 120Q687 109 662 98Q651 91 651.5 80.0Q652 69 663 58Q671 51 673.5 45.5Q676 40 676 28Q676 8 669 -2Q662 -12 651.5 -12.5Q641 -13 611 -4Q590 2 549 2H506L501 -16Q497 -33 492 -33Q486 -33 470.0 -24.0Q454 -15 445 -6Q436 1 423.5 29.0Q411 57 404 83Q401 94 391 117Q369 164 369 187Q369 204 373.5 209.0Q378 214 406 228Q459 257 520 260ZM598 205Q580 207 575.5 206.5Q571 206 558 204Q481 194 450 179Q427 166 427 165Q427 161 435.5 143.5Q444 126 449 119Q459 106 469.0 83.5Q479 61 480.0 61.0Q481 61 496.5 66.5Q512 72 533 75Q555 77 561.5 79.5Q568 82 570 88Q572 94 576.0 100.5Q580 107 592.5 138.5Q605 170 610.5 176.0Q616 182 616 192Q616 198 612.5 200.0Q609 202 598 205ZM424 385Q437 389 441.5 391.5Q446 394 492.5 406.5Q539 419 542.0 424.0Q545 429 575 428Q636 425 636 411Q636 405 640 400Q644 395 640.0 374.0Q636 353 629 351Q624 349 611 353Q595 358 545.0 349.0Q495 340 484 330Q475 320 466 320Q460 320 443.5 328.0Q427 336 427 339Q427 342 418.5 346.0Q410 350 410 366Q410 376 412.0 379.5Q414 383 424 385ZM494 726Q494 737 506.0 750.0Q518 763 518.0 767.5Q518 772 528.5 772.0Q539 772 557.0 751.0Q575 730 578.0 718.0Q581 706 578.0 691.5Q575 677 570.0 677.0Q565 677 551 659L537 641L554 634Q571 626 600 598Q672 528 693 509Q744 463 816 425L875 393Q885 387 892.5 387.0Q900 387 910.5 379.5Q921 372 938 368Q953 365 958.0 359.5Q963 354 969 337Q973 325 972.5 322.0Q972 319 965 314Q956 305 935 303Q905 300 868 277Q859 271 847.0 278.5Q835 286 829.0 284.0Q823 282 823.0 285.0Q823 288 801.0 301.0Q779 314 766 324L739 347Q700 376 668.5 409.0Q637 442 571 520Q528 571 520 576Q516 578 513.5 575.0Q511 572 504 559Q494 537 484 526Q447 484 447 478Q447 473 436.0 456.5Q425 440 419.0 429.0Q413 418 344 348L275 278L272 251Q269 225 269.5 219.0Q270 213 271 134Q273 76 272.0 63.5Q271 51 264 37Q254 19 254.0 11.0Q254 3 248.0 -1.5Q242 -6 244.5 -13.0Q247 -20 238.0 -27.5Q229 -35 224.0 -43.5Q219 -52 203 -59Q193 -65 189.5 -65.5Q186 -66 185 -60Q183 -54 179.5 -48.0Q176 -42 172.5 -34.0Q169 -26 140.5 3.0Q112 32 106.5 43.5Q101 55 95.5 65.5Q90 76 92.0 82.0Q94 88 112.5 79.0Q131 70 154.5 66.5Q178 63 182 69Q195 85 204.5 152.0Q214 219 206 235Q202 246 206 253Q216 269 207 269Q201 269 189.5 259.5Q178 250 175.0 250.0Q172 250 163.0 232.0Q154 214 149.5 214.0Q145 214 145 210Q145 204 134.0 191.5Q123 179 117 179Q110 179 107 175Q100 164 63 182Q41 194 33 196Q27 198 27.0 199.5Q27 201 33 206Q39 213 39 220Q39 226 49.5 235.0Q60 244 99 271Q117 284 135.0 299.5Q153 315 183 336L213 358L215 409Q217 456 215.0 467.5Q213 479 203 478Q194 477 188.0 471.5Q182 466 173.0 463.5Q164 461 164.0 458.5Q164 456 152 448Q132 437 105 460Q93 469 95.0 481.0Q97 493 112 501Q122 507 156.0 519.0Q190 531 207 534Q215 535 217.0 539.0Q219 543 220 554Q223 573 223 601Q223 661 236 690Q242 703 245 710Q249 723 273 705Q287 695 294.5 683.5Q302 672 298 666Q293 660 293.0 640.5Q293 621 290 603L284 571L282 558L302 554Q322 551 333.5 540.5Q345 530 342 516Q339 497 333.0 495.0Q327 493 295 499L283 501L285 457Q287 412 288.0 411.0Q289 410 307.0 420.5Q325 431 328 428Q335 425 332.0 417.0Q329 409 320 404Q307 395 294.5 373.5Q282 352 283 341Q284 333 292 343Q299 350 320 377Q379 456 409 517Q428 554 435.5 566.5Q443 579 457 614L478 663Q494 700 494 726Z\"/><path transform=\"translate(1000 0)\" d=\"M294 164Q306 194 310.5 249.0Q315 304 323.5 325.5Q332 347 337 347Q342 347 361.5 326.0Q381 305 385 295Q390 285 385 276Q375 254 376 223Q376 210 370.5 198.5Q365 187 362 160Q360 141 355.0 129.5Q350 118 332 87Q327 80 324 74Q317 61 269.5 11.0Q222 -39 217 -37Q214 -35 186.0 -53.5Q158 -72 155 -72Q148 -72 230 38Q233 43 241 57L259 87Q274 115 294 164ZM250 585Q255 594 255.0 606.5Q255 619 261.0 621.5Q267 624 273.0 623.0Q279 622 290.0 619.0Q301 616 308.0 603.5Q315 591 318.5 591.0Q322 591 336.0 606.5Q350 622 354.0 619.0Q358 616 355 593Q351 569 354 555Q363 507 350 488Q334 465 310 475Q300 479 285.0 492.5Q270 506 266 516L252 542Q236 568 250 585ZM393 456Q393 465 395.5 485.5Q398 506 398.5 635.5Q399 765 402.5 768.0Q406 771 406.0 777.0Q406 783 412.5 793.0Q419 803 423 803Q427 803 437.0 797.0Q447 791 450 787Q453 784 472.0 774.5Q491 765 495 761Q501 757 502.0 738.5Q503 720 498 710Q485 677 483 587Q482 548 478.5 536.5Q475 525 481 525Q486 524 494 534Q507 549 528.5 578.5Q550 608 550 612Q550 616 553.5 616.0Q557 616 565 631Q581 663 599.5 691.5Q618 720 623 720Q628 720 639.5 711.0Q651 702 670.5 692.0Q690 682 692 679Q697 675 697.5 656.0Q698 637 694 630Q692 621 669.0 598.5Q646 576 628 563Q610 551 604.0 540.0Q598 529 589.0 526.5Q580 524 571.5 510.0Q563 496 523.0 476.5Q483 457 482 453Q481 450 541.5 449.5Q602 449 663.0 451.0Q724 453 724 455Q726 459 774.5 456.5Q823 454 835.0 449.0Q847 444 854.5 428.5Q862 413 859 401Q857 391 840.5 375.5Q824 360 817 360Q808 360 747 372Q632 397 558 397H526L530 384Q533 371 538 366Q552 347 538 278Q529 236 531 163Q532 113 533.5 97.5Q535 82 542 71Q558 39 594.0 28.0Q630 17 717 17Q765 17 781.5 18.5Q798 20 813 26Q843 38 854.0 48.5Q865 59 869 84Q875 112 878 133L882 148Q882 147 882 139Q883 123 891.0 104.0Q899 85 899.0 73.0Q899 61 907 44Q916 28 917.0 -2.0Q918 -32 910.5 -44.0Q903 -56 876.5 -70.5Q850 -85 827 -92Q799 -98 742 -94Q587 -81 543 -45L523 -29Q511 -19 498.5 6.0Q486 31 482 58Q475 90 473.5 172.5Q472 255 475 309Q479 369 474.5 375.0Q470 381 475 384Q490 393 447 391Q435 390 419 389Q294 376 206 348Q143 329 143 316Q143 306 124 306Q118 306 100 320Q87 331 84.5 335.0Q82 339 84 346Q86 356 93.0 364.0Q100 372 105 372Q110 372 164 388Q244 412 336 428Q392 437 393 456Z\"/></g></svg>";
const titles={year:'按年',month:'按月份',album:'按相册',day:'按日期',week:'按星期',random:'随机选取'};
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').style.display='none',3400);}
function save(durable=false){
  clearTimeout(browseSaveTimer);browseSaveTimer=null;clearTimeout(draftSaveTimer);draftSaveTimer=null;
  if(!demo&&!durable&&typeof Android.queueState==='function'){
    draftSaveTimer=setTimeout(()=>{draftSaveTimer=null;try{Android.queueState(JSON.stringify(model.state));}catch(e){toast('草稿保存失败，请保持应用打开并重试');}},80);return true;
  }
  try{const value=JSON.stringify(model.state);if(demo)localStorage.setItem('shiguang-film-demo',value);else if(!Android.saveState(value))throw Error();}
  catch(e){toast('草稿保存失败，请保持应用打开并重试');return false;}return true;
}
window.onNativeSaveError=data=>toast(data.message||'草稿保存失败，请重试');
function isGif(p){return String(p.mime).toLowerCase()==='image/gif'||/\.gif$/i.test(p.name||'');}
function previewVideoMarkup(p){const url=demo&&p.videoUrl?p.videoUrl:`https://app.local/${p.trashed?'trash-video':'video'}/${encodeURIComponent(p.id)}?v=${encodeURIComponent(p.fingerprint)}`;return `<video controls playsinline preload="metadata" poster="${esc(imageUrl(p,true,false))}" src="${esc(url)}" aria-label="播放 ${esc(p.name)}"></video>`;}
function bindPreviewVideo(video,key){
  const abort=new AbortController(),options={signal:abort.signal};
  video.addEventListener('error',()=>{const status=$('.video-status');if(status)status.textContent='当前预览无法播放，可尝试系统播放器。';},options);
  video.addEventListener('playing',()=>{const status=$('.video-status');if(status)status.textContent='';},options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();},options);
  return {key,pause(){video.pause();},destroy(){abort.abort();video.pause();video.removeAttribute('src');video.load();}};
}
function imageUrl(p,large=false,animate=true){const route=large&&animate&&isGif(p)?(p.trashed?'trash-animation':'animation'):p.trashed?(large?'trash-preview':'trash-thumb'):(large?'preview':'thumb');return p.preview||`https://app.local/${route}/${encodeURIComponent(p.id)}?v=${encodeURIComponent(p.fingerprint)}${large?'&q='+performanceBudget.previewEdge:''}`;}
function photo(p,cls=''){return `<img class="${cls}" src="${esc(imageUrl(p))}" alt="${esc(p.name)}" loading="lazy">`;}
function size(n){if(!Number.isFinite(n)||n<=0)return '0 B';return n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';}
const albumSearchQueries={home:'',settings:'',picker:''},albumSearchCounts={};
function albumMatchesSearch(album,query){const terms=String(query||'').normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);const text=[album?.name,album?.path,album?.volume].filter(Boolean).join(' ').normalize('NFKC').toLocaleLowerCase();return terms.every(term=>text.includes(term));}
function albumSearchMarkup(scope){return `<div class="album-search" data-album-search-box="${scope}"><div class="album-search-housing"><span class="album-search-caption" aria-hidden="true">相册检索</span><label class="album-search-field"><span class="album-search-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></span><input type="search" data-album-search="${scope}" value="${esc(albumSearchQueries[scope])}" placeholder="搜索名称或目录" aria-label="搜索相册名或目录" aria-describedby="album-search-status-${scope}" autocomplete="off" enterkeyhint="search"></label><button class="album-search-clear" data-album-search-clear="${scope}" aria-label="清空相册搜索">${icon('close')}</button></div><small id="album-search-status-${scope}" class="album-search-status" role="status"></small></div>`;}
function searchedAlbumGroups(){const groups=model.groups(mode);if(mode!=='album')return groups;const albums=new Map(allAlbums().map(a=>[a.key,a]));const matches=groups.filter(([key])=>albumMatchesSearch(albums.get(key),albumSearchQueries.home));albumSearchCounts.home=[matches.length,groups.length];return matches;}
function syncAlbumSearch(scope){
  if(!document.querySelector('[data-album-search-box]'))return;
  const scopes=scope?[scope]:['home','settings','picker'];const albums=new Map(allAlbums().map(a=>[a.key,a]));
  for(const name of scopes){const box=document.querySelector(`[data-album-search-box="${name}"]`);if(!box)continue;let counts=albumSearchCounts[name]||[0,0];
    if(name!=='home'){const rows=[...document.querySelectorAll(`[data-album-search-item="${name}"]`)];let visible=0;for(const row of rows){row.hidden=!albumMatchesSearch(albums.get(row.dataset.albumKey),albumSearchQueries[name]);if(!row.hidden)visible++;}counts=[visible,rows.length];}
    box.querySelector('.album-search-clear').hidden=!albumSearchQueries[name];box.querySelector('.album-search-status').textContent=albumSearchQueries[name]?(counts[0]?`找到 ${counts[0]} 个相册 · 共 ${counts[1]} 个`:'没有匹配的相册，试试其他名称或目录'):`共 ${counts[1]} 个相册`;
  }
}
function applyAlbumSearch(input){const scope=input.dataset.albumSearch;albumSearchQueries[scope]=input.value;if(scope==='home'&&mode==='album'){limit=40;const list=document.querySelector('.groups');if(list)list.innerHTML=Appearance.design==='museum'?museumGroups():groupsHtml();}syncAlbumSearch(scope);}
document.addEventListener('input',e=>{if(e.target.matches('[data-album-search]')&&!e.isComposing)applyAlbumSearch(e.target);});
document.addEventListener('compositionend',e=>{if(e.target.matches('[data-album-search]'))applyAlbumSearch(e.target);});
document.addEventListener('click',e=>{const button=e.target.closest('[data-album-search-clear]');if(!button)return;const input=document.querySelector(`[data-album-search="${button.dataset.albumSearchClear}"]`);if(input){input.value='';applyAlbumSearch(input);input.focus();}});

function albumName(key){return allAlbums().find(a=>a.key===key)?.name||key.split('|').pop().replace(/\/$/,'').split('/').pop()||'相册';}
function allAlbums(){const map=new Map([...model.state.customAlbums,...model.albums].map(a=>[a.key,a]));return [...map.values()].map(a=>({...a,name:model.albumLabel(a)}));}
function pinnedAlbums(){const albums=new Map(allAlbums().map(a=>[a.key,a]));return model.state.pins.map(key=>albums.get(key)).filter(Boolean);}
function groupName(key,m){if(m==='album')return albumName(key);if(m==='year')return key+' 年';if(m==='month'){const [y,n]=key.split('-');return `${y} 年 ${+n} 月`;}if(m==='week'){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+6);return key.slice(5).replace('-','.')+' — '+Gallery.day(d).slice(5).replace('-','.');}return key.replace(/-/g,'.');}
function pendingCounts(){const list=model.executionPlan(),counts={list,delete:0,move:0,keep:0,skip:0};for(const decision of list)counts[decision.kind]++;return counts;}
function renamePendingNotice(){const count=Object.keys(model.state.pendingRenamedPhotos).length;return count?`<div class="permission rename-pending" role="status">文件夹已改名，正在核对 ${count} 项照片的系统索引。原有草稿已保留。<button data-action="refresh">刷新相册</button>${native?'<button data-action="permission">调整照片访问权限</button>':''}</div>`:'';}
let renderedScreen=null,pageAnimation=null;const pageTrail=[];
let filmStripNode=null,filmStripObserver=null,filmStripRaf=0,filmStripCursor=null,filmStripQueue=null;
function filmThumbPitch(){return Appearance.design==='viewer'?64:Appearance.design==='museum'?56:43;}
function filmThumbMarkup(item,index){if(Appearance.design==='viewer')return viewerThumb(item,index);const decision=model.markFor(item);return `<button class="thumb ${model.current()?.id===item.id?'active':''} ${decision?'decided state-'+decision.kind:''}" data-action="jump" data-id="${esc(item.id)}" data-index="${index}" aria-label="查看 ${esc(item.name)}" ${model.current()?.id===item.id?'aria-current="true"':''}>${photo(item).replace('loading="lazy"','loading="eager"')}<span class="frame-number" aria-hidden="true">${String(index+1).padStart(2,'0')}<span>▸</span></span>${decision?`<span class="frame-state" aria-hidden="true">${icon({delete:'trash',move:'folder',keep:'check',skip:'skip',reviewed:'check'}[decision.kind])}</span>`:''}</button>`;}
function paintFilmstrip(){
  filmStripRaf=0;const strip=$('.filmstrip');if(!strip)return;
  const filmThumbWidth=filmThumbPitch(),list=model.queue(),track=strip.querySelector('.film-track'),padding=Math.max(0,(strip.clientWidth-filmThumbWidth)/2);
  track.style.width=Math.max(strip.clientWidth,list.length*filmThumbWidth+padding*2)+'px';
  const start=Math.max(0,Math.floor((strip.scrollLeft-padding)/filmThumbWidth)-8),end=Math.min(list.length,Math.ceil((strip.scrollLeft+strip.clientWidth-padding)/filmThumbWidth)+8);
  const old=new Map([...track.children].map(n=>[Number(n.dataset.index),n])),nodes=[];
  for(let i=start;i<end;i++){const p=list[i],signature=p.id+'|'+p.fingerprint+'|'+model.markSignature(p)+'|'+(i===model.state.cursor);let node=old.get(i);
    if(!node||node.dataset.signature!==signature){const t=document.createElement('template');t.innerHTML=filmThumbMarkup(p,i);node=t.content.firstElementChild;node.dataset.signature=signature;}
    node.style.left=(padding+i*filmThumbWidth)+'px';nodes.push(node);
  }
  track.replaceChildren(...nodes);fitViewerThumbs();
}
function syncFilmstrip(){
  const filmThumbWidth=filmThumbPitch(),strip=$('.filmstrip');if(!strip)return;const fresh=strip!==filmStripNode;
  if(fresh){filmStripObserver?.disconnect();cancelAnimationFrame(filmStripRaf);filmStripNode=strip;strip.addEventListener('scroll',()=>{if(!filmStripRaf)filmStripRaf=requestAnimationFrame(paintFilmstrip);},{passive:true});filmStripObserver=new ResizeObserver(paintFilmstrip);filmStripObserver.observe(strip);}
  const center=fresh||filmStripCursor!==model.state.cursor||filmStripQueue!==model.state.queue;
  filmStripCursor=model.state.cursor;filmStripQueue=model.state.queue;paintFilmstrip();
  if(center){strip.scrollLeft=Math.max(0,Math.min(model.state.cursor,model.queue().length-1))*filmThumbWidth;paintFilmstrip();}
}
function animatePage(previous){
  const existing=pageTrail.lastIndexOf(screen),back=existing>=0;
  if(back)pageTrail.splice(existing+1);else pageTrail.push(screen);
  pageAnimation?.cancel();pageAnimation=null;
  const app=$('#app');app.scrollTop=0;window.scrollTo(0,0);
  if(screen==='cover'&&previous!=='cover'&&!openingCover&&!Feedback.reduced){
    animateCoverEntrance(app.querySelector('.album-cover'));
    return;
  }
  if(!previous||openingCover||Feedback.reduced)return;
  const page=app.firstElementChild;
  pageAnimation=Feedback.page(page,back);
}
function animateCoverEntrance(coverNode){
  if(!coverNode?.isConnected||!coverNode.animate||Feedback.reduced)return;
  const design=Appearance.design;
  coverNode.animate([
    {transform:'scale(1.024) translateY(6px)',opacity:.88},
    {transform:'scale(1) translateY(0)',opacity:1}
  ],{duration:500,easing:'cubic-bezier(.22,.82,.26,1)'});
  const sheen=coverNode.querySelector('.cover-sheen');
  if(sheen){
    sheen.animate([
      {transform:'translateX(-76%)',opacity:0,offset:0},
      {transform:'translateX(-12%)',opacity:.95,offset:.46},
      {transform:'translateX(76%)',opacity:0,offset:1}
    ],{duration:960,delay:140,easing:'cubic-bezier(.25,.1,.25,1)'});
  }
  if(design==='classic'){
    const stamp=coverNode.querySelector('.cover-stamp'),clasp=coverNode.querySelector('.open-album');
    stamp?.animate([{opacity:.72,transform:'translateY(-30px)'},{opacity:1,transform:'translateY(-38px)'}],{duration:520,easing:'cubic-bezier(.22,.82,.26,1)'});
    clasp?.animate([{opacity:.76,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:460,delay:120,easing:'cubic-bezier(.22,.82,.26,1)',fill:'backwards'});
  }else if(design==='museum'){
    const card=coverNode.querySelector('.archive-accession'),ribbon=coverNode.querySelector('.archive-ribbon');
    card?.animate([{opacity:.74,transform:'translateY(9px) scale(.986)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:540,easing:'cubic-bezier(.22,.82,.26,1)'});
    ribbon?.animate([{opacity:.55},{opacity:1}],{duration:460,easing:'ease-out'});
  }else if(design==='viewer'){
    const badge=coverNode.querySelector('.viewer-case-badge'),led=coverNode.querySelector('.viewer-case-led');
    badge?.animate([{opacity:.8,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:480,easing:'cubic-bezier(.22,.82,.26,1)'});
    led?.animate([{opacity:.25,filter:'brightness(.6)'},{opacity:1,filter:'brightness(1.5)',offset:.45},{opacity:.72,filter:'brightness(.95)',offset:.72},{opacity:1,filter:'brightness(1.15)',offset:1}],{duration:680,delay:180,easing:'ease-out'});
  }
}
function render(){if(busy)return;const trashOffset=screen==='trash'&&$('.trash-page')?.dataset.trashSource===trashSource?($('.trash-page .review-scroll')?.scrollTop||0):0;const heldTrash=new Map([...document.querySelectorAll('.trash-thumb')].filter(img=>img.complete&&img.naturalWidth>0).map(img=>[img.dataset.src,img]));stopTrashImages();const previous=renderedScreen;if(screen!=='clean')filmNavigation.reset();const albumsOffset=$('.album-bar')?.scrollLeft||0;$('#app').classList.toggle('cover-open',screen==='cover');const markup=ThemeKit.markup(screen==='cover'?cover():screen==='home'?home():screen==='clean'?clean():screen==='review'?review():screen==='trash'?trashPage():screen==='statistics'?statisticsPage():settings(),screen,{title:model.state.title||'拾光',position:Math.min(model.state.cursor+1,model.queue().length),total:model.queue().length,photoName:model.current()?.name||'',captureDate:model.current()?Gallery.captureDate(model.current()):''});if(screen==='clean'&&previous==='clean'&&$('.clean'))patchClean(markup);else $('#app').innerHTML=markup;if(native&&typeof Android.surface==='function'&&previous!==screen)Android.surface(screen);syncStatusSurface();renderedScreen=screen;if(screen==='trash'){document.querySelectorAll('.trash-thumb').forEach(img=>{const old=heldTrash.get(img.dataset.src);if(old)img.replaceWith(old);});$('.trash-page .review-scroll').scrollTop=trashOffset;loadTrashImages();bindTrashScroll();}if(previous!==screen)animatePage(previous);if(screen==='clean'){syncFilmstrip();const bar=$('.album-bar');if(bar)bar.scrollLeft=albumsOffset;bindSwipe();loadShooting();warmNeighbors();}else clearWarmImages();syncAlbumSearch();syncViewerMounts();if(screen==='settings')syncSettingsTabs();if($('#dialog').open&&previewContext==='queue'&&$('#dialog').classList.contains('preview-dialog')){if(model.current())showPhoto(model.current(),'queue');else $('#dialog').close();}}
// Keep controls and decoded images attached while updating the current frame.
// A button held during a transport must still be the same click target on release.
function cleanNodeKey(node){
  if(node.nodeType!==1)return null;
  if(node.hasAttribute('data-frame-id'))return 'frame:'+ (node.dataset.frameId||node.style.getPropertyValue('--slot'));
  if(node.dataset.action)return 'action:'+node.dataset.action+':'+(node.dataset.key||node.dataset.id||node.dataset.value||'');
  for(const name of ['photo-stage','finished','actions','album-bar','proceed-bar','top','filmstrip','film-deck','progress'])if(node.classList.contains(name))return name;
  return null;
}
function patchCleanNode(current,fresh){
  if(current.nodeType!==fresh.nodeType||current.nodeName!==fresh.nodeName||current.namespaceURI!==fresh.namespaceURI||cleanNodeKey(current)!==cleanNodeKey(fresh))return fresh;
  if(current.nodeType!==1){if(current.nodeValue!==fresh.nodeValue)current.nodeValue=fresh.nodeValue;return current;}
  // This subtree owns its virtual window, scroll offset and observers.
  if(current.classList.contains('filmstrip'))return current;
  const pressed=current.classList.contains('is-pressed');
  for(const attr of [...current.attributes])if(!fresh.hasAttribute(attr.name)&&attr.name!=='data-swipe-bound'&&!(attr.name==='style'&&current.classList.contains('adaptive-mount')))current.removeAttribute(attr.name);
  for(const attr of [...fresh.attributes])if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
  if(pressed)current.classList.add('is-pressed');
  const old=[...current.childNodes],incoming=[...fresh.childNodes],wanted=new Set(incoming.map(cleanNodeKey)),keyed=new Map(old.map(node=>[cleanNodeKey(node),node]).filter(([key])=>key!==null)),used=new Set();
  // Remove a departed frame/section first, rather than moving every following control
  // around it: reparenting a held button's ancestor also cancels its native click.
  for(const node of old){const key=cleanNodeKey(node);if(key!==null&&!wanted.has(key))node.remove();}
  let position=current.firstChild;
  incoming.forEach((node,index)=>{
    const key=cleanNodeKey(node);let match=key!==null?keyed.get(key):old[index];
    if(match&&(used.has(match)||cleanNodeKey(match)!==key))match=null;
    const desired=match?patchCleanNode(match,node):node;used.add(desired);
    if(desired!==position){if(match===position&&desired!==match)current.replaceChild(desired,match);else current.insertBefore(desired,position);}
    position=desired.nextSibling;
  });
  while(position){const next=position.nextSibling;position.remove();position=next;}
  return current;
}
function patchClean(markup){const template=document.createElement('template');template.innerHTML=markup;patchCleanNode($('.clean'),template.content.firstElementChild);}
let openingCover=false;
async function openAlbum(fromGesture=false){
  if(openingCover||screen!=='cover')return;
  const app=$('#app'),coverNode=$('.album-cover'),bounds=app.getBoundingClientRect();
  const reduced=Feedback.reduced,design=Appearance.design;
  const overlay=document.createElement('div');
  const anims=[],timers=[];
  const after=(ms,fn)=>{const t=setTimeout(fn,ms);timers.push(t);return t;};
  const wait=ms=>new Promise(resolve=>after(ms,resolve));
  const track=(node,frames,opts)=>{if(!node?.isConnected||!node.animate)return null;const a=node.animate(frames,opts);anims.push(a);return a;};
  openingCover=true;
  try{
    if(reduced||!coverNode){
      Feedback.sound('open');
      screen='home';render();window.scrollTo(0,0);app.scrollTop=0;
      return;
    }
    coverNode.style.transform='';coverNode.style.transition='';
    overlay.className='cover-transition';
    overlay.setAttribute('aria-hidden','true');
    overlay.inert=true;
    Object.assign(overlay.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:app.clientHeight+'px'});
    const shadowLayer=document.createElement('div');shadowLayer.className='cover-cast-shadow';
    const bloomLayer=document.createElement('div');bloomLayer.className='cover-light-bloom';
    overlay.append(shadowLayer,bloomLayer,coverNode);
    document.body.append(overlay);
    screen='home';render();window.scrollTo(0,0);app.scrollTop=0;app.inert=true;
    const homePage=app.firstElementChild;
    // Let the newly rendered home and the cover layer settle before motion.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const customMs=ThemeKit.active&&ThemeKit.motion.coverMs?ThemeKit.motion.coverMs:0;
    const customEase=ThemeKit.active&&ThemeKit.motion.easing?ThemeKit.motion.easing:'';
    if(design==='classic'){
      overlay.style.perspective='1500px';
      coverNode.style.transformOrigin='0% 50%';
      shadowLayer.style.background='linear-gradient(90deg,rgba(14,8,4,.68) 0%,rgba(14,8,4,.42) 55%,rgba(14,8,4,0) 100%)';
      bloomLayer.style.background='radial-gradient(ellipse at 92% 45%,rgba(255,232,182,.38),rgba(255,216,148,.12) 45%,transparent 74%)';
      Feedback.sound('press');
      const clasp=coverNode.querySelector('.open-album'),strap=coverNode.querySelector('.cover-clasp-strap');
      if(!fromGesture){
        track(clasp,[{transform:'translateX(0) scale(1)'},{transform:'translateX(6px) scale(.96)',offset:.45},{transform:'translateX(14px) scale(.98)',opacity:.72,offset:1}],{duration:170,easing:'cubic-bezier(.22,.8,.3,1)',fill:'forwards'});
        track(strap,[{transform:'translateX(0)',opacity:1},{transform:'translateX(26px)',opacity:.25,offset:1}],{duration:190,easing:'cubic-bezier(.25,.8,.3,1)',fill:'forwards'});
        await wait(140);
      }else{
        track(strap,[{transform:'translateX(0)',opacity:1},{transform:'translateX(24px)',opacity:.2}],{duration:160,easing:'ease-out',fill:'forwards'});
      }
      Feedback.sound('open');
      const dur=customMs||820,ease=customEase||'cubic-bezier(.3,.06,.18,1)';
      const mainAnim=track(coverNode,[
        {transform:'rotateY(0deg) translateZ(0px)',filter:'brightness(1)',opacity:1,offset:0},
        {transform:'rotateY(-12deg) translateZ(8px)',filter:'brightness(1.06)',opacity:1,offset:.14},
        {transform:'rotateY(-66deg) translateZ(12px)',filter:'brightness(.86)',opacity:.94,offset:.58},
        {transform:'rotateY(-102deg) translateZ(0px)',filter:'brightness(.68)',opacity:.55,offset:.88},
        {transform:'rotateY(-114deg) translateZ(0px)',filter:'brightness(.58)',opacity:0,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(shadowLayer,[
        {transform:'translateX(0%)',opacity:.62,offset:0},
        {transform:'translateX(-28%)',opacity:.48,offset:.4},
        {transform:'translateX(-100%)',opacity:0,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(bloomLayer,[
        {transform:'translateX(18%)',opacity:0,offset:0},
        {transform:'translateX(0%)',opacity:.78,offset:.38},
        {transform:'translateX(-18%)',opacity:0,offset:1}
      ],{duration:dur,easing:'ease-out',fill:'both'});
      const sheet=homePage?.querySelector('.binder-sheet')||homePage;
      track(sheet,[
        {transform:'scale(.976) translateX(8px)',filter:'brightness(.9)',offset:0},
        {transform:'scale(1) translateX(0)',filter:'brightness(1)',offset:1}
      ],{duration:Math.round(dur*.88),delay:80,easing:'cubic-bezier(.22,.82,.26,1)'});
      homePage?.querySelectorAll('.binder-rings i').forEach((ring,i)=>{
        track(ring,[{filter:'brightness(.85)'},{filter:'brightness(1.45)',offset:.5},{filter:'brightness(1)'}],{duration:360,delay:200+i*55,easing:'ease-out'});
      });
      await mainAnim?.finished.catch(()=>{});
    }else if(design==='museum'){
      overlay.style.perspective='1400px';
      coverNode.style.transformOrigin='50% 0%';
      const isModern=Appearance.preset==='modern';
      shadowLayer.style.background=isModern?'linear-gradient(180deg,rgba(26,38,49,.56) 0%,rgba(26,38,49,.28) 52%,rgba(26,38,49,0) 100%)':'linear-gradient(180deg,rgba(12,24,20,.64) 0%,rgba(12,24,20,.36) 52%,rgba(12,24,20,0) 100%)';
      bloomLayer.style.background=isModern?'radial-gradient(ellipse at 50% 84%,rgba(218,236,248,.34),rgba(194,220,238,.12) 48%,transparent 76%)':'radial-gradient(ellipse at 50% 84%,rgba(244,240,214,.32),rgba(232,238,216,.1) 48%,transparent 76%)';
      Feedback.sound('press');
      const rLeft=coverNode.querySelector('.archive-ribbon .ribbon-left'),rRight=coverNode.querySelector('.archive-ribbon .ribbon-right'),rSeal=coverNode.querySelector('.archive-ribbon .ribbon-seal');
      track(rLeft,[{transform:'translateX(0)',opacity:1},{transform:'translateX(-42%)',opacity:0}],{duration:220,easing:'cubic-bezier(.28,.8,.32,1)',fill:'forwards'});
      track(rRight,[{transform:'translateX(0)',opacity:1},{transform:'translateX(42%)',opacity:0}],{duration:220,easing:'cubic-bezier(.28,.8,.32,1)',fill:'forwards'});
      track(rSeal,[{transform:'scale(1)',opacity:1},{transform:'scale(1.22)',opacity:0}],{duration:180,easing:'ease-out',fill:'forwards'});
      const liftAnim=track(coverNode,[
        {transform:'translate3d(0,0,0) scale(1)',boxShadow:'0 0 0 #0000'},
        {transform:'translate3d(0,-10px,22px) scale(1.028)',boxShadow:'0 22px 42px #0009'}
      ],{duration:185,easing:'cubic-bezier(.2,.82,.28,1)',fill:'forwards'});
      await liftAnim?.finished.catch(()=>{});
      Feedback.sound('open');
      const dur=customMs||760,ease=customEase||'cubic-bezier(.28,.08,.2,1)';
      const mainAnim=track(coverNode,[
        {transform:'translate3d(0,-10px,22px) scale(1.028) rotateX(0deg)',boxShadow:'0 22px 42px #0009',opacity:1,offset:0},
        {transform:'translate3d(0,-42%,28px) scale(1.025) rotateX(10deg)',boxShadow:'0 24px 36px #0006',opacity:.92,offset:.52},
        {transform:'translate3d(0,-108%,24px) scale(1.01) rotateX(16deg)',boxShadow:'0 8px 18px #0002',opacity:.06,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(shadowLayer,[
        {transform:'translateY(0%)',opacity:.56,offset:0},
        {transform:'translateY(-100%)',opacity:0,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(bloomLayer,[
        {transform:'translateY(14%)',opacity:0,offset:0},
        {transform:'translateY(0%)',opacity:.68,offset:.42},
        {transform:'translateY(-12%)',opacity:0,offset:1}
      ],{duration:dur,easing:'ease-out',fill:'both'});
      const aid=homePage?.querySelector('.archive-finding-aid')||homePage;
      track(homePage,[
        {transform:'scale(.974) translateY(10px)',filter:'brightness(.92)',offset:0},
        {transform:'scale(1) translateY(0)',filter:'brightness(1)',offset:1}
      ],{duration:Math.round(dur*.88),delay:60,easing:'cubic-bezier(.22,.82,.26,1)'});
      if(aid&&aid!==homePage)track(aid,[{transform:'translateY(8px)'},{transform:'translateY(0)'}],{duration:Math.round(dur*.85),delay:110,easing:'cubic-bezier(.22,.82,.26,1)'});
      const rod=homePage?.querySelector('.craft-catalog-rod i');
      if(rod)track(rod,[{transform:'rotate(0deg)'},{transform:'rotate(90deg)'}],{duration:360,delay:240,easing:'cubic-bezier(.22,.8,.28,1)'});
      await mainAnim?.finished.catch(()=>{});
    }else{
      overlay.style.perspective='1300px';
      const latches=[...coverNode.querySelectorAll('.viewer-case-latches i')];
      const seam=coverNode.querySelector('.viewer-case-seam');
      if(latches.length){
        Feedback.sound('toggle');
        const jobs=latches.map((latch,idx)=>{
          if(idx===1)after(75,()=>Feedback.sound('toggle'));
          return track(latch,[
            {transform:'rotateX(0deg) translateY(0)',filter:'brightness(1)',offset:0},
            {transform:'rotateX(-84deg) translateY(-7px)',filter:'brightness(1.45)',offset:.72},
            {transform:'rotateX(-76deg) translateY(-6px)',filter:'brightness(1.22)',offset:1}
          ],{duration:175,delay:idx*75,easing:'cubic-bezier(.18,.88,.28,1)',fill:'forwards'})?.finished.catch(()=>{});
        });
        after(150,()=>{seam?.classList.add('is-lit');});
        await Promise.all(jobs);
        await wait(45);
      }else{
        Feedback.sound('toggle');
      }
      Feedback.sound('open');
      shadowLayer.style.background='linear-gradient(180deg,rgba(10,18,14,.72) 0%,rgba(10,18,14,.38) 54%,rgba(10,18,14,0) 100%)';
      bloomLayer.style.background='radial-gradient(ellipse at 50% 62%,rgba(255,228,154,.44),rgba(240,210,130,.15) 48%,transparent 76%)';
      coverNode.style.transformOrigin='50% 0%';
      const dur=customMs||740,ease=customEase||'cubic-bezier(.26,.08,.2,1)';
      const mainAnim=track(coverNode,[
        {transform:'rotateX(0deg) translate3d(0,0,0)',filter:'brightness(1)',opacity:1,offset:0},
        {transform:'rotateX(22deg) translate3d(0,-6%,0)',filter:'brightness(1.05)',opacity:.96,offset:.34},
        {transform:'rotateX(68deg) translate3d(0,-24%,0)',filter:'brightness(.82)',opacity:.45,offset:.82},
        {transform:'rotateX(82deg) translate3d(0,-34%,0)',filter:'brightness(.72)',opacity:0,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(shadowLayer,[
        {transform:'translateY(0%)',opacity:.64,offset:0},
        {transform:'translateY(-100%)',opacity:0,offset:1}
      ],{duration:dur,easing:ease,fill:'both'});
      track(bloomLayer,[
        {transform:'scale(.88)',opacity:0,offset:0},
        {transform:'scale(1.04)',opacity:.88,offset:.36},
        {transform:'scale(1.1)',opacity:0,offset:1}
      ],{duration:dur,easing:'ease-out',fill:'both'});
      track(homePage,[
        {transform:'scale(.968) translateY(8px)',filter:'brightness(.88)',offset:0},
        {transform:'scale(1) translateY(0)',filter:'brightness(1)',offset:1}
      ],{duration:Math.round(dur*.9),delay:50,easing:'cubic-bezier(.22,.82,.26,1)'});
      const optic=homePage?.querySelector('.viewer-miniature .mini-optic'),led=homePage?.querySelector('.viewer-inventory .lamp-led');
      if(optic)track(optic,[{filter:'brightness(.65)'},{filter:'brightness(1.42)',offset:.5},{filter:'brightness(1)'}],{duration:520,delay:200,easing:'ease-out'});
      if(led)track(led,[{opacity:.3,transform:'scale(.85)'},{opacity:1,transform:'scale(1.3)',offset:.5},{opacity:1,transform:'scale(1)'}],{duration:480,delay:200,easing:'ease-out'});
      await mainAnim?.finished.catch(()=>{});
    }
  }finally{
    for(const t of timers)clearTimeout(t);
    for(const a of anims)try{a.cancel();}catch(e){}
    overlay.remove();app.inert=false;openingCover=false;
    $('.home-page h1,.viewer-home h1')?.focus({preventScroll:true});
  }
}

function cover(){if(Appearance.design==='viewer')return viewerCover();if(Appearance.design==='museum')return museumCover();const craft=Appearance.preset==='craft';return `<section class="album-cover"><div class="cover-spine"></div><div class="cover-stitch"></div><div class="cover-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="cover-sheen" aria-hidden="true"></div><div class="cover-stamp"><span class="cover-edition">${craft?'私人影像收藏':'35MM NEGATIVE ARCHIVE'}</span><h1 aria-label="拾光">${coverTitleMarkup}</h1><span class="cover-rule"></span><p>把值得留下的，好好收藏</p></div><div class="cover-clasp-strap" aria-hidden="true"></div><button class="open-album" data-action="enter">${craft?'翻开相册':'翻开底片册'} ${icon('arrow')}</button><span class="cover-foot">${craft?'拾光 · 匠作皮册':'拾光 · 无酸底片收纳册'}</span></section>`;}
function binderRings(){return '<div class="binder-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';}
function home(){if(Appearance.design==='viewer')return viewerHome();if(Appearance.design==='museum')return museumHome();const craft=Appearance.preset==='craft',eligible=model.eligible(),p=pendingCounts(),isTime=!['album','random'].includes(mode);return `<div class="page home-page archive-page">${binderRings()}<div class="binder-sheet"><header class="top"><div class="grow"><div class="brand">拾光</div><div class="eyebrow" style="margin-top:3px">${craft?'THE PHOTO ARCHIVE':'NEGATIVE PRESERVER · 35MM'}</div></div>${btn('cover','查看封面','photo')}${btn('trash','照片回收站','trash')}${btn('settings','应用设置','settings')}</header><section class="home-intro"><span class="eyebrow">PRIVATE PHOTO ARCHIVE</span><h1 tabindex="-1">${craft?'影像收藏目录':'底片收纳目录'}</h1></section>${demo?`<div class="permission">演示模式${native?' <button data-action="exitDemo">切换到我的相册 →</button>':''}</div>`:''}${!loaded?'<div class="loading">正在读取相册…</div>':access==='none'&&!demo?welcome():`${access==='partial'?'<div class="permission">当前仅显示已授权照片。<button data-action="permission">调整范围</button></div>':''}${renamePendingNotice()}<div class="home-library-summary"><div class="library-count"><span><b>${eligible.length.toLocaleString()}</b> 项待整理</span><button data-action="settings">已排除 ${model.state.excluded.length} 个相册 ${icon('settings')}</button></div>${statisticsEntry()}</div>${model.state.queue.length?`<button class="textbutton session-resume" data-action="resume">继续上次整理 · ${esc(model.state.title)} ${icon('arrow')}</button>`:''}${p.list.length?`<button class="draft-banner compact-draft" data-action="review">${icon('folder')}<span>${p.list.length} 项选择待确认</span>${icon('arrow')}</button>`:''}<div class="section-title"><h2>整理索引</h2><span class="archive-caption">INDEX / 清理方式</span></div><nav class="cleanup-modes" aria-label="清理方式">${[['time','按时间','年 / 月 / 星期 / 天','photo'],['random','随机清理','偶遇旧时光','random'],['album','按相册','专注一个相册','folder']].map(([k,t,d,i],index)=>`<button class="cleanup-mode ${(k==='time'?isTime:mode===k)?'active':''}" data-action="category" data-value="${k}" aria-pressed="${k==='time'?isTime:mode===k}"><span class="tab-number">0${index+1}</span><strong>${t}</strong><small>${d}</small></button>`).join('')}</nav>${isTime?`<nav class="time-tabs" aria-label="时间范围">${[['year','按年'],['month','按月'],['week','按星期'],['day','按天']].map(([k,t])=>`<button class="${mode===k?'active':''}" data-action="mode" data-value="${k}" aria-pressed="${mode===k}">${t}</button>`).join('')}</nav>`:''}${mode==='album'?albumSearchMarkup('home'):''}<div class="groups">${groupsHtml()}</div><div class="home-footer"><label class="view-toggle subtle"><input type="checkbox" id="hideReviewed" ${model.state.hideReviewed?'checked':''}>隐藏已整理</label>${btn('refresh','刷新','undo','textbutton')}</div>`}<footer class="bottom-note">${craft?'拾光 · 私人影像档案<span>收藏 / 整理 / 留存</span>':'拾光 · 35MM 底片档案<span>检视 / 归档 / 留存</span>'}</footer></div></div>`;}
function welcome(){return `<div class="welcome"><div class="welcome-art">${icon('photo')}</div><h2>从你的相册开始</h2><p>访问照片与视频后即可开始整理。</p>${btn('permission','访问我的相册','arrow','primary')}${btn('demo','先体验演示模式',null,'secondary')}</div>`;}
function archiveTone(key){return ['sage','blue','rose','clay','mauve'][Array.from(String(key)).reduce((n,c)=>(n*31+c.codePointAt(0))%65521,0)%5];}
function groupsHtml(){if(mode==='random')return `<section class="random-card">${icon('random')}<div class="eyebrow">RANDOM SELECTION / 抽取记录</div><h2>随机抽取记录</h2><div class="number-options">${[10,30,50].map(n=>`<button data-action="randomCount" data-value="${n}" class="${n===randomCount?'active':''}">${n} 张</button>`).join('')}</div><label class="random-custom" for="randomCustom">自定义张数 <span><input id="randomCustom" type="number" inputmode="numeric" min="1" max="500" step="1" value="${esc(randomCount)}" aria-describedby="randomHelp randomError"> 张</span></label><p id="randomHelp" class="random-help">可用 ${model.eligible().length} 张 · 范围 1–500</p><p id="randomError" class="random-error" role="alert"></p>${btn('random','开始随机整理','arrow','primary')}</section>`;const groups=searchedAlbumGroups();if(mode==='album'&&albumSearchQueries.home&&!groups.length)return '<div class="empty list-limit"><p>没有匹配的相册。</p></div>';return groups.length?groups.slice(0,limit).map(([key,list],index)=>`<button class="group sleeve-group" data-tone="${archiveTone(key)}" data-action="group" data-key="${esc(key)}" ${mode==='album'?`data-album-key="${esc(key)}"`:''} aria-label="${esc(groupName(key,mode))}，${list.length} 项"><div class="sleeve-heading"><span class="sleeve-label">${esc(groupName(key,mode))}</span><span class="sleeve-index">${String(index+1).padStart(2,'0')}</span></div><div class="sleeve-pocket" aria-hidden="true"><div class="sleeve-strip">${Array.from({length:4},(_,n)=>`<span class="sleeve-frame ${list[n]?'':'vacant'}">${list[n]?photo(list[n]):'<span class="empty-frame-mark">—</span>'}<small>${list[n]?String(n+1).padStart(2,'0'):''}</small></span>`).join('')}</div></div><div class="group-info"><span>${list.length} 项 · ${size(list.reduce((n,p)=>n+p.size,0))}</span><span class="sleeve-open">打开整理 ${icon('arrow')}</span></div></button>`).join('')+(groups.length>limit?'<button class="secondary list-limit" data-action="moreGroups">加载更多</button>':''):`<div class="empty list-limit">${icon('check')}<h2>这里已经很清爽了</h2><p>切换整理方式，或取消勾选「隐藏已整理」。</p></div>`;}
function clean(){if(Appearance.design==='museum')return museumClean();const list=model.queue(),p=model.current(),counts=pendingCounts(),done=Math.min(model.state.cursor,list.length);const pins=pinnedAlbums(),undecided=p?0:list.filter(item=>!model.state.draft[item.id]&&model.state.reviewed[item.id]!==item.fingerprint).length;return `<div class="clean"><header class="top">${btn('home','返回','back')}<div class="grow"><div class="clean-title">${esc(model.state.title||'整理相册')}</div><div class="eyebrow">${demo?'DEMO · ':''}PHOTO ORGANIZER</div></div>${btn('settings','应用设置','settings')}</header>${Appearance.design==='viewer'?'':`<div class="progress"><span style="width:${list.length?done/list.length*100:0}%"></span></div><div class="film-deck"><div class="filmstrip" aria-label="胶卷清理进度预览"><div class="film-track"></div></div></div>`}${p?`${lightTable(p,list,done)}`:`<div class="finished">${icon('check')}<strong>${Appearance.design==='viewer'?'片盒已看完。':'已到胶卷末尾。'}</strong><p>${undecided?`还有 ${undecided} 张未选择`:'前往处理清单确认'}</p>${btn('previous','回看上一张','back','textbutton')}${btn('review','查看待处理清单','arrow','textbutton')}</div>`}<div class="album-bar">${pins.map(a=>`<button class="album-chip" data-action="move" data-key="${esc(a.key)}" data-album-key="${esc(a.key)}" title="${esc(a.name)}">${Appearance.design==='viewer'?`<span class="box-label">${esc(a.name)}</span>`:icon('folder')+`<span class="album-chip-label">${esc(a.name)}</span>`}</button>`).join('')}<button class="album-chip more" data-action="chooseAlbum">${icon('plus')}${pins.length?'更多':'选择或置顶相册'}</button></div><div class="actions">${action('delete','待删除','trash',!p)}${action('undo','撤销','undo',!model.state.history.length)}${action('skip','跳过','skip',!p)}${action('keep','保留','check',!p)}</div><footer class="proceed-bar"><div class="subtle">${counts.list.length} 项待确认<br>删除 ${counts.delete} · 移动 ${counts.move}</div><button class="proceed safelight-button" data-action="review">处理 ${icon('arrow')}</button></footer></div>`;}
function action(a,label,i,disabled){return `<button class="action ${a}" data-action="${a}" aria-label="${esc(label)}" ${disabled?'disabled':''}><span class="action-circle">${icon(i)}</span></button>`;}
function decisionLabel(d){if(d.settled)return d.kind==='move'?'已移入 · '+esc(d.target?.name||albumName(d.target?.key)):({delete:'已移入回收站',keep:'已保留',skip:'已跳过',reviewed:'已整理'}[d.kind]);return d.kind==='move'?'移入 · '+esc(albumName(d.target.key)):({delete:'待删除',keep:'保留',skip:'跳过'}[d.kind]);}
function review(){
  const p=pendingCounts(),groups=Gallery.reviewGroups(p.list),occupiedNames=new Set(model.photos.map(p=>(p.albumKey+'|'+p.name).toLowerCase()));
  return `<div class="review-page"><header class="top">${btn('cleanBack','返回整理','back')}<div class="grow"><div class="clean-title">确认整理</div><span class="eyebrow">REVIEW YOUR SELECTION</span></div>${btn('trash','照片回收站','trash')}</header><div class="review-scroll">${renamePendingNotice()}${resultText?`<div class="${p.list.length?'result-error':'result-success'}">${esc(resultText)}</div><button class="trash-entry" data-action="trash">${icon('trash')}<span>查看照片回收站<small>查看已删除照片</small></span>${icon('arrow')}</button>`:''}${p.list.length?`<div class="summary-counts compact-summary" aria-label="待处理数量"><div class="summary-count danger">${icon('trash')}<small>待删除</small><b>${p.delete}</b></div><div class="summary-count">${icon('folder')}<small>待移动</small><b>${p.move}</b></div></div>`:''}${groups.length?groups.map(g=>`<section class="contact-group ${g.kind==='delete'?'delete-group':'move-group'}"><div class="section-title"><h2>${icon(g.kind==='delete'?'trash':'folder')}${g.kind==='delete'?'待删除':`移入 · ${esc(albumName(g.target.key))}`}</h2><span class="count">${g.items.length} 项</span></div><p class="destination-note">${g.kind==='delete'?(trashDestination==='app'?'应用回收站':'系统回收站'):esc(g.target.path)+' · '+(g.target.volume==='external_primary'?'内部存储':esc(g.target.volume))}</p><div class="contact-grid">${g.items.slice(0,reviewLimit).map(d=>`<div class="contact-item"><div class="contact-cell"><button class="contact-preview" data-action="reviewPreview" data-id="${esc(d.id)}" aria-label="预览 ${esc(d.source.name)}">${photo(d.source)}<span class="contact-filename">${esc(d.source.name)}</span></button><button class="contact-remove" data-action="remove" data-id="${esc(d.id)}" aria-label="撤回 ${esc(d.source.name)}">${icon('close')}</button></div>${d.kind==='move'&&(d.rename||d.failure?.code==='name_conflict'||occupiedNames.has((d.target.key+'|'+d.source.name).toLowerCase()))?`<button class="move-name-button ${d.failure?.code==='name_conflict'?'has-conflict':''}" data-action="moveRename" data-id="${esc(d.id)}" title="${esc(moveRenameLabel(d))}">${d.rename?'修改文件名':'重命名并移入'}</button>${d.rename?`<small class="planned-filename">${esc(moveRenameLabel(d))}</small>`:''}`:''}</div>`).join('')}</div>${g.items.length>reviewLimit?'<button class="secondary" data-action="moreReview">展开更多照片</button>':''}</section>`).join(''):`<div class="empty review-empty">${icon('check')}<h2>${Object.keys(model.state.pendingRenamedPhotos).length?'等待改名后的照片索引':'没有需要移动或删除的照片'}</h2><p>返回整理或选择其他相册。</p>${model.state.session?`<button class="primary repeat-cleanup" data-action="repeatCleanup" ${!loaded?'disabled':''}>${icon('undo')}再整理一轮</button>${!loaded?'<p class="subtle">正在更新相册…</p>':''}`:''}${btn('home','回到首页','arrow','textbutton')}</div>`}</div><footer class="review-footer" ${!p.list.length?'hidden':''}><button class="primary safelight-button" data-action="confirm" ${!p.list.length?'disabled':''}>${demo?'确认演示整理':'确认并执行'} · ${p.list.length} 项 ${icon('arrow')}</button></footer></div>`;
}
function moveRenameLabel(d){try{return d.rename?.mode==='manual'?d.rename.name:d.rename?.mode==='auto'?'自动编号 · '+Gallery.suffixFileName(d.source.name,1):'重命名并移入';}catch(e){return '自动编号';}}
function showMoveRename(id){
  const decision=model.state.draft[id];if(!decision||decision.kind!=='move')return toast('待移动记录已变化，请重新查看清单');
  previewController?.destroy();previewController=null;previewContext=null;
  const token=decision.token,d=$('#dialog'),original=decision.source.name,ext=Gallery.fileExtension(original);
  d.className='move-rename-dialog';d.innerHTML=`<h2>重命名并移入</h2><p class="move-original">${esc(original)}<br>移入 · ${esc(albumName(decision.target.key))}</p><div class="rename-options"><label><input type="radio" name="moveRenameMode" value="auto" ${decision.rename?.mode!=='manual'?'checked':''}>自动添加编号后缀</label><label><input type="radio" name="moveRenameMode" value="manual" ${decision.rename?.mode==='manual'?'checked':''}>手动重命名</label></div><label class="file-name-label" for="moveNameInput">新文件名</label><input id="moveNameInput" placeholder="${esc(original)}" value="${decision.rename?.mode==='manual'?esc(decision.rename.name):''}" maxlength="240" autocomplete="off"><div id="moveNamePreview" class="name-preview"></div><p id="moveNameError" class="album-error" role="alert"></p><div class="buttons"><button id="cancelMoveRename">取消</button><button id="saveMoveRename" class="confirm">保存到清单</button></div>${decision.rename?'<button id="clearMoveRename" class="textbutton">恢复原文件名</button>':''}`;
  if(!d.open)d.showModal();
  const field=$('#moveNameInput'),mode=()=>d.querySelector('input[name="moveRenameMode"]:checked').value;
  function preview(){field.disabled=mode()==='auto';$('#moveNameError').textContent='';try{$('#moveNamePreview').textContent=mode()==='auto'?'示例：'+Gallery.suffixFileName(original,1)+'（编号以执行结果为准）':'移入后：'+(field.value.trim()?Gallery.manualFileName(original,field.value):original);}catch(e){$('#moveNamePreview').textContent='';$('#moveNameError').textContent=e.message;}}
  function commit(selected){if(model.state.draft[id]?.token!==token){$('#moveNameError').textContent='这项记录已变化，请关闭窗口后重试';return;}const before=JSON.stringify(model.state);try{model.setMoveRename(id,selected,field.value);if(!save()){model.state=JSON.parse(before);$('#moveNameError').textContent='保存失败，请重试';return;}Feedback.accepted(selected==='original'?'deselect':'rename');d.close();resultText='文件名方案已保存，请确认并执行剩余清单。';render();}catch(e){$('#moveNameError').textContent=e.message;}}
  d.querySelectorAll('[name="moveRenameMode"]').forEach(r=>r.onchange=preview);field.oninput=preview;field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();commit(mode());}};
  $('#cancelMoveRename').onclick=()=>d.close();$('#saveMoveRename').onclick=()=>commit(mode());if($('#clearMoveRename'))$('#clearMoveRename').onclick=()=>commit('original');preview();
}
let trashImageObserver=null,trashImageGeneration=0,trashImageQueue=[],trashImageActive=0,observeTrashImages=null,trashScrollCleanup=null;
const trashImageCleanups=new Set();
function trashPhoto(p){return `<img class="trash-thumb" data-src="${esc(imageUrl(p))}" alt="${esc(p.name)}" width="180" height="180" decoding="async">`;}
function stopTrashImages(release=false){
  trashScrollCleanup?.();trashScrollCleanup=null;observeTrashImages=null;
  trashImageGeneration++;trashImageObserver?.disconnect();trashImageObserver=null;trashImageQueue=[];trashImageActive=0;
  for(const cancel of trashImageCleanups)cancel();trashImageCleanups.clear();
  if(release)document.querySelectorAll('.trash-thumb').forEach(img=>img.removeAttribute('src'));
}
function loadTrashImages(){
  const generation=trashImageGeneration,images=[...document.querySelectorAll('.trash-thumb')];
  function pump(){
    if(generation!==trashImageGeneration||screen!=='trash'||busy)return;
    while(trashImageActive<4&&trashImageQueue.length){
      const img=trashImageQueue.shift();if(!img.isConnected||img.complete&&img.naturalWidth>0)continue;
      trashImageActive++;let retry=null,done=false,attempt=0;
      const cell=img.closest('.contact-cell');cell?.classList.add('thumbnail-loading');
      function cleanup(){img.removeEventListener('load',loaded);img.removeEventListener('error',failed);clearTimeout(retry);trashImageCleanups.delete(cancel);}
      function finish(ok){if(done)return;done=true;cleanup();if(generation!==trashImageGeneration)return;trashImageActive--;cell?.classList.remove('thumbnail-loading');cell?.classList.toggle('unavailable',!ok);pump();}
      function loaded(){finish(true);}
      function failed(){if(generation!==trashImageGeneration)return;if(attempt++===0)retry=setTimeout(()=>{if(img.isConnected&&generation===trashImageGeneration)img.src=img.dataset.src+'&retry=1';else finish(false);},350);else finish(false);}
      function cancel(){done=true;cleanup();if(!img.complete)img.removeAttribute('src');}
      trashImageCleanups.add(cancel);img.addEventListener('load',loaded);img.addEventListener('error',failed);img.src=img.dataset.src;
    }
  }
  const queued=new Set();function enqueue(img){if(queued.has(img)||img.complete&&img.naturalWidth>0)return;queued.add(img);trashImageQueue.push(img);pump();}
  // Begin the first row immediately; do not depend on WebView's lazy-load wake-up.
  images.slice(0,12).forEach(enqueue);
  const scroll=document.querySelector('.trash-page .review-scroll');
  if(typeof IntersectionObserver==='function'){
    trashImageObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){enqueue(e.target);trashImageObserver?.unobserve(e.target);}},{root:scroll,rootMargin:'200px'});
    observeTrashImages=items=>items.forEach(img=>trashImageObserver.observe(img));
  }else observeTrashImages=items=>items.forEach(enqueue);
  observeTrashImages(images.slice(12));
}
function trashCell(p){return `<div class="contact-cell ${trashSelection.has(p.id)?'selected':''}"><button class="contact-preview" data-action="trashPreview" data-id="${esc(p.id)}" aria-label="预览 ${esc(p.name)}" ${p.unavailable?'disabled':''}>${p.unavailable?'<span class="missing-original">原图已变化<br>或不可访问</span>':trashPhoto(p)}<span class="contact-filename">${esc(p.name)}</span></button><button class="contact-select" data-action="trashToggle" data-id="${esc(p.id)}" aria-label="选择 ${esc(p.name)}" aria-pressed="${trashSelection.has(p.id)}">${trashSelection.has(p.id)?icon('check'):''}</button></div>`;}
function trashScrollStatus(total){return total>trashLimit?`${trashLimit} / ${total}`:`共 ${total} 项`;}
function bindTrashScroll(){
  const scroll=$('.trash-page .review-scroll');if(!scroll)return;let frame=null;
  function check(){frame=null;if(busy||screen!=='trash'||!scroll.isConnected||!trashLoaded)return;
    if(scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight>480)return;
    const items=visibleTrash();if(trashLimit>=items.length)return;
    const grid=scroll.querySelector('.contact-grid');if(!grid)return;
    const previous=trashLimit;trashLimit=Math.min(trashLimit+100,items.length);
    const fragment=document.createRange().createContextualFragment(items.slice(previous,trashLimit).map(trashCell).join(''));
    const images=[...fragment.querySelectorAll('.trash-thumb')];
    // Append only: retain existing image nodes, selection and the scroll container itself.
    grid.append(fragment);observeTrashImages?.(images);
    scroll.querySelector('.trash-scroll-status').textContent=trashScrollStatus(items.length);
    schedule();
  }
  function schedule(){if(frame===null)frame=requestAnimationFrame(check);}
  scroll.addEventListener('scroll',schedule,{passive:true});schedule();
  trashScrollCleanup=()=>{scroll.removeEventListener('scroll',schedule);if(frame!==null)cancelAnimationFrame(frame);};
}
function syncTrashSelection(){
  const items=visibleTrash(),count=selectedTrash().length;
  const footer=$('.trash-page .review-footer');if(footer)footer.hidden=!count||!trashLoaded;
  document.querySelectorAll('[data-action="trashToggle"]').forEach(button=>{const selected=trashSelection.has(button.dataset.id);button.setAttribute('aria-pressed',selected);button.innerHTML=selected?icon('check'):'';button.closest('.contact-cell').classList.toggle('selected',selected);});
  const select=$('[data-action="trashSelect"]');if(select)select.textContent=count===items.length?'取消全选':'全选';
  const submit=$('[data-action="purge"]');if(submit){submit.disabled=!count||!trashLoaded||selectedTrash().some(p=>p.unavailable);submit.innerHTML=`${demo?'演示彻底删除':'彻底删除所选'} · ${count} 项 ${icon('trash')}`;}
  const restore=$('[data-action="restoreTrash"]');if(restore){restore.disabled=!count||!trashLoaded;restore.textContent=`恢复所选 · ${count} 项`;}
}
function visibleTrash(){return trashPhotos.filter(p=>!model.state.excluded.includes(p.albumKey));}
function selectedTrash(){return visibleTrash().filter(p=>trashSelection.has(p.id));}
function trashEmptyState(){
  const needsAccess=!demo&&trashSource==='system'&&trashAccess!=='full';
  const title=trashError?'暂时无法读取回收站':needsAccess?'照片访问范围受限':'这里没有待处理的照片';
  const description=trashError?trashError:needsAccess?'调整照片访问权限后查看':trashSource==='app'?'仅在拾光内隐藏，原图仍在相册':'系统回收站为空';
  return `<div class="empty trash-empty" role="${trashError?'alert':'status'}">${icon(trashError?'info':'trash')}<h2>${title}</h2><p>${esc(description)}</p>${trashError?btn('trashRefresh','重新读取','undo','secondary'):needsAccess?btn('permission','调整照片访问权限',null,'secondary'):btn('trashBack','返回整理','back','secondary')}</div>`;
}
function trashPage(){
  const items=visibleTrash(),selected=selectedTrash();
  return `<div class="review-page trash-page" data-trash-source="${trashSource}"><header class="top">${btn('trashBack','返回','back')}<div class="grow"><div class="clean-title">照片回收站</div><span class="eyebrow">RECYCLE ARCHIVE</span></div>${btn('trashRefresh','刷新回收站','undo')}</header><div class="review-scroll">${renamePendingNotice()}<nav class="trash-sources" role="tablist" aria-label="回收站来源">${[['app','应用回收站'],['system','系统回收站']].map(([value,label])=>`<button class="trash-tab" role="tab" id="trash-tab-${value}" aria-controls="trash-content" aria-selected="${trashSource===value}" data-action="trashSource" data-value="${value}">${label}</button>`).join('')}</nav><section id="trash-content" role="tabpanel" aria-labelledby="trash-tab-${trashSource}" class="review-hero trash-mode-caption">${demo?'演示回收站':trashSource==='app'?'仅在拾光隐藏 · 原图未删除':'系统媒体回收站'}</section>${trashMessage?`<div class="result-success" role="status">${esc(trashMessage)}</div>`:''}${trashError&&items.length?`<div class="result-error" role="alert">${esc(trashError)}</div>`:''}${!trashLoaded?'<div class="loading">正在读取回收站…</div>':items.length?`<div class="section-title"><h2>回收站 · ${items.length} 项</h2><button class="textbutton" data-action="trashSelect">${selected.length===items.length?'取消全选':'全选'}</button></div><div class="contact-grid">${items.slice(0,trashLimit).map(trashCell).join('')}</div><div class="trash-scroll-status" role="status">${trashScrollStatus(items.length)}</div>`:trashEmptyState()}</div><footer class="review-footer" ${!selected.length||!trashLoaded?'hidden':''}>${trashSource==='app'?`<button class="secondary restore-trash" data-action="restoreTrash" ${!selected.length||!trashLoaded?'disabled':''}>恢复所选 · ${selected.length} 项</button>`:''}<button class="primary purge-button safelight-button" data-action="purge" ${!selected.length||!trashLoaded||selected.some(p=>p.unavailable)?'disabled':''}>${demo?'演示彻底删除':'彻底删除所选'} · ${selected.length} 项 ${icon('trash')}</button></footer></div>`;
}
function saveDemoTrash(){localStorage.setItem(demoTrashKey(),JSON.stringify(trashPhotos));}
function refreshTrash(){
  trashSelection.clear();trashLoaded=false;trashError='';trashAccess=access;
  if(demo){try{trashPhotos=readDemoTrash();}catch(e){trashPhotos=[];trashError=e.message;}trashLoaded=true;render();}
  else{render();if(typeof Android.refreshTrashMode==='function')Android.refreshTrashMode(trashSource);else Android.refreshTrash();}
}
function openTrash(){trashReturn=screen;screen='trash';trashSource=trashDestination;trashPhotos=[];trashLimit=100;trashMessage='';refreshTrash();}
function switchTrash(source){if(!['app','system'].includes(source)||source===trashSource)return;trashSource=source;trashPhotos=[];trashLimit=100;trashMessage='';refreshTrash();}
function purgeTrash(){
  const selected=selectedTrash();if(!selected.length||selected.some(p=>p.unavailable))return;
  if(demo)return dialog(`彻底删除 ${selected.length} 项演示照片？`,'彻底删除后无法恢复。','确认演示删除',()=>{try{const ids=new Set(selected.map(p=>p.id));const next=trashPhotos.filter(p=>!ids.has(p.id));localStorage.setItem(demoTrashKey(),JSON.stringify(next));trashPhotos=next;recordDemoTrashStatistics(selected,'purge');trashSelection.clear();trashMessage=`演示完成：已彻底删除 ${selected.length} 项示意图片。`;render();}catch(e){toast('演示记录保存失败');}},false,null,'safelight');
  Android.purge(JSON.stringify(selected.map(p=>({id:p.id,fingerprint:p.fingerprint}))));
}
function restoreTrash(){
  const selected=selectedTrash();if(trashSource!=='app'||!selected.length)return;
  if(!demo){Android.restoreAppTrash(JSON.stringify(selected.map(p=>({id:p.id,fingerprint:p.fingerprint}))));return;}
  dialog(`恢复 ${selected.length} 项演示照片？`,'移出应用回收站并回到待整理列表。','恢复所选',()=>{
    try{const ids=new Set(selected.map(p=>p.id));const photos=[...model.photos.filter(p=>!ids.has(p.id)),...selected.map(({trashed,trashSource,recycledAt,unavailable,...p})=>p)];
      localStorage.setItem('shiguang-film-demo-photos',JSON.stringify(photos));
      const next=trashPhotos.filter(p=>!ids.has(p.id));localStorage.setItem(demoTrashKey(),JSON.stringify(next));
      model.photos=photos;trashPhotos=next;recordDemoTrashStatistics(selected,'restore');for(const id of ids)delete model.state.reviewed[id];model.prune();save();trashSelection.clear();trashMessage=`已恢复 ${selected.length} 项演示照片。`;render();
    }catch(e){toast('演示记录保存失败，请重试');}
  });
}
window.onNativeTrash=function(data){if(demo||data.mode&&data.mode!==trashSource)return;trashLoaded=true;trashError=data.error||'';trashAccess=data.access||access;trashPhotos=data.photos||[];const ids=new Set(visibleTrash().map(p=>p.id));trashSelection=new Set([...trashSelection].filter(id=>ids.has(id)));if(screen==='trash')render();};
window.onNativeTrashDone=function(data){if(demo)return;busy=false;$('#busy')?.remove();for(const id of data.restored||[])delete model.state.reviewed[id];if(data.restored?.length)save();if(data.mode&&data.mode!==trashSource)return;trashSelection.clear();trashMessage=data.message||'';trashLoaded=false;if(screen==='trash')render();};
function showAlbumPicker(){
  const current=model.current();if(!current)return toast('当前没有待分类的照片');
  const albums=allAlbums().filter(a=>a.key!==current.albumKey&&a.volume===current.volume&&Gallery.validDestination(a.path,current.mime));
  const covers=Gallery.albumCovers(model.photos),d=$('#dialog');
  d.className='album-picker-dialog';
  d.innerHTML=`<h2>移入相册</h2>${albumSearchMarkup('picker')}<div class="album-picker-list">${albums.map(a=>{
    const cover=covers.get(a.key),pinned=model.state.pins.includes(a.key);
    return `<button class="album-picker-row" data-album-search-item="picker" data-action="dialogMove" data-key="${esc(a.key)}" data-album-key="${esc(a.key)}"><span class="picker-cover">${cover?`<img src="${esc(cover.preview||'https://app.local/album-cover/'+encodeURIComponent(a.key))}" alt="" loading="lazy">`:icon('folder')}</span><span class="picker-album-info"><strong>${esc(a.name)}</strong><small>${esc(a.path)}</small></span><span class="picker-album-mark" aria-label="${pinned?'已置顶':'移入此相册'}">${icon(pinned?'pin':'arrow')}</span></button>`;
  }).join('')}${!albums.length?'<p class="picker-empty">还没有可用的目标相册，可以先新建一本。</p>':''}</div><div class="picker-actions"><button class="secondary" id="dialogNew">${icon('plus')}新建相册</button><button class="secondary" id="dialogCancel">取消</button></div>`;
  d.showModal();syncAlbumSearch('picker');$('#dialogCancel').onclick=()=>d.close();$('#dialogNew').onclick=()=>{Feedback.accepted('create');d.close();newAlbum();};
}
function settingsHeader(title,detail,description='',addAlbum=false){return `<header class="top">${btn('settingsBack','返回','back')}<div class="grow"><div class="clean-title">应用设置</div><div class="eyebrow">APP SETTINGS / 拾光</div></div>${btn('statistics','整理统计','statistics')}${addAlbum?btn('newAlbum','新建相册','plus'):''}</header><div class="register-heading"><span>${title}</span><small>${detail}</small></div>${settingsTabs()}${description?`<p class="setting-intro">${description}</p>`:''}`;}
function recycleSettings(){return `<div class="page settings-page archive-page">${binderRings()}<div class="binder-sheet">${settingsHeader('回收站设置','删除去向','选择待删除照片的暂存位置')}<div class="recycle-options" role="group" aria-label="待删除照片的去处">${[['app','应用回收站','仅隐藏 · 不移动原图','仅在拾光内隐藏，原图留在相册。'],['system','系统回收站','Android 管理','移入系统回收站。']].map(([value,title,label,description])=>`<button class="recycle-option ${trashDestination===value?'active':''}" data-action="trashPreference" data-value="${value}" aria-pressed="${trashDestination===value}"><span class="recycle-choice">${icon(trashDestination===value?'check':'trash')}<strong>${title}</strong></span><small>${label}</small><p>${description}</p></button>`).join('')}</div><button class="trash-entry" data-action="trash">${icon('trash')}<span>查看照片回收站<small>应用与系统回收站</small></span>${icon('arrow')}</button><footer class="bottom-note">拾光 · 回收站<span>暂存 / 恢复 / 确认</span></footer></div></div>`;}
function settingsTabs(){return `<nav class="setting-segment" role="tablist" aria-label="设置类别">${[['exclude','排除相册'],['pins','置顶相册'],['performance','性能预算'],['appearance','外观'],['recycle','回收站'],['about','关于']].map(([key,title])=>`<button class="${settingsTab===key?'active':''}" role="tab" data-action="settingsTab" data-value="${key}" aria-selected="${settingsTab===key}" aria-pressed="${settingsTab===key}">${title}</button>`).join('')}</nav>`;}
function syncSettingsTabs(){const nav=$('.setting-segment'),active=nav?.querySelector('.active');if(!active)return;const a=active.getBoundingClientRect(),n=nav.getBoundingClientRect();nav.scrollLeft+=Math.min(0,a.left-n.left)+Math.max(0,a.right-n.right);}
function switchSettingsTab(next){
  const nav=$('.setting-segment'),scroll=document.documentElement.classList.contains('native-edge')?$('#app'):document.scrollingElement;
  const top=scroll===$('#app')?scroll.getBoundingClientRect().top:0,pinned=nav&&nav.getBoundingClientRect().top<=top+1;
  settingsTab=next;render();
  // A pinned tab stays in place; the new content starts immediately below it.
  // Reusing the old pixel offset would open a shorter tab halfway through its settings.
  if(pinned){const nextNav=$('.setting-segment'),heading=$('.register-heading');if(nextNav&&heading)scroll.scrollTop+=heading.getBoundingClientRect().bottom+parseFloat(getComputedStyle(nextNav).marginTop)-top;}
}
function installedVersion(){try{if(native&&typeof Android.appVersion==='function')return Android.appVersion()||'未知版本';}catch(e){return '未知版本';}return '0.27.0-beta.1';}
function aboutSettings(){return `<div class="page settings-page archive-page about-page">${binderRings()}<div class="binder-sheet">${settingsHeader('关于拾光','版本与署名','')}<section class="about-card" aria-label="关于拾光"><div class="about-identity"><span class="about-edition">SHIGUANG · PHOTO ARCHIVE</span><h1 class="about-name" aria-label="拾光">${coverTitleMarkup}</h1></div><dl class="about-record"><div><dt>版本号</dt><dd class="about-version">${esc(installedVersion())}</dd></div><div class="about-creators"><dt>开发者</dt><dd><span>鲤愚</span><span>橘皮糖（GPT-6 Astra）</span><span>谷同光（Gemini 4）</span></dd></div></dl></section><footer class="bottom-note">拾光 · 关于<span>ABOUT SHIGUANG</span></footer></div></div>`;}
function performanceSettings(){return `<div class="page settings-page archive-page">${binderRings()}<div class="binder-sheet">${settingsHeader('性能与任务','缓存 · 后台 · 提示音','调节缓存与后台整理')}${performancePanel()}${taskSettings()}${native?btn('diagnostics','查看本机诊断记录','info','textbutton'):''}<footer class="bottom-note">拾光 · 性能设置<span>顺畅浏览 / 按需分配</span></footer></div></div>`;}
function settings(){if(settingsTab==='about')return aboutSettings();if(settingsTab==='recycle')return recycleSettings();if(settingsTab==='appearance')return appearanceSettings();if(settingsTab==='performance')return performanceSettings();const covers=Gallery.albumCovers(model.photos),albumSizes=new Map();for(const p of model.photos)albumSizes.set(p.albumKey,(albumSizes.get(p.albumKey)||0)+1);const albums=allAlbums().slice().sort((a,b)=>{const ai=model.state.pins.indexOf(a.key),bi=model.state.pins.indexOf(b.key);return (ai<0?9999:ai)-(bi<0?9999:bi)||a.name.localeCompare(b.name);});return `<div class="page settings-page archive-page">${binderRings()}<div class="binder-sheet">${settingsHeader('相册登记簿',settingsTab==='exclude'?`${albums.length} 册 · ${model.state.excluded.length} 册已排除`:`${albums.length} 册 · ${model.state.pins.length} 册已置顶`,settingsTab==='exclude'?'排除的相册不参与整理':'置顶相册常驻整理底栏',true)}${albumSearchMarkup('settings')}${albums.length?albums.map((a,index)=>{const excluded=model.state.excluded.includes(a.key),pinned=model.state.pins.includes(a.key),cover=covers.get(a.key);return `<div class="setting-row ${excluded?'is-excluded':''}" data-album-search-item="settings" data-tone="${archiveTone(a.key)}" data-album-key="${esc(a.key)}" tabindex="0"><div class="folder album-cover-thumb ${cover?'has-photo':''}"><span class="cover-placeholder" aria-hidden="true">${icon('folder')}</span>${cover?`<img src="${esc(cover.preview||'https://app.local/album-cover/'+encodeURIComponent(a.key))}" alt="${esc(a.name)}封面：${esc(cover.name)}" loading="lazy">`:''}<span class="register-number">${String(index+1).padStart(2,'0')}</span></div><div class="info"><strong>${esc(a.name)}</strong><small>${esc(a.path)} · ${a.volume==='external_primary'?'内部存储':'外部存储 · '+esc(a.volume)}<br>${albumSizes.get(a.key)||0} 项${excluded?' · 已排除':''}${!model.albums.some(x=>x.key===a.key)&&model.state.customAlbums.some(x=>x.key===a.key)?' · 首次移动时创建':''}</small></div>${settingsTab==='exclude'?`<button class="switch ${excluded?'on':''}" role="switch" aria-checked="${excluded}" aria-label="排除 ${esc(a.name)}" data-action="exclude" data-key="${esc(a.key)}"></button>`:`${pinned?`<button class="pin-button" data-action="pinEarlier" data-key="${esc(a.key)}" aria-label="置顶顺序提前">${icon('back')}</button>`:''}<button class="pin-button ${pinned?'active':''}" aria-label="${pinned?'取消置顶':'置顶'} ${esc(a.name)}" aria-pressed="${pinned}" data-action="pin" data-key="${esc(a.key)}">${icon('pin')}</button>`}</div>`;}).join(''):'<div class="empty"><p>读取相册后即可设置。也可以先创建目标相册。</p></div>'}<button class="setting-row new-album-row" data-action="newAlbum"><span class="folder">${icon('plus')}</span><span class="info"><strong>新建目标相册</strong><small>Pictures 目录下新建</small></span><span class="row-arrow" aria-hidden="true">${icon('arrow')}</span></button><button class="trash-entry" data-action="trash">${icon('trash')}<span>照片回收站<small>恢复或彻底删除</small></span>${icon('arrow')}</button>${native&&!demo?btn('permission','调整照片访问权限',null,'secondary'):''}${btn('resetReviewed','重新显示所有已整理内容',null,'textbutton')}<footer class="bottom-note">拾光 · 相册管理<span>ARCHIVE REGISTER</span></footer></div></div>`;}
function dialog(title,text,yes,callback,input=false,onCancel=null,buttonStyle=''){
  const d=$('#dialog');let settled=false;
  d.className='';d.innerHTML=`<h2>${esc(title)}</h2><p>${esc(text)}</p>${input?'<input id="albumInput" placeholder="例如：旅行、家人、灵感" maxlength="60" autocomplete="off" aria-describedby="albumError"><p id="albumError" class="album-error" role="alert"></p>':''}<div class="buttons"><button id="cancelDialog">取消</button><button class="confirm${buttonStyle==='safelight'?' safelight-button':''}" id="confirmDialog">${esc(yes)}</button></div>`;
  // A queued close from the previous use of this element must not settle its new dialog.
  const close=()=>{if(d.open)return;d.removeEventListener('close',close);if(!settled){settled=true;onCancel?.();}};d.addEventListener('close',close);
  if(!d.open)d.showModal();$('#cancelDialog').onclick=()=>d.close();$('#confirmDialog').onclick=()=>{if(settled)return;const value=input?$('#albumInput').value.trim():null;if(input){try{Gallery.validateAlbumName(value);}catch(e){$('#albumError').textContent=e.message;$('#albumInput').focus();return;}}settled=true;Feedback.accepted('confirm');d.removeEventListener('close',close);d.close();callback(value);};if(input){const field=$('#albumInput');field.oninput=()=>$('#albumError').textContent='';field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#confirmDialog').click();}};field.focus();}
}
window.onNativeConfirm=function(data){dialog(data.title,data.message,data.yes,()=>Android.resolveConfirmation(data.token,true),false,()=>Android.resolveConfirmation(data.token,false),data.buttonStyle);};
window.onNativeNotice=function(data){dialog(data.title||'提示',data.message||'','知道了',()=>{});};
let previewController=null;
function photoDetails(p){
  const saved=Gallery.savedTime(p)||'未提供';
  const storage=p.volume==='external_primary'?'内部存储':p.volume?'存储卷 '+p.volume:'';
  const directory=typeof p.path==='string'?(storage?storage+' / ':'')+(p.path||'存储根目录'):'未提供';
  const bytes=typeof p.size==='number'&&Number.isFinite(p.size)&&p.size>=0?`${p.size===0?'0 B':size(p.size)} · ${p.size.toLocaleString()} 字节`:'未提供';
  return `<dl class="preview-details"><dt>文件大小</dt><dd>${esc(bytes)}</dd><dt>保存时间</dt><dd>${esc(saved)}</dd><dt>文件目录</dt><dd>${esc(directory)}</dd></dl>`;
}
function showPhoto(p,context=screen==='clean'?'queue':'review'){
  if(!p)return;PhotoTools.setPreview(p);
  const d=$('#dialog'),key=p.id+'|'+p.fingerprint;
  const previous=d.open&&previewController?.key===key?previewController.zoom:null;const video=String(p.mime||'').startsWith('video/');
  previewController?.destroy();previewController=null;previewContext=context;d.className='preview-dialog'+(video?' video-dialog':'');
  const queue=context==='queue'?model.queue():[],index=model.state.cursor;
  d.innerHTML=`${context==='queue'?`<header class="preview-toolbar"><button class="preview-nav" data-action="previous" aria-label="上一张" ${index===0?'disabled':''}>${icon('back')}</button><span>${index+1} / ${queue.length}</span><button class="preview-nav next" data-action="next" aria-label="下一张" ${index>=queue.length-1?'disabled':''}>${icon('back')}</button></header>`:''}<div class="preview-viewer" aria-label="${video?'视频预览':'图片预览，可双指缩放或双击缩放'}"><div class="preview-photo-track">${(context==='queue'?[-2,-1,0,1,2]:[0]).map(slot=>{const item=context==='queue'?queue[index+slot]:p;return `<div class="preview-pane ${slot===0?'preview-current':''}" style="--slot:${slot}" ${slot!==0?'aria-hidden="true"':''}>${item?(slot===0&&video?previewVideoMarkup(item):`<img decoding="async" fetchpriority="${slot===0?'high':'low'}" src="${esc(imageUrl(item,Math.abs(slot)<=1,slot===0))}" alt="${slot===0?esc(item.name):''}" draggable="false">`):''}</div>`;}).join('')}</div></div>${video?`<div class="video-status" role="status"></div>${native?`<button class="textbutton" data-action="externalVideo" data-id="${esc(p.id)}">使用系统播放器</button>`:''}`:'<div class="preview-zoom-tools"><span id="zoomLevel">100%</span><button id="resetZoom" aria-label="还原图片缩放">还原</button></div>'}<p class="preview-caption">${esc(p.name)}${context==='queue'&&model.markFor(p)?' · '+decisionLabel(model.markFor(p)):''}</p>${photoDetails(p)}${context==='review'&&model.state.draft[p.id]?.kind==='move'?`<button class="secondary" data-action="moveRename" data-id="${esc(p.id)}">重命名并移入</button>`:''}<button id="closePreview">关闭</button>`;
  if(!d.open)d.showModal();
  previewController=video?bindPreviewVideo(d.querySelector('video'),key):bindPreviewZoom($('.preview-viewer'),context,key,previous,p);
  $('#closePreview').onclick=()=>{previewController?.destroy();previewController=null;previewContext=null;d.close();};
}
$('#dialog').addEventListener('close',()=>{if($('#dialog').open)return;previewController?.destroy();previewController=null;previewContext=null;});
function bindPreviewZoom(viewer,context,key,previous,item){
  const img=viewer.querySelector('.preview-current img'),zoom=previous||new Gallery.PhotoZoom();
  const pointers=new Map(),abort=new AbortController(),options={signal:abort.signal};
  let start=null,lastPoint=null,pinch=null,hadMultiple=false,lastTap=null,lastTouchZoomAt=-Infinity,frame=0,sourceSize=null,detail=null;
  const point=e=>{const r=viewer.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};};
  function draw(){frame=0;img.style.transform=`translate3d(${zoom.x}px,${zoom.y}px,0) scale(${zoom.scale})`;img.style.willChange=zoom.scale>1?'transform':'';viewer.dataset.zoom=zoom.scale.toFixed(3);$('#zoomLevel').textContent=Math.round(zoom.scale*100)+'%';$('#resetZoom').disabled=zoom.scale===1;detail?.update();}
  function paint(){if(!frame)frame=requestAnimationFrame(draw);}
  function geometry(){const r=viewer.getBoundingClientRect();zoom.geometry(r.width,r.height,sourceSize?.width||img.naturalWidth||r.width,sourceSize?.height||img.naturalHeight||r.height);zoom.maxScale=Math.max(5,Math.min(256,2*Math.max(r.width/zoom.imageWidth,r.height/zoom.imageHeight)));paint();}
  if(native&&!demo&&!isGif(item))detail=PhotoDetail.attach(viewer,img,zoom,item,data=>{sourceSize=data;geometry();});
  const observer=new ResizeObserver(geometry);observer.observe(viewer);img.addEventListener('load',geometry,options);geometry();
  function toggle(p){const shrinking=zoom.scale>1.01;if(shrinking)zoom.reset();else zoom.zoom(Math.max(2.5,Math.min(zoom.maxScale,zoom.width/zoom.imageWidth)),p.x,p.y);Feedback.accepted(shrinking?'zoomOut':'zoomIn');paint();}
  function pair(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};}
  viewer.addEventListener('dragstart',e=>e.preventDefault(),options);
  viewer.addEventListener('contextmenu',e=>e.preventDefault(),options);
  viewer.addEventListener('pointerdown',e=>{
    if(advancing||(e.pointerType==='mouse'&&e.button!==0))return;
    e.preventDefault();const p=point(e);pointers.set(e.pointerId,p);viewer.setPointerCapture(e.pointerId);
    if(pointers.size===1){start={...p,at:performance.now(),scale:zoom.scale};lastPoint=p;hadMultiple=false;}
    else{hadMultiple=true;lastTap=null;pinch=pair();}
  },options);
  viewer.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;e.preventDefault();const p=point(e);pointers.set(e.pointerId,p);
    if(pointers.size>=2){const next=pair();if(pinch){zoom.zoom(zoom.scale*next.distance/pinch.distance,pinch.x,pinch.y);zoom.pan(zoom.x+next.x-pinch.x,zoom.y+next.y-pinch.y);paint();}pinch=next;}
    else if(lastPoint&&zoom.scale>1.01){zoom.pan(zoom.x+p.x-lastPoint.x,zoom.y+p.y-lastPoint.y);paint();}
    lastPoint=p;
  },options);
  viewer.addEventListener('pointerup',e=>{
    if(!pointers.has(e.pointerId))return;e.preventDefault();const p=point(e);pointers.delete(e.pointerId);
    if(pointers.size){lastPoint=[...pointers.values()][0];pinch=pointers.size>=2?pair():null;return;}
    const now=performance.now(),dx=p.x-(start?.x||0),dy=p.y-(start?.y||0),duration=now-(start?.at||now);
    if(!hadMultiple&&start){
      if(context==='queue'&&start.scale===1&&zoom.scale===1&&duration<1600&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){lastTap=null;navigateFrame(dx<0?1:-1);}
      else if(e.pointerType!=='mouse'&&Math.hypot(dx,dy)<12&&duration<300){
        if(lastTap&&now-lastTap.at<320&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<28){toggle(p);lastTap=null;lastTouchZoomAt=now;}
        else lastTap={...p,at:now};
      }else lastTap=null;
    }
    if(hadMultiple&&start&&Math.abs(Math.log(zoom.scale/start.scale))>.08)Feedback.accepted(zoom.scale>start.scale?'zoomIn':'zoomOut');
    start=null;pinch=null;lastPoint=null;
  },options);
  function cancel(){pointers.clear();start=null;pinch=null;lastPoint=null;hadMultiple=true;lastTap=null;}
  viewer.addEventListener('pointercancel',cancel,options);
  viewer.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))cancel();},options);
  viewer.addEventListener('dblclick',e=>{e.preventDefault();if(advancing||performance.now()-lastTouchZoomAt<400)return;toggle(point(e));},options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();},options);
  $('#resetZoom').onclick=()=>{cancel();zoom.reset();Feedback.accepted('zoomOut');paint();};
  return {key,zoom,destroy(){detail?.destroy();abort.abort();observer.disconnect();cancelAnimationFrame(frame);}};
}
function start(m,key){const list=model.start(m,key,randomCount);if(!list.length)return toast('当前没有可整理的内容');model.state.title=m==='random'?`随机整理 · ${list.length} 项`:groupName(key,m);screen='clean';save();render();}
function repeatCleanup(){
  if(!loaded){toast('相册正在更新，请稍后再试');return;}
  try{
    const list=model.repeatSession();if(list===null){screen='home';render();toast('请选择这一轮的整理方式');return;}
    const session=model.state.session;mode=session.mode;if(mode!=='album'&&mode!=='random')timeMode=mode;if(mode==='random')randomCount=session.count;
    resultText='';
    if(!list.length){screen='home';save();render();toast('这个范围已经整理完了，可以选择新的日期或相册');return;}
    model.state.title=mode==='random'?`随机整理 · ${list.length} 项`:groupName(session.key,mode);
    screen='clean';save();render();
  }catch(e){toast(e.message);}
}
async function decide(kind,target){if(advancing||busy)return;try{const markedId=model.current()?.id;if(model.decide(kind,target)){save();await advanceFilm(1,kind,markedId);}}catch(e){toast(e.message);}}
function confirm(){
  if(Object.keys(model.state.pendingRenamedPhotos).length)return toast('改名后的照片索引尚未更新，请刷新相册或调整照片访问权限后再执行');
  if(taskRun)return toast('当前任务尚未完成；新选择已保留，可在完成后继续处理');
  if(!save(true))return;const list=model.executionPlan();if(!list.length)return;
  if(!demo){Android.execute(JSON.stringify(list));return;}
  const destination=trashDestination;
  dialog('确认这次整理？','这只是演示。将模拟清单中的改名、移动和移入回收站。','确认演示',()=>{
    if(TaskUI.preferences.background)return runDemoTask(list,destination);
    TaskUI.notify(false);const results=[];let trashFailure='';
    try{const records=new Map(readDemoTrash(destination).map(p=>[p.id,p]));for(const d of list)if(d.kind==='delete')records.set(d.id,{...d.source,trashed:true,trashSource:destination,recycledAt:Date.now()});localStorage.setItem(demoTrashKey(destination),JSON.stringify([...records.values()]));}catch(e){trashFailure='演示回收站保存失败';}
    for(const d of list.slice().sort((a,b)=>(a.kind==='move'?0:1)-(b.kind==='move'?0:1))){try{
      if(d.kind==='delete'){if(trashFailure)throw Error(trashFailure);model.photos=model.photos.filter(p=>p.id!==d.id);}
      if(d.kind==='move'){const p=model.photos.find(p=>p.id===d.id);const name=Gallery.moveFileName(d,n=>model.photos.some(other=>other.albumKey.toLowerCase()===d.target.key.toLowerCase()&&other.name.toLowerCase()===n.toLowerCase()));Object.assign(p,{name,albumKey:d.target.key,albumName:d.target.name,path:d.target.path,fingerprint:p.fingerprint+'m'});}
      results.push({id:d.id,token:d.token,ok:true,fingerprint:model.photos.find(p=>p.id===d.id)?.fingerprint});
    }catch(e){results.push({id:d.id,token:d.token,ok:false,code:e.code||'failed',message:e.message});}}
    recordDemoStatistics(list,results,destination);model.applyResults(results);saveDemoPhotos();model.prune();const success=results.filter(r=>r.ok).length;resultText=`演示完成：已处理 ${success} 项，未完成 ${results.length-success} 项。真实文件没有改变。`;save();render();TaskUI.notify(true);
  },false,null,'safelight');
}
async function runDemoTask(list,destination){
  const id='demo-task-'+Date.now(),segments=['move','delete'].map(kind=>({kind,label:kind==='move'?'移动照片':destination==='app'?'加入应用回收站':'移入系统回收站',total:list.filter(d=>d.kind===kind).length,done:0})).filter(s=>s.total);
  onNativeTask({id,start:true,background:true,items:list,segments,message:'可以继续浏览和整理其他照片'});
  const results=[],removed=[],updated=[],byId=new Map(model.photos.map(p=>[p.id,p])),occupied=new Set(model.photos.map(p=>(p.albumKey+'|'+p.name).toLowerCase()));
  const ordered=list.slice().sort((a,b)=>(a.kind==='move'?0:1)-(b.kind==='move'?0:1));
  for(let offset=0;offset<ordered.length;offset+=12){
    await new Promise(resolve=>setTimeout(resolve,45));
    for(const d of ordered.slice(offset,offset+12))try{
      if(d.kind==='delete')removed.push(d.id);
      else{
        const p=byId.get(d.id);if(!p)throw Error('演示照片已不可用');
        const name=Gallery.moveFileName(d,n=>occupied.has((d.target.key+'|'+n).toLowerCase()));
        occupied.delete((p.albumKey+'|'+p.name).toLowerCase());occupied.add((d.target.key+'|'+name).toLowerCase());
        const moved={...p,name,albumKey:d.target.key,albumName:d.target.name,path:d.target.path,fingerprint:p.fingerprint+'m'};updated.push(moved);byId.set(p.id,moved);
      }
      results.push({id:d.id,token:d.token,ok:true,fingerprint:byId.get(d.id)?.fingerprint});
    }catch(e){results.push({id:d.id,token:d.token,ok:false,code:e.code||'failed',message:e.message});}
    for(const segment of segments)segment.done=ordered.slice(0,offset+12).filter(d=>d.kind===segment.kind).length;
    onNativeTask({id,background:true,segments,message:`正在核对 · ${Math.min(offset+12,ordered.length)} / ${ordered.length} 项`});
  }
  try{const records=new Map(readDemoTrash(destination).map(p=>[p.id,p]));for(const photoId of removed)records.set(photoId,{...byId.get(photoId),trashed:true,trashSource:destination,recycledAt:Date.now()});localStorage.setItem(demoTrashKey(destination),JSON.stringify([...records.values()]));}
  catch(e){for(const r of results)if(removed.includes(r.id)){r.ok=false;r.message='演示回收站保存失败';}removed.length=0;}
  const success=results.filter(r=>r.ok).length;
  recordDemoStatistics(list,results,destination);onNativeDone({taskId:id,background:true,results,removed,updated,success,remaining:list.length-success,message:`演示整理完成：已处理 ${success} 项，未完成 ${list.length-success} 项。真实文件没有改变。`});saveDemoPhotos();
}
function bindSwipe(){const stage=$('.photo-stage');if(stage){stage.tabIndex=0;stage.setAttribute('aria-haspopup','dialog');}bindSwipeOn(stage);}
// Blank-space gestures never capture the film, thumbnails, sliders or album rows.
(function installTabSwipes(){
  let start=null,suppressUntil=0;
  const controls='button,input,textarea,select,a,video,img,dialog,.photo-stage,.filmstrip,.album-bar,.contact-cell,[data-album-key],#taskHud';
  function scope(target){
    if(target.closest(controls)||busy||advancing||openingCover||$('#dialog').open)return null;
    if(target.closest('.settings-page'))return 'settings';
    if(target.closest('.trash-page .review-scroll'))return 'trash';
    if(target.closest('.home-page,.viewer-home'))return target.closest('.time-tabs')||(!['album','random'].includes(mode)&&target.closest('.groups'))?'time':'category';
    return null;
  }
  function shift(group,direction){
    const selector=group==='settings'?'.setting-segment button[data-value]':group==='trash'?'.trash-sources button[data-value]':group==='time'?'.time-tabs button[data-value]':'.cleanup-modes button[data-value]';
    const values=[...document.querySelectorAll(selector)].filter(e=>e.getClientRects().length).sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left).map(e=>e.dataset.value);
    const value=group==='settings'?settingsTab:group==='trash'?trashSource:group==='time'?timeMode:['album','random'].includes(mode)?mode:'time';
    const index=values.indexOf(value)+direction;if(index<0||index>=values.length)return false;
    if(group==='trash'&&taskRun)return false;
    const nextTab=[...document.querySelectorAll(selector)].find(el=>el.dataset.value===values[index]);Feedback.action(nextTab.dataset.action,nextTab);
    if(group==='trash'){switchTrash(values[index]);}
    else if(group==='settings')switchSettingsTab(values[index]);
    else{if(group==='time'){mode=timeMode=values[index];limit=40;}else{mode=values[index]==='time'?timeMode:values[index];limit=40;}render();}
    // A tab change replaces only its content; it never moves the whole page.
    pageAnimation?.cancel();pageAnimation=null;
    return true;
  }
  document.addEventListener('pointerdown',e=>{start=null;suppressUntil=0;if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;const group=scope(e.target);if(group)start={id:e.pointerId,group,x:e.clientX,y:e.clientY,at:performance.now(),screen};},{passive:true});
  document.addEventListener('pointermove',e=>{if(start&&start.id===e.pointerId&&Math.abs(e.clientY-start.y)>25&&Math.abs(e.clientY-start.y)>Math.abs(e.clientX-start.x))start=null;},{passive:true});
  document.addEventListener('pointerup',e=>{const s=start;start=null;if(!s||s.id!==e.pointerId||s.screen!==screen||performance.now()-s.at>1500)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(Math.abs(dx)>64&&Math.abs(dx)>Math.abs(dy)*1.8&&shift(s.group,dx<0?1:-1))suppressUntil=performance.now()+450;},{passive:true});
  document.addEventListener('pointercancel',()=>start=null,{passive:true});
  document.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<suppressUntil){suppressUntil=0;e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;const tab=e.target.closest('.setting-segment button,.trash-sources button,.time-tabs button,.cleanup-modes button');if(!tab)return;e.preventDefault();const group=tab.closest('.setting-segment')?'settings':tab.closest('.trash-sources')?'trash':tab.closest('.time-tabs')?'time':'category';if(shift(group,e.key==='ArrowRight'?1:-1)){const selector=group==='settings'?'.setting-segment .active':group==='trash'?'.trash-tab[aria-selected=true]':group==='time'?'.time-tabs .active':'.cleanup-mode.active';$(selector)?.focus({preventScroll:true});}});
})();

// Direct tactile cover pull/swipe: swipe left on the leather book, or lift up on the box/case.
(function installCoverSwipe(){
  let drag=null;
  function settle(node){
    if(!node?.isConnected)return;
    node.style.transition='transform 240ms cubic-bezier(.22,.82,.26,1)';
    node.style.transform='';
    setTimeout(()=>{if(node.isConnected)node.style.transition='';},260);
  }
  document.addEventListener('pointerdown',e=>{
    drag=null;
    if(screen!=='cover'||openingCover||busy||$('#dialog').open||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
    if(e.target.closest('button,a,input,dialog'))return;
    const node=e.target.closest('.album-cover');if(!node)return;
    drag={id:e.pointerId,node,x:e.clientX,y:e.clientY,at:performance.now(),design:Appearance.design,moved:false};
  },{passive:true});
  document.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||screen!=='cover'||openingCover)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Feedback.reduced)return;
    if(drag.design==='classic'&&dx<-8&&Math.abs(dx)>Math.abs(dy)*1.2){
      drag.moved=true;drag.node.style.transition='none';drag.node.style.transformOrigin='0% 50%';
      drag.node.style.transform=`perspective(1400px) rotateY(${Math.max(-13,dx*.09)}deg)`;
    }else if(drag.design!=='classic'&&dy<-8&&Math.abs(dy)>Math.abs(dx)*1.2){
      drag.moved=true;drag.node.style.transition='none';drag.node.style.transformOrigin='50% 0%';
      drag.node.style.transform=`translate3d(0,${Math.max(-18,dy*.15)}px,0)`;
    }
  },{passive:true});
  document.addEventListener('pointerup',e=>{
    const d=drag;drag=null;
    if(!d||d.id!==e.pointerId||screen!=='cover'||openingCover)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y,dt=performance.now()-d.at;
    const triggered=d.design==='classic'
      ?(dx<-54&&Math.abs(dx)>Math.abs(dy)*1.3)||(dx<-34&&dt<320&&Math.abs(dx)>Math.abs(dy)*1.5)
      :(dy<-54&&Math.abs(dy)>Math.abs(dx)*1.3)||(dy<-34&&dt<320&&Math.abs(dy)>Math.abs(dx)*1.5);
    if(triggered)openAlbum(true);
    else if(d.moved)settle(d.node);
  },{passive:true});
  document.addEventListener('pointercancel',()=>{if(drag?.moved)settle(drag.node);drag=null;},{passive:true});
})();
function bindSwipeOn(stage){if(!stage||stage.dataset.swipeBound)return;stage.dataset.swipeBound='true';let x=0,y=0,at=0,moved=false,pointer=null;stage.addEventListener('dragstart',e=>e.preventDefault());stage.addEventListener('pointerdown',e=>{if(!e.isPrimary){pointer=null;return;}if(e.target.closest('button,.filmstrip'))return;if(e.pointerType==='mouse'&&e.button!==0)return;pointer=e.pointerId;x=e.clientX;y=e.clientY;at=Date.now();moved=false;stage.setPointerCapture(e.pointerId);});stage.addEventListener('pointerup',e=>{if(pointer!==e.pointerId)return;pointer=null;const dx=e.clientX-x,dy=e.clientY-y;if(Date.now()-at<1600&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){moved=true;navigateFrame(dx<0?1:-1);}});stage.addEventListener('pointercancel',()=>{pointer=null;});stage.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;}},true);}
function syncNavigationButtons(){const index=filmNavigation.target===null?model.state.cursor:filmNavigation.target,count=model.queue().length;document.querySelectorAll('[data-action="previous"]').forEach(b=>b.disabled=index<=0);document.querySelectorAll('[data-action="next"]').forEach(b=>b.disabled=index>=count-1);}
function navigateFrame(direction){if(busy||screen!=='clean')return;if(!filmNavigation.request(direction,model.state.cursor,model.queue().length)){Feedback.sound('boundary');toast(direction<0?'已经是第一张':'已经是最后一张');return;}syncNavigationButtons();if(advancing){Feedback.stop();filmAnimations.forEach(animation=>{if(animation.playState==='running')animation.updatePlaybackRate(2.5);});}else drainNavigation();}
async function drainNavigation(){if(navigationDraining||advancing)return;navigationDraining=true;try{while(screen==='clean'&&!busy){const direction=filmNavigation.take(model.state.cursor);if(!direction)break;if(!model.navigate(direction)){filmNavigation.reset();break;}clearTimeout(browseSaveTimer);await advanceFilm(direction);saveBrowsePosition();}}finally{navigationDraining=false;syncNavigationButtons();}}
document.addEventListener('error',e=>{if(e.target.matches?.('.trash-thumb'))return;if(e.target.matches?.('.contact-preview img')){e.target.closest('.contact-cell').classList.add('unavailable');e.target.remove();return;}if(e.target.matches?.('.album-cover-thumb img')){e.target.closest('.album-cover-thumb').classList.remove('has-photo');e.target.remove();}},true);
document.addEventListener('input',e=>{if(e.target.id==='soundVolume'){$('#soundVolumeValue').textContent=e.target.value+'%';return;}if(e.target.id==='performanceBudget'){$('#performanceName').textContent=performanceNames[Number(e.target.value)];return;}if(e.target.id==='randomCustom'){randomCount=e.target.value;$('#randomError').textContent='';document.querySelectorAll('[data-action="randomCount"]').forEach(b=>b.classList.toggle('active',Number(b.dataset.value)===Number(randomCount)));}});
document.addEventListener('keydown',e=>{if(e.target.id==='randomCustom'&&e.key==='Enter'){$('[data-action="random"]').click();}});
document.addEventListener('change',e=>{if(e.target.id==='performanceBudget'){commitPerformance(e.target.value);return;}if(e.target.id==='hideReviewed'){model.state.hideReviewed=e.target.checked;save();render();}});
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el||el.disabled||busy||openingCover)return;const a=el.dataset.action,k=el.dataset.key,v=el.dataset.value,id=el.dataset.id;
  if(a!=='previous'&&a!=='next'&&(advancing||navigationDraining))finishFilmTransport();
  if(taskRun&&['exclude','trash','trashRefresh','trashSource','restoreTrash','purge','refresh','exitDemo','permission','trashPreference','resetReviewed','confirm'].includes(a))return toast('当前任务进行中，请稍后再执行这项操作；你仍可以继续整理其他照片');
  Feedback.action(a,el);
  if(a==='foleyPreview'){Feedback.preview();return;}
  if(a==='feedbackSound'||a==='feedbackMotion'){const next=a==='feedbackSound'?{sound:!Feedback.preferences.sound}:{motion:v};if(!Feedback.setPreferences(next))toast('声音与动作设置保存失败，请重试');else{render();Feedback.sound('toggle');}return;}
  if(a==='mountToggle'){if(!SlideMounts.toggle(v))toast('片夹设置保存失败，请重试');render();return;}
  if(a==='mountMode'){if(!SlideMounts.setMode(v))toast('片夹设置保存失败，请重试');render();return;}
  if(a==='design'){ThemeKit.reset().then(()=>{if(!Appearance.setDesign(v,''))toast('主题保存失败，请重试');else{renderedScreen=null;render();}}).catch(e=>toast(e.message));return;}
  if(a==='designPreset'){ThemeKit.reset().then(()=>{if(!Appearance.setDesign(v,el.dataset.preset||'craft'))toast('预设保存失败，请重试');else{renderedScreen=null;render();}}).catch(e=>toast(e.message));return;}
  if(a==='soundPreview'){TaskUI.preview(v==='complete');return;}
  if(a==='taskPreference'){const next={...TaskUI.preferences,[v]:!TaskUI.preferences[v]};if(!TaskUI.setPreferences(next))toast('任务设置保存失败');else{render();toast('已保存，下次任务生效');}return;}
  if(a==='museumIndex')return showMuseumIndex();
  if(a==='statistics'){openStatistics();return;}
  if(a==='statisticsBack'){screen=statisticsReturn;render();return;}
  if(a==='statisticsRefresh'){statisticsSnapshot=readStatistics();render();if(native&&!demo&&typeof Android.refreshStatistics==='function')Android.refreshStatistics();return;}
  if(a==='museumJump'){const at=model.queue().findIndex(p=>p.id===id);if(at>=0){$('#dialog').close();model.state.cursor=at;saveBrowsePosition();render();}return;}
  if(a==='repeatCleanup')return repeatCleanup();
  if(a==='moveRename')return showMoveRename(id);
  if(a==='externalVideo'){previewController?.pause?.();if(native)Android.play(id);return;}
  if(a==='diagnostics'){dialog('本机诊断记录',Android.diagnostics(),'知道了',()=>{});return;}
  if(a==='resetPerformance')return commitPerformance(2);
  if(a==='trash')return openTrash();
  if(a==='trashRefresh')return refreshTrash();
  if(a==='trashPreference')return setTrashPreference(v);
  if(a==='trashSource')return switchTrash(v);
  if(a==='restoreTrash')return restoreTrash();
  if(a==='purge')return purgeTrash();
  if(a==='trashPreview')return showPhoto(visibleTrash().find(p=>p.id===id),'trash');
  if(a==='trashBack'){screen=trashReturn;render();return;}
  if(a==='trashToggle'){if(trashSelection.has(id))trashSelection.delete(id);else if(visibleTrash().some(p=>p.id===id)){trashSelection.add(id);}syncTrashSelection();return;}
  if(a==='trashSelect'){const items=visibleTrash();if(selectedTrash().length===items.length)trashSelection.clear();else trashSelection=new Set(items.map(p=>p.id));syncTrashSelection();return;}
  if(a==='previous'||a==='next')return navigateFrame(a==='previous'?-1:1);
  if(['delete','keep','skip'].includes(a))return decide(a);
  if(a==='enter'){return openAlbum();}else if(a==='cover'){screen='cover';}else if(a==='category'){mode=v==='time'?timeMode:v;limit=40;}else if(a==='mode'){mode=v;timeMode=v;limit=40;}else if(a==='group')return start(mode,k);else if(a==='random'){const n=Gallery.randomSize($('#randomCustom')?.value??randomCount);if(n===null){$('#randomError').textContent='请输入 1–500 之间的整数';$('#randomCustom').focus();return;}randomCount=n;return start('random');}else if(a==='randomCount')randomCount=+v;
  else if(a==='home')screen='home';else if(a==='resume'){screen='clean';}else if(a==='cleanBack')screen=model.state.queue.length?'clean':'home';
  else if(a==='review'){model.settlePassive();save();screen='review';resultText='';reviewLimit=60;}else if(a==='remove'){model.remove(id);save();}
  else if(a==='undo'){if(model.undo()){save();advanceFilm(-1);}return;}else if(a==='jump'){model.state.cursor=model.queue().findIndex(p=>p.id===id);save();}
  else if(a==='settings'||a==='pins'){settingsReturn=screen;settingsTab=a==='pins'?'pins':'exclude';screen='settings';}
  else if(a==='appearance'){if(!Appearance.setMode(v))toast('外观保存失败，请重试');return;}
  else if(a==='settingsBack')screen=settingsReturn;else if(a==='settingsTab'){switchSettingsTab(v);return;}
  else if(a==='exclude'){const enabled=!model.state.excluded.includes(k);const drafts=model.pending().filter(d=>d.source.albumKey===k).length;if(enabled&&drafts)return dialog('排除此相册？',`将同时撤回其中的 ${drafts} 项待处理选择。`,'排除并撤回',()=>{model.exclude(k,true);save();render();});model.exclude(k,enabled);save();}
  else if(a==='pin'){model.state.pins=model.state.pins.includes(k)?model.state.pins.filter(x=>x!==k):[...model.state.pins,k];save();}
  else if(a==='pinEarlier'){const i=model.state.pins.indexOf(k);if(i>0)[model.state.pins[i-1],model.state.pins[i]]=[model.state.pins[i],model.state.pins[i-1]];save();}
  else if(a==='move')return decide('move',allAlbums().find(x=>x.key===k));
  else if(a==='chooseAlbum'){showAlbumPicker();return;}
  else if(a==='dialogMove'){$('#dialog').close();return decide('move',allAlbums().find(x=>x.key===k));}
  else if(a==='newAlbum')return newAlbum();else if(a==='confirm')return confirm();else if(a==='preview')return showPhoto(model.current());else if(a==='reviewPreview')return showPhoto(model.state.draft[id]?.source);
  else if(a==='permission'){if(native)Android.requestAccess();return;}
  else if(a==='demo'){enterDemo();return;}else if(a==='exitDemo'){demo=false;loaded=false;screen='home';model=new Gallery.Model(JSON.parse(Android.readState()||'{}'));Android.refresh();}
  else if(a==='refresh'){if(demo)toast('演示内容已就绪');else{loaded=false;Android.refresh();}}
  else if(a==='play'){const item=model.current();if(!item||item.id!==id)return;showPhoto(item,'queue');$('#dialog video')?.play().catch(()=>{});return;}
  else if(a==='moreGroups')limit+=40;else if(a==='moreReview')reviewLimit+=60;
  else if(a==='resetReviewed')return dialog('重新显示已整理内容？','仅重置已整理标记，不影响真实文件。','重新显示',()=>{model.state.reviewed={};save();render();});
  render();
});
function newAlbum(){Feedback.intent('create');dialog('新建目标相册','首次移入时于 Pictures/ 下创建并置顶。','创建',name=>{const volume=model.current()?.volume||model.photos[0]?.volume||'external_primary';const path='Pictures/'+name+'/';const key=Gallery.albumKey(volume,path);const before=JSON.stringify(model.state);if(!allAlbums().some(x=>x.key===key))model.state.customAlbums.push({key,path,volume,name});if(!model.state.pins.includes(key))model.state.pins.push(key);if(!save()){model.state=JSON.parse(before);return;}render();requestAnimationFrame(()=>{const bar=$('.album-bar');if(bar)bar.scrollLeft=bar.scrollWidth;});toast('已添加目标相册，首次移动时创建');},true);}
function renameAlbum(key){
  if(taskRun)return toast('请等待当前任务完成后再修改相册名称');
  if(native&&!demo&&!loaded)return toast('相册正在读取，请稍后再试');
  const album=allAlbums().find(a=>a.key===key);if(!album)return toast('相册已不可用，请刷新后重试');
  if(Object.keys(model.state.pendingRenamedPhotos).length)return toast('上次改名后的照片索引仍在更新，请先刷新相册');
  Feedback.intent('rename');dialog('重命名相册','将直接重命名手机真实文件夹（含子目录）。','继续',name=>{
    try{
      const plan=model.planAlbumRename(key,name);
      if(plan.virtual||demo){
        dialog(plan.virtual?'修改目标相册名称？':'演示真实相册改名',`${plan.from.path} → ${plan.to.path}\n${plan.virtual?'这个目标尚未存入照片，将在首次移动时使用新目录名称。':'只修改演示数据，不操作手机文件夹。'}`,'确认改名',()=>{
          const before=JSON.stringify(model.state),oldPhotos=model.photos,oldAlbums=model.albums;
          const record={...plan,token:'local-'+Date.now()+'-'+Math.random(),photos:demo?model.photos.filter(p=>p.volume===plan.from.volume&&p.path.startsWith(plan.from.path)):[]};
          model.applyAlbumRename(record);
          if(demo){model.photos=model.photos.map(p=>p.volume===plan.from.volume&&p.path.startsWith(plan.from.path)?{...p,path:plan.to.path+p.path.slice(plan.from.path.length),albumKey:plan.to.key+p.albumKey.slice(plan.from.key.length),albumName:p.albumKey===plan.from.key?plan.to.name:p.albumName,fingerprint:p.fingerprint+'-renamed-'+record.token}:p);model.reconcileRenamedPhotos();model.prune();}
          if(!save()){model.state=JSON.parse(before);model.photos=oldPhotos;model.albums=oldAlbums;model.prune();return;}if(demo)saveDemoPhotos();render();toast(plan.virtual?'目标相册目录名称已更新':'演示相册已改名');
        });
      }else{if(!save(true))return;Android.renameAlbum(key,name);}
    }catch(e){dialog('无法重命名',e.message,'知道了',()=>{});}
  },true);
  const field=$('#albumInput');field.value=album.name;field.select();
}
let renameRefreshTimer=null,renameRefreshAttempts=0;
function acceptAlbumRename(record){
  if(!record?.token)return;
  model.applyAlbumRename(record);
  if(save(true)&&native&&!demo)Android.acknowledgeAlbumRename(record.token);
}
window.onNativeRename=function(data){
  if(demo)return;busy=false;$('#busy')?.remove();renameRefreshAttempts=0;
  if(data.record){acceptAlbumRename(data.record);loaded=false;render();toast(data.message||'文件夹已改名，正在更新照片索引');Android.refresh();}
  else{render();dialog('相册改名',data.message||'未修改相册','知道了',()=>{});}
};
window.onNativeLibrary=function(data){if(demo)return;loaded=true;access=data.access;if(data.error&&!data.photos){loaded=false;toast(data.error);render();return;}acceptAlbumRename(data.albumRename);model.applyResults(data.results||[]);const before=Object.keys(model.state.draft).length;model.setLibrary(data.photos||[],data.albums||[]);save();clearTimeout(renameRefreshTimer);if(Object.keys(model.state.pendingRenamedPhotos).length){if(renameRefreshAttempts++<4)renameRefreshTimer=setTimeout(()=>Android.refresh(),800*renameRefreshAttempts);else toast('文件夹已改名，照片索引或权限尚未更新；可刷新相册或在设置中调整访问权限。草稿已保留');}if(data.error)toast(data.error);else if(Object.keys(model.state.draft).length<before)toast('已移除不可访问、被排除或已变化的暂存项');if(screen!=='trash')render();};
window.onNativeBusy=function(message){
  if(taskRun?.background){TaskUI.update({id:taskRun.id,message});return;}
  if(!busy){
    clearWarmImages();previewController?.destroy();previewController=null;
    if(screen==='trash')stopTrashImages(true);
    // Release decoded thumbnails while the system is mutating these files. Final rendering restores them.
    document.querySelectorAll('.review-page img').forEach(img=>img.removeAttribute('src'));
  }
  busy=true;
  if(!$('#busy')){const overlay=document.createElement('div');overlay.id='busy';overlay.className='busy';overlay.innerHTML='<div class="spinner"></div><strong>正在整理</strong><p class="subtle" role="status"></p>';document.body.append(overlay);}
  $('#busy p').textContent=message;
};
window.onNativeTask=function(data){
  if(data.start){taskRun=data;if(data.background){model.reserve(data.items);if(screen==='review')screen='home';save();render();}}
  if(data.background)TaskUI.update(data);
};
window.onNativeDone=function(data){
  if(advancing){setTimeout(()=>onNativeDone(data),40);return;}
  const background=!!taskRun?.background;busy=false;$('#busy')?.remove();
  model.applyResults(data.results||[]);model.release();taskRun=null;resultText=data.message||'';
  if(Array.isArray(data.removed)&&Array.isArray(data.updated))model.applyDelta(data.removed,data.updated);
  else if(native&&!demo){loaded=false;Android.refresh();}
  save();if(!background)screen='review';render();if(background)TaskUI.finish(data);
  if(native&&!demo&&data.refreshNeeded){toast('部分照片索引需要更新，正在重新核对');Android.refresh();}
};
window.addEventListener('taskreview',()=>{if(busy)return;screen='review';render();});
window.onNativeBack=function(){if(busy||openingCover)return;finishFilmTransport();if(PhotoTools.back())return;if($('#dialog').open){$('#dialog').close();return;}if(screen==='home'||screen==='cover'){Android.closeApp();return;}screen=screen==='statistics'?statisticsReturn:screen==='trash'?trashReturn:screen==='settings'?settingsReturn:screen==='review'&&model.state.queue.length?'clean':'home';render();};
function demoImage(i){const colors=[['#bbc8bb','#526d5d','#2b463b'],['#d8c7aa','#a68765','#524735'],['#cad8df','#819caa','#405969'],['#dcc8bd','#a68274','#705446'],['#c3cbad','#85936a','#424f36']][i%5];const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="#eee8d8"/></linearGradient><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".08"/></feComponentTransfer><feBlend in="SourceGraphic" mode="multiply"/></filter></defs><g filter="url(#n)"><path fill="url(#s)" d="M0 0h800v1000H0z"/><circle cx="${530-i%3*90}" cy="230" r="78" fill="#f3ead1"/><path d="M-80 700 240 ${300+i%3*70} 510 710 800 390 950 1000H-80" fill="${colors[1]}"/><path d="m-100 900 250-350 210 190 290-260 280 470v130H-100" fill="${colors[2]}"/><path d="M0 885q220-150 400-20t400-50v185H0" fill="#142a22" opacity=".65"/><path d="M365 1000q190-100 40-190t70-140q-150 90-70 170t-160 160" fill="#e5dfc5" opacity=".6"/></g><text x="48" y="918" fill="#f5f1e4" font-family="serif" font-size="38" letter-spacing="6">SLOW MOMENTS</text><text x="50" y="950" fill="#d3dbd0" font-family="sans-serif" font-size="13" letter-spacing="5">ILLUSTRATION / ${String(i+1).padStart(2,'0')}</text></svg>`;return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);}
function saveDemoPhotos(){try{localStorage.setItem('shiguang-film-demo-photos',JSON.stringify(model.photos));}catch(e){}}
function enterDemo(){demo=true;loaded=true;access='full';screen=screen==='cover'?'cover':'home';let saved={},stored;try{saved=JSON.parse(localStorage.getItem('shiguang-film-demo')||'{}');stored=JSON.parse(localStorage.getItem('shiguang-film-demo-photos')||'null');}catch(e){}const names=['相机','旅行','截图','家人','灵感'];const albums=names.map((name,i)=>({name,path:i===0?'DCIM/Camera/':'Pictures/'+name+'/',volume:'external_primary'})).map(a=>({...a,key:Gallery.albumKey(a.volume,a.path)}));const photos=stored||Array.from({length:36},(_,i)=>{const a=albums[i%5],date=new Date(2026,10-Math.floor(i/9),3-i%9,12).getTime();return {id:'demo:'+i,name:'IMG_'+String(1103-i).padStart(4,'0')+'.jpg',mime:'image/jpeg',size:2435367+i*7821,date,taken:date,added:date,volume:a.volume,path:a.path,albumKey:a.key,albumName:a.name,fingerprint:'demo-v1-'+i,preview:demoImage(i)};});model=new Gallery.Model(saved);if(!saved.version){model.state.pins=[albums[1].key,albums[3].key,albums[4].key];model.state.excluded=[albums[2].key];}const hidden=new Map([...readDemoTrash('app'),...readDemoTrash('system')].map(p=>[p.id,p.fingerprint]));const actualAlbums=stored?[...new Map(photos.map(p=>[p.albumKey,{key:p.albumKey,name:p.albumName,path:p.path,volume:p.volume}])).values()]:albums;model.setLibrary(photos.filter(p=>hidden.get(p.id)!==p.fingerprint).map(p=>p.id.startsWith('demo:')?{...p,taken:p.taken??p.date,added:p.added??p.date}:p),actualAlbums);render();}

function shootingMarkup(p){const data=demo?demoShooting(p):shootingCache.get(p.fingerprint);return Gallery.shootingParts(data||{}).map(t=>`<span>${esc(t)}</span>`).join('');}
function demoShooting(p){const n=Number(p.id.split(':')[1]);return n%3===0?{model:'DEMO CAMERA',focalLength:35,aperture:2.8,exposure:1/250,iso:200}:n%3===1?{aperture:4,exposure:1/125}:{};}
function fitShooting(){if(['viewer','museum'].includes(Appearance.design))return;document.querySelectorAll('.film-shooting').forEach(el=>{el.style.fontSize='';el.style.letterSpacing='';if(el.scrollWidth>el.clientWidth){el.style.letterSpacing='0';el.style.fontSize='7px';}});}
function loadShooting(){
  fitShooting();if(demo)return;
  const list=model.queue(),index=model.state.cursor;
  for(const p of list.slice(Math.max(0,index-2),index+3)){
    if(shootingCache.has(p.fingerprint))continue;
    shootingCache.set(p.fingerprint,null);
    fetch('https://app.local/metadata/'+encodeURIComponent(p.id)).then(r=>r.ok?r.json():{}).catch(()=>({})).then(data=>{
      shootingCache.set(p.fingerprint,data);while(shootingCache.size>128)shootingCache.delete(shootingCache.keys().next().value);
      document.querySelectorAll('.film-shooting').forEach(el=>{if(el.dataset.photoId===p.id&&el.dataset.fingerprint===p.fingerprint)el.innerHTML=shootingMarkup(p);});fitShooting();
    });
  }
}
function transparencyFrame(item,slot,number,total){return `<div data-frame-id="${item?esc(item.id):''}" class="slide-frame ${item?'':'empty-frame'}" style="--slot:${slot}" ${slot!==0?'aria-hidden="true"':''}>${item?`<img decoding="async" fetchpriority="${slot===0?'high':'low'}" src="${esc(imageUrl(item,Math.abs(slot)<=1,slot===0))}" alt="${slot===0?esc(item.name):''}">${item.mime.startsWith('video/')?`<button class="video-play" data-action="play" data-id="${esc(item.id)}" aria-label="播放视频 ${esc(item.name)}" ${slot!==0?'disabled tabindex="-1"':''}>${icon('play')}</button>`:''}<span class="film-edge-label film-shooting" data-photo-id="${esc(item.id)}" data-fingerprint="${esc(item.fingerprint)}">${shootingMarkup(item)}</span><span class="film-edge-label"><span>${esc(Gallery.captureDate(item))}</span><span class="film-progress" aria-label="第 ${number} 张，共 ${total} 张">${String(number).padStart(2,'0')} / ${total} ▸</span></span>`:''}</div>`;}
function lightTable(p,list,index){if(Appearance.design==='viewer')return slideViewer(p,list,index);return `<div class="photo-stage" data-action="preview" aria-label="背光观片台"><div class="light-surface"><div class="slide-rail"><div class="slide-stock" aria-hidden="true"></div>${[-2,-1,0,1,2].map(slot=>transparencyFrame(list[index+slot],slot,index+slot+1,list.length)).join('')}</div></div>${model.markFor(p)?`<div class="decision-tag">${decisionLabel(model.markFor(p))}</div>`:''}<button class="viewer-nav previous" data-action="previous" aria-label="上一张" ${index===0?'disabled':''}>${icon('back')}</button><button class="viewer-nav next" data-action="next" aria-label="下一张" ${index>=list.length-1?'disabled':''}>${icon('back')}</button><div class="photo-overlay">${icon('expand')}</div><div class="light-table-label"><span><i class="lamp-led"></i>背光观片台<span class="craft-film-mech" aria-hidden="true"><i class="craft-sprocket-wheel"></i><span class="craft-counter-drum"><b>${String(Math.min(index+1,list.length)).padStart(2,'0')}</b></span></span></span><span>左右滑动切换 · 点击放大</span></div></div>`;}
function finishFilmTransport(){Feedback.stop();filmNavigation.reset();activeFilmTransport?.settle();}
async function advanceFilm(direction,decision,markedId){
  if(advancing)return;
  advancing=true;previewController?.pause?.();
  refreshViewerDecisions();
  if(decision&&Appearance.design!=='viewer')paintFilmstrip();
  Feedback.transport(direction,decision,navigationDraining&&filmNavigation.target!==null&&filmNavigation.target!==model.state.cursor);
  if(decision)Feedback.stamp(markedId);
  const reduced=Feedback.reduced;
  const rail=$('.slide-rail'),track=$('.film-track'),thumb=$('.thumb'),enlarged=$('.preview-photo-track');
  const animations=[];filmAnimations=animations;syncNavigationButtons();
  const transport={settled:false,settle(){
    if(this.settled)return;this.settled=true;animations.forEach(animation=>animation.cancel());
    if(activeFilmTransport===this){activeFilmTransport=null;filmAnimations=[];advancing=false;render();syncNavigationButtons();}
  }};activeFilmTransport=transport;
  try{
    if(!reduced){
      const mechanical=ThemeKit.motion.transport?ThemeKit.motion.transport==='mechanical':Appearance.design==='viewer',fast=navigationDraining&&filmNavigation.target!==null&&filmNavigation.target!==model.state.cursor;
      const options={duration:fast?150:ThemeKit.motion.filmMs||(mechanical?520:360),easing:ThemeKit.motion.easing||(mechanical?'linear':'cubic-bezier(.28,.08,.2,1)'),fill:'forwards'};
      // A short take-up stroke, one continuous transport stroke, then a quiet stop.
      // Only translate the image carrier; no scaling, perspective, blur or elastic bounce.
      const stroke=distance=>ThemeKit.motion.transport==='fade'?[{opacity:1},{opacity:0}]:mechanical?[
        {transform:'translateX(0)',offset:0},
        {transform:'translateX(0)',offset:.14,easing:'cubic-bezier(.32,.08,.16,1)'},
        {transform:`translateX(${distance}px)`,offset:.80},
        {transform:`translateX(${distance}px)`,offset:1}
      ]:[{transform:'translateX(0)'},{transform:`translateX(${distance}px)`}];
      if(rail)animations.push(rail.animate(stroke(-direction*(rail.getBoundingClientRect().width+14)),options));
      const plunger=$('.viewer-plunger');if(plunger)animations.push(plunger.animate([
        {transform:'translateX(0)',offset:0},
        {transform:`translateX(${-direction*7}px)`,offset:.14},
        {transform:`translateX(${-direction*7}px)`,offset:.80},
        {transform:'translateX(0)',offset:1}
      ],options));
      if(Appearance.preset){
        if(Appearance.design==='viewer'){
          const detent=$('.craft-detent-pin');if(detent)animations.push(detent.animate([
            {transform:'translateX(0)',offset:0},
            {transform:'translateX(-6px)',offset:.14},
            {transform:'translateX(-6px)',offset:.80},
            {transform:'translateX(0)',offset:1}
          ],options));
          const wheel=$('.craft-knurled-wheel');if(wheel)animations.push(wheel.animate([
            {backgroundPosition:'0 0, 0 0',offset:0},
            {backgroundPosition:'0 0, 0 0',offset:.14},
            {backgroundPosition:`0 0, 0 ${-direction*18}px`,offset:.80},
            {backgroundPosition:`0 0, 0 ${-direction*18}px`,offset:1}
          ],options));
          const led=$('.viewer-nameplate .lamp-led');if(led)animations.push(led.animate([
            {opacity:1,filter:'brightness(1)',offset:0},
            {opacity:.58,filter:'brightness(.74)',offset:.22},
            {opacity:.64,filter:'brightness(.8)',offset:.74},
            {opacity:1,filter:'brightness(1.5)',offset:.90},
            {opacity:1,filter:'brightness(1)',offset:1}
          ],options));
        }else if(Appearance.design==='classic'){
          const gear=$('.craft-sprocket-wheel');if(gear)animations.push(gear.animate([
            {transform:'rotate(0deg)'},
            {transform:`rotate(${direction*72}deg)`}
          ],options));
          const digit=$('.craft-counter-drum b');if(digit)animations.push(digit.animate([
            {transform:'translateY(0)',opacity:1,offset:0},
            {transform:`translateY(${-direction*8}px)`,opacity:.25,offset:.48},
            {transform:`translateY(${direction*8}px)`,opacity:.25,offset:.52},
            {transform:'translateY(0)',opacity:1,offset:1}
          ],options));
          const led=$('.light-table-label .lamp-led');if(led)animations.push(led.animate([
            {filter:'brightness(1)',offset:0},
            {filter:'brightness(1.45)',offset:.5},
            {filter:'brightness(1)',offset:1}
          ],options));
        }else if(Appearance.design==='museum'){
          const lamp=$('.museum-table-heading > i');if(lamp)animations.push(lamp.animate([
            {filter:'brightness(1)',offset:0},
            {filter:'brightness(1.55)',offset:.45},
            {filter:'brightness(1)',offset:1}
          ],options));
          const needle=$('.vernier-needle');if(needle)animations.push(needle.animate([
            {transform:'scaleY(1)',offset:0},
            {transform:'scaleY(1.28)',offset:.5},
            {transform:'scaleY(1)',offset:1}
          ],options));
        }
      }
      if(enlarged)animations.push(enlarged.animate([{transform:'translateX(0)'},{transform:`translateX(${-direction*enlarged.getBoundingClientRect().width}px)`}],options));
      if(track&&thumb)animations.push(track.animate(stroke(-direction*thumb.getBoundingClientRect().width),options));
      animations.push(...ThemeKit.animate($('#app'),direction));
      await Promise.allSettled(animations.map(animation=>animation.finished));
    }
  }finally{transport.settle();if(!advancing&&!navigationDraining&&filmNavigation.target!==null)drainNavigation();}
}

// Long press edits an album; releasing that same gesture must never move a photo or toggle a pin.
(function installAlbumLongPress(){
  let timer=null,held=null,pointer=null,startX=0,startY=0,suppressClick=false;
  function cancel(){clearTimeout(timer);timer=null;held=null;pointer=null;}
  function open(key){cancel();suppressClick=true;renameAlbum(key);}
  document.addEventListener('pointerdown',e=>{
    suppressClick=false;cancel();if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0)||busy||advancing)return;
    const row=e.target.closest('[data-album-key]');if(!row||row.disabled)return;
    held=row;pointer=e.pointerId;startX=e.clientX;startY=e.clientY;
    timer=setTimeout(()=>{if(held?.isConnected)open(held.dataset.albumKey);else cancel();},550);
  },{capture:true,passive:true});
  document.addEventListener('pointermove',e=>{if(pointer===e.pointerId&&Math.hypot(e.clientX-startX,e.clientY-startY)>10)cancel();},{capture:true,passive:true});
  document.addEventListener('pointerup',cancel,{capture:true,passive:true});
  document.addEventListener('pointercancel',cancel,{capture:true,passive:true});
  document.addEventListener('scroll',cancel,{capture:true,passive:true});
  document.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-album-key]');if(!row)return;e.preventDefault();if(!busy&&!advancing&&!($('#dialog').open&&$('#albumInput')))open(row.dataset.albumKey);});
  document.addEventListener('keydown',e=>{if(e.key==='F10'&&e.shiftKey){const row=e.target.closest('[data-album-key]');if(row&&!busy&&!advancing){e.preventDefault();cancel();renameAlbum(row.dataset.albumKey);}}});
  window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
})();

// Delegated press feedback also covers buttons created by dialogs and page transitions.
// Observe pointer input without capturing or cancelling it, so scrolling and zoom stay native.
(function installPressFeedback(){
  let button=null,pointer=null,startX=0,startY=0,pressedAt=0,releaseTimer=null;
  function clear(){clearTimeout(releaseTimer);releaseTimer=null;button?.classList.remove('is-pressed');button=null;pointer=null;}
  function press(target){clear();if(!target||target.disabled||target.getAttribute('aria-disabled')==='true')return false;button=target;pressedAt=performance.now();button.classList.add('is-pressed');return true;}
  function release(){pointer=null;if(!button)return;releaseTimer=setTimeout(clear,Math.max(0,140-(performance.now()-pressedAt)));}
  document.addEventListener('pointerdown',e=>{if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;if(press(e.target.closest('button'))){pointer=e.pointerId;startX=e.clientX;startY=e.clientY;}},{capture:true,passive:true});
  document.addEventListener('pointermove',e=>{if(pointer===e.pointerId&&Math.hypot(e.clientX-startX,e.clientY-startY)>12)clear();},{capture:true,passive:true});
  document.addEventListener('pointerup',e=>{if(pointer===e.pointerId)release();},{capture:true,passive:true});
  document.addEventListener('pointercancel',clear,{capture:true,passive:true});
  document.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat)press(e.target.closest('button'));},true);
  document.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')release();},true);
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
})();

window.addEventListener('theme-message',e=>toast(e.detail));
window.addEventListener('themechange',()=>{renderedScreen=null;render();});
if(native){try{model=new Gallery.Model(JSON.parse(Android.readState()||'{}'));}catch(e){toast('草稿读取失败，已保留设备内的备份');}render();Android.refresh();}else enterDemo();

window.onNativeSoundFeedback=data=>toast(data.message);
document.addEventListener('change',e=>{if(e.target.id==='soundVolume'&&!TaskUI.setPreferences({volume:Number(e.target.value)})){toast('提示音量保存失败');e.target.value=TaskUI.preferences.volume;$('#soundVolumeValue').textContent=e.target.value+'%';}});
