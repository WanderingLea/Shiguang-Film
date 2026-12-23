package cn.shiguang.album;

import android.content.ContentResolver;
import android.graphics.*;
import android.media.ExifInterface;
import android.os.ParcelFileDescriptor;
import org.json.JSONObject;
import java.io.*;

/** One source decoder, one bounded visible region; never decode a whole tall original. */
final class PhotoDetail {
    private BitmapRegionDecoder decoder;
    private String fingerprint="";
    private int orientation=1;
    synchronized void close(){if(decoder!=null)decoder.recycle();decoder=null;fingerprint="";}
    private void open(ContentResolver resolver,MediaLibrary.Item item)throws IOException{
        if(decoder!=null&&fingerprint.equals(item.fingerprint))return;
        close();orientation=1;
        try(InputStream stream=resolver.openInputStream(item.uri)){
            if(stream!=null)orientation=new ExifInterface(stream).getAttributeInt(ExifInterface.TAG_ORIENTATION,1);
        }catch(IOException|RuntimeException ignored){}
        if(orientation<1||orientation>8)orientation=1;
        try(ParcelFileDescriptor file=resolver.openFileDescriptor(item.uri,"r")){
            if(file==null)throw new IOException("Image unavailable");
            decoder=BitmapRegionDecoder.newInstance(file.getFileDescriptor(),false);
        }
        if(decoder==null)throw new IOException("Region decoding unavailable");
        fingerprint=item.fingerprint;
    }
    synchronized JSONObject info(ContentResolver resolver,MediaLibrary.Item item)throws Exception{
        open(resolver,item);boolean swap=orientation>=5;
        return new JSONObject().put("width",swap?decoder.getHeight():decoder.getWidth()).put("height",swap?decoder.getWidth():decoder.getHeight());
    }
    synchronized byte[] region(ContentResolver resolver,MediaLibrary.Item item,int x,int y,int w,int h,int tw,int th,int pixels)throws IOException{
        open(resolver,item);
        int[] rect=DetailGeometry.rawRect(decoder.getWidth(),decoder.getHeight(),orientation,x,y,w,h);
        BitmapFactory.Options options=new BitmapFactory.Options();
        options.inSampleSize=DetailGeometry.sample(w,h,tw,th,pixels);
        options.inPreferredConfig=Bitmap.Config.ARGB_8888;options.inPreferredColorSpace=ColorSpace.get(ColorSpace.Named.SRGB);
        Bitmap bitmap=decoder.decodeRegion(new Rect(rect[0],rect[1],rect[2],rect[3]),options);
        if(bitmap==null)throw new IOException("Cannot decode region");
        try{
            if(orientation!=1){
                float[][] linear={{1,0,0,1},{-1,0,0,1},{-1,0,0,-1},{1,0,0,-1},{0,1,1,0},{0,-1,1,0},{0,-1,-1,0},{0,1,-1,0}};
                float[] a=linear[orientation-1];Matrix matrix=new Matrix();matrix.setValues(new float[]{a[0],a[1],0,a[2],a[3],0,0,0,1});
                Bitmap rotated=Bitmap.createBitmap(bitmap,0,0,bitmap.getWidth(),bitmap.getHeight(),matrix,false);
                if(rotated!=bitmap){bitmap.recycle();bitmap=rotated;}
            }
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            // Lossless output keeps screenshot text and fine line detail intact.
            bitmap.compress(Bitmap.CompressFormat.PNG,100,out);return out.toByteArray();
        }finally{bitmap.recycle();}
    }
}
