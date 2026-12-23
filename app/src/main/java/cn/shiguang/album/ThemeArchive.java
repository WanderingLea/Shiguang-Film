package cn.shiguang.album;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;

/** Bounded ZIP reader. No archive entry is ever extracted to a filesystem path. */
final class ThemeArchive {
    static final int MAX_BYTES=8*1024*1024,MAX_FILE=4*1024*1024,MAX_FILES=128;
    static boolean validPath(String path){
        if(path==null||path.length()>180||!path.matches("[a-zA-Z0-9_./-]+")||path.startsWith("/"))return false;
        for(String part:path.split("/",-1))if(part.isEmpty()||part.equals(".")||part.equals(".."))return false;
        return true;
    }
    private static int u16(byte[] b,int p){return (b[p]&255)|((b[p+1]&255)<<8);}
    private static long u32(byte[] b,int p){return (long)u16(b,p)|((long)u16(b,p+2)<<16);}
    private static Map<String,long[]> directory(byte[] b)throws IOException{
        int end=-1;for(int p=b.length-22;p>=Math.max(0,b.length-65557);p--)if(u32(b,p)==0x06054b50L&&p+22+u16(b,p+20)==b.length){end=p;break;}
        if(end<0||u16(b,end+4)!=0||u16(b,end+6)!=0)throw new IOException("主题 ZIP 目录无效");
        int count=u16(b,end+10);long start=u32(b,end+16),length=u32(b,end+12);
        if(count>MAX_FILES||u16(b,end+8)!=count||start+length!=end)throw new IOException("主题 ZIP 目录无效");
        Map<String,long[]> entries=new LinkedHashMap<>();int pos=(int)start;
        for(int i=0;i<count;i++){
            if(pos+46>end||u32(b,pos)!=0x02014b50L)throw new IOException("主题 ZIP 目录损坏");
            int flags=u16(b,pos+8),method=u16(b,pos+10),n=u16(b,pos+28),extra=u16(b,pos+30),comment=u16(b,pos+32);
            long crc=u32(b,pos+16),compressed=u32(b,pos+20),size=u32(b,pos+24),offset=u32(b,pos+42);
            if(pos+46+n+extra+comment>end||(flags&1)!=0||(method!=0&&method!=8)||size>MAX_FILE||offset+30>start||((u32(b,pos+38)>>16)&0xf000)==0xa000)throw new IOException("不支持的 ZIP 条目");
            String name=new String(b,pos+46,n,StandardCharsets.UTF_8);if(name.endsWith("/")&&(size!=0||crc!=0||compressed>2))throw new IOException("ZIP 目录不能包含数据");int local=(int)offset;
            if(u32(b,local)!=0x04034b50L||u16(b,local+8)!=method)throw new IOException("ZIP 文件头不一致");
            int localName=u16(b,local+26),payload=local+30+localName+u16(b,local+28);
            if(payload+compressed>start||!name.equals(new String(b,local+30,localName,StandardCharsets.UTF_8)))throw new IOException("ZIP 文件头不一致");
            if(entries.put(name,new long[]{size,crc})!=null)throw new IOException("主题文件重复");
            pos+=46+n+extra+comment;
        }
        if(pos!=end)throw new IOException("主题 ZIP 目录长度不正确");return entries;
    }
    static Map<String,byte[]> read(InputStream source)throws IOException{
        ByteArrayOutputStream packed=new ByteArrayOutputStream();byte[] buffer=new byte[8192];int read;
        while((read=source.read(buffer))!=-1){if(packed.size()+read>MAX_BYTES)throw new IOException("主题包应小于 8 MB");packed.write(buffer,0,read);}
        byte[] bytes=packed.toByteArray();if(bytes.length<22||bytes[0]!='P'||bytes[1]!='K')throw new IOException("不是 ZIP 主题包");
        Map<String,long[]> directory=directory(bytes);
        Map<String,byte[]> files=new LinkedHashMap<>();int count=0,total=0;
        try(ZipInputStream zip=new ZipInputStream(new ByteArrayInputStream(bytes),StandardCharsets.UTF_8)){
            ZipEntry entry;while((entry=zip.getNextEntry())!=null){
                if(++count>MAX_FILES)throw new IOException("主题文件过多");
                String name=entry.getName();long[] expected=directory.remove(name);if(expected==null)throw new IOException("ZIP 目录与内容不一致");if(entry.isDirectory()){if(!validPath(name.substring(0,name.length()-1)))throw new IOException("主题路径无效");continue;}
                if(!validPath(name)||files.containsKey(name))throw new IOException("主题路径无效或重复");
                if(!name.matches("(?i)(manifest|layout|icons|motion)\\.json|theme\\.css|LICENSE(\\.txt)?|preview\\.png|assets/[a-zA-Z0-9_./-]+\\.(png|jpg|jpeg|webp|gif|woff2|ttf)"))throw new IOException("不支持的主题文件："+name);
                if(entry.getSize()>MAX_FILE)throw new IOException("单个主题资源过大");
                ByteArrayOutputStream data=new ByteArrayOutputStream();while((read=zip.read(buffer))!=-1){total+=read;if(total>MAX_BYTES||data.size()+read>MAX_FILE)throw new IOException("主题解压后过大");data.write(buffer,0,read);}
                zip.closeEntry();byte[] content=data.toByteArray();CRC32 crc=new CRC32();crc.update(content);if(content.length!=expected[0]||crc.getValue()!=expected[1])throw new IOException("主题文件校验失败");files.put(name,content);
            }
        }
        if(!directory.isEmpty())throw new IOException("ZIP 内容不完整");
        if(!files.containsKey("manifest.json")||!files.containsKey("theme.css"))throw new IOException("主题缺少 manifest.json 或 theme.css");
        return files;
    }
}
