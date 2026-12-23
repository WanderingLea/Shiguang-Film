package cn.shiguang.album;

import org.json.*;
import java.util.*;

/** Durable logical trash. Never moves, copies or deletes original media. */
final class AppTrashStore {
    interface Storage { String read() throws Exception; void write(String value) throws Exception; }
    private final Storage storage;
    private Map<String,JSONObject> records=new LinkedHashMap<>();
    AppTrashStore(Storage storage)throws Exception{
        this.storage=storage;
        JSONObject root=new JSONObject(storage.read());
        if(root.optInt("version")!=1)throw new IllegalStateException("应用回收站记录版本无法读取");
        JSONArray rows=root.getJSONArray("items");
        for(int i=0;i<rows.length();i++){
            JSONObject row=copy(rows.getJSONObject(i)),source=row.getJSONObject("source");
            String id=source.getString("id");MediaBatchIds.parse(id);
            if(source.getString("fingerprint").isEmpty()||row.getString("token").isEmpty()||source.getString("albumKey").isEmpty()||records.put(id,row)!=null)
                throw new IllegalStateException("应用回收站记录损坏，已保留原记录");
        }
    }
    static String empty(){return "{\"version\":1,\"items\":[]}";}
    private static JSONObject copy(JSONObject value)throws JSONException{return new JSONObject(value.toString());}
    synchronized boolean matches(String id,String fingerprint){JSONObject row=records.get(id);return row!=null&&row.optJSONObject("source").optString("fingerprint").equals(fingerprint);}
    synchronized boolean containsDecision(String id,String token){JSONObject row=records.get(id);return row!=null&&row.optString("token").equals(token);}
    synchronized List<JSONObject> snapshot()throws JSONException{List<JSONObject> out=new ArrayList<>();for(JSONObject r:records.values())out.add(copy(r));return out;}
    synchronized void addAll(List<JSONObject> decisions,long now)throws Exception{
        Map<String,JSONObject> next=new LinkedHashMap<>(records);
        Set<String> ids=new HashSet<>();
        for(JSONObject d:decisions){
            JSONObject source=copy(d.getJSONObject("source"));String id=source.getString("id");MediaBatchIds.parse(id);
            if(!ids.add(id)||!d.getString("id").equals(id)||!d.getString("kind").equals("delete")||d.getString("token").isEmpty()||source.getString("fingerprint").isEmpty()||source.getString("albumKey").isEmpty())throw new IllegalArgumentException("回收站记录无效");
            JSONObject old=next.get(id);
            if(old!=null&&!old.getJSONObject("source").getString("fingerprint").equals(source.getString("fingerprint")))throw new IllegalStateException("回收站中已有不同版本，请恢复旧记录后重新选择");
            next.put(id,new JSONObject().put("source",source).put("token",d.getString("token")).put("added",now));
        }
        commit(next);
    }
    synchronized void validateSelection(List<JSONObject> selected)throws JSONException{
        Set<String> ids=new HashSet<>();
        for(JSONObject p:selected)if(!ids.add(p.getString("id"))||!matches(p.getString("id"),p.getString("fingerprint")))throw new IllegalStateException("应用回收站记录已变化，请刷新后重新选择");
    }
    synchronized Map<String,JSONObject> selectedSources(List<JSONObject> selected)throws JSONException{
        validateSelection(selected);
        Map<String,JSONObject> sources=new LinkedHashMap<>();
        for(JSONObject p:selected){String id=p.getString("id");sources.put(id,copy(records.get(id).getJSONObject("source")));}
        return sources;
    }
    synchronized void removeAll(List<JSONObject> selected)throws Exception{
        validateSelection(selected);Map<String,JSONObject> next=new LinkedHashMap<>(records);
        for(JSONObject p:selected)next.remove(p.getString("id"));commit(next);
    }
    private void commit(Map<String,JSONObject> next)throws Exception{
        JSONArray rows=new JSONArray();for(JSONObject r:next.values())rows.put(r);
        storage.write(new JSONObject().put("version",1).put("items",rows).toString());
        // Publish only after durable storage succeeds. A failed write never changes visible state.
        records=next;
    }
}
