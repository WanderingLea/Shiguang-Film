package cn.shiguang.album;
import java.io.*;
import java.util.*;
public final class MediaRangeTest {
    static void range(String header,long total,long start,long end,boolean partial){MediaRange r=MediaRange.parse(header,total);if(r.start!=start||r.end!=end||r.partial!=partial||r.length()!=end-start+1)throw new AssertionError(header);}
    public static void main(String[] args)throws Exception{
        range(null,100,0,99,false);range("bytes=0-1",100,0,1,true);range("bytes=25-",100,25,99,true);range("bytes=-5",100,95,99,true);range("bytes=-500",100,0,99,true);range("bytes=0-999",100,0,99,true);
        for(String s:new String[]{"bytes=100-","bytes=7-2","bytes=-0","bytes=0-1,3-4","bad","bytes=999999999999999999999-"}){try{MediaRange.parse(s,100);throw new AssertionError(s);}catch(IllegalArgumentException expected){}}
        byte[] data=new byte[100];for(int i=0;i<data.length;i++)data[i]=(byte)i;
        try(InputStream limited=MediaRange.limited(new ByteArrayInputStream(data),25,10)){if(!Arrays.equals(limited.readAllBytes(),Arrays.copyOfRange(data,25,35)))throw new AssertionError();if(limited.read()!=-1)throw new AssertionError();}
        final boolean[] closed={false};InputStream source=new ByteArrayInputStream(data){public long skip(long n){return 0;}public void close(){closed[0]=true;}};
        try(InputStream limited=MediaRange.limited(source,90,2)){if(limited.read()!=90||limited.read()!=91||limited.read()!=-1)throw new AssertionError();}if(!closed[0])throw new AssertionError();
        System.out.println("PASS: complete/open-ended/suffix video ranges, bounds, skip fallback, stream limit and close propagation.");
    }
}
