package cn.shiguang.album;
import org.json.*;
import java.util.*;
public final class StatisticsStoreTest {
    static final class Memory implements StatisticsStore.Storage {
        String value=null;boolean fail=false;int writes;
        public String read(){return value;}
        public void write(String text)throws Exception{if(fail)throw new java.io.IOException("full");value=text;writes++;}
    }
    static void check(boolean value){if(!value)throw new AssertionError();}
    static JSONObject result(String token,String kind,long bytes,String mime,boolean ok)throws Exception{return new JSONObject().put("token",token).put("ok",ok).put("statistics",new JSONObject().put("kind",kind).put("bytes",bytes).put("mime",mime).put("batch","session1").put("at",1793760000000L).put("mode","app").put("album","旅行").put("albumKey","v|Pictures/Trip/"));}
    public static void main(String[] args)throws Exception{
        Memory memory=new Memory();StatisticsStore store=new StatisticsStore(memory);
        JSONArray events=new JSONArray().put(result("a","delete",100,"image/jpeg",true)).put(result("b","move",200,"video/mp4",true)).put(result("c","delete",900,"image/jpeg",false));
        store.record(events);store.record(events);StatisticsStore reopened=new StatisticsStore(memory);reopened.record(events);
        JSONObject totals=reopened.snapshot().getJSONObject("totals");check(totals.getJSONObject("delete").getLong("count")==1);check(totals.getJSONObject("delete").getLong("bytes")==100);check(totals.getJSONObject("move").getLong("videos")==1);check(reopened.snapshot().getJSONArray("recent").length()==2);
        memory.fail=true;try{reopened.record(new JSONArray().put(result("d","purge",100,"image/jpeg",true)));throw new AssertionError();}catch(java.io.IOException expected){}
        check(!reopened.snapshot().getJSONObject("totals").has("purge"));memory.fail=false;
        reopened.record(new JSONArray().put(result("d","purge",100,"image/jpeg",true)).put(result("e","restore",-1,"image/jpeg",true)));
        check(reopened.snapshot().getJSONObject("totals").getJSONObject("delete").getLong("count")==1);check(reopened.snapshot().getJSONObject("totals").getJSONObject("purge").getLong("bytes")==100);check(reopened.snapshot().getJSONObject("totals").getJSONObject("restore").getLong("unknownBytes")==1);
        JSONArray batch=new JSONArray();for(int i=0;i<2500;i++)batch.put(result("batch"+i,"move",10,"image/png",true));int before=memory.writes;reopened.record(batch);check(memory.writes==before+1);reopened.record(batch);check(memory.writes==before+1);
        check(reopened.snapshot().getJSONObject("totals").getJSONObject("move").getLong("count")==2501);check(!reopened.snapshot().has("receipts"));
        reopened.retainReceipts(Set.of("d"));check(new JSONObject(memory.value).getJSONObject("receipts").length()==1);
        for(int i=0;i<60;i++){JSONObject r=result("recent"+i,"move",0,"image/jpeg",true);r.getJSONObject("statistics").put("batch","run"+i);reopened.record(new JSONArray().put(r));}check(reopened.snapshot().getJSONArray("recent").length()==40);
        System.out.println("PASS: statistics exact-once replay/restart, failed/cancelled exclusion, separate purge/restore bytes, one write per batch, disk failure rollback, bounded recent records and safe receipt retirement.");
    }
}
