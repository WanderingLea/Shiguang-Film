package cn.shiguang.album;

import java.util.*;

/** Bounds query parameters only; it never splits a system mutation request. */
final class MediaBatchIds {
    static final int QUERY_LIMIT=300;
    static String[] parse(String id){
        if(id==null)throw new IllegalArgumentException("照片标识无效");String[] p=id.split(":",-1);
        if(p.length!=3||!p[0].matches("[A-Za-z0-9_-]+")||!Arrays.asList("image","video").contains(p[1]))throw new IllegalArgumentException("照片标识无效");
        try{long n=Long.parseLong(p[2]);if(n<0||!Long.toString(n).equals(p[2]))throw new NumberFormatException();}catch(NumberFormatException e){throw new IllegalArgumentException("照片编号无效");}
        return p;
    }
    static List<List<String>> chunks(Collection<String> ids){
        Map<String,LinkedHashSet<String>> groups=new LinkedHashMap<>();
        for(String id:ids){String[] p=parse(id);groups.computeIfAbsent(p[0]+":"+p[1],k->new LinkedHashSet<>()).add(id);}
        List<List<String>> chunks=new ArrayList<>();
        for(Set<String> group:groups.values()){List<String> list=new ArrayList<>(group);for(int i=0;i<list.size();i+=QUERY_LIMIT)chunks.add(new ArrayList<>(list.subList(i,Math.min(i+QUERY_LIMIT,list.size()))));}
        return chunks;
    }
}
