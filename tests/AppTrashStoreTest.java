package cn.shiguang.album;
import org.json.*;
import java.util.*;

public final class AppTrashStoreTest {
    interface Attempt { void run() throws Exception; }
    static void check(boolean value){if(!value)throw new AssertionError();}
    static void rejects(Attempt task)throws Exception{try{task.run();throw new AssertionError("Expected refusal");}catch(IllegalArgumentException|IllegalStateException|JSONException|java.io.IOException expected){}}
    static final class Memory implements AppTrashStore.Storage {
        String value=AppTrashStore.empty();int writes=0;boolean fail=false;
        public String read(){return value;}
        public void write(String next)throws Exception{writes++;if(fail)throw new java.io.IOException("disk full");value=next;}
    }
    static JSONObject decision(int n)throws Exception{
        String id="external_primary:image:"+n;
        return new JSONObject().put("id",id).put("kind","delete").put("token","token"+n).put("source",new JSONObject().put("id",id).put("fingerprint","fp"+n).put("albumKey","external_primary|DCIM/Camera/").put("name","照片"+n+".jpg").put("path","DCIM/Camera/"));
    }
    static JSONObject selected(int n)throws Exception{return new JSONObject().put("id","external_primary:image:"+n).put("fingerprint","fp"+n);}
    public static void main(String[] args)throws Exception{
        Memory disk=new Memory();AppTrashStore store=new AppTrashStore(disk);
        List<JSONObject> decisions=new ArrayList<>();for(int i=0;i<2500;i++)decisions.add(decision(i));
        store.addAll(decisions,12345);check(disk.writes==1&&store.snapshot().size()==2500);
        // Restart after the ledger committed, before the operation journal could report success.
        AppTrashStore reopened=new AppTrashStore(disk);
        check(reopened.containsDecision("external_primary:image:2499","token2499"));
        check(!reopened.containsDecision("external_primary:image:2499","another operation"));
        check(reopened.matches("external_primary:image:10","fp10"));
        check(!reopened.matches("external_primary:image:10","changed"));
        check(!reopened.matches("another_volume:image:10","fp10"));
        decisions.get(0).getJSONObject("source").put("fingerprint","caller edit");
        store.snapshot().get(0).getJSONObject("source").put("fingerprint","snapshot edit");
        check(store.matches("external_primary:image:0","fp0"));
        JSONObject collision=decision(10);collision.getJSONObject("source").put("fingerprint","changed");
        rejects(()->store.addAll(Arrays.asList(decision(3000),collision),45678));
        check(!store.matches("external_primary:image:3000","fp3000")&&disk.writes==1);
        rejects(()->store.addAll(Arrays.asList(decision(3000),decision(3000)),45678));
        JSONObject malformed=decision(3000);malformed.getJSONObject("source").remove("albumKey");
        rejects(()->store.addAll(Collections.singletonList(malformed),45678));
        List<JSONObject> restore=new ArrayList<>();for(int i=0;i<1501;i++)restore.add(selected(i));
        // Restoration consumes sources keyed by media id, including after restarting the app.
        // Stored rows deliberately only have source/token/added, never a top-level media id.
        check(!reopened.snapshot().get(0).has("id"));
        Map<String,JSONObject> sources=reopened.selectedSources(restore);
        check(sources.size()==1501&&disk.writes==1);
        for(JSONObject request:restore){JSONObject source=sources.get(request.getString("id"));check(source.getString("id").equals(request.getString("id"))&&source.getString("fingerprint").equals(request.getString("fingerprint")));}
        sources.get("external_primary:image:0").put("fingerprint","caller edit");
        check(reopened.matches("external_primary:image:0","fp0"));
        rejects(()->reopened.selectedSources(Arrays.asList(selected(0),selected(0))));
        rejects(()->reopened.selectedSources(Collections.singletonList(selected(0).put("fingerprint","changed"))));
        rejects(()->reopened.selectedSources(Collections.singletonList(selected(9999))));
        String saved=disk.value;disk.fail=true;
        rejects(()->store.removeAll(restore));check(disk.value.equals(saved)&&store.snapshot().size()==2500);
        rejects(()->store.addAll(Collections.singletonList(decision(3000)),45678));check(disk.value.equals(saved)&&!store.matches("external_primary:image:3000","fp3000"));
        disk.fail=false;store.removeAll(restore);check(store.snapshot().size()==999&&new AppTrashStore(disk).snapshot().size()==999);
        check(!store.matches("external_primary:image:1500","fp1500")&&store.matches("external_primary:image:1501","fp1501"));
        rejects(()->store.removeAll(Arrays.asList(selected(1501),selected(1499))));check(store.matches("external_primary:image:1501","fp1501"));
        rejects(()->store.removeAll(Arrays.asList(selected(1501),selected(1501))));
        rejects(()->store.removeAll(Collections.singletonList(selected(1501).put("fingerprint","changed"))));
        Memory corrupt=new Memory();corrupt.value="broken JSON";rejects(()->new AppTrashStore(corrupt));check(corrupt.writes==0);
        corrupt.value="{\"version\":2,\"items\":[]}";rejects(()->new AppTrashStore(corrupt));check(corrupt.writes==0);
        JSONObject first=store.snapshot().get(0);corrupt.value=new JSONObject().put("version",1).put("items",new JSONArray().put(first).put(first)).toString();rejects(()->new AppTrashStore(corrupt));check(corrupt.writes==0);
        System.out.println("PASS: 2500 logical records in one write, restart/recovery token, exact identity, isolation, atomic restore, disk-full rollback, corrupt/duplicate refusal.");
    }
}
