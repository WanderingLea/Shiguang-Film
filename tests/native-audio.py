"""Exercise the actual native players against a tiny Android API test double.
Verifies app-side policy, not Android routing; emulator mixer checks cover that separately.
"""
from pathlib import Path
import os,shutil,subprocess
root=Path(__file__).resolve().parents[1];out=root/'app/build/native-audio-test';out.mkdir(parents=True,exist_ok=True)
stubs={
'android/content/Context.java':'''package android.content;
public class Context {
 public static final String AUDIO_SERVICE="audio",NOTIFICATION_SERVICE="notification";
 public final android.media.AudioManager audio=new android.media.AudioManager();
 public Object getSystemService(String name){if(name.equals(AUDIO_SERVICE))return audio;throw new AssertionError("Media feedback must not query notification permissions");}
 public android.content.res.AssetManager getAssets(){return new android.content.res.AssetManager();}
}''',
'android/content/res/AssetManager.java':'''package android.content.res;
public class AssetManager {public AssetFileDescriptor openFd(String name){return new AssetFileDescriptor();}}''',
'android/content/res/AssetFileDescriptor.java':'''package android.content.res;
public class AssetFileDescriptor implements AutoCloseable {public void close(){}}''',
'android/media/AudioManager.java':'''package android.media;
public class AudioManager {
 public static final int STREAM_MUSIC=3,RINGER_MODE_NORMAL=2,RINGER_MODE_VIBRATE=1,RINGER_MODE_SILENT=0;
 public int media=18,ringer=RINGER_MODE_VIBRATE,ringQueries=0;
 public int getStreamVolume(int stream){if(stream!=STREAM_MUSIC)throw new AssertionError("Wrong stream");return media;}
 public int getRingerMode(){ringQueries++;return ringer;}
}''',
'android/media/AudioAttributes.java':'''package android.media;
public class AudioAttributes {public static final int USAGE_MEDIA=1,CONTENT_TYPE_SONIFICATION=4;
 public int usage;public static class Builder {
 private final AudioAttributes a=new AudioAttributes();public Builder setUsage(int usage){a.usage=usage;return this;}
 public Builder setContentType(int type){return this;}public AudioAttributes build(){return a;}
 }}''',
'android/media/SoundPool.java':'''package android.media;
public class SoundPool {
 public static int plays=0;private int next=0;private OnLoadCompleteListener listener;
 public interface OnLoadCompleteListener{void onLoadComplete(SoundPool pool,int id,int status);}
 public static class Builder {public Builder setMaxStreams(int n){return this;}
 public Builder setAudioAttributes(AudioAttributes a){if(a.usage!=AudioAttributes.USAGE_MEDIA)throw new AssertionError("Must use platform media policy");return this;}
 public SoundPool build(){return new SoundPool();}}
 public void setOnLoadCompleteListener(OnLoadCompleteListener l){listener=l;}
 public int load(android.content.res.AssetFileDescriptor f,int priority){int id=++next;listener.onLoadComplete(this,id,0);return id;}
 public int load(android.content.Context c,int res,int priority){int id=++next;listener.onLoadComplete(this,id,0);return id;}
 public int play(int sample,float left,float right,int priority,int loop,float rate){if(left<=0||right<=0)throw new AssertionError("Zero gain should not play");return ++plays;}
 public void stop(int stream){}public void release(){}
}''',
'android/os/Looper.java':'''package android.os; public class Looper{public static Looper getMainLooper(){return new Looper();}}''',
'android/os/SystemClock.java':'''package android.os;public class SystemClock{public static long now=10000;public static long uptimeMillis(){return now;}}''',
'android/os/Handler.java':'''package android.os;public class Handler{public Handler(Looper l){}public void post(Runnable r){r.run();}public void postDelayed(Runnable r,long ms){SystemClock.now+=ms;r.run();}public void removeCallbacksAndMessages(Object token){}}''',
'cn/shiguang/album/film/R.java':'''package cn.shiguang.album.film;public class R{public static class raw{public static final int task_start=1,task_complete=2;}}''',
'cn/shiguang/album/NativeAudioTest.java':'''package cn.shiguang.album;
import android.content.Context;import android.media.*;import android.os.SystemClock;
public class NativeAudioTest {
 static void check(boolean b,String message){if(!b)throw new AssertionError(message);}
 static void later(){SystemClock.now+=1000;}
 public static void main(String[] args){
 Context c=new Context();InteractionSounds interactive=new InteractionSounds(c);TaskSounds task=new TaskSounds(c);
 for(int mode:new int[]{0,1,2}){c.audio.ringer=mode;
   for(String theme:InteractionSounds.THEMES)for(String cue:InteractionSounds.CUES){later();int n=SoundPool.plays;interactive.play(theme,cue,45);check(SoundPool.plays==n+1,"Ordinary interaction suppressed in ring mode "+mode+" / "+theme+" / "+cue);}
   later();int n=SoundPool.plays;interactive.audition("classic",45);check(SoundPool.plays==n+1,"Audition mismatch");
   for(boolean finished:new boolean[]{false,true}){later();n=SoundPool.plays;task.play(finished,80);check(SoundPool.plays==n+1,"Task cue suppressed");later();n=SoundPool.plays;task.audition(finished,80);check(SoundPool.plays==n+1,"Task audition mismatch");}
 }
 check(c.audio.ringQueries==0,"Ringer mode must not mute media sounds");
 c.audio.media=0;later();int n=SoundPool.plays;interactive.play("viewer","transport",45);task.play(false,80);interactive.audition("viewer",45);task.audition(true,80);check(SoundPool.plays==n,"Zero media volume");
 c.audio.media=18;later();interactive.play("viewer","transport",0);task.play(false,0);check(SoundPool.plays==n,"Zero app volume");
 later();interactive.play("bad","transport",45);interactive.play("viewer","bad",45);check(SoundPool.plays==n,"Invalid cue");
 interactive.close();task.close();later();interactive.play("viewer","transport",45);task.play(false,80);check(SoundPool.plays==n,"Closed player");
 System.out.println("PASS: actual native players: 270 ordinary cues across ring/silent/vibrate, audition parity, task cues, zero volume, invalid IDs and closed lifetime.");
 }}'''
}
for name,source in stubs.items():
    p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(source,encoding='utf-8')
java=Path(shutil.which('java')).resolve().parent;suffix='.exe' if os.name=='nt' else ''
sources=[out/name for name in stubs]+[root/'app/src/main/java/cn/shiguang/album'/name for name in ['InteractionSounds.java','TaskSounds.java']]
subprocess.run([str(java/('javac'+suffix)),'-encoding','UTF-8','-d',str(out),*map(str,sources)],check=True)
subprocess.run([str(java/('java'+suffix)),'-cp',str(out),'cn.shiguang.album.NativeAudioTest'],check=True)
