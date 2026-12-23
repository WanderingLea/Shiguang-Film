/* Lens reflections overlap the paper perimeter, never the image aperture. */
function viewerCover(){return `<section class="album-cover viewer-cover"><div class="viewer-case-handle" aria-hidden="true"></div><div class="cover-sheen" aria-hidden="true"></div><div class="viewer-case-badge"><i class="viewer-case-led" aria-hidden="true"></i><small>SHIGUANG / OPTICAL VIEWER</small><h1 aria-label="拾光">${coverTitleMarkup}</h1><p>幻灯观片室</p><span>把记忆，一张张放进光里。</span></div><div class="viewer-case-latches" aria-hidden="true"><span class="viewer-case-seam"></span><i></i><i></i></div><button class="open-album" data-action="enter">开启观片室 ${icon('arrow')}</button><span class="cover-foot">私人影像 · 珍藏与检阅</span></section>`;}
function viewerHome(){
  const eligible=model.eligible(),pending=pendingCounts(),isTime=!['album','random'].includes(mode);
  return `<div class="page viewer-home"><header class="top"><div class="grow"><div class="brand">拾光<span class="edition">观片室</span></div><div class="eyebrow">THE SLIDE ROOM</div></div>${btn('cover','观片器封面','photo')}${btn('trash','照片回收站','trash')}${btn('settings','应用设置','settings')}</header><section class="viewer-home-intro"><div><span class="eyebrow">PRIVATE COLLECTION</span><h1>私人观片室</h1></div><div class="viewer-miniature" aria-hidden="true"><div class="mini-optic"><i></i></div><div class="mini-slot"></div><span>拾光 · VIEWER</span></div></section>${demo?`<div class="permission">演示片盒${native?' <button data-action="exitDemo">使用我的照片 →</button>':''}</div>`:''}${!loaded?'<div class="loading">正在准备片盒…</div>':access==='none'&&!demo?welcome():`${access==='partial'?'<div class="permission">当前仅显示已授权照片。<button data-action="permission">调整范围</button></div>':''}${renamePendingNotice()}<div class="home-library-summary"><div class="viewer-inventory"><span><b>${eligible.length.toLocaleString()}</b> 项待整理</span><span><i class="lamp-led"></i>观片器就绪</span></div>${statisticsEntry()}</div>${model.queue().length?`<button class="textbutton session-resume" data-action="resume">继续上次观片 · ${esc(model.state.title)} ${icon('arrow')}</button>`:''}${pending.list.length?`<button class="draft-banner" data-action="review">${icon('folder')}<span>${pending.list.length} 项整理选择待确认</span>${icon('arrow')}</button>`:''}<div class="section-title"><h2>选择一盒记忆</h2><span class="eyebrow">SLIDE INDEX</span></div><nav class="cleanup-modes" aria-label="清理方式">${[['time','按时间','日期索引'],['random','随机清理','随机装片'],['album','按相册','相册片盒']].map(([value,label,note])=>`<button class="cleanup-mode ${(value==='time'?isTime:mode===value)?'active':''}" data-action="category" data-value="${value}"><strong>${label}</strong><small>${note}</small></button>`).join('')}</nav>${isTime?`<nav class="time-tabs" aria-label="时间范围">${[['year','年'],['month','月'],['week','星期'],['day','天']].map(([value,label])=>`<button data-action="mode" data-value="${value}" class="${mode===value?'active':''}">按${label}</button>`).join('')}</nav>`:''}${mode==='album'?albumSearchMarkup('home'):''}<div class="groups viewer-boxes">${groupsHtml()}</div><div class="home-footer"><label class="view-toggle subtle"><input type="checkbox" id="hideReviewed" ${model.state.hideReviewed?'checked':''}>隐藏已整理</label>${btn('refresh','刷新片盒','undo','textbutton')}</div><button class="textbutton" data-action="settings">已排除 ${model.state.excluded.length} 个相册 ${icon('settings')}</button>`}<footer class="bottom-note">拾光 · 幻灯观片室<span>收藏 / 检阅 / 归档</span></footer></div>`;
}
function viewerDecision(item){
  const mark=model.markFor(item);
  if(!mark)return {kind:'none',text:'未处理'};
  const text=mark.kind==='move'?(mark.settled?'已移入 · ':'移入 · ')+(mark.target?.name||albumName(mark.target?.key)):
    (mark.settled?{delete:'已移入回收站',keep:'已保留',skip:'已跳过',reviewed:'已整理'}:{delete:'待删除',keep:'保留',skip:'跳过'})[mark.kind];
  return {kind:mark.kind==='reviewed'?'keep':mark.kind,text};
}
function viewerThumb(item,index){
  const status=viewerDecision(item),active=model.current()?.id===item.id;
  return `<button class="thumb viewer-thumb state-${status.kind} ${active?'active':''}" data-action="jump" data-id="${esc(item.id)}" data-index="${index}" aria-label="第 ${index+1} 张，${esc(item.name)}，${esc(status.text)}" title="${esc(status.text)}" ${active?'aria-current="true"':''}><span class="feed-mount" ${SlideMounts.attrs(item)}>${SlideMounts.decoration(item)}${photo(item).replace('loading="lazy"','loading="eager"')}<small>${String(index+1).padStart(2,'0')}</small><span class="feed-stamp" aria-hidden="true" ${status.kind==='none'?'hidden':''}>${status.kind==='none'?'':icon({delete:'trash',keep:'check',skip:'skip',move:'folder'}[status.kind])}</span></span></button>`;
}
function fitViewerThumb(img){
  if(!img?.matches('.viewer-thumb img')||!img.naturalWidth||!img.naturalHeight)return;
  const mount=img.closest('.feed-mount'),scale=Math.min(36/img.naturalWidth,25/img.naturalHeight);
  mount.style.width=(img.naturalWidth*scale+12)+'px';mount.style.height=(img.naturalHeight*scale+(SlideMounts.mode==='realistic'?20:13))+'px';
}
function fitViewerThumbs(){document.querySelectorAll('.viewer-thumb img').forEach(fitViewerThumb);SlideMounts.sync();}
document.addEventListener('load',event=>fitViewerThumb(event.target),true);
function refreshViewerDecisions(){
  if(Appearance.design!=='viewer')return;
  const list=model.queue();
  document.querySelectorAll('.viewer-thumb').forEach(button=>{
    const item=list[Number(button.dataset.index)];if(!item||item.id!==button.dataset.id)return;
    const status=viewerDecision(item);
    button.classList.remove('state-none','state-keep','state-delete','state-move','state-skip');button.classList.add('state-'+status.kind);
    button.title=status.text;button.setAttribute('aria-label',`第 ${Number(button.dataset.index)+1} 张，${item.name}，${status.text}`);
    const stamp=button.querySelector('.feed-stamp');stamp.hidden=status.kind==='none';stamp.innerHTML=status.kind==='none'?'':icon({delete:'trash',keep:'check',skip:'skip',move:'folder'}[status.kind]);
  });
}
function viewerFrame(item,slot,number,total){
  // The outer carrier keeps a constant transport pitch. Only the inner mount is fitted.
  return transparencyFrame(item,slot,number,total).replace(/(>)(<img.*)(<\/div>)$/s,(_,open,content,close)=>open+'<div class="adaptive-mount" '+(Appearance.design==='viewer'?SlideMounts.attrs(item):'')+'>'+(Appearance.design==='viewer'?SlideMounts.decoration(item):'')+content+'</div>'+close);
}
function slideViewer(p,list,index){
  const status=viewerDecision(p),position=Math.min(index+1,list.length);
  return `<div class="photo-stage mounted-viewer" data-action="preview" aria-label="幻灯观片器，左右滑动换片，点击放大"><div class="viewer-nameplate" aria-hidden="true"><strong>拾光</strong><span>SLIDE VIEWER</span><span class="craft-viewer-mech"><span class="craft-gate-detent"><i class="craft-detent-pin"></i></span><i class="craft-knurled-wheel"></i></span><i class="lamp-led"></i></div><div class="viewer-optics" aria-hidden="true"><i class="lens-edge lens-top"></i><i class="lens-edge lens-right"></i><i class="lens-edge lens-bottom"></i><i class="lens-edge lens-left"></i><i class="lens-corner corner-tl"></i><i class="lens-corner corner-tr"></i><i class="lens-corner corner-bl"></i><i class="lens-corner corner-br"></i></div><div class="light-surface"><div class="slide-rail"><div class="slide-stock" aria-hidden="true"></div>${[-2,-1,0,1,2].map(slot=>viewerFrame(list[index+slot],slot,index+slot+1,list.length)).join('')}</div></div><div class="viewer-feed-window filmstrip" aria-label="送片区，滚动查看照片与处理选择"><div class="film-track"></div></div><i class="viewer-plunger" aria-hidden="true"></i><div class="viewer-feed-progress" role="progressbar" aria-label="当前观片位置" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${position}"><i style="width:${100*position/Math.max(1,list.length)}%"></i></div><div class="viewer-feed-guide"><span class="current-feed-decision state-${status.kind}" title="${esc(status.text)}">${esc(status.text)}</span><span>${position} / ${list.length} 张</span></div><button class="viewer-nav previous" data-action="previous" aria-label="上一张" ${index===0?'disabled':''}>${icon('back')}</button><button class="viewer-nav next" data-action="next" aria-label="下一张" ${index>=list.length-1?'disabled':''}>${icon('back')}</button><div class="photo-overlay" aria-hidden="true">${icon('expand')}</div></div>`;
}

