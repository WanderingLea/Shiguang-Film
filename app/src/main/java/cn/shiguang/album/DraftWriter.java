package cn.shiguang.album;

import java.util.concurrent.*;
import java.util.function.Consumer;

/** Coalesces browse snapshots off the WebView thread; explicit commits are ordered barriers. */
final class DraftWriter {
    interface Storage { boolean write(String value); }
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private final Storage storage;
    private final Consumer<String> failure;
    private String pending;
    private boolean scheduled;
    DraftWriter(Storage storage,Consumer<String> failure){this.storage=storage;this.failure=failure;}
    synchronized void enqueue(String value){
        pending=value;
        if(!scheduled){scheduled=true;executor.execute(this::drain);}
    }
    private void drain(){
        while(true){
            String value;
            synchronized(this){value=pending;pending=null;if(value==null){scheduled=false;return;}}
            if(!storage.write(value))failure.accept("草稿保存失败，请保持应用打开并重试");
        }
    }
    boolean commit(String value){
        try{return executor.submit(()->{drain();return storage.write(value);}).get();}
        catch(Exception e){return false;}
    }
    void close(){executor.shutdown();}
}
