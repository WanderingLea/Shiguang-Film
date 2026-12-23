package cn.shiguang.album;
import java.util.*;
public final class MediaBatchIdsTest {
    static void check(boolean value){if(!value)throw new AssertionError();}
    public static void main(String[] args){
        List<String> ids=new ArrayList<>();for(int i=0;i<2500;i++)ids.add("external_primary:image:"+i);
        ids.add("external_primary:image:0");ids.add("external_primary:video:1");ids.add("abcd-1234:image:1");
        List<List<String>> groups=MediaBatchIds.chunks(ids);check(groups.size()==11);
        Set<String> all=new HashSet<>();for(List<String> chunk:groups){check(chunk.size()<=300);String[] first=MediaBatchIds.parse(chunk.get(0));for(String id:chunk){String[] p=MediaBatchIds.parse(id);check(first[0].equals(p[0])&&first[1].equals(p[1]));check(all.add(id));}}
        check(all.size()==2502&&MediaBatchIds.chunks(Collections.emptyList()).isEmpty());
        for(String bad:new String[]{"",null,"a:image:-1","a:image:01","a:image:1 OR 1=1","a:other:1","a:image:99999999999999999999999","a/b:video:1","a:image:1:2","a:image:+2"}){try{MediaBatchIds.parse(bad);throw new AssertionError(bad);}catch(IllegalArgumentException expected){}}
        MediaConsentSession<String> run=new MediaConsentSession<>(new ArrayList<>(all),id->"purge");check(run.next().items.size()==2502);run.awaitResult(1001);check(run.takeResult(1001).items.size()==2502);run.completeGroup();check(run.next()==null);
        System.out.println("PASS: bounded grouped queries with deduplication and invalid-ID refusal; 2502 items still use one mutation request.");
    }
}
