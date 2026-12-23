package cn.shiguang.album;

import java.util.*;
import java.util.function.Function;

/** One consent per operation kind, never per photo count. Results are consumed exactly once. */
final class MediaConsentSession<T> {
    static final class Group<T> {
        final String kind;
        final List<T> items;
        Group(String kind,List<T> items){this.kind=kind;this.items=Collections.unmodifiableList(new ArrayList<>(items));}
    }
    private enum Phase { READY, PREPARING, WAITING, VERIFYING, DONE, STOPPED }
    final List<T> items;
    private final List<Group<T>> groups=new ArrayList<>();
    private Phase phase=Phase.READY;
    private int position=0,request=-1;

    MediaConsentSession(List<T> selection,Function<T,String> kind){
        if(selection.isEmpty())throw new IllegalArgumentException("Empty selection");
        items=Collections.unmodifiableList(new ArrayList<>(selection));
        Map<String,List<T>> grouped=new LinkedHashMap<>();
        for(T item:items)grouped.computeIfAbsent(kind.apply(item),key->new ArrayList<>()).add(item);
        for(Map.Entry<String,List<T>> entry:grouped.entrySet())groups.add(new Group<>(entry.getKey(),entry.getValue()));
    }
    synchronized Group<T> next(){
        if(phase==Phase.DONE)return null;
        if(phase!=Phase.READY)throw new IllegalStateException("A consent request is already in progress");
        phase=Phase.PREPARING;return groups.get(position);
    }
    synchronized void awaitResult(int code){
        if(phase!=Phase.PREPARING||code<0)throw new IllegalStateException("Cannot launch consent now");
        request=code;phase=Phase.WAITING;
    }
    synchronized Group<T> takeResult(int code){
        if(phase!=Phase.WAITING||request!=code)return null;
        phase=Phase.VERIFYING;request=-1;return groups.get(position);
    }
    synchronized void completeGroup(){
        if(phase!=Phase.PREPARING&&phase!=Phase.VERIFYING)throw new IllegalStateException("No group to finish");
        position++;phase=position==groups.size()?Phase.DONE:Phase.READY;
    }
    synchronized void stop(){phase=Phase.STOPPED;request=-1;}
    static void checkPlatformLimit(int count,int targetSdk){
        if(count<1)throw new IllegalArgumentException("没有可处理的照片");
        // Android 16 imposes this documented limit on apps targeting API 36 and above.
        if(targetSdk>=36&&count>2000)throw new IllegalArgumentException("Android 单次最多允许处理 2000 项，本次未提交；请减少选择后重试");
    }
}
