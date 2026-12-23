package cn.shiguang.album;
import java.util.*;
import java.util.concurrent.*;
public class DraftWriterTest {
    public static void main(String[] args)throws Exception{
        List<String> written=Collections.synchronizedList(new ArrayList<>());
        CountDownLatch entered=new CountDownLatch(1),release=new CountDownLatch(1);
        String caller=Thread.currentThread().getName();List<String> threads=Collections.synchronizedList(new ArrayList<>());
        DraftWriter writer=new DraftWriter(value->{threads.add(Thread.currentThread().getName());if(value.equals("first")){entered.countDown();try{release.await();}catch(Exception e){return false;}}written.add(value);return true;},message->{throw new AssertionError(message);});
        writer.enqueue("first");if(!entered.await(2,TimeUnit.SECONDS))throw new AssertionError("writer did not start");
        for(int i=0;i<1000;i++)writer.enqueue("snapshot-"+i);
        release.countDown();if(!writer.commit("approved-plan"))throw new AssertionError("commit failed");
        if(!written.get(written.size()-1).equals("approved-plan"))throw new AssertionError("stale write after barrier");
        if(written.size()>4)throw new AssertionError("did not coalesce: "+written.size());
        if(threads.contains(caller))throw new AssertionError("storage blocked caller thread");
        writer.close();
        CountDownLatch failed=new CountDownLatch(1);
        DraftWriter broken=new DraftWriter(value->false,message->failed.countDown());broken.enqueue("bad");
        if(!failed.await(2,TimeUnit.SECONDS)||broken.commit("critical"))throw new AssertionError("failure lost");
        broken.close();System.out.println("DraftWriter: coalescing, ordered commit, background IO and failures passed");
    }
}
