package cn.shiguang.album;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public final class MediaConsentSessionTest {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    static void fails(Runnable task){try{task.run();throw new AssertionError("Expected refusal");}catch(IllegalStateException expected){}}
    static List<Integer> photos(int count){List<Integer> items=new ArrayList<>();for(int i=0;i<count;i++)items.add(i);return items;}
    public static void main(String[] args)throws Exception{
        for(String kind:new String[]{"delete","purge"})for(int count:new int[]{1,99,100,101,125,150,199,500,2000,2500}){
            List<Integer> selection=photos(count);MediaConsentSession<Integer> run=new MediaConsentSession<>(selection,x->kind);selection.clear();
            MediaConsentSession.Group<Integer> group=run.next();
            check(group.items.size()==count&&group.items.get(count-1)==count-1); // No truncation at 50/100.
            try{group.items.clear();throw new AssertionError("Mutable selection");}catch(UnsupportedOperationException expected){}
            fails(run::next);run.awaitResult(1000);check(run.takeResult(999)==null);
            fails(run::next);fails(run::completeGroup);
            check(run.takeResult(1000)==group);check(run.takeResult(1000)==null);
            run.completeGroup();check(run.next()==null); // Exactly one system request for the entire selection.
        }
        MediaConsentSession<Integer> mixed=new MediaConsentSession<>(photos(302),x->x<151?"move":"delete");
        check(mixed.next().kind.equals("move"));mixed.awaitResult(1001);
        check(mixed.takeResult(1001).items.size()==151);mixed.completeGroup();
        check(mixed.next().kind.equals("delete"));mixed.awaitResult(1002);
        check(mixed.takeResult(1001)==null); // A delayed callback cannot consume the next request.
        check(mixed.takeResult(1002).items.size()==151);mixed.completeGroup();check(mixed.next()==null);
        for(int i=0;i<3;i++){
            MediaConsentSession<Integer> cancelled=new MediaConsentSession<>(photos(150),x->"delete");
            cancelled.next();cancelled.awaitResult(2000+i);check(cancelled.takeResult(2000+i)!=null);
            cancelled.stop();check(cancelled.takeResult(2000+i)==null);fails(cancelled::next);fails(cancelled::completeGroup);
        }
        MediaConsentSession<Integer> restarted=new MediaConsentSession<>(photos(175),x->"delete");
        check(restarted.next().items.size()==175);restarted.awaitResult(3000);
        check(restarted.takeResult(2002)==null);check(restarted.takeResult(3000)!=null);restarted.completeGroup();check(restarted.next()==null);
        MediaConsentSession<Integer> interrupted=new MediaConsentSession<>(photos(101),x->"delete");
        interrupted.next();interrupted.awaitResult(4000);interrupted.stop();check(interrupted.takeResult(4000)==null);
        MediaConsentSession<Integer> concurrent=new MediaConsentSession<>(photos(199),x->"delete");
        concurrent.next();concurrent.awaitResult(5000);AtomicInteger accepted=new AtomicInteger();ExecutorService pool=Executors.newFixedThreadPool(8);
        for(int i=0;i<20;i++)pool.submit(()->{if(concurrent.takeResult(5000)!=null)accepted.incrementAndGet();});
        pool.shutdown();check(pool.awaitTermination(5,TimeUnit.SECONDS));check(accepted.get()==1);
        MediaConsentSession.checkPlatformLimit(2500,35);MediaConsentSession.checkPlatformLimit(2000,36);
        try{MediaConsentSession.checkPlatformLimit(2001,36);throw new AssertionError("Platform limit");}catch(IllegalArgumentException expected){}
        System.out.println("PASS: full 1-2500 selections, one consent per operation, mixed operations, cancellation, consecutive runs, late/duplicate/concurrent callbacks and platform limit.");
    }
}
