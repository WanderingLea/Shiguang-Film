package cn.shiguang.album;

import org.json.*;
import java.util.*;
import java.text.SimpleDateFormat;

/** Successful operation receipts and aggregates commit together; replay never doubles totals. */
final class StatisticsStore {
    interface Storage { String read() throws Exception; void write(String value) throws Exception; }
    private final Storage storage;
    private JSONObject state;
    StatisticsStore(Storage storage)throws Exception{
        this.storage=storage;String raw=storage.read();
        state=raw==null?new JSONObject().put("version",1).put("since",System.currentTimeMillis()).put("totals",new JSONObject()).put("days",new JSONObject()).put("recent",new JSONArray()).put("receipts",new JSONObject()):new JSONObject(raw);
        if(state.getInt("version")!=1)throw new JSONException("不支持的统计记录版本");
        state.getJSONObject("totals");state.getJSONObject("days");state.getJSONArray("recent");state.getJSONObject("receipts");
        if(raw==null)storage.write(state.toString());
    }
    synchronized JSONObject snapshot()throws JSONException{JSONObject copy=new JSONObject();for(String key:new String[]{"version","since","totals","days","recent"})copy.put(key,state.get(key));return new JSONObject(copy.toString());}
    private static JSONObject object(JSONObject parent,String key)throws JSONException{JSONObject value=parent.optJSONObject(key);if(value==null){value=new JSONObject();parent.put(key,value);}return value;}
    private static void add(JSONObject value,String key,long amount)throws JSONException{value.put(key,Math.addExact(value.optLong(key),amount));}
    synchronized void record(JSONArray results)throws Exception{
        JSONObject next=new JSONObject(state.toString()),receipts=next.getJSONObject("receipts"),totals=next.getJSONObject("totals"),days=next.getJSONObject("days");JSONArray recent=next.getJSONArray("recent");boolean changed=false;
        for(int i=0;i<results.length();i++){
            JSONObject result=results.optJSONObject(i);if(result==null||!result.optBoolean("ok"))continue;
            JSONObject event=result.optJSONObject("statistics");String token=result.optString("token");
            if(event==null||token.isEmpty()||receipts.has(token))continue;
            String kind=event.optString("kind");if(!Arrays.asList("delete","move","purge","restore").contains(kind))continue;
            long at=event.optLong("at"),bytes=event.optLong("bytes",-1);if(at<=0||bytes< -1)continue;
            String day=new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(new Date(at)),mime=event.optString("mime"),batch=event.optString("batch",token),album=event.optString("album"),albumKey=event.optString("albumKey");
            JSONObject total=object(totals,kind);add(total,"count",1);add(total,"bytes",Math.max(0,bytes));add(total,mime.startsWith("video/")?"videos":"photos",1);if(bytes<0)add(total,"unknownBytes",1);
            if(kind.equals("delete"))add(total,event.optString("mode").equals("app")?"app":"system",1);
            JSONObject daily=object(days,day);add(daily,kind,1);
            String key=batch+"|"+kind+"|"+albumKey;JSONObject row=null;
            for(int j=0;j<recent.length();j++)if(recent.getJSONObject(j).optString("key").equals(key)){row=recent.getJSONObject(j);break;}
            if(row==null){row=new JSONObject().put("key",key).put("kind",kind).put("at",at).put("album",album).put("mode",event.optString("mode"));recent.put(row);}
            add(row,"count",1);add(row,"bytes",Math.max(0,bytes));row.put("at",Math.max(at,row.optLong("at")));
            receipts.put(token,true);changed=true;
        }
        if(!changed)return;
        if(recent.length()>40){JSONArray limited=new JSONArray();for(int i=recent.length()-40;i<recent.length();i++)limited.put(recent.get(i));next.put("recent",limited);}
        storage.write(next.toString());state=next;
    }
    // Call only after the journal no longer contains these receipts on disk.
    synchronized void retainReceipts(Set<String> journalTokens)throws Exception{
        JSONObject receipts=state.getJSONObject("receipts");boolean changed=false;JSONObject remaining=new JSONObject();
        Iterator<String> keys=receipts.keys();while(keys.hasNext()){String key=keys.next();if(journalTokens.contains(key))remaining.put(key,true);else changed=true;}
        if(changed){JSONObject next=new JSONObject(state.toString());next.put("receipts",remaining);storage.write(next.toString());state=next;}
    }
}
