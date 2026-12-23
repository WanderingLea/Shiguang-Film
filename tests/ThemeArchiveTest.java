package cn.shiguang.album;
import java.io.*;
import java.util.*;
import java.util.zip.*;
public final class ThemeArchiveTest {
    static byte[] zip(Map<String,byte[]> entries)throws Exception{ByteArrayOutputStream out=new ByteArrayOutputStream();try(ZipOutputStream zip=new ZipOutputStream(out)){for(Map.Entry<String,byte[]> e:entries.entrySet()){zip.putNextEntry(new ZipEntry(e.getKey()));zip.write(e.getValue());zip.closeEntry();}}return out.toByteArray();}
    static void reject(byte[] data)throws Exception{try{ThemeArchive.read(new ByteArrayInputStream(data));throw new AssertionError("accepted unsafe archive");}catch(IOException expected){}}
    public static void main(String[] args)throws Exception{
        Map<String,byte[]> files=new LinkedHashMap<>();files.put("manifest.json","{}".getBytes());files.put("theme.css","body{}".getBytes());
        if(ThemeArchive.read(new ByteArrayInputStream(zip(files))).size()!=2)throw new AssertionError();
        byte[] complete=zip(files);reject(Arrays.copyOf(complete,complete.length-22));
        byte[] mismatch=complete.clone();for(int i=0;i<mismatch.length-46;i++)if(mismatch[i]==80&&mismatch[i+1]==75&&mismatch[i+2]==1&&mismatch[i+3]==2){mismatch[i+16]^=1;break;}reject(mismatch);
        for(String path:new String[]{"../escape.json","/absolute.json","assets/../../escape.png","evil.js","assets/a\\b.png"}){Map<String,byte[]> bad=new LinkedHashMap<>(files);bad.put(path,new byte[2]);reject(zip(bad));}
        Map<String,byte[]> bomb=new LinkedHashMap<>(files);bomb.put("assets/bomb.png",new byte[ThemeArchive.MAX_FILE+1]);reject(zip(bomb));
        reject(new byte[100]);
        Map<String,byte[]> many=new LinkedHashMap<>(files);for(int i=0;i<130;i++)many.put("assets/p"+i+".png",new byte[1]);reject(zip(many));
        System.out.println("ThemeArchive: normal ZIP, traversal, executable entries, decompression limits and file count passed");
    }
}
