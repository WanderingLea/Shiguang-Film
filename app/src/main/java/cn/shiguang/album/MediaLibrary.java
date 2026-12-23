package cn.shiguang.album;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.media.ExifInterface;
import java.io.InputStream;
import android.os.Bundle;
import android.provider.MediaStore;
import org.json.*;
import java.util.*;

/** MediaStore is the only source of file identity. Paths supplied by the UI are never file paths. */
final class MediaLibrary {
    final Context context;
    final ContentResolver resolver;
    static final String[] COLUMNS={"_id","_display_name","mime_type","_size","datetaken","date_added","date_modified","relative_path","is_trashed"};
    MediaLibrary(Context c){context=c;resolver=c.getContentResolver();}

    static final class Item {
        final String id,volume,kind,name,mime,path,albumKey,albumName,fingerprint;
        final long size,date,taken,added,modified;
        final Uri uri;
        final boolean trashed;
        Item(Cursor c,String v,String k){
            volume=v;kind=k;long number=c.getLong(0);id=v+":"+k+":"+number;
            uri=ContentUris.withAppendedId(collection(v,k),number);
            String rawName=c.getString(1);name=rawName!=null&&!rawName.trim().isEmpty()?rawName:"未命名";String rawMime=c.getString(2);mime=rawMime!=null&&rawMime.indexOf('/')>0?rawMime:(k.equals("video")?"video/mp4":"image/jpeg");
            size=c.getLong(3);taken=c.isNull(4)?0:c.getLong(4);added=c.isNull(5)?0:c.getLong(5)*1000;date=taken>0?taken:added;
            modified=c.getLong(6);path=Objects.toString(c.getString(7),"");albumKey=v+"|"+path;
            String stripped=path.replaceAll("/+$","");int slash=stripped.lastIndexOf('/');albumName=stripped.isEmpty()?"存储根目录":stripped.substring(slash+1);
            fingerprint=id+"|"+path+"|"+name+"|"+size+"|"+modified;trashed=c.getInt(8)!=0;
        }
        JSONObject json() throws JSONException {return new JSONObject().put("id",id).put("name",name).put("mime",mime).put("size",size).put("date",date).put("taken",taken).put("added",added).put("volume",volume).put("path",path).put("albumKey",albumKey).put("albumName",albumName).put("fingerprint",fingerprint);}
    }
    // Read only the selected photo's EXIF; never modify metadata or request location.
    JSONObject shooting(Item item){
        JSONObject data=new JSONObject();
        if(!item.mime.startsWith("image/"))return data;
        try(InputStream input=resolver.openInputStream(item.uri)){
            if(input==null)return data;
            ExifInterface exif=new ExifInterface(input);
            String make=exif.getAttribute(ExifInterface.TAG_MAKE),model=exif.getAttribute(ExifInterface.TAG_MODEL);
            if(make!=null)data.put("make",make.trim());
            if(model!=null)data.put("model",model.trim());
            putPositive(data,"aperture",exif.getAttributeDouble(ExifInterface.TAG_F_NUMBER,0));
            putPositive(data,"exposure",exif.getAttributeDouble(ExifInterface.TAG_EXPOSURE_TIME,0));
            putPositive(data,"focalLength",exif.getAttributeDouble(ExifInterface.TAG_FOCAL_LENGTH,0));
            putPositive(data,"iso",exif.getAttributeInt(ExifInterface.TAG_ISO_SPEED_RATINGS,0));
        }catch(Exception ignored){ /* Missing, unsupported or unreadable EXIF stays blank. */ }
        return data;
    }
    private static void putPositive(JSONObject data,String key,double value)throws JSONException{
        if(Double.isFinite(value)&&value>0)data.put(key,value);
    }
    static Uri collection(String volume,String kind){return kind.equals("video")?MediaStore.Video.Media.getContentUri(volume):MediaStore.Images.Media.getContentUri(volume);}
    List<Item> readAll(boolean images,boolean videos){
        List<Item> items=new ArrayList<>();
        for(String volume:MediaStore.getExternalVolumeNames(context))for(String kind:new String[]{"image","video"}){
            if((kind.equals("image")&&!images)||(kind.equals("video")&&!videos))continue;
            try(Cursor cursor=resolver.query(collection(volume,kind),COLUMNS,"is_pending=0 AND is_trashed=0",null,"date_added DESC")){
                if(cursor!=null)while(cursor.moveToNext())items.add(new Item(cursor,volume,kind));
            }
        }
        items.sort((a,b)->Long.compare(b.date,a.date));return items;
    }
    List<Item> readTrash(boolean images,boolean videos){
        List<Item> items=new ArrayList<>();
        Bundle args=new Bundle();
        args.putInt(MediaStore.QUERY_ARG_MATCH_TRASHED,MediaStore.MATCH_ONLY);
        args.putString(ContentResolver.QUERY_ARG_SQL_SELECTION,"is_pending=0");
        args.putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER,"date_modified DESC");
        for(String volume:MediaStore.getExternalVolumeNames(context))for(String kind:new String[]{"image","video"}){
            if((kind.equals("image")&&!images)||(kind.equals("video")&&!videos))continue;
            try(Cursor cursor=resolver.query(collection(volume,kind),COLUMNS,args,null)){
                if(cursor!=null)while(cursor.moveToNext()){
                    Item item=new Item(cursor,volume,kind);
                    if(item.trashed)items.add(item);
                }
            }
        }
        items.sort((a,b)->Long.compare(b.modified,a.modified));return items;
    }
    Item find(String id){
        String[] bits=id.split(":",-1);if(bits.length!=3||(!bits[1].equals("image")&&!bits[1].equals("video")))return null;
        long n;try{n=Long.parseLong(bits[2]);}catch(NumberFormatException e){return null;}
        if(n<0||!MediaStore.getExternalVolumeNames(context).contains(bits[0]))return null;
        Uri uri=ContentUris.withAppendedId(collection(bits[0],bits[1]),n);
        Bundle args=new Bundle();args.putInt(MediaStore.QUERY_ARG_MATCH_TRASHED,MediaStore.MATCH_INCLUDE);
        try(Cursor c=resolver.query(uri,COLUMNS,args,null)){
            if(c==null)throw new IllegalStateException("系统暂时无法读取照片信息，请刷新后重试");
            return c.moveToFirst()?new Item(c,bits[0],bits[1]):null;
        }
    }
    Map<String,Item> findAll(Collection<String> ids){
        Map<String,Item> found=new HashMap<>();Set<String> volumes=MediaStore.getExternalVolumeNames(context);
        for(List<String> chunk:MediaBatchIds.chunks(ids)){
            String[] first=MediaBatchIds.parse(chunk.get(0));
            if(!volumes.contains(first[0]))throw new IllegalStateException("存储卷暂不可用，不能核实删除结果");
            String[] args=new String[chunk.size()];for(int i=0;i<args.length;i++)args[i]=MediaBatchIds.parse(chunk.get(i))[2];
            Bundle query=new Bundle();query.putInt(MediaStore.QUERY_ARG_MATCH_TRASHED,MediaStore.MATCH_INCLUDE);
            query.putString(ContentResolver.QUERY_ARG_SQL_SELECTION,"_id IN ("+String.join(",",Collections.nCopies(args.length,"?"))+")");
            query.putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS,args);
            try(Cursor c=resolver.query(collection(first[0],first[1]),COLUMNS,query,null)){
                if(c==null)throw new IllegalStateException("系统暂未返回照片信息，已停止核对");
                while(c.moveToNext()){Item item=new Item(c,first[0],first[1]);found.put(item.id,item);}
            }
        }
        return found;
    }
    static boolean validDestination(String path,String mime){
        if(path.isEmpty()||!path.endsWith("/")||path.startsWith("/")||path.contains("..")||path.contains("\\")||path.indexOf('\0')>=0)return false;
        String root=path.split("/")[0];return root.equals("Pictures")||root.equals("DCIM")||(mime!=null&&mime.startsWith("video/")&&root.equals("Movies"));
    }
    boolean collides(Item item,String path,String name){
        Uri files=MediaStore.Files.getContentUri(item.volume);
        try(Cursor c=resolver.query(files,new String[]{"_id"},"relative_path=? COLLATE NOCASE AND _display_name=? COLLATE NOCASE",new String[]{path,name},null)){
            if(c==null)throw new IllegalStateException("无法检查目标目录，请刷新后重试");return c.moveToFirst();
        }
    }
    String moveName(Item item,JSONObject decision){
        JSONObject rename=decision.optJSONObject("rename");String path=decision.optJSONObject("target").optString("path"),name=item.name;
        if(rename!=null){String mode=rename.optString("mode");
            if(mode.equals("auto"))return MoveNames.available(item.name,candidate->collides(item,path,candidate));
            if(!mode.equals("manual"))throw new IllegalArgumentException("文件改名方式无效");
            name=MoveNames.manual(item.name,rename.optString("name"));
        }
        if(collides(item,path,name))throw new MoveNames.Conflict();return name;
    }
    Item move(Item item,JSONObject target,String name){
        String path=target.optString("path"),volume=target.optString("volume");
        if(!volume.equals(item.volume)||!validDestination(path,item.mime)||!target.optString("key").equals(volume+"|"+path))throw new IllegalArgumentException("目标相册无效或不在同一存储空间");
        if(path.equals(item.path))throw new IllegalArgumentException("照片已在目标相册中");
        if(collides(item,path,name))throw new MoveNames.Conflict();
        ContentValues values=new ContentValues();values.put(MediaStore.MediaColumns.RELATIVE_PATH,path);values.put(MediaStore.MediaColumns.DISPLAY_NAME,name);
        int changed=resolver.update(item.uri,values,null,null);
        Item actual=find(item.id);
        if(changed!=1||actual==null||!actual.path.equals(path))throw new IllegalStateException("系统未确认移动成功，请检查相册后重试");
        return actual;
    }
}
