/* Visible-region detail keeps long originals sharp without allocating full-size bitmaps. */
(function(root){
  function plan(z,width,height,dpr=1){
    const iw=z.imageWidth*z.scale,ih=z.imageHeight*z.scale,left=(z.width-iw)/2+z.x,top=(z.height-ih)/2+z.y;
    const margin=40,clamp=(n,max)=>Math.max(0,Math.min(max,n));
    const x=clamp(Math.floor((-left-margin)*width/iw),width-1),y=clamp(Math.floor((-top-margin)*height/ih),height-1);
    const w=Math.max(1,clamp(Math.ceil((z.width-left+margin)*width/iw),width)-x),h=Math.max(1,clamp(Math.ceil((z.height-top+margin)*height/ih),height)-y);
    return {x,y,w,h,tw:Math.max(1,Math.min(4096,Math.ceil(w/width*iw*dpr))),th:Math.max(1,Math.min(4096,Math.ceil(h/height*ih*dpr)))};
  }
  function attach(viewer,base,z,item,onInfo){
    const url=`https://app.local/${item.trashed?'trash-detail':'detail'}/${encodeURIComponent(item.id)}?v=${encodeURIComponent(item.fingerprint)}`;
    const abort=new AbortController();let alive=true,info=null,tile=null,crop=null,objectUrl=null,timer=0,inflight=false,lastRequest='',failed=false;
    function position(){
      if(!tile||!crop||!info)return;
      const iw=z.imageWidth*z.scale,ih=z.imageHeight*z.scale;
      Object.assign(tile.style,{left:((z.width-iw)/2+z.x+crop.x/info.width*iw)+'px',top:((z.height-ih)/2+z.y+crop.y/info.height*ih)+'px',width:(crop.w/info.width*iw)+'px',height:(crop.h/info.height*ih)+'px'});
      tile.hidden=z.scale<=1.01;
    }
    async function request(){
      if(!alive||!info||inflight||failed||z.scale<=1.01)return;
      const next=plan(z,info.width,info.height,Math.min(3,devicePixelRatio||1)),key=JSON.stringify(next);
      if(key===lastRequest)return;inflight=true;lastRequest=key;viewer.dataset.detail='loading';
      let candidateUrl=null;
      try{
        const response=await fetch(url+'&'+new URLSearchParams(next),{signal:abort.signal});if(!response.ok)throw new Error('Detail unavailable');
        candidateUrl=URL.createObjectURL(await response.blob());const candidate=new Image();candidate.className='preview-detail-tile';candidate.alt='';candidate.draggable=false;candidate.src=candidateUrl;await candidate.decode();
        if(!alive)return;
        tile?.remove();if(objectUrl)URL.revokeObjectURL(objectUrl);
        tile=candidate;objectUrl=candidateUrl;candidateUrl=null;crop=next;base.parentNode.append(tile);position();viewer.dataset.detail='ready';
      }catch(error){if(alive&&error.name!=='AbortError'){viewer.dataset.detail='unavailable';failed=true;}}
      finally{if(candidateUrl)URL.revokeObjectURL(candidateUrl);inflight=false;if(alive&&!failed){clearTimeout(timer);timer=setTimeout(request,100);}}
    }
    fetch(url+'&part=info',{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error('Detail unavailable');return r.json();}).then(data=>{
      if(!alive||!Number.isFinite(data.width)||!Number.isFinite(data.height)||data.width<=0||data.height<=0)return;
      info=data;onInfo(data);update();
    }).catch(()=>{if(alive)viewer.dataset.detail='unavailable';});
    function update(){position();clearTimeout(timer);if(info&&!failed)timer=setTimeout(request,120);}
    return {update,destroy(){alive=false;abort.abort();clearTimeout(timer);tile?.remove();if(objectUrl)URL.revokeObjectURL(objectUrl);}};
  }
  const api={plan,attach};if(typeof module==='object')module.exports=api;else root.PhotoDetail=api;
})(typeof window==='object'?window:globalThis);
