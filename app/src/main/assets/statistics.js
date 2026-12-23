/* Demo ledger uses the same event shape as the native durable statistics store. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.StatsReport=api;})(this,function(){
  const kinds=['delete','move','purge','restore'];
  function empty(now=Date.now()){return {version:1,since:now,totals:{},days:{},recent:[],receipts:{}};}
  function day(at){const d=new Date(at);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function record(previous,events){
    const state=JSON.parse(JSON.stringify(previous||empty()));
    for(const r of events){const e=r.statistics;if(!r.ok||!r.token||!e||!kinds.includes(e.kind)||state.receipts[r.token]||!Number.isFinite(e.at)||e.at<=0)continue;
      const bytes=Number.isFinite(e.bytes)&&e.bytes>=0?e.bytes:0,total=state.totals[e.kind]||(state.totals[e.kind]={});
      for(const [key,n] of [['count',1],['bytes',bytes],[String(e.mime).startsWith('video/')?'videos':'photos',1]])total[key]=(total[key]||0)+n;
      if(e.bytes<0)total.unknownBytes=(total.unknownBytes||0)+1;
      if(e.kind==='delete'){const source=e.mode==='app'?'app':'system';total[source]=(total[source]||0)+1;}
      const key=day(e.at),daily=state.days[key]||(state.days[key]={});daily[e.kind]=(daily[e.kind]||0)+1;
      const rowKey=[e.batch||r.token,e.kind,e.albumKey||''].join('|');let row=state.recent.find(x=>x.key===rowKey);
      if(!row){row={key:rowKey,kind:e.kind,at:e.at,album:e.album||'',mode:e.mode,count:0,bytes:0};state.recent.push(row);}row.count++;row.bytes+=bytes;row.at=Math.max(row.at,e.at);
      state.receipts[r.token]=true;
    }
    state.recent=state.recent.slice(-40);return state;
  }
  function week(state,now=Date.now()){const end=new Date(now);return Array.from({length:7},(_,i)=>{const date=new Date(end.getFullYear(),end.getMonth(),end.getDate()-6+i,12),key=day(date),counts=state.days?.[key]||{};return {day:key,label:(date.getMonth()+1)+'/'+date.getDate(),counts,total:kinds.reduce((n,k)=>n+(counts[k]||0),0)};});}
  return {empty,record,week,kinds,day};
});
