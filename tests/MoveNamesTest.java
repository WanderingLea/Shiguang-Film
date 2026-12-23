package cn.shiguang.album;
import java.util.*;
import java.nio.charset.StandardCharsets;
public final class MoveNamesTest {
    static void equal(Object a,Object b){if(!a.equals(b))throw new AssertionError(a+" != "+b);}
    public static void main(String[] args){
        equal(MoveNames.manual("photo.PNG","旅行"),"旅行.PNG");equal(MoveNames.manual("photo.PNG","旅行.png"),"旅行.png");equal(MoveNames.manual("file","new"),"new");
        equal(MoveNames.suffix("a.b.jpg",2),"a.b_2.jpg");equal(MoveNames.suffix("video.MP4",1),"video_1.MP4");
        Set<String> names=new HashSet<>(Arrays.asList("a.jpg","a_1.jpg","a_2.jpg"));equal(MoveNames.available("a.jpg",names::contains),"a_3.jpg");names.add("a_3.jpg");equal(MoveNames.available("a.jpg",names::contains),"a_4.jpg");
        String longName="照".repeat(100)+".jpg";String generated=MoveNames.suffix(longName,999);if(generated.getBytes(StandardCharsets.UTF_8).length>240||!generated.endsWith("_999.jpg"))throw new AssertionError();
        for(String bad:new String[]{"","../name","a/b","a\\b","x\ny","x:y",".hidden"}){try{MoveNames.manual("a.png",bad);throw new AssertionError(bad);}catch(IllegalArgumentException expected){}}
        System.out.println("PASS: manual names, extension preservation, numbered collisions, UTF-8 bounds and invalid filenames.");
    }
}
