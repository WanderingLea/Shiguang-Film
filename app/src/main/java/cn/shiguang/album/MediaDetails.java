package cn.shiguang.album;

import android.content.ContentResolver;
import android.graphics.BitmapFactory;
import android.media.ExifInterface;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.MediaStore;
import org.json.*;
import java.io.InputStream;
import java.util.*;

/** Reads metadata only, without decoding full images or modifying any file. */
final class MediaDetails {
    static JSONObject read(ContentResolver resolver,MediaLibrary.Item item,boolean location)throws Exception{
        JSONObject data=item.json().put("modified",item.modified*1000).put("uri",item.uri.toString());
        JSONArray camera=new JSONArray();data.put("camera",camera);
        data.put("locationState",location?"missing":"permission");
        Uri original=location?MediaStore.setRequireOriginal(item.uri):item.uri;
        if(item.mime.startsWith("image/")){
            BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;
            try(InputStream input=resolver.openInputStream(item.uri)){BitmapFactory.decodeStream(input,null,bounds);}
            if(bounds.outWidth>0)data.put("width",bounds.outWidth).put("height",bounds.outHeight);
            if(bounds.outColorSpace!=null)data.put("colorSpace",bounds.outColorSpace.getName());
            try(InputStream input=resolver.openInputStream(original)){
                if(input==null)throw new java.io.IOException("无法读取原文件");
                ExifInterface exif=new ExifInterface(input);
                int orientation=exif.getAttributeInt(ExifInterface.TAG_ORIENTATION,1);data.put("orientation",orientation);
                if(orientation>=5&&orientation<=8&&data.has("width")){int w=data.getInt("width");data.put("width",data.getInt("height")).put("height",w);}
                String[][] tags={{"拍摄时间（EXIF）","DateTimeOriginal"},{"时区偏移","OffsetTimeOriginal"},{"亚秒时间","SubSecTimeOriginal"},{"数字化时间","DateTimeDigitized"},{"相机厂商","Make"},{"相机型号","Model"},{"镜头厂商","LensMake"},{"镜头型号","LensModel"},{"光圈","FNumber"},{"曝光时间（秒）","ExposureTime"},{"感光度 ISO","ISOSpeedRatings"},{"焦距（毫米）","FocalLength"},{"等效 35mm 焦距","FocalLengthIn35mmFilm"},{"曝光补偿（EV）","ExposureBiasValue"},{"曝光程序","ExposureProgram"},{"测光模式","MeteringMode"},{"白平衡","WhiteBalance"},{"闪光灯","Flash"},{"曝光模式","ExposureMode"},{"色彩空间（EXIF）","ColorSpace"},{"位深","BitsPerSample"},{"软件","Software"},{"作者","Artist"},{"版权","Copyright"},{"描述","ImageDescription"},{"备注","UserComment"}};
                for(String[] pair:tags){String value=exif.getAttribute(pair[1]);if(value!=null&&!value.trim().isEmpty())camera.put(new JSONObject().put("label",pair[0]).put("tag",pair[1]).put("value",clean(value)));}
                if(location){float[] ll=new float[2];if(exif.getLatLong(ll)&&valid(ll[0],ll[1])){
                    JSONObject gps=new JSONObject().put("latitude",ll[0]).put("longitude",ll[1]);
                    double altitude=exif.getAltitude(Double.NaN);if(Double.isFinite(altitude))gps.put("altitude",altitude);
                    for(String[] pair:new String[][]{{"datum","GPSMapDatum"},{"date","GPSDateStamp"},{"time","GPSTimeStamp"},{"direction","GPSImgDirection"},{"directionRef","GPSImgDirectionRef"},{"accuracy","GPSHPositioningError"}}){String value=exif.getAttribute(pair[1]);if(value!=null)gps.put(pair[0],clean(value));}
                    data.put("gps",gps).put("locationState","available");
                }}
            }catch(SecurityException unavailable){data.put("locationState","permission").put("metadataNote","原始拍摄信息读取权限不足，仍可查看文件信息。");}
            catch(Exception unsupported){data.put("metadataNote","该文件未提供可读取的完整 EXIF 信息。");}
        }else if(item.mime.startsWith("video/")){
            try(android.content.res.AssetFileDescriptor file=resolver.openAssetFileDescriptor(original,"r");MediaMetadataRetriever retriever=new MediaMetadataRetriever()){
                if(file==null)throw new java.io.IOException("无法读取视频");
                if(file.getDeclaredLength()<0)retriever.setDataSource(file.getFileDescriptor());else retriever.setDataSource(file.getFileDescriptor(),file.getStartOffset(),file.getDeclaredLength());
                for(int[] pair:new int[][]{{MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH,0},{MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT,1},{MediaMetadataRetriever.METADATA_KEY_DURATION,2},{MediaMetadataRetriever.METADATA_KEY_BITRATE,3},{MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION,4}}){String value=retriever.extractMetadata(pair[0]);if(value!=null)data.put(new String[]{"width","height","duration","bitrate","rotation"}[pair[1]],Long.parseLong(value));}
                if(location){String value=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION);if(value!=null){java.util.regex.Matcher m=java.util.regex.Pattern.compile("([+-]\\d+(?:\\.\\d+)?)([+-]\\d+(?:\\.\\d+)?)").matcher(value);if(m.find()){double lat=Double.parseDouble(m.group(1)),lon=Double.parseDouble(m.group(2));if(valid(lat,lon))data.put("gps",new JSONObject().put("latitude",lat).put("longitude",lon)).put("locationState","available");}}}
            }catch(SecurityException unavailable){data.put("locationState","permission").put("metadataNote","原始视频信息读取权限不足，仍可查看文件信息。");}
            catch(Exception unsupported){data.put("metadataNote","部分视频拍摄信息不可读。");}
        }
        return data;
    }
    static boolean valid(double lat,double lon){return Double.isFinite(lat)&&Double.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;}
    static String clean(String s){s=s.replaceAll("[\\p{Cntrl}&&[^\\n\\t]]","").trim();return s.substring(0,Math.min(2048,s.length()));}
}
