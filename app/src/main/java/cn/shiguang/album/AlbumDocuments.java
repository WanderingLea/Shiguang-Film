package cn.shiguang.album;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.storage.*;
import android.provider.DocumentsContract;
import java.util.*;

/** Rename the whole real directory through an explicitly granted parent tree. */
final class AlbumDocuments {
    static final String AUTHORITY="com.android.externalstorage.documents";
    static String documentId(Context context,String volume,String path){
        for(StorageVolume storage:context.getSystemService(StorageManager.class).getStorageVolumes()){
            if(volume.equals(storage.getMediaStoreVolumeName())){
                String prefix=storage.isPrimary()?"primary":storage.getUuid();
                if(prefix!=null)return prefix+":"+path.replaceAll("/+$","");
            }
        }
        throw new IllegalArgumentException("存储空间当前不可用");
    }
    static final class Folder {
        final String id,name,mime;final long flags;
        Folder(Cursor c){id=c.getString(0);name=c.getString(1);mime=c.getString(2);flags=c.getLong(3);}
        boolean directory(){return DocumentsContract.Document.MIME_TYPE_DIR.equals(mime);}
    }
    static List<Folder> children(ContentResolver resolver,Uri tree,String parentId){
        if(!AUTHORITY.equals(tree.getAuthority())||!DocumentsContract.isTreeUri(tree)||!AlbumPaths.sameTree(parentId,DocumentsContract.getTreeDocumentId(tree)))throw new IllegalArgumentException("选取的文件夹不正确，请选择提示中的上一级目录");
        Uri uri=DocumentsContract.buildChildDocumentsUriUsingTree(tree,parentId);List<Folder> out=new ArrayList<>();
        String[] columns={DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE,DocumentsContract.Document.COLUMN_FLAGS};
        try(Cursor c=resolver.query(uri,columns,null,null,null)){
            if(c==null)throw new IllegalStateException("无法读取文件夹，请重新授权");
            while(c.moveToNext())out.add(new Folder(c));
        }
        return out;
    }
    static Folder sourceAndCheckTarget(ContentResolver resolver,Uri tree,String parentId,String sourceId,String targetName){
        Folder source=null;
        for(Folder f:children(resolver,tree,parentId)){
            if(f.id.equals(sourceId))source=f;
            else if(f.name.equalsIgnoreCase(targetName))throw new IllegalArgumentException("同一目录下已存在这个名称，未改名，也未合并相册");
        }
        if(source==null||!source.directory())throw new IllegalArgumentException("原相册文件夹已不存在，请刷新后重试");
        if(source.name.equalsIgnoreCase(targetName))throw new IllegalArgumentException("请输入不同的相册名称");
        if((source.flags&DocumentsContract.Document.FLAG_SUPPORTS_RENAME)==0)throw new IllegalArgumentException("系统不允许重命名这个文件夹");
        return source;
    }
    static Folder rename(ContentResolver resolver,Uri tree,String parentId,String sourceId,String targetName)throws Exception{
        sourceAndCheckTarget(resolver,tree,parentId,sourceId,targetName);
        Uri result=DocumentsContract.renameDocument(resolver,DocumentsContract.buildDocumentUriUsingTree(tree,sourceId),targetName);
        if(result==null)throw new IllegalStateException("系统未返回改名结果，请刷新相册核对");
        String resultId=DocumentsContract.getDocumentId(result);
        for(Folder f:children(resolver,tree,parentId))if(f.id.equals(resultId)&&f.directory())return f;
        throw new IllegalStateException("暂时无法核对改名结果，请刷新相册");
    }
}
