/* Material feedback follows accepted actions. No pointer interception, no queued audio. */
window.Feedback=(()=>{
  'use strict';
  const key='shiguang-feedback-v1',themes=['classic','museum','viewer'];
  const cues=['press','tab','open','close','transport','keep','delete','move','undo','toggle','select','deselect','selectAll','clear','search','create','rename','pin','unpin','refresh','confirm','restore','zoomIn','zoomOut','details','share','edit','slider','boundary','shuffle'];
  const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)');
  const bridge=typeof Android!=='undefined'&&typeof Android.playInteractionSound==='function';
  let prefs={sound:true,volume:45,motion:'full'},audio=null,last=-1000,epoch=0,theme='classic',dialogIntent=null,quietDialogUntil=0;
  const buffers=new Map(),loading=new Map(),streams=new Set(),motions=new Set(),onElement=new WeakMap();
  function normalize(p){return {sound:typeof p?.sound==='boolean'?p.sound:true,volume:Number.isFinite(p?.volume)?Math.max(0,Math.min(100,Math.round(p.volume))):45,motion:['full','gentle','off'].includes(p?.motion)?p.motion:'full'};}
  try{prefs=normalize(JSON.parse(bridge?Android.readInteractionPreferences():localStorage.getItem(key)||'{}'));}catch(e){}
  const reduced=()=>prefs.motion!=='full'||reducedQuery.matches;
  function sync(){theme=themes.includes(Appearance.design)?Appearance.design:'classic';document.documentElement.dataset.feedbackMotion=prefs.motion==='off'?'off':reduced()?'gentle':'full';}
  function stop(){epoch++;for(const s of streams){try{s.stop();}catch(e){}}streams.clear();if(bridge)try{Android.stopInteractionSounds();}catch(e){}}
  function cancelMotion(){for(const a of motions)a.cancel();motions.clear();}
  function setPreferences(p){const next=normalize({...prefs,...p});try{if(bridge){if(!Android.setInteractionPreferences(next.sound,next.volume,next.motion))return false;}else localStorage.setItem(key,JSON.stringify(next));}catch(e){return false;}prefs=next;stop();cancelMotion();sync();return true;}
  async function prepare(){
    if(bridge||!audio)return;
    const current=theme;
    await Promise.all(cues.map(cue=>{const id=current+'_'+cue;if(buffers.has(id))return;if(loading.has(id))return loading.get(id);
      const job=(async()=>{try{let bytes;const embedded=window.SHIGUANG_FOLEY?.[id];if(embedded){const binary=atob(embedded);bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)).buffer;}else{const response=await fetch('sounds/'+id+'.wav');if(!response.ok)throw Error('Missing sound');bytes=await response.arrayBuffer();}buffers.set(id,await audio.decodeAudioData(bytes));}catch(e){}finally{loading.delete(id);}})();loading.set(id,job);return job;
    }));
  }
  function unlock(){if(bridge)return;try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});prepare();}catch(e){}}
  function sound(cue,preview=false){
    if(!cues.includes(cue)||document.hidden||prefs.volume===0||!preview&&!prefs.sound||[...document.querySelectorAll('video')].some(v=>!v.paused))return false;
    const now=performance.now();if(now-last<55)return false;
    if(bridge){last=now;try{Android.playInteractionSound(theme,cue);}catch(e){}return true;}
    if(!audio||audio.state!=='running')return false;
    const buffer=buffers.get(theme+'_'+cue);if(!buffer)return false;
    last=now;while(streams.size>=2){const old=streams.values().next().value;try{old.stop();}catch(e){}streams.delete(old);}
    const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buffer;gain.gain.value=prefs.volume/100;
    source.connect(gain).connect(audio.destination);source.onended=()=>{streams.delete(source);source.disconnect();gain.disconnect();};streams.add(source);source.start();return true;
  }
  async function preview(cue=document.getElementById('foleyCue')?.value||'transport'){
    if(!cues.includes(cue))cue='transport';
    stop();last=-1000;
    if(bridge){Android.previewInteractionSound(theme,cue);return;}
    unlock();const request=epoch;try{await audio?.resume();}catch(e){}await prepare();if(request!==epoch)return;
    if(!sound(cue,true))window.toast?.(prefs.volume===0?'互动音量为 0，请先调高滑块。':'声音尚未就绪，请再点一次试听。');
  }
  function animate(el,frames,options={}){
    if(!el?.isConnected||!el.animate||prefs.motion==='off'||document.hidden)return null;
    onElement.get(el)?.cancel();
    if(reduced()){frames=[{opacity:.82},{opacity:1}];options={...options,duration:100};}
    const a=el.animate(frames,{duration:240,easing:'cubic-bezier(.2,.75,.25,1)',...options});motions.add(a);onElement.set(el,a);
    const done=()=>{motions.delete(a);if(onElement.get(el)===a)onElement.delete(el);};a.finished.then(done,done);return a;
  }
  function press(el){
    // Animate the face/icon inside the control: the clickable rectangle never moves.
    if(el?.matches('.switch')||Boolean(Appearance.preset))return;
    const face=el?.querySelector('svg,.box-label,strong');if(face)animate(face,[{transform:'translateY(1.5px)',opacity:.78},{transform:'translateY(0)',opacity:1}],{duration:180});
  }
  function craftPulse(kind){
    if(!Appearance.preset||reduced())return;
    requestAnimationFrame(()=>{
      if(!Appearance.preset||reduced())return;
      if(theme==='classic'&&(kind==='tab'||kind==='pin'||kind==='refresh')){
        document.querySelectorAll('.binder-rings i').forEach((ring,i)=>animate(ring,[{filter:'brightness(1)'},{filter:'brightness(1.36)',offset:.45},{filter:'brightness(1)'}],{duration:240,delay:i*35}));
      }else if(theme==='museum'&&(kind==='tab'||kind==='refresh')){
        const knob=document.querySelector('.craft-catalog-rod i');if(knob)animate(knob,[{transform:'rotate(0deg)'},{transform:'rotate(90deg)'}],{duration:260,easing:'cubic-bezier(.22,.8,.28,1)'});
      }else if(theme==='viewer'&&(kind==='tab'||kind==='refresh')){
        const optic=document.querySelector('.viewer-miniature .mini-optic');if(optic)animate(optic,[{filter:'brightness(1)'},{filter:'brightness(1.28)',offset:.42},{filter:'brightness(1)'}],{duration:240});
      }
    });
  }
  const tabs=new Set(['settingsTab','category','mode','trashSource','mountMode']);
  const silent=new Set(['enter','previous','next','delete','keep','skip','move','dialogMove','undo','soundPreview','foleyPreview','feedbackSound','feedbackMotion','preview','reviewPreview','trashPreview','play','newAlbum','chooseAlbum','museumIndex','moveRename','diagnostics','confirm','purge','restoreTrash']);
  const opens=new Set(['group','random','resume','settings','pins','statistics','review','trash']);
  const closes=new Set(['home','settingsBack','trashBack','statisticsBack','cleanBack','cover']);
  const toggles=new Set(['exclude','pin','mountToggle','taskPreference','trashPreference','appearance','design','designPreset']);
  const dialogCues={newAlbum:'create',chooseAlbum:'open',museumIndex:'details',moveRename:'rename',diagnostics:'details',confirm:'confirm',purge:'delete',restoreTrash:'restore',preview:'zoomIn',reviewPreview:'zoomIn',trashPreview:'zoomIn',play:'open'};
  function intent(cue){dialogIntent={cue,until:performance.now()+500};}
  function accepted(cue){quietDialogUntil=performance.now()+120;sound(cue);}
  function action(action,el){
    unlock();press(el);
    if(action==='move'&&el?.classList.contains('album-chip')&&!reduced()){el.classList.remove('feedback-file');requestAnimationFrame(()=>{if(!el.isConnected)return;el.classList.add('feedback-file');setTimeout(()=>el.classList.remove('feedback-file'),320);});}
    if(dialogCues[action]){intent(dialogCues[action]);return;}
    if(silent.has(action))return;
    if(tabs.has(action)){
      if(el.matches('.active,[aria-selected="true"]'))return;
      sound('tab');const value=el.dataset.value;craftPulse('tab');
      requestAnimationFrame(()=>animate(document.querySelector(`[data-action="${action}"][data-value="${value}"] strong`)||document.querySelector(`[data-action="${action}"][data-value="${value}"]`),[{boxShadow:'inset 0 4px 7px #0004'},{boxShadow:'inset 0 0 0 #0000'}],{duration:230}));return;
    }
    if(action==='trashToggle')return sound(el.getAttribute('aria-pressed')==='true'?'deselect':'select');
    if(action==='trashSelect')return sound(el.textContent.includes('取消')?'clear':'selectAll');
    if(action==='pin'){craftPulse('pin');return sound(el.getAttribute('aria-pressed')==='true'?'unpin':'pin');}
    if(action==='refresh')craftPulse('refresh');
    const explicit={remove:'deselect',pinEarlier:'pin',randomCount:'select',random:'shuffle',repeatCleanup:'shuffle',jump:'select',museumJump:'select',refresh:'refresh',trashRefresh:'refresh',statisticsRefresh:'refresh',resetPerformance:'slider',moreGroups:'open',moreReview:'open',externalVideo:'open'};
    accepted(explicit[action]||(opens.has(action)?'open':closes.has(action)?'close':toggles.has(action)?'toggle':'press'));
  }
  function transport(direction,decision,rapid=false){stop();quietDialogUntil=performance.now()+120;sound(rapid?'press':decision==='skip'?'transport':cues.includes(decision)?decision:direction<0?'undo':'transport');}
  function stamp(id){
    const button=[...document.querySelectorAll('.thumb')].find(el=>el.dataset.id===id);
    const stamp=button?.querySelector('.feed-stamp,.frame-state,.decision-stamp,.thumb-badge');
    if(stamp)animate(stamp,[{opacity:.2,transform:'scale(1.3) rotate(-7deg)'},{opacity:1,transform:'scale(.96) rotate(-3deg)',offset:.65},{opacity:1,transform:'scale(1) rotate(0)'}],{duration:240});
    if(Appearance.preset&&theme==='museum'){const ticket=document.querySelector('.museum-item-ticket');if(ticket)animate(ticket,[{opacity:.65,transform:'translateY(-1.5px)'},{opacity:1,transform:'translateY(0)'}],{duration:200});}
  }
  function page(el,back){
    const distance=back?-1:1;
    if(theme==='museum'){
      return animate(el,[{opacity:.62,transform:`translateY(${distance*18}px)`,boxShadow:'0 14px 28px #0003'},{opacity:1,transform:'translateY(0)',boxShadow:'0 0 0 #0000'}],{duration:ThemeKit.motion.pageMs||420,easing:ThemeKit.motion.easing||'cubic-bezier(.22,.82,.26,1)'});
    }
    if(theme==='viewer'){
      return animate(el,[{opacity:.72,transform:`translateX(${distance*16}px)`},{opacity:1,transform:'translateX(0)'}],{duration:ThemeKit.motion.pageMs||420,easing:ThemeKit.motion.easing||'cubic-bezier(.16,.88,.24,1)'});
    }
    return animate(el,[{opacity:.65,transform:`translateX(${distance*24}px)`},{opacity:1,transform:'translate(0,0)'}],{duration:ThemeKit.motion.pageMs||420,easing:ThemeKit.motion.easing||'cubic-bezier(.22,.8,.25,1)'});
  }
  function panel(){return `<section class="feedback-settings task-settings"><h2>声音与动作</h2><div class="task-setting"><span>拟真互动音效<small>皮册 · 纸卡 · 观片机械</small></span><button class="switch ${prefs.sound?'on':''}" role="switch" aria-checked="${prefs.sound}" aria-label="拟真互动音效" data-action="feedbackSound"></button></div><label class="sound-volume">互动音量 <output id="feedbackVolumeValue">${prefs.volume}%</output><input id="feedbackVolume" type="range" min="0" max="100" step="5" value="${prefs.volume}" aria-label="互动音量"></label><details class="foley-choice"><summary>试听声音 <span data-foley-label>换片</span><span aria-hidden="true">⌄</span></summary><input id="foleyCue" type="hidden" value="transport"><div class="foley-library" role="group" aria-label="试听声音类别"><button type="button" data-foley-cue="transport" aria-pressed="true">换片</button><button type="button" data-foley-cue="press" aria-pressed="false">按键</button><button type="button" data-foley-cue="tab" aria-pressed="false">标签落位</button><button type="button" data-foley-cue="toggle" aria-pressed="false">开关</button><button type="button" data-foley-cue="open" aria-pressed="false">抽出面板</button><button type="button" data-foley-cue="close" aria-pressed="false">收起面板</button><button type="button" data-foley-cue="keep" aria-pressed="false">保留标记</button><button type="button" data-foley-cue="delete" aria-pressed="false">待删除签</button><button type="button" data-foley-cue="move" aria-pressed="false">归入片盒</button><button type="button" data-foley-cue="undo" aria-pressed="false">撤销</button><button type="button" data-foley-cue="select" aria-pressed="false">选中</button><button type="button" data-foley-cue="deselect" aria-pressed="false">撤回选择</button><button type="button" data-foley-cue="selectAll" aria-pressed="false">整叠选中</button><button type="button" data-foley-cue="clear" aria-pressed="false">清空选择</button><button type="button" data-foley-cue="search" aria-pressed="false">检索卡</button><button type="button" data-foley-cue="create" aria-pressed="false">新建相册</button><button type="button" data-foley-cue="rename" aria-pressed="false">更换标签</button><button type="button" data-foley-cue="pin" aria-pressed="false">置顶</button><button type="button" data-foley-cue="unpin" aria-pressed="false">取消置顶</button><button type="button" data-foley-cue="refresh" aria-pressed="false">刷新</button><button type="button" data-foley-cue="confirm" aria-pressed="false">确认开始</button><button type="button" data-foley-cue="restore" aria-pressed="false">恢复</button><button type="button" data-foley-cue="zoomIn" aria-pressed="false">放大</button><button type="button" data-foley-cue="zoomOut" aria-pressed="false">缩小</button><button type="button" data-foley-cue="details" aria-pressed="false">信息卡</button><button type="button" data-foley-cue="share" aria-pressed="false">分享</button><button type="button" data-foley-cue="edit" aria-pressed="false">编辑</button><button type="button" data-foley-cue="slider" aria-pressed="false">滑块落位</button><button type="button" data-foley-cue="boundary" aria-pressed="false">边界轻触</button><button type="button" data-foley-cue="shuffle" aria-pressed="false">随机抽取</button></div></details><button class="secondary" data-action="foleyPreview">试听所选声音</button><h3>动作表现</h3><div class="feedback-modes" role="group" aria-label="动作表现">${[['full','拟真'],['gentle','轻柔'],['off','关闭']].map(([value,title])=>`<button data-action="feedbackMotion" data-value="${value}" class="${prefs.motion===value?'active':''}" aria-pressed="${prefs.motion===value}">${title}</button>`).join('')}</div></section>`;}
  document.addEventListener('pointerdown',()=>{if(prefs.sound)unlock();},{capture:true,passive:true});
  document.addEventListener('keydown',e=>{if(prefs.sound&&['Enter',' '].includes(e.key))unlock();},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();cancelMotion();}});
  window.addEventListener('pagehide',stop);
  window.addEventListener('appearancechange',()=>{stop();sync();prepare();});
  reducedQuery.addEventListener('change',()=>{cancelMotion();sync();});
  // Dialogs have several independent entry points (photo tools, native confirmation, search).
  const boundDialogs=new WeakSet();
  function bindDialog(dialog){
    if(boundDialogs.has(dialog))return;boundDialogs.add(dialog);let wasOpen=false;
    const update=()=>{const open=dialog.open;if(open===wasOpen)return;wasOpen=open;const now=performance.now();if(open){const cue=dialogIntent&&dialogIntent.until>=now?dialogIntent.cue:'open';dialogIntent=null;if(now>=quietDialogUntil)sound(cue);animate(dialog,[{opacity:.6,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:260});}else{onElement.get(dialog)?.cancel();if(now>=quietDialogUntil)sound('close');}};
    new MutationObserver(update).observe(dialog,{attributes:true,attributeFilter:['open']});update();
  }
  document.querySelectorAll('dialog').forEach(bindDialog);
  new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('dialog'))bindDialog(node);}).observe(document.body,{childList:true});
  document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled||b.dataset.action||b.closest('[inert]'))return;unlock();press(b);
    if(b.dataset.foleyCue){const chooser=b.closest('.foley-choice');document.getElementById('foleyCue').value=b.dataset.foleyCue;chooser.querySelector('[data-foley-label]').textContent=b.textContent;chooser.querySelectorAll('[data-foley-cue]').forEach(option=>option.setAttribute('aria-pressed',String(option===b)));chooser.open=false;return accepted('select');}
    if(['confirmDialog','cancelDialog','closePreview','resetZoom','dialogCancel','dialogNew','saveMoveRename','cancelMoveRename','clearMoveRename'].includes(b.id))return;
    if(b.hasAttribute('data-album-search-clear'))return accepted('clear');
    const tool={info:'details',edit:'edit',share:'share',back:'close',close:'close',locate:'search',map:'open',permission:'confirm'}[b.dataset.photoTool];
    accepted(tool||'press');
  });
  // A search-field focus opens the index drawer; typing and scrolling remain silent.
  document.addEventListener('focusin',e=>{if(e.target.matches('[data-album-search]'))sound('search');});
  document.addEventListener('toggle',e=>{if(e.target.matches?.('.foley-choice')&&performance.now()>=quietDialogUntil)sound(e.target.open?'open':'close');},true);
  document.addEventListener('input',e=>{if(e.target.id==='feedbackVolume')document.getElementById('feedbackVolumeValue').textContent=e.target.value+'%';});
  document.addEventListener('change',e=>{if(e.target.id==='feedbackVolume'){if(!setPreferences({volume:Number(e.target.value)}))window.toast?.('声音设置保存失败，请重试');else sound('slider');}else if(e.target.matches('input[type=range]'))sound('slider');else if(e.target.matches('input[type=checkbox],input[type=radio],select'))sound('select');});
  sync();
  return {get preferences(){return {...prefs};},get reduced(){return reduced();},get off(){return prefs.motion==='off';},setPreferences,sound,accepted,intent,action,transport,stamp,page,animate,panel,preview,stop};
})();
