package cn.shiguang.album;

import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Immutable package blobs plus an atomic catalog, so interrupted upgrades retain the old theme. */
final class ThemeStore {
    private final File directory;
    private final AtomicFile index;
    ThemeStore(File files){directory=new File(files,"themes");index=new AtomicFile(new File(directory,"catalog.json"));}
    private static boolean id(String id){return id!=null&&id.matches("[a-z][a-z0-9-]{2,63}");}
    synchronized JSONObject catalog()throws Exception{
        try{return new JSONObject(new String(index.readFully(),StandardCharsets.UTF_8));}
        catch(FileNotFoundException e){if(index.getBaseFile().exists())throw e;return new JSONObject().put("active","").put("themes",new JSONArray());}
    }
    private JSONObject entry(String id)throws Exception{if(!id(id))throw new IOException("主题 ID 不正确");JSONArray themes=catalog().getJSONArray("themes");for(int i=0;i<themes.length();i++)if(id.equals(themes.getJSONObject(i).getString("id")))return themes.getJSONObject(i);throw new IOException("主题不存在");}
    synchronized String read(String id)throws Exception{String file=entry(id).getString("file");if(!file.matches("package-[a-f0-9-]+\\.json"))throw new IOException("主题记录损坏");File source=new File(directory,file);if(source.length()>12*1024*1024)throw new IOException("主题记录过大");return new String(java.nio.file.Files.readAllBytes(source.toPath()),StandardCharsets.UTF_8);}
    private void write(AtomicFile file,String data)throws IOException{if(!directory.isDirectory()&&!directory.mkdirs())throw new IOException("无法创建主题目录");FileOutputStream stream=null;try{stream=file.startWrite();stream.write(data.getBytes(StandardCharsets.UTF_8));file.finishWrite(stream);}catch(IOException e){if(stream!=null)file.failWrite(stream);throw e;}}
    synchronized void save(String json)throws Exception{
        if(json.length()>12*1024*1024)throw new IOException("主题记录过大");
        JSONObject bundle=new JSONObject(json),files=bundle.getJSONObject("files"),m=new JSONObject(files.getJSONObject("manifest.json").getString("data"));
        String key=m.getString("id");if(!id(key)||!"shiguang-theme".equals(m.getString("format"))||m.getInt("formatVersion")!=1||!Arrays.asList("classic","museum","viewer").contains(m.getString("base")))throw new IOException("主题格式不正确");
        if(files.length()>128||!files.has("theme.css"))throw new IOException("主题文件不正确");Iterator<String> names=files.keys();while(names.hasNext())if(!ThemeArchive.validPath(names.next()))throw new IOException("主题路径不正确");
        JSONObject catalog=catalog();JSONArray old=catalog.getJSONArray("themes"),next=new JSONArray();String oldFile=null;
        for(int i=0;i<old.length();i++){JSONObject item=old.getJSONObject(i);if(key.equals(item.getString("id")))oldFile=item.getString("file");else next.put(item);}
        if(next.length()>=12)throw new IOException("最多保留 12 个导入主题");
        String file="package-"+UUID.randomUUID()+".json";AtomicFile target=new AtomicFile(new File(directory,file));write(target,json);
        JSONObject meta=new JSONObject();for(String field:new String[]{"id","name","version","author","description","base"})meta.put(field,m.getString(field));meta.put("file",file);next.put(meta);catalog.put("themes",next);
        try{write(index,catalog.toString());}catch(Exception e){target.delete();throw e;}
        if(oldFile!=null&&oldFile.matches("package-[a-f0-9-]+\\.json"))new AtomicFile(new File(directory,oldFile)).delete();
    }
    synchronized void select(String id)throws Exception{if(!id.isEmpty())entry(id);JSONObject catalog=catalog();catalog.put("active",id);write(index,catalog.toString());}
    synchronized void remove(String id)throws Exception{
        JSONObject item=entry(id),catalog=catalog();JSONArray old=catalog.getJSONArray("themes"),next=new JSONArray();for(int i=0;i<old.length();i++)if(!id.equals(old.getJSONObject(i).getString("id")))next.put(old.get(i));catalog.put("themes",next);if(id.equals(catalog.optString("active")))catalog.put("active","");write(index,catalog.toString());String file=item.getString("file");if(file.matches("package-[a-f0-9-]+\\.json"))new AtomicFile(new File(directory,file)).delete();
    }
}
