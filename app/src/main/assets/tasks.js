/* A persistent HUD outside the routed page. Progress is reported by the executor, never guessed. */
(function(){
  'use strict';
  let preferences={background:false,sound:true,volume:80},current=null,timer=null,audio=null,expansion=0,lastSoundAt=-1;
  const bridge=typeof Android!=='undefined';
  try{const saved=JSON.parse(bridge&&Android.readTaskPreferences?Android.readTaskPreferences():localStorage.getItem('shiguang-tasks')||'{}');for(const key of ['background','sound'])if(typeof saved[key]==='boolean')preferences[key]=saved[key];if(Number.isFinite(saved.volume))preferences.volume=Math.max(0,Math.min(100,saved.volume));}catch(e){}
  function setPreferences(next){
    const value={...preferences,...next};
    try{if(bridge&&Android.setTaskPreferences){if(!Android.setTaskPreferences(value.background,value.sound,value.volume))return false;}else localStorage.setItem('shiguang-tasks',JSON.stringify(value));preferences=value;return true;}catch(e){return false;}
  }
  function unlock(force=false){
    if(bridge&&typeof Android.previewTaskSound==='function')return;
    if(!preferences.sound&&!force)return;
    try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch(e){}
  }
  // A soft wooden tap at start; a short two-note glass chime at completion.
  // No autoplay, no periodic alerts and no sound while the app is hidden.
  function sound(finished,force=false){
    if(bridge&&typeof Android.previewTaskSound==='function')return; // Native executor plays once, for both foreground and background tasks.
    if(preferences.volume<=0||(!preferences.sound&&!force)||document.hidden||!audio||audio.state!=='running')return;
    const at=Math.max(audio.currentTime,lastSoundAt+.3);lastSoundAt=at;
    (finished?[659.25,880]:[392]).forEach((hz,index)=>{
      const oscillator=audio.createOscillator(),gain=audio.createGain(),time=at+index*.12;
      oscillator.type='sine';oscillator.frequency.value=hz;
      gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.18*preferences.volume/100,time+.012);gain.gain.exponentialRampToValueAtTime(.0001,time+(finished?.42:.22));
      oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(time);oscillator.stop(time+.48);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    });
  }
  function element(){
    let hud=document.getElementById('taskHud');if(hud)return hud;
    hud=document.createElement('aside');hud.id='taskHud';hud.hidden=true;
    hud.innerHTML='<div class="task-panel"><div class="task-card" role="button" tabindex="0" aria-label="查看整理结果"><span class="task-lamp" aria-hidden="true"></span><div><strong class="task-title"></strong><p class="task-message"></p><div class="task-counts"></div></div><button class="task-dismiss" aria-label="收起任务通知">×</button></div><button class="task-strip" aria-label="展开整理进度"></button></div><span class="task-announcement" role="status" aria-live="polite"></span>';
    document.body.append(hud);
    hud.querySelector('.task-strip').onclick=()=>expand(6000);
    const card=hud.querySelector('.task-card'),panel=hud.querySelector('.task-panel');let gesture=null,suppressUntil=0;
    function collapse(){expansion++;clearTimeout(timer);if(current?.finished)hide();else hud.classList.remove('expanded');}
    function open(){if(performance.now()<suppressUntil)return;window.dispatchEvent(new Event('taskreview'));collapse();}
    card.onclick=e=>{if(!e.target.closest('.task-dismiss'))open();};
    card.onkeydown=e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();suppressUntil=0;open();}};
    hud.querySelector('.task-dismiss').onclick=e=>{e.stopPropagation();collapse();};
    card.addEventListener('pointerdown',e=>{suppressUntil=0;if(e.target.closest('button')||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY};card.setPointerCapture(e.pointerId);});
    card.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.abs(dx)>8||dy<-8){panel.style.transition='none';panel.style.transform=Math.abs(dx)>Math.abs(dy)?`translate3d(${dx}px,0,0)`:`translate3d(0,${Math.min(0,dy)}px,0)`;}});
    card.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;panel.style.transition='';panel.style.transform='';if(Math.hypot(dx,dy)>12)suppressUntil=performance.now()+450;if((Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy))||(dy<-36&&Math.abs(dy)>Math.abs(dx)))collapse();});
    const cancel=()=>{gesture=null;panel.style.transition='';panel.style.transform='';};
    card.addEventListener('pointercancel',cancel);card.addEventListener('lostpointercapture',cancel);
    return hud;
  }
  function expand(delay){
    const hud=element(),ticket=++expansion;clearTimeout(timer);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(ticket!==expansion)return;
      hud.classList.add('expanded');
      timer=setTimeout(()=>{if(current?.finished)hide();else hud.classList.remove('expanded');},delay);
    }));
  }
  function hide(){const ticket=++expansion,hud=element();hud.classList.remove('expanded');setTimeout(()=>{if(ticket===expansion){hud.hidden=true;document.documentElement.classList.remove('has-task');}},480);}
  function paint(){
    const hud=element(),segments=current.segments||[],total=segments.reduce((n,s)=>n+s.total,0),done=segments.reduce((n,s)=>n+s.done,0);
    hud.hidden=false;document.documentElement.classList.add('has-task');hud.classList.toggle('task-finished',!!current.finished);hud.classList.toggle('task-warning',!!(current.remaining||current.error));
    hud.querySelector('.task-title').textContent=current.finished?(current.remaining?'整理已结束 · 有未完成项':'整理已完成'):'正在后台整理';
    hud.querySelector('.task-message').textContent=current.message||'可以继续浏览和整理其他照片';
    hud.querySelector('.task-message').hidden=!!current.finished&&!current.remaining&&!current.error;
    hud.querySelector('.task-card').setAttribute('aria-label',current.finished?'查看整理结果':'查看整理清单');
    const counts=hud.querySelector('.task-counts');counts.replaceChildren();
    for(const part of segments){const label=document.createElement('span');label.className='task-count-'+part.kind;label.textContent=part.label+' '+part.done+' / '+part.total;counts.append(label);}
    const strip=hud.querySelector('.task-strip'),existing=new Map([...strip.children].map(e=>[e.dataset.kind,e]));
    for(const part of segments){
      let segment=existing.get(part.kind);
      if(!segment){segment=document.createElement('span');segment.dataset.kind=part.kind;segment.className='task-segment task-'+part.kind;segment.append(document.createElement('i'));strip.append(segment);}
      existing.delete(part.kind);segment.style.flexGrow=part.total;
      segment.setAttribute('role','progressbar');segment.setAttribute('aria-label',part.label);segment.setAttribute('aria-valuemin','0');segment.setAttribute('aria-valuemax',String(part.total));segment.setAttribute('aria-valuenow',String(part.done));
      segment.firstElementChild.style.width=(part.total?Math.min(100,part.done/part.total*100):0)+'%';
      strip.append(segment);
    }
    for(const element of existing.values())element.remove();
    strip.setAttribute('aria-label',current.finished?'查看整理结果':`展开整理进度，已核对 ${done} / ${total} 项`);
  }
  window.TaskUI={
    get preferences(){return {...preferences};},get active(){return current&&!current.finished?current:null;},setPreferences,unlock,notify:sound,
    preview(finished){if(bridge&&typeof Android.previewTaskSound==='function'){Android.previewTaskSound(finished);return;}unlock(true);if(audio)audio.resume().then(()=>sound(finished,true)).catch(()=>{});},
    update(data){
      if(data.start){current={...data};paint();element().querySelector('.task-announcement').textContent='后台整理已开始';expand(2600);sound(false);}
      else if(current?.id===data.id&&!current.finished){Object.assign(current,data);paint();}
    },
    finish(data){
      if(!current||current.id!==data.taskId)return;
      current.finished=true;current.remaining=data.remaining;current.message=data.message;current.error=data.error;
      // Canceled/unverified work must not falsely appear 100% complete.
      if(!data.remaining)current.segments=current.segments.map(s=>({...s,done:s.total}));
      paint();element().querySelector('.task-announcement').textContent=current.remaining||current.error?data.message:'整理已完成';expand(7000);sound(true);
    }
  };
  document.addEventListener('pointerdown',()=>unlock(),{passive:true});
  document.addEventListener('keydown',()=>unlock(),{passive:true});
})();
