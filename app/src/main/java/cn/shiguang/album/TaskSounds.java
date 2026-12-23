package cn.shiguang.album;

import android.content.Context;
import android.media.*;
import android.os.*;
import cn.shiguang.album.film.R;
import java.util.*;

/** Native playback is independent of WebView autoplay/audio-context state. */
final class TaskSounds {
    private final SoundPool pool;
    private final AudioManager manager;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Set<Integer> loaded=new HashSet<>();
    private final Set<Integer> failed=new HashSet<>();
    private final int start,complete;
    private Runnable pending;
    private long lastPlayed=0;
    private boolean closed=false;
    TaskSounds(Context context){
        manager=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        pool=new SoundPool.Builder().setMaxStreams(2).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
        pool.setOnLoadCompleteListener((p,id,status)->main.post(()->{if(closed)return;if(status==0)loaded.add(id);else failed.add(id);if(pending!=null){Runnable next=pending;pending=null;next.run();}}));
        start=pool.load(context,R.raw.task_start,1);complete=pool.load(context,R.raw.task_complete,1);
    }
    void play(boolean finished,int volume){
        if(closed||volume<=0||manager.getStreamVolume(AudioManager.STREAM_MUSIC)==0)return;
        // Task cues use the same media-volume policy as interaction sounds and auditions.
        // Android applies any DND media restriction to USAGE_MEDIA itself.
        int sample=finished?complete:start;
        if(sample<=0||failed.contains(sample))return;
        if(!loaded.contains(sample)){long requested=SystemClock.uptimeMillis();pending=()->{if(SystemClock.uptimeMillis()-requested<2000)play(finished,volume);};return;}
        long now=SystemClock.uptimeMillis(),delay=Math.max(0,260-(now-lastPlayed));lastPlayed=now+delay;
        main.postDelayed(()->{if(!closed){float gain=Math.max(0,Math.min(100,volume))/100f;pool.play(sample,gain,gain,1,0,1);}},delay);
    }
    String audition(boolean finished,int volume){
        if((finished?complete:start)<=0||failed.contains(finished?complete:start))return "音效未能加载，请重新打开应用后再试听。";
        if(volume<=0)return "应用提示音量为 0，请先调高滑块。";
        if(manager.getStreamVolume(AudioManager.STREAM_MUSIC)==0)return "手机媒体音量为 0，请按音量键调高后试听。";
        play(finished,volume);return "正在试听"+(finished?"完成提示音":"开始提示音")+"，声音跟随手机媒体音量。";
    }
    void close(){closed=true;pending=null;main.removeCallbacksAndMessages(null);pool.release();}
}
