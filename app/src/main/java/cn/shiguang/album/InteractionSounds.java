package cn.shiguang.album;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.*;
import android.os.*;
import java.util.*;

/** Preloaded, bounded Foley. No pending playback: stale feedback is discarded. Main thread only. */
final class InteractionSounds {
    static final String[] THEMES={"classic","museum","viewer"};
    static final String[] CUES={"press","tab","open","close","transport","keep","delete","move","undo","toggle","select","deselect","selectAll","clear","search","create","rename","pin","unpin","refresh","confirm","restore","zoomIn","zoomOut","details","share","edit","slider","boundary","shuffle"};
    private final SoundPool pool;
    private final AudioManager audio;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Map<String,Integer> samples=new HashMap<>();
    private final Set<Integer> loaded=new HashSet<>();
    private final ArrayDeque<Integer> streams=new ArrayDeque<>();
    private boolean closed=false;
    private long last=-1000;
    InteractionSounds(Context context){
        audio=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
        pool=new SoundPool.Builder().setMaxStreams(2).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
        pool.setOnLoadCompleteListener((p,id,status)->main.post(()->{if(!closed&&status==0)loaded.add(id);}));
        for(String theme:THEMES)for(String cue:CUES){String key=theme+"_"+cue;
            try(AssetFileDescriptor file=context.getAssets().openFd("sounds/"+key+".wav")){samples.put(key,pool.load(file,1));}catch(Exception ignored){}
        }
    }
    static boolean assetAllowed(String file){
        for(String theme:THEMES)for(String cue:CUES)if(file.equals("sounds/"+theme+"_"+cue+".wav"))return true;
        return false;
    }
    void play(String theme,String cue,int volume){
        if(closed||volume<=0||audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0)return;
        // USAGE_MEDIA follows media volume and the system's media-specific DND policy.
        // Ring/vibrate mode describes calls, not whether the user allows media audio.
        // Audition and ordinary actions deliberately share this same playback path.
        Integer sample=samples.get(theme+"_"+cue);
        if(sample==null||!loaded.contains(sample))return;
        long now=SystemClock.uptimeMillis();if(now-last<55)return;last=now;
        while(streams.size()>=2)pool.stop(streams.removeFirst());
        float gain=Math.min(100,volume)/100f;int stream=pool.play(sample,gain,gain,1,0,1f);
        if(stream!=0)streams.addLast(stream);
    }
    String audition(String theme,int volume){
        return audition(theme,"transport",volume);
    }
    String audition(String theme,String cue,int volume){
        Integer sample=samples.get(theme+"_"+cue);
        if(sample==null||!loaded.contains(sample))return "音效正在准备，请稍后再试听。";
        if(volume<=0)return "互动音量为 0，请先调高滑块。";
        if(audio.getStreamVolume(AudioManager.STREAM_MUSIC)==0)return "手机媒体音量为 0，请按音量键调高后试听。";
        play(theme,cue,volume);return "正在试听当前主题的互动声音，声音跟随手机媒体音量。";
    }
    void stop(){if(closed)return;while(!streams.isEmpty())pool.stop(streams.removeFirst());}
    void close(){stop();closed=true;main.removeCallbacksAndMessages(null);pool.release();}
}