let viewerSurface=null,viewerSizeObserver=null,viewerFitRaf=0;
function fitViewerMounts(){
  viewerFitRaf=0;if(!viewerSurface?.isConnected)return;
  const optical=!!viewerSurface.closest('.mounted-viewer'),gap=optical?2:20,paperX=optical?26:12;
  const mountVertical=optical&&SlideMounts.mode==='realistic'?96:58;
  const availableWidth=Math.max(1,viewerSurface.clientWidth-gap),availableHeight=Math.max(1,viewerSurface.clientHeight-gap);
  viewerSurface.querySelectorAll('.adaptive-mount').forEach(mount=>{
    const img=mount.querySelector('img');if(!img)return;
    const nw=img.naturalWidth||4,nh=img.naturalHeight||3;
    const fit=Math.max(.001,Math.min((availableWidth-paperX*2)/nw,(availableHeight-mountVertical)/nh));
    const width=nw*fit,height=nh*fit;
    mount.style.width=Math.min(availableWidth,Math.max(optical&&SlideMounts.mode==='realistic'?164:110,width+paperX*2))+'px';mount.style.height=(height+mountVertical)+'px';
    mount.style.setProperty('--image-width',width+'px');mount.style.setProperty('--image-height',height+'px');
    // The mount geometry changes, never the typography or the image's aspect ratio.
  });
}
function syncViewerMounts(){
  const next=['viewer','museum'].includes(Appearance.design)?document.querySelector('.mounted-viewer .light-surface,.museum-stage .light-surface'):null;
  if(next!==viewerSurface){
    viewerSizeObserver?.disconnect();viewerSizeObserver=null;cancelAnimationFrame(viewerFitRaf);viewerSurface=next;
    if(next){
      const requestFit=()=>{if(!viewerFitRaf)viewerFitRaf=requestAnimationFrame(fitViewerMounts);};
      next.addEventListener('load',requestFit,true);
      viewerSizeObserver=new ResizeObserver(requestFit);viewerSizeObserver.observe(next);
    }
  }
  if(next)fitViewerMounts();SlideMounts.sync();
}
