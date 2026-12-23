package cn.shiguang.album;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.graphics.ColorSpace;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.provider.DocumentsContract;
import android.util.*;
import android.view.*;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/** Offline WebView presentation; media access and approved mutations are native Android operations. */
public final class MainActivity extends Activity {
    private static final int ACCESS=10,THEME_PICK=91,MEDIA_LOCATION=92,EDIT_GRANT=93,EDIT_PHOTO=94;
    private MediaLibrary.Item editingPhoto;
    private String locationRequestToken="";
    private final ExecutorService mediaReader=Executors.newSingleThreadExecutor();
    private final java.util.concurrent.atomic.AtomicReference<String> placeRequest=new java.util.concurrent.atomic.AtomicReference<>();
    private boolean activityVisible=false;
    private TaskSounds taskSounds;
    private InteractionSounds interactionSounds;
    private ThemeStore themes;
    private StatisticsStore statistics;
    private String statisticsError="";
    private boolean themePicking=false;
    private volatile String pendingThemeToken="",pendingThemeJson="";
    private final Object previewDecodeLock=new Object();
    private final PhotoDetail photoDetail=new PhotoDetail();
    private ScheduledFuture<?> detailIdle;
    private volatile PerformanceBudget performance=new PerformanceBudget(2,256);
    private WebView web;
    private android.widget.FrameLayout container;
    private volatile String appearanceMode="system";
    private volatile boolean systemDark=false;
    private volatile int statusInsetTop=0;
    private MediaLibrary library;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Map<String,MediaLibrary.Item> index=new ConcurrentHashMap<>();
    private volatile Map<String,MediaLibrary.Item> trashIndex=Collections.emptyMap();
    private final Map<String,MediaLibrary.Item> coverIndex=new ConcurrentHashMap<>();
    private final LruCache<String,byte[]> thumbnails=new LruCache<String,byte[]>(12*1024*1024){@Override protected int sizeOf(String k,byte[] v){return v.length;}};
    private final LruCache<String,String> shootingCache=new LruCache<>(128);
    private Set<String> excluded=ConcurrentHashMap.newKeySet();
    private AtomicFile stateFile,journalFile,renameFile;
    private DraftWriter draftWriter;
    private AppTrashStore appTrash;
    private String appTrashError="";
    private volatile String trashDestination="system",trashView="system";
    private JSONObject albumRename;
    private int albumRenameRequest=-1,nextAlbumRenameRequest=61000;
    private volatile boolean ready=false,executing=false,closed=false,webRevealed=false;
    private final Object fileLock=new Object();
    private JSONArray journal=new JSONArray();
    private static final class OperationRun {
        final MediaConsentSession<JSONObject> session;
        final boolean purge;
        boolean background=false;
        final String taskId=java.util.UUID.randomUUID().toString();
        final Map<String,JSONObject> lockedDrafts=new HashMap<>();
        long lastProgress=0;
        final String trashMode;
        final List<JSONObject> results=new ArrayList<>();
        List<JSONObject> requested=Collections.emptyList();
        int completed=0;
        OperationRun(List<JSONObject> plan,boolean purge,String trashMode){
            this.purge=purge;this.trashMode=trashMode;
            for(JSONObject d:plan)try{lockedDrafts.put(d.getString("id"),new JSONObject(d.toString()));}catch(JSONException ignored){}
            session=new MediaConsentSession<>(plan,d->purge?"purge":d.optString("kind"));
        }
    }
    private volatile OperationRun operationRun;
    private boolean resumingFromMediaConsent=false;
    private final java.util.concurrent.atomic.AtomicBoolean journalTrimQueued=new java.util.concurrent.atomic.AtomicBoolean();
    private static int nextMediaRequest=1000;
    private static synchronized int mediaRequestCode(){int code=nextMediaRequest++;if(nextMediaRequest>60000)nextMediaRequest=1000;return code;}
    private final java.util.concurrent.atomic.AtomicBoolean trashRefreshing=new java.util.concurrent.atomic.AtomicBoolean(),libraryRefreshing=new java.util.concurrent.atomic.AtomicBoolean();
    private volatile String surface="cover";
    private String confirmationToken;
    private Runnable confirmAction,cancelAction;
    private static volatile String diagnosticPhase="startup";
    private static boolean crashRecorderInstalled=false;
    private final Set<CancellationSignal> thumbnailSignals=ConcurrentHashMap.newKeySet();
    private final ScheduledExecutorService thumbnailTimeouts=Executors.newSingleThreadScheduledExecutor();
    private final Object[] thumbnailLanes={new Object(),new Object()};

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(Build.VERSION.SDK_INT>=31){
            getSplashScreen().setOnExitAnimationListener(splashView->{
                splashView.animate()
                    .alpha(0f).scaleX(1.06f).scaleY(1.06f)
                    .setDuration(280)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator())
                    .withEndAction(splashView::remove)
                    .start();
            });
        }
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        installCrashRecorder();
        String savedAppearance=getSharedPreferences("appearance",MODE_PRIVATE).getString("mode","system");
        if(validAppearance(savedAppearance))appearanceMode=savedAppearance;
        systemDark=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(android.graphics.Color.TRANSPARENT);
        getWindow().setStatusBarContrastEnforced(false);
        WindowManager.LayoutParams windowParams=getWindow().getAttributes();
        windowParams.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        getWindow().setAttributes(windowParams);
        library=new MediaLibrary(this);
        themes=new ThemeStore(getFilesDir());
        applyPerformance(getSharedPreferences("performance",MODE_PRIVATE).getInt("level",2));
        stateFile=new AtomicFile(new File(getFilesDir(),"draft.json"));journalFile=new AtomicFile(new File(getFilesDir(),"operation-journal.json"));
        renameFile=new AtomicFile(new File(getFilesDir(),"album-rename.json"));
        AtomicFile statisticsFile=new AtomicFile(new File(getFilesDir(),"statistics.json"));
        try{statistics=new StatisticsStore(new StatisticsStore.Storage(){
            public String read()throws Exception{try{return new String(statisticsFile.readFully(),StandardCharsets.UTF_8);}catch(FileNotFoundException e){if(statisticsFile.getBaseFile().exists()||new File(statisticsFile.getBaseFile()+".bak").exists())throw e;return null;}}
            public void write(String value)throws Exception{if(!MainActivity.this.write(statisticsFile,value))throw new IOException("统计记录保存失败");}
        });}catch(Exception e){statisticsError="统计记录暂不可读，原记录已保留："+safeMessage(e);}

        trashDestination=getSharedPreferences("recycle",MODE_PRIVATE).getString("destination","system");
        if(!validTrashMode(trashDestination))trashDestination="system";trashView=trashDestination;
        AtomicFile appTrashFile=new AtomicFile(new File(getFilesDir(),"app-trash.json"));
        try{appTrash=new AppTrashStore(new AppTrashStore.Storage(){
            public String read()throws Exception{synchronized(fileLock){
                try{return new String(appTrashFile.readFully(),StandardCharsets.UTF_8);}
                catch(FileNotFoundException e){if(appTrashFile.getBaseFile().exists()||new File(appTrashFile.getBaseFile()+".bak").exists())throw e;return AppTrashStore.empty();}
            }}
            public void write(String value)throws Exception{if(!MainActivity.this.write(appTrashFile,value))throw new IOException("应用回收站保存失败，原图未修改");}
        });}catch(Exception e){appTrashError="应用回收站记录无法读取，已保留原记录："+safeMessage(e);}
        try{journal=new JSONArray(read(journalFile,"[]"));}catch(Exception e){journal=new JSONArray();}
        updateExclusions(read(stateFile,"{}"));
        draftWriter=new DraftWriter(this::persistDraft,message->{try{emit("onNativeSaveError",new JSONObject().put("message",message));}catch(Exception ignored){}});
        web=new WebView(this);web.setBackgroundColor(0xff18130f);web.setAlpha(0f);web.setForceDarkAllowed(false);
        try{interactionSounds=new InteractionSounds(this);}catch(RuntimeException unavailable){interactionSounds=null;}
        try{taskSounds=new TaskSounds(this);}catch(RuntimeException unavailable){taskSounds=null;}setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);settings.setBuiltInZoomControls(false);settings.setMediaPlaybackRequiresUserGesture(true);
        if(Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
        web.addJavascriptInterface(new Bridge(),"Android");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return resource(r);}
            @Override public void onPageFinished(WebView v,String url){ready=true;sendStatusInset();sendAppearance();revealWebView();}
        });
        web.setWebChromeClient(new WebChromeClient());
        container=new android.widget.FrameLayout(this);container.setBackgroundColor(0xff18130f);container.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));setContentView(container);
        container.postDelayed(this::revealWebView,450);
        // Status icons require an installed decor view; never query Window insets before content.
        applyNativeAppearance();
        container.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            // The WebView draws behind the status bar; web content alone receives its safe inset.
            v.setPadding(bars.left,0,bars.right,bars.bottom);
            if(statusInsetTop!=bars.top){statusInsetTop=bars.top;sendStatusInset();}
            return WindowInsets.CONSUMED;
        });
        container.requestApplyInsets();
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::handleBack);
        web.loadUrl("https://app.local/index.html");
    }
    private void setStatusIcons(boolean dark){
        WindowInsetsController controller=getWindow().getDecorView().getWindowInsetsController();
        if(controller!=null)controller.setSystemBarsAppearance(dark?WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS:0,WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
    }
    private static boolean validAppearance(String mode){return Arrays.asList("system","light","dark","black").contains(mode);}
    private static boolean validTrashMode(String mode){return "app".equals(mode)||"system".equals(mode);}
    private AppTrashStore appTrash(){if(appTrash==null)throw new IllegalStateException(appTrashError);return appTrash;}
    private boolean trashItemAllowed(MediaLibrary.Item item){return item!=null&&!excluded.contains(item.albumKey)&&(trashView.equals("app")?!item.trashed&&appTrash!=null&&appTrash.matches(item.id,item.fingerprint):item.trashed);}
    private static List<String> decisionIds(List<JSONObject> items){List<String> ids=new ArrayList<>();for(JSONObject d:items)ids.add(d.optString("id"));return ids;}
    private boolean darkAppearance(){return appearanceMode.equals("black")||appearanceMode.equals("dark")||(appearanceMode.equals("system")&&systemDark);}
    private JSONObject appearanceData(){
        JSONObject data=new JSONObject();try{data.put("mode",appearanceMode).put("systemDark",systemDark);}catch(JSONException ignored){}return data;
    }
    private void sendAppearance(){if(ready&&!closed)emit("onNativeAppearance",appearanceData());}
    private boolean pageHasLightStatusSurface=false;
    private void revealWebView(){
        if(closed||web==null||webRevealed)return;
        webRevealed=true;
        web.animate().alpha(1f).setDuration(240).setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
    }
    private void applyNativeAppearance(){
        if(closed||web==null||container==null)return;
        boolean dark=darkAppearance(),cover=surface.equals("cover");
        int background=appearanceMode.equals("black")?0xff000000:cover?0xff18130f:dark?(surface.equals("clean")?0xff0b0c0b:0xff101110):0xffd9d6d1;
        container.setBackgroundColor(background);web.setBackgroundColor(background);
        getWindow().setNavigationBarColor(background);getWindow().setNavigationBarContrastEnforced(false);
        setStatusIcons(!dark&&!cover&&pageHasLightStatusSurface);
        WindowInsetsController controller=getWindow().getDecorView().getWindowInsetsController();
        if(controller!=null)controller.setSystemBarsAppearance(!dark&&!cover?WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS:0,WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
    }
    @Override public void onConfigurationChanged(Configuration configuration){
        super.onConfigurationChanged(configuration);
        systemDark=(configuration.uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        applyNativeAppearance();sendAppearance();
    }
    private void sendStatusInset(){
        if(!ready||closed)return;
        float cssTop=statusInsetTop/getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.onNativeInsets && window.onNativeInsets("+cssTop+")",null);
    }
    private void applyPerformance(int level){
        ActivityManager manager=(ActivityManager)getSystemService(ACTIVITY_SERVICE);
        int heapMb=(int)Math.min(Runtime.getRuntime().maxMemory()/(1024*1024),manager.getMemoryClass());
        performance=new PerformanceBudget(level,heapMb);
        thumbnails.resize(performance.cacheMb*1024*1024);
    }
    private String performanceJson(){
        PerformanceBudget p=performance;
        try{return new JSONObject().put("level",p.level).put("cacheMb",p.cacheMb).put("preload",p.preload).put("previewEdge",p.previewEdge).put("previewPixels",p.previewPixels).toString();}
        catch(JSONException ignored){return "{}";}
    }
    private void installCrashRecorder(){
        synchronized(MainActivity.class){
            if(crashRecorderInstalled)return;crashRecorderInstalled=true;
            final File log=new File(getFilesDir(),"last-crash.txt");
            final Thread.UncaughtExceptionHandler previous=Thread.getDefaultUncaughtExceptionHandler();
            Thread.setDefaultUncaughtExceptionHandler((thread,error)->{
                try(PrintWriter out=new PrintWriter(log,"UTF-8")){
                    out.println("拾光 0.27.0-beta.1 · "+Build.MODEL+" · Android "+Build.VERSION.RELEASE);
                    out.println("阶段："+diagnosticPhase);error.printStackTrace(out);
                }catch(Throwable ignored){}
                if(previous!=null)previous.uncaughtException(thread,error);
                else{android.os.Process.killProcess(android.os.Process.myPid());System.exit(10);}
            });
        }
    }
    private void cancelThumbnails(){for(CancellationSignal signal:thumbnailSignals)signal.cancel();}
    private Bitmap loadSmallThumbnail(MediaLibrary.Item item)throws IOException{
        // Some providers delay or refuse thumbnail generation for trashed items.
        // Decode trashed images directly at thumbnail resolution instead of waiting for that path.
        if(item.trashed&&item.mime.startsWith("image/")){
            try{return ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(),item.uri),(decoder,info,source)->{
                int w=info.getSize().getWidth(),h=info.getSize().getHeight();double scale=Math.min(1d,180d/Math.max(w,h));
                decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            });}catch(IOException|IllegalArgumentException|SecurityException unsupported){}
        }
        CancellationSignal signal=new CancellationSignal();thumbnailSignals.add(signal);
        ScheduledFuture<?> timeout=thumbnailTimeouts.schedule(signal::cancel,3,TimeUnit.SECONDS);
        try{return getContentResolver().loadThumbnail(item.uri,new Size(180,180),signal);}
        finally{timeout.cancel(false);thumbnailSignals.remove(signal);}
    }
    private byte[] cachedImage(MediaLibrary.Item item,boolean large){
        PerformanceBudget budget=performance;
        String key=(large?"preview:"+budget.key():"thumb:")+item.fingerprint;
        byte[] bytes=thumbnails.get(key);
        if(bytes!=null)return bytes;
        // Small strip thumbnails no longer wait behind a full-size decode.
        synchronized(large?previewDecodeLock:thumbnailLanes[Math.floorMod(item.id.hashCode(),thumbnailLanes.length)]){
            bytes=thumbnails.get(key);if(bytes!=null)return bytes;
            try{
                Bitmap bitmap=large?decodePreview(item,budget):loadSmallThumbnail(item);
                try{ByteArrayOutputStream buffer=new ByteArrayOutputStream();bitmap.compress(bitmap.hasAlpha()?Bitmap.CompressFormat.PNG:Bitmap.CompressFormat.JPEG,large?95:82,buffer);bytes=buffer.toByteArray();}
                finally{bitmap.recycle();}
                if(bytes.length<=thumbnails.maxSize())thumbnails.put(key,bytes);
                return bytes;
            }catch(OutOfMemoryError pressure){thumbnails.evictAll();return null;}
            catch(Exception unavailable){return null;}
        }
    }
    private WebResourceResponse resource(WebResourceRequest request){
        Uri url=request.getUrl();
        if(!"https".equals(url.getScheme())||!"app.local".equals(url.getHost()))return denied();
        String path=url.getEncodedPath();
        try{
            if(path.startsWith("/photo-info/")){
                String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=readableMedia(id,url.getQueryParameter("v"));
                JSONObject data=MediaDetails.read(getContentResolver(),item,granted(Manifest.permission.ACCESS_MEDIA_LOCATION));
                readableMedia(id,item.fingerprint);
                return new WebResourceResponse("application/json","UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(data.toString().getBytes(StandardCharsets.UTF_8)));
            }
            if(path.startsWith("/detail/")||path.startsWith("/trash-detail/")){
                boolean trash=path.startsWith("/trash-detail/");
                String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=(trash?trashIndex:index).get(id);
                if(item==null||excluded.contains(item.albumKey)||(trash?!trashItemAllowed(item):item.trashed)||!item.mime.startsWith("image/")||!item.fingerprint.equals(url.getQueryParameter("v")))return denied();
                try{
                    byte[] bytes;String mime;
                    if("info".equals(url.getQueryParameter("part"))){bytes=photoDetail.info(getContentResolver(),item).toString().getBytes(StandardCharsets.UTF_8);mime="application/json";}
                    else{
                        bytes=photoDetail.region(getContentResolver(),item,Integer.parseInt(url.getQueryParameter("x")),Integer.parseInt(url.getQueryParameter("y")),Integer.parseInt(url.getQueryParameter("w")),Integer.parseInt(url.getQueryParameter("h")),Math.min(4096,Integer.parseInt(url.getQueryParameter("tw"))),Math.min(4096,Integer.parseInt(url.getQueryParameter("th"))),performance.previewPixels);
                        mime="image/png";
                    }
                    if(excluded.contains(item.albumKey)||(trash?!trashItemAllowed(item):!index.containsKey(id)))return denied();
                    return new WebResourceResponse(mime,mime.equals("application/json")?"UTF-8":null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(bytes));
                }catch(OutOfMemoryError pressure){photoDetail.close();return denied();}
                finally{synchronized(photoDetail){if(detailIdle!=null)detailIdle.cancel(false);if(!closed)detailIdle=thumbnailTimeouts.schedule(photoDetail::close,30,TimeUnit.SECONDS);}}
            }
            if(path.startsWith("/video/")||path.startsWith("/trash-video/")){
                boolean trash=path.startsWith("/trash-video/");String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=(trash?trashIndex:index).get(id);
                if(item==null||(trash?!trashItemAllowed(item):item.trashed)||!item.mime.startsWith("video/")||excluded.contains(item.albumKey))return denied();
                String header=null;for(Map.Entry<String,String> h:request.getRequestHeaders().entrySet())if(h.getKey().equalsIgnoreCase("Range"))header=h.getValue();
                android.content.res.AssetFileDescriptor descriptor=getContentResolver().openAssetFileDescriptor(item.uri,"r");if(descriptor==null)return denied();
                try{
                    long total=descriptor.getLength();if(total<0)total=item.size;
                    Map<String,String> headers=new HashMap<>();headers.put("Accept-Ranges","bytes");headers.put("Cache-Control","no-store");
                    MediaRange range;
                    try{range=MediaRange.parse(header,total);}catch(IllegalArgumentException invalid){descriptor.close();headers.put("Content-Range","bytes */"+Math.max(0,total));return new WebResourceResponse(item.mime,null,416,"Range Not Satisfiable",headers,new ByteArrayInputStream(new byte[0]));}
                    headers.put("Content-Length",Long.toString(range.length()));if(range.partial)headers.put("Content-Range","bytes "+range.start+"-"+range.end+"/"+range.total);
                    if(request.getMethod().equalsIgnoreCase("HEAD")){descriptor.close();return new WebResourceResponse(item.mime,null,range.partial?206:200,range.partial?"Partial Content":"OK",headers,new ByteArrayInputStream(new byte[0]));}
                    InputStream stream=MediaRange.limited(descriptor.createInputStream(),range.start,range.length());
                    if(excluded.contains(item.albumKey)){stream.close();return denied();}
                    return new WebResourceResponse(item.mime,null,range.partial?206:200,range.partial?"Partial Content":"OK",headers,stream);
                }catch(Exception e){descriptor.close();throw e;}
            }
            if(path.startsWith("/animation/")||path.startsWith("/trash-animation/")){
                boolean trash=path.startsWith("/trash-animation/");
                String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=(trash?trashIndex:index).get(id);
                if(item==null||excluded.contains(item.albumKey)||(trash?!trashItemAllowed(item):item.trashed))return denied();
                if(!item.mime.equalsIgnoreCase("image/gif")&&!item.name.toLowerCase(Locale.ROOT).endsWith(".gif"))return denied();
                InputStream raw=getContentResolver().openInputStream(item.uri);if(raw==null)return denied();
                BufferedInputStream stream=new BufferedInputStream(raw);
                try{
                    stream.mark(6);byte[] header=new byte[6];int offset=0,count;
                    while(offset<6&&(count=stream.read(header,offset,6-offset))>0)offset+=count;
                    String signature=new String(header,StandardCharsets.US_ASCII);stream.reset();
                    if(offset!=6||(!signature.equals("GIF87a")&&!signature.equals("GIF89a"))||excluded.contains(item.albumKey)){stream.close();return denied();}
                    // Let WebView decode the original animation. Do not flatten or buffer all frames.
                    return new WebResourceResponse("image/gif",null,stream);
                }catch(Exception e){stream.close();throw e;}
            }
            if(path.startsWith("/trash-thumb/")||path.startsWith("/trash-preview/")){
                String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=trashIndex.get(id);
                if(!trashItemAllowed(item))return denied();
                boolean large=path.startsWith("/trash-preview/");
                byte[] bytes=cachedImage(item,large);
                if(bytes==null||excluded.contains(item.albumKey)||!trashIndex.containsKey(id))return denied();
                return new WebResourceResponse((bytes[0]&255)==137?"image/png":"image/jpeg",null,new ByteArrayInputStream(bytes));
            }
            if(path.startsWith("/metadata/")){
                String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=index.get(id);if(item==null||excluded.contains(item.albumKey))return denied();
                String key=item.fingerprint,json=shootingCache.get(key);
                if(json==null){json=library.shooting(item).toString();shootingCache.put(key,json);}
                if(excluded.contains(item.albumKey))return denied();
                return new WebResourceResponse("application/json","UTF-8",new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8)));
            }
            // Register-only cover route: excluded albums remain identifiable in settings.
            // It exposes just the latest authorized image, not arbitrary excluded previews.
            if(path.startsWith("/album-cover/")){
                String album=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item cover=coverIndex.get(album);if(cover==null)return denied();
                byte[] bytes=cachedImage(cover,false);if(bytes==null)return denied();
                return new WebResourceResponse((bytes[0]&255)==137?"image/png":"image/jpeg",null,new ByteArrayInputStream(bytes));
            }
            if(path.startsWith("/thumb/")||path.startsWith("/preview/")){
                boolean large=path.startsWith("/preview/");String id=URLDecoder.decode(path.substring(path.lastIndexOf('/')+1),"UTF-8");
                MediaLibrary.Item item=index.get(id);if(item==null||excluded.contains(item.albumKey))return denied();
                byte[] bytes=cachedImage(item,large);
                if(bytes==null||excluded.contains(item.albumKey)||!index.containsKey(id))return denied();
                return new WebResourceResponse((bytes[0]&255)==137?"image/png":"image/jpeg",null,new ByteArrayInputStream(bytes));
            }
            if(path.startsWith("/theme-import/")||path.startsWith("/theme-package/")){
                String key=path.substring(path.lastIndexOf('/')+1),json;
                if(path.startsWith("/theme-import/")){if(key.isEmpty()||!key.equals(pendingThemeToken))return denied();json=pendingThemeJson;}
                else json=themes.read(key);
                return new WebResourceResponse("application/json","UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(json.getBytes(StandardCharsets.UTF_8)));
            }
            String file=path.substring(1);
            if(!Arrays.asList("index.html","style.css","classic.css","archive.css","darkroom.css","appearance.js","engine.js","preview-detail.js","photo-tools.js","photo-tools.css","about.css","refinement.css","mounts.css","mounts.js","tasks.js","feedback.js","feedback.css","app.js","experience.css","viewer.js","viewer.css","theme-format.js","themes.js","themes.css","skeuo.css","museum.js","museum.css","statistics.js","statistics-ui.js","statistics.css","fonts/processing-serif.ttf").contains(file)&&!InteractionSounds.assetAllowed(file))return denied();
            String mime=file.endsWith("wav")?"audio/wav":file.endsWith("ttf")?"font/ttf":file.endsWith("html")?"text/html":file.endsWith("css")?"text/css":"application/javascript";
            return new WebResourceResponse(mime,(file.endsWith("ttf")||file.endsWith("wav"))?null:"UTF-8",getAssets().open(file));
        }catch(Exception e){return denied();}
    }
    private Bitmap decodePreview(MediaLibrary.Item item,PerformanceBudget budget)throws IOException{
        if(item.mime.startsWith("image/")){
            try{
                return ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(),item.uri),(decoder,info,source)->{
                    int width=info.getSize().getWidth(),height=info.getSize().getHeight();
                    double scale=Math.min(1d,Math.min((double)budget.previewEdge/Math.max(width,height),Math.sqrt((double)budget.previewPixels/((double)width*height))));
                    decoder.setTargetSize(Math.max(1,(int)Math.round(width*scale)),Math.max(1,(int)Math.round(height*scale)));
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
                });
            }catch(IOException|IllegalArgumentException unsupported){ /* Provider-only formats fall back to its large preview. */ }
        }
        return getContentResolver().loadThumbnail(item.uri,new Size(Math.min(budget.previewEdge,(int)Math.sqrt(budget.previewPixels)),Math.min(budget.previewEdge,(int)Math.sqrt(budget.previewPixels))),null);
    }
    private WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",403,"Unavailable",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private MediaLibrary.Item readableMedia(String id,String fingerprint)throws IOException{
        MediaLibrary.Item item=index.get(id);if(item==null)item=trashIndex.get(id);
        if(item==null||excluded.contains(item.albumKey)||!item.fingerprint.equals(fingerprint)||(item.trashed&&!trashItemAllowed(item)))throw new IOException("照片已变化或不可访问，请刷新后重试");
        return item;
    }
    private void mediaNotice(String message){try{emit("onNativeNotice",new JSONObject().put("title","照片操作").put("message",message));}catch(Exception ignored){}}
    private Intent editorIntent(MediaLibrary.Item item){Intent intent=new Intent(Intent.ACTION_EDIT).setDataAndType(item.uri,item.mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);intent.setClipData(ClipData.newRawUri(item.name,item.uri));return intent;}
    private void openEditor(MediaLibrary.Item item){
        try{readableMedia(item.id,item.fingerprint);editingPhoto=item;startActivityForResult(editorIntent(item),EDIT_PHOTO);}
        catch(Exception e){editingPhoto=null;mediaNotice("无法打开编辑器："+safeMessage(e));}
    }
    private void photoAction(String id,String fingerprint,boolean edit){
        try{
            MediaLibrary.Item item=readableMedia(id,fingerprint);
            if(!edit){Intent intent=new Intent(Intent.ACTION_SEND).setType(item.mime).putExtra(Intent.EXTRA_STREAM,item.uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);intent.setClipData(ClipData.newRawUri(item.name,item.uri));startActivity(Intent.createChooser(intent,"分享照片"));return;}
            if(executing||editingPhoto!=null){mediaNotice("请先等待当前文件操作完成，再编辑照片。");return;}
            if(item.trashed||!index.containsKey(id)){mediaNotice("请先恢复照片，再进行编辑。");return;}
            if(editorIntent(item).resolveActivity(getPackageManager())==null){mediaNotice("未找到支持此文件的编辑器，请先安装照片编辑应用。");return;}
            if(checkUriPermission(item.uri,android.os.Process.myPid(),android.os.Process.myUid(),Intent.FLAG_GRANT_WRITE_URI_PERMISSION)==PackageManager.PERMISSION_GRANTED){openEditor(item);return;}
            editingPhoto=item;PendingIntent request=MediaStore.createWriteRequest(getContentResolver(),Collections.singletonList(item.uri));
            startIntentSenderForResult(request.getIntentSender(),EDIT_GRANT,null,0,0,0);
        }catch(Exception e){editingPhoto=null;mediaNotice(safeMessage(e));}
    }
    private void photoPlace(String id,String fingerprint,String token,boolean map){
        if(!placeRequest.compareAndSet(null,token)){placeReply(token,"地点查询仍在进行，请稍后重试。","");return;}
        mediaReader.execute(()->{
            try{
                MediaLibrary.Item item=readableMedia(id,fingerprint);
                if(!granted(Manifest.permission.ACCESS_MEDIA_LOCATION))throw new IOException("请先授权读取照片中的位置信息。");
                JSONObject data=MediaDetails.read(getContentResolver(),item,true),gps=data.optJSONObject("gps");if(gps==null)throw new IOException("这张照片未记录可读取的拍摄坐标。");
                double lat=gps.getDouble("latitude"),lon=gps.getDouble("longitude");readableMedia(id,fingerprint);
                if(map){
                    runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("geo:"+lat+","+lon+"?q="+lat+","+lon+"("+Uri.encode("照片拍摄位置")+")")));}catch(Exception e){mediaNotice("未找到可打开拍摄位置的地图应用。");}});placeRequest.compareAndSet(token,null);return;
                }
                if(!android.location.Geocoder.isPresent())throw new IOException("系统未提供地点查询服务，可使用“在地图中查看”。");
                java.util.concurrent.atomic.AtomicBoolean replied=new java.util.concurrent.atomic.AtomicBoolean();
                ScheduledFuture<?> timeout=thumbnailTimeouts.schedule(()->{if(replied.compareAndSet(false,true))placeReply(token,"地点查询超时，请检查网络或使用地图应用。","");if(Build.VERSION.SDK_INT>=33)placeRequest.compareAndSet(token,null);},12,TimeUnit.SECONDS);
                android.location.Geocoder geocoder=new android.location.Geocoder(this,Locale.getDefault());
                java.util.function.Consumer<List<android.location.Address>> done=addresses->{try{
                    readableMedia(id,fingerprint);String address="";if(addresses!=null&&!addresses.isEmpty()){android.location.Address a=addresses.get(0);address=a.getAddressLine(0);if(address==null)address=Objects.toString(a.getFeatureName(),"");}
                    if(replied.compareAndSet(false,true))placeReply(token,address.isEmpty()?"未找到对应地点，可使用地图应用查看坐标。":"",address);
                }catch(Exception e){if(replied.compareAndSet(false,true))placeReply(token,safeMessage(e),"");}finally{timeout.cancel(false);placeRequest.compareAndSet(token,null);}};
                try{
                    if(Build.VERSION.SDK_INT>=33)geocoder.getFromLocation(lat,lon,1,new android.location.Geocoder.GeocodeListener(){public void onGeocode(List<android.location.Address> addresses){done.accept(addresses);}public void onError(String error){if(replied.compareAndSet(false,true))placeReply(token,"地点查询不可用，请检查网络或使用地图应用。","");timeout.cancel(false);placeRequest.compareAndSet(token,null);}});
                    else done.accept(geocoder.getFromLocation(lat,lon,1));
                }catch(Exception e){timeout.cancel(false);if(replied.compareAndSet(false,true))placeReply(token,"地点查询失败，可使用地图应用。","");placeRequest.compareAndSet(token,null);}
            }catch(Exception e){placeRequest.compareAndSet(token,null);placeReply(token,safeMessage(e),"");}
        });
    }
    private void placeReply(String token,String error,String address){try{emit("onNativePhotoPlace",new JSONObject().put("token",token).put("error",error).put("address",address));}catch(Exception ignored){}}
    private void emit(String fn,JSONObject payload){String script="window."+fn+" && window."+fn+"("+payload.toString()+")";runOnUiThread(()->{if(!closed)web.evaluateJavascript(script,null);});}
    private void busy(String message){runOnUiThread(()->{if(!closed)web.evaluateJavascript("window.onNativeBusy("+JSONObject.quote(message)+")",null);});}
    private boolean granted(String p){return checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED;}
    private String access(){if(Build.VERSION.SDK_INT<33)return granted(Manifest.permission.READ_EXTERNAL_STORAGE)?"full":"none";boolean images=granted(Manifest.permission.READ_MEDIA_IMAGES),videos=granted(Manifest.permission.READ_MEDIA_VIDEO);if(images&&videos)return "full";if(images||videos||(Build.VERSION.SDK_INT>=34&&granted(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)))return "partial";return "none";}
    private void refreshLibrary(){
        if(executing||closed||!libraryRefreshing.compareAndSet(false,true))return;
        worker.execute(()->{
            try{
                recoverAlbumRename();
                reconcileJournal();
                String access=access();boolean selected=Build.VERSION.SDK_INT>=34&&granted(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED);
                boolean legacy=Build.VERSION.SDK_INT<33&&granted(Manifest.permission.READ_EXTERNAL_STORAGE);
                List<MediaLibrary.Item> items=library.readAll(legacy||selected||granted(Manifest.permission.READ_MEDIA_IMAGES),legacy||selected||granted(Manifest.permission.READ_MEDIA_VIDEO));
                JSONArray photos=new JSONArray(),albums=new JSONArray();Set<String> seen=new HashSet<>();index.clear();coverIndex.clear();
                for(MediaLibrary.Item item:items){if(appTrash().matches(item.id,item.fingerprint))continue;index.put(item.id,item);photos.put(item.json());
                    if(item.mime.startsWith("image/")){MediaLibrary.Item previous=coverIndex.get(item.albumKey);if(previous==null||item.added>previous.added||(item.added==previous.added&&item.id.compareTo(previous.id)>0))coverIndex.put(item.albumKey,item);}
                    if(seen.add(item.albumKey))albums.put(new JSONObject().put("key",item.albumKey).put("name",item.albumName).put("path",item.path).put("volume",item.volume));}
                JSONObject rename=new JSONObject(read(renameFile,"{}"));
                emit("onNativeLibrary",new JSONObject().put("access",access).put("photos",photos).put("albums",albums).put("results",journalResults()).put("albumRename",rename.optString("phase").equals("done")?rename:JSONObject.NULL));
            }catch(Exception e){try{emit("onNativeLibrary",new JSONObject().put("access",access()).put("error","读取相册失败，草稿已保留："+safeMessage(e)));}catch(Exception ignored){}}finally{libraryRefreshing.set(false);}
        });
    }
    private boolean persistDraft(String json){
        if(json.length()>16*1024*1024)return false;
        try{
            JSONObject state=new JSONObject(json);OperationRun run=operationRun;
            // In-flight decisions stay recoverable even while a new session is being edited.
            if(run!=null&&executing&&!run.purge){
                JSONObject drafts=state.optJSONObject("draft");if(drafts==null){drafts=new JSONObject();state.put("draft",drafts);}
                for(Map.Entry<String,JSONObject> entry:run.lockedDrafts.entrySet())drafts.put(entry.getKey(),entry.getValue());
            }
            String value=state.toString();boolean ok=write(stateFile,value);if(ok){updateExclusions(value);trimAcknowledgedJournal();}return ok;
        }catch(Exception e){return false;}
    }
    private void trimAcknowledgedJournal(){
        if(closed||executing||!journalTrimQueued.compareAndSet(false,true))return;
        try{worker.execute(()->{
            try{
                if(executing||journal.length()==0)return;
                if(!syncStatistics())return;
                JSONObject drafts=new JSONObject(read(stateFile,"{}")).optJSONObject("draft");Set<String> tokens=new HashSet<>();
                if(drafts!=null){Iterator<String> keys=drafts.keys();while(keys.hasNext())tokens.add(drafts.getJSONObject(keys.next()).optString("token"));}
                JSONArray retained=new JSONArray();
                for(int i=0;i<journal.length();i++){JSONObject entry=journal.getJSONObject(i);if(tokens.contains(entry.optString("token"))||entry.optBoolean("pending")&&entry.optJSONObject("decision")!=null&&Arrays.asList("purge","restore").contains(entry.getJSONObject("decision").optString("kind")))retained.put(entry);}
                if(retained.length()!=journal.length()&&write(journalFile,retained.toString())){journal=retained;statistics.retainReceipts(tokens);}
            }catch(Exception ignored){}finally{journalTrimQueued.set(false);}
        });}catch(RejectedExecutionException ignored){journalTrimQueued.set(false);}
    }
    private JSONObject themeError(Exception e){try{return new JSONObject().put("error",safeMessage(e));}catch(Exception ignored){return new JSONObject();}}
    private void pickTheme(){
        if(themePicking)return;
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try{themePicking=true;startActivityForResult(intent,THEME_PICK);}catch(Exception e){themePicking=false;emit("onNativeTheme",themeError(e));}
    }
    private void readThemeDocument(Uri uri){
        worker.execute(()->{try(InputStream input=getContentResolver().openInputStream(uri)){
            if(input==null)throw new IOException("无法读取主题文件");
            Map<String,byte[]> archive=ThemeArchive.read(input);JSONObject files=new JSONObject();
            for(Map.Entry<String,byte[]> item:archive.entrySet()){
                String name=item.getKey();boolean text=name.endsWith(".json")||name.endsWith(".css")||name.endsWith(".txt")||name.equals("LICENSE");
                files.put(name,new JSONObject().put("encoding",text?"text":"base64").put("data",text?new String(item.getValue(),StandardCharsets.UTF_8):android.util.Base64.encodeToString(item.getValue(),android.util.Base64.NO_WRAP)));
            }
            pendingThemeJson=new JSONObject().put("files",files).toString();pendingThemeToken=UUID.randomUUID().toString();
            emit("onNativeTheme",new JSONObject().put("token",pendingThemeToken));
        }catch(Exception e){emit("onNativeTheme",themeError(e));}});
    }
    public final class Bridge {
        @JavascriptInterface public String appVersion(){try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}catch(Exception e){return "";}}
        @JavascriptInterface public void pickTheme(){runOnUiThread(()->MainActivity.this.pickTheme());}
        @JavascriptInterface public String themeCatalog(){try{return themes.catalog().toString();}catch(Exception e){return themeError(e).toString();}}
        @JavascriptInterface public String readTheme(String id){try{return themes.read(id);}catch(Exception e){return themeError(e).toString();}}
        @JavascriptInterface public String installTheme(String token){try{if(token.isEmpty()||!token.equals(pendingThemeToken))throw new IOException("主题预览已过期，请重新选择文件");themes.save(pendingThemeJson);pendingThemeToken="";pendingThemeJson="";return "{}";}catch(Exception e){return themeError(e).toString();}}
        @JavascriptInterface public boolean selectTheme(String id){try{themes.select(id);return true;}catch(Exception e){return false;}}
        @JavascriptInterface public boolean removeTheme(String id){try{themes.remove(id);return true;}catch(Exception e){return false;}}
        @JavascriptInterface public float statusInset(){return statusInsetTop/getResources().getDisplayMetrics().density;}
        @JavascriptInterface public void statusBarIcons(boolean dark){runOnUiThread(()->{if(!closed){pageHasLightStatusSurface=dark;setStatusIcons(dark&&!darkAppearance());}});}
        @JavascriptInterface public String readAppearance(){return appearanceData().toString();}
        @JavascriptInterface public String setAppearance(String mode){
            if(!validAppearance(mode)||!getSharedPreferences("appearance",MODE_PRIVATE).edit().putString("mode",mode).commit())return "{}";
            appearanceMode=mode;runOnUiThread(()->applyNativeAppearance());return appearanceData().toString();
        }
        @JavascriptInterface public String readPerformance(){return performanceJson();}
        @JavascriptInterface public String setPerformance(int level){
            int clamped=Math.max(0,Math.min(4,level));
            if(!getSharedPreferences("performance",MODE_PRIVATE).edit().putInt("level",clamped).commit())return "{}";
            applyPerformance(clamped);return performanceJson();
        }
        @JavascriptInterface public String readState(){return read(stateFile,"{}");}
        @JavascriptInterface public String readStatistics(){try{return statistics==null||!statisticsError.isEmpty()?new JSONObject().put("error",statisticsError).toString():statistics.snapshot().toString();}catch(Exception e){return "{\"error\":\"统计记录暂不可读\"}";}}
        @JavascriptInterface public void refreshStatistics(){try{worker.execute(()->syncStatistics());}catch(RejectedExecutionException ignored){}}
        @JavascriptInterface public boolean saveState(String json){return draftWriter.commit(json);}
        @JavascriptInterface public void queueState(String json){if(json.length()<=16*1024*1024)draftWriter.enqueue(json);else try{emit("onNativeSaveError",new JSONObject().put("message","草稿过大，未保存，请先处理已有清单"));}catch(Exception ignored){}}
        @JavascriptInterface public String readInteractionPreferences(){try{android.content.SharedPreferences p=getSharedPreferences("interaction",MODE_PRIVATE);return new JSONObject().put("sound",p.getBoolean("sound",true)).put("volume",p.getInt("volume",45)).put("motion",p.getString("motion","full")).toString();}catch(Exception e){return "{}";}}
        @JavascriptInterface public boolean setInteractionPreferences(boolean sound,int volume,String motion){if(!Arrays.asList("full","gentle","off").contains(motion))return false;return getSharedPreferences("interaction",MODE_PRIVATE).edit().putBoolean("sound",sound).putInt("volume",Math.max(0,Math.min(100,volume))).putString("motion",motion).commit();}
        @JavascriptInterface public void playInteractionSound(String theme,String cue){long requested=SystemClock.uptimeMillis();runOnUiThread(()->{if(closed||!activityVisible||SystemClock.uptimeMillis()-requested>180||interactionSounds==null)return;android.content.SharedPreferences p=getSharedPreferences("interaction",MODE_PRIVATE);if(p.getBoolean("sound",true))interactionSounds.play(theme,cue,p.getInt("volume",45));});}
        @JavascriptInterface public void stopInteractionSounds(){runOnUiThread(()->{if(interactionSounds!=null)interactionSounds.stop();});}
        @JavascriptInterface public void previewInteractionSound(String theme,String cue){runOnUiThread(()->{if(closed||!activityVisible)return;try{emit("onNativeSoundFeedback",new JSONObject().put("message",interactionSounds==null?"系统音频暂不可用，请重新打开应用后试听。":interactionSounds.audition(theme,cue,getSharedPreferences("interaction",MODE_PRIVATE).getInt("volume",45))));}catch(Exception ignored){}});}
        @JavascriptInterface public String readTaskPreferences(){try{android.content.SharedPreferences prefs=getSharedPreferences("tasks",MODE_PRIVATE);return new JSONObject().put("background",prefs.getBoolean("background",false)).put("sound",prefs.getBoolean("sound",true)).put("volume",prefs.getInt("volume",80)).toString();}catch(Exception e){return "{}";}}
        @JavascriptInterface public boolean setTaskPreferences(boolean background,boolean sound,int volume){return getSharedPreferences("tasks",MODE_PRIVATE).edit().putBoolean("background",background).putBoolean("sound",sound).putInt("volume",Math.max(0,Math.min(100,volume))).commit();}
        @JavascriptInterface public void previewTaskSound(boolean finished){runOnUiThread(()->{try{emit("onNativeSoundFeedback",new JSONObject().put("message",taskSounds==null?"系统音频暂不可用，请重新打开应用后试听。":taskSounds.audition(finished,getSharedPreferences("tasks",MODE_PRIVATE).getInt("volume",80))));}catch(Exception ignored){}});}
        @JavascriptInterface public void sharePhoto(String id,String fingerprint){runOnUiThread(()->photoAction(id,fingerprint,false));}
        @JavascriptInterface public void editPhoto(String id,String fingerprint){runOnUiThread(()->photoAction(id,fingerprint,true));}
        @JavascriptInterface public void requestPhotoLocation(String token){runOnUiThread(()->{if(executing){mediaNotice("请在当前整理操作完成后再授权读取拍摄位置。");return;}if(!locationRequestToken.isEmpty())return;locationRequestToken=token;requestPermissions(new String[]{Manifest.permission.ACCESS_MEDIA_LOCATION},MEDIA_LOCATION);});}
        @JavascriptInterface public void queryPhotoPlace(String id,String fingerprint,String token){photoPlace(id,fingerprint,token,false);}
        @JavascriptInterface public void openPhotoMap(String id,String fingerprint,String token){photoPlace(id,fingerprint,token,true);}
        @JavascriptInterface public void refresh(){refreshLibrary();}
        @JavascriptInterface public void refreshTrash(){MainActivity.this.refreshTrash();}
        @JavascriptInterface public void refreshTrashMode(String mode){MainActivity.this.refreshTrash(mode);}
        @JavascriptInterface public String readTrashPreference(){try{return new JSONObject().put("mode",trashDestination).put("error",appTrashError).toString();}catch(Exception e){return "{}";}}
        @JavascriptInterface public String setTrashPreference(String mode){
            if(executing||!validTrashMode(mode)||(mode.equals("app")&&appTrash==null)||!getSharedPreferences("recycle",MODE_PRIVATE).edit().putString("destination",mode).commit())return "{}";
            trashDestination=mode;return readTrashPreference();
        }
        @JavascriptInterface public void restoreAppTrash(String json){runOnUiThread(()->prepareAppRestore(json));}
        @JavascriptInterface public void surface(String name){surface=name;runOnUiThread(()->applyNativeAppearance());}
        @JavascriptInterface public void resolveConfirmation(String token,boolean approved){runOnUiThread(()->{
            if(closed||confirmationToken==null||!confirmationToken.equals(token))return;
            Runnable action=approved?confirmAction:cancelAction;confirmationToken=null;confirmAction=null;cancelAction=null;
            if(action!=null)action.run();
        });}
        @JavascriptInterface public String diagnostics(){try{return new String(java.nio.file.Files.readAllBytes(new File(getFilesDir(),"last-crash.txt").toPath()),StandardCharsets.UTF_8);}catch(Exception e){return "未记录到 Java 异常。最近阶段："+diagnosticPhase;}}
        @JavascriptInterface public void purge(String json){runOnUiThread(()->preparePurge(json));}
        @JavascriptInterface public void requestAccess(){runOnUiThread(()->{if(executing)return;List<String> p=new ArrayList<>();if(Build.VERSION.SDK_INT>=33){p.add(Manifest.permission.READ_MEDIA_IMAGES);p.add(Manifest.permission.READ_MEDIA_VIDEO);if(Build.VERSION.SDK_INT>=34)p.add(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED);}else p.add(Manifest.permission.READ_EXTERNAL_STORAGE);requestPermissions(p.toArray(new String[0]),ACCESS);});}
        @JavascriptInterface public void execute(String json){runOnUiThread(()->prepare(json));}
        @JavascriptInterface public void renameAlbum(String key,String name){runOnUiThread(()->prepareAlbumRename(key,name));}
        @JavascriptInterface public void acknowledgeAlbumRename(String token){worker.execute(()->{
            try{JSONObject record=new JSONObject(read(renameFile,"{}"));JSONArray applied=new JSONObject(read(stateFile,"{}")).optJSONArray("appliedRenames");
                if(!record.optString("token").equals(token)||!record.optString("phase").equals("done")||applied==null)return;
                for(int i=0;i<applied.length();i++)if(token.equals(applied.optString(i))){if(write(renameFile,"{}"))releaseRenameGrant(record);break;}
            }catch(Exception ignored){}
        });}
        @JavascriptInterface public void play(String id){runOnUiThread(()->{MediaLibrary.Item item=index.get(id);if(item==null)item=trashIndex.get(id);if(item==null||excluded.contains(item.albumKey))return;try{Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(item.uri,item.mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivity(intent);}catch(Exception e){try{emit("onNativeNotice",new JSONObject().put("title","无法播放视频").put("message","没有可用的视频播放器"));}catch(Exception ignored){}}});}
        @JavascriptInterface public void closeApp(){runOnUiThread(()->{if(!executing)finish();else try{emit("onNativeNotice",new JSONObject().put("title","整理仍在进行").put("message","这是应用内后台任务。请等待完成后再退出；现在可以继续浏览和整理其他照片。"));}catch(Exception ignored){}});}
    }
    private void updateExclusions(String json){try{JSONArray a=new JSONObject(json).optJSONArray("excluded");Set<String> next=ConcurrentHashMap.newKeySet();if(a!=null)for(int i=0;i<a.length();i++)next.add(a.getString(i));
        // Protect both locations until the successful rename has been durably acknowledged.
        if(renameFile!=null){JSONObject r=new JSONObject(read(renameFile,"{}"));JSONArray protect=r.optJSONArray("protectExcluded");if(protect!=null)for(int i=0;i<protect.length();i++)next.add(protect.getString(i));}
        if(!excluded.equals(next)){excluded=next;thumbnails.evictAll();shootingCache.evictAll();}}catch(Exception ignored){}}
    private String read(AtomicFile file,String fallback){synchronized(fileLock){try{return new String(file.readFully(),StandardCharsets.UTF_8);}catch(Exception e){return fallback;}}}
    private boolean write(AtomicFile file,String text){synchronized(fileLock){FileOutputStream out=null;try{out=file.startWrite();out.write(text.getBytes(StandardCharsets.UTF_8));file.finishWrite(out);return true;}catch(Exception e){if(out!=null)file.failWrite(out);return false;}}}

    private void refreshTrash(){refreshTrash(trashView);}
    private void refreshTrash(String mode){
        if(executing||closed||!validTrashMode(mode))return;
        if(!mode.equals(trashView)){trashView=mode;trashIndex=Collections.emptyMap();}
        if(!trashRefreshing.compareAndSet(false,true))return;
        final String requestedMode=trashView;
        worker.execute(()->{
            try{
                JSONArray photos=new JSONArray();Map<String,MediaLibrary.Item> next=new HashMap<>();
                if(requestedMode.equals("app")){
                    List<JSONObject> records=appTrash().snapshot();List<String> ids=new ArrayList<>();
                    Set<String> volumes=MediaStore.getExternalVolumeNames(this);
                    for(JSONObject r:records){String id=r.getJSONObject("source").getString("id");if(volumes.contains(MediaBatchIds.parse(id)[0]))ids.add(id);}
                    Map<String,MediaLibrary.Item> actual;
                    try{actual=library.findAll(ids);}catch(Exception unreadable){actual=Collections.emptyMap();}
                    records.sort((x,y)->Long.compare(y.optLong("added"),x.optLong("added")));
                    for(JSONObject r:records){
                        JSONObject original=r.getJSONObject("source");String id=original.getString("id");MediaLibrary.Item item=actual.get(id);
                        if(excluded.contains(original.optString("albumKey"))||(item!=null&&excluded.contains(item.albumKey)))continue;
                        boolean available=item!=null&&!item.trashed&&item.fingerprint.equals(original.getString("fingerprint"));
                        if(available)next.put(id,item);
                        photos.put(new JSONObject(original.toString()).put("trashed",true).put("trashSource","app").put("recycledAt",r.optLong("added")).put("unavailable",!available));
                    }
                }else{
                    boolean selected=Build.VERSION.SDK_INT>=34&&granted(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED);
                    boolean legacy=Build.VERSION.SDK_INT<33&&granted(Manifest.permission.READ_EXTERNAL_STORAGE);
                    for(MediaLibrary.Item item:library.readTrash(legacy||selected||granted(Manifest.permission.READ_MEDIA_IMAGES),legacy||selected||granted(Manifest.permission.READ_MEDIA_VIDEO)))
                        if(!excluded.contains(item.albumKey)){next.put(item.id,item);photos.put(item.json().put("trashed",true).put("trashSource","system"));}
                }
                if(requestedMode.equals(trashView))trashIndex=Collections.unmodifiableMap(next);
                emit("onNativeTrash",new JSONObject().put("photos",photos).put("access",access()).put("mode",requestedMode));
            }catch(Exception e){try{emit("onNativeTrash",new JSONObject().put("mode",requestedMode).put("error","无法读取回收站："+safeMessage(e)));}catch(Exception ignored){}}
            finally{trashRefreshing.set(false);if(!requestedMode.equals(trashView))refreshTrash();}
        });
    }
    private MediaLibrary.Item validateTrash(JSONObject requested,MediaLibrary.Item actual,String mode){
        String id=requested.optString("id");MediaLibrary.Item shown=trashIndex.get(id);
        boolean proper=mode.equals("app")?actual!=null&&!actual.trashed&&appTrash().matches(id,actual.fingerprint):actual!=null&&actual.trashed;
        if(shown==null||!proper||excluded.contains(actual.albumKey)||!shown.fingerprint.equals(requested.optString("fingerprint"))||!actual.fingerprint.equals(shown.fingerprint))
            throw new IllegalStateException("照片已变化、被恢复或不可访问，请刷新回收站后重新选择");
        return actual;
    }
    private void prepareAppRestore(String json){
        if(executing||closed)return;
        try{
            JSONArray input=new JSONArray(json);if(input.length()==0)return;
            List<JSONObject> selected=new ArrayList<>();for(int i=0;i<input.length();i++)selected.add(new JSONObject(input.getJSONObject(i).toString()));
            appTrash().validateSelection(selected);executing=true;
            requestConfirmation("恢复 "+selected.size()+" 项？","移出应用回收站并回到待整理列表。","恢复",()->{
                busy("正在恢复应用回收站记录…");worker.execute(()->{
                    JSONArray restored=new JSONArray();String message;
                    try{
                        if(closed)return;
                        Map<String,JSONObject> originals=appTrash().selectedSources(selected);
                        for(JSONObject d:selected){d.put("kind","restore");d.put("token",UUID.randomUUID().toString());d.put("source",originals.get(d.getString("id")));d.put("trashDestination","app");}
                        checkpointAll(selected);
                        JSONObject state=new JSONObject(read(stateFile,"{}")),reviewed=state.optJSONObject("reviewed");
                        if(reviewed!=null)for(JSONObject d:selected)reviewed.remove(d.getString("id"));
                        if(!write(stateFile,state.toString()))throw new IOException("整理记录保存失败，尚未恢复");
                        appTrash().removeAll(selected);List<JSONObject> statsResults=new ArrayList<>();for(JSONObject d:selected){restored.put(d.getString("id"));statsResults.add(resultEntry(d,true,"已恢复",d.getJSONObject("source").optString("fingerprint")));}saveJournalEntries(statsResults);syncStatistics();
                        message="已移除 "+selected.size()+" 项应用回收站标记，可访问的原图将重新参与整理。";
                    }catch(Exception e){message="恢复未完成："+safeMessage(e);}
                    final String text=message;
                    runOnUiThread(()->{if(closed)return;executing=false;trashIndex=Collections.emptyMap();thumbnails.evictAll();
                        try{emit("onNativeTrashDone",new JSONObject().put("message",text).put("restored",restored).put("mode","app"));}catch(Exception ignored){}
                        refreshTrash();refreshLibrary();});
                });
            },()->executing=false);
        }catch(Exception e){executing=false;try{emit("onNativeNotice",new JSONObject().put("title","无法恢复").put("message",safeMessage(e)));}catch(Exception ignored){}}
    }
    private void preparePurge(String json){
        if(executing||closed)return;
        try{
            JSONArray input=new JSONArray(json);if(input.length()==0)return;
            List<JSONObject> plan=new ArrayList<>();Set<String> ids=new HashSet<>();
            for(int i=0;i<input.length();i++){JSONObject item=input.getJSONObject(i);if(!ids.add(item.getString("id")))throw new IllegalArgumentException("选择中存在重复照片");plan.add(item);}
            OperationRun run=new OperationRun(plan,true,trashView);operationRun=run;executing=true;
            diagnosticPhase="purge:app-confirmation";
            requestConfirmation("彻底删除 "+plan.size()+" 项？","彻底删除后无法恢复。","彻底删除",()->startOperation(run),()->cancelOperation(run),"safelight");
        }catch(Exception e){executing=false;operationRun=null;try{emit("onNativeTrashDone",new JSONObject().put("message",safeMessage(e)));}catch(Exception ignored){}refreshTrash();}
    }
    private void requestConfirmation(String title,String message,String yes,Runnable approved,Runnable cancelled)throws JSONException{
        requestConfirmation(title,message,yes,approved,cancelled,"");
    }
    private void requestConfirmation(String title,String message,String yes,Runnable approved,Runnable cancelled,String buttonStyle)throws JSONException{
        confirmationToken=UUID.randomUUID().toString();confirmAction=approved;cancelAction=cancelled;
        emit("onNativeConfirm",new JSONObject().put("token",confirmationToken).put("title",title).put("message",message).put("yes",yes).put("buttonStyle",buttonStyle));
    }

    private void prepareAlbumRename(String key,String name){
        if(executing||closed)return;
        executing=true;
        worker.execute(()->{
            try{
                recoverAlbumRename();
                if(!new JSONObject(read(renameFile,"{}")).optString("token").isEmpty())throw new IllegalStateException("上次改名结果仍在核对，请先刷新相册再试");
                AlbumPaths.name(name);int separator=key.indexOf('|');if(separator<=0)throw new IllegalArgumentException("相册无效");
                String volume=key.substring(0,separator),path=key.substring(separator+1),parent=AlbumPaths.parent(path),destination=AlbumPaths.destination(path,name);
                boolean known=false;for(MediaLibrary.Item item:index.values())if(item.albumKey.equals(key)){known=true;break;}
                if(!known)throw new IllegalArgumentException("相册已不可访问，请刷新相册并检查照片权限");
                if(path.equalsIgnoreCase(destination))throw new IllegalArgumentException("请输入不同的相册名称");
                for(MediaLibrary.Item item:index.values())if(item.volume.equals(volume)&&item.path.equalsIgnoreCase(destination))throw new IllegalArgumentException("目标相册已经存在，未合并");
                JSONObject stored=new JSONObject(read(stateFile,"{}"));Set<String> tracked=new HashSet<>();
                JSONArray queue=stored.optJSONArray("queue");if(queue!=null)for(int i=0;i<queue.length();i++)tracked.add(queue.optString(i));
                for(String field:new String[]{"draft","reviewed","marks"}){JSONObject values=stored.optJSONObject(field);if(values!=null){Iterator<String> ids=values.keys();while(ids.hasNext())tracked.add(ids.next());}}
                JSONArray history=stored.optJSONArray("history");if(history!=null)for(int i=0;i<history.length();i++)tracked.add(history.getJSONObject(i).optString("id"));
                JSONArray photos=new JSONArray();for(MediaLibrary.Item item:index.values())if(item.volume.equals(volume)&&item.path.startsWith(path)&&tracked.contains(item.id))photos.put(item.json());
                JSONObject from=new JSONObject().put("key",key).put("path",path).put("volume",volume).put("name",path.substring(parent.length(),path.length()-1));
                JSONObject to=new JSONObject().put("key",volume+"|"+destination).put("path",destination).put("volume",volume).put("name",name);
                JSONArray protection=new JSONArray();JSONArray ex=stored.optJSONArray("excluded");if(ex!=null)for(int i=0;i<ex.length();i++){String old=ex.getString(i);if(old.startsWith(key)){protection.put(old);protection.put(to.getString("key")+old.substring(key.length()));}}
                JSONObject record=new JSONObject().put("token",UUID.randomUUID().toString()).put("from",from).put("to",to).put("photos",photos).put("protectExcluded",protection)
                    .put("parentId",AlbumDocuments.documentId(this,volume,parent)).put("sourceId",AlbumDocuments.documentId(this,volume,path));
                runOnUiThread(()->{try{
                    requestConfirmation("重命名真实相册？",path+" → "+destination+"\n接下来请在系统窗口授权上级目录："+parent,"授权并改名",()->{
                        albumRename=record;albumRenameRequest=nextAlbumRenameRequest++;if(nextAlbumRenameRequest>65000)nextAlbumRenameRequest=61000;
                        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                        intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI,DocumentsContract.buildDocumentUri(AlbumDocuments.AUTHORITY,record.optString("parentId")));
                        try{busy("请选择相册上一级目录："+parent);startActivityForResult(intent,albumRenameRequest);}catch(Exception e){finishAlbumRename(null,"无法打开系统文件夹授权："+safeMessage(e));}
                    },()->{executing=false;albumRename=null;});
                }catch(Exception e){finishAlbumRename(null,safeMessage(e));}});
            }catch(Exception e){finishAlbumRename(null,safeMessage(e));}
        });
    }
    private void performAlbumRename(JSONObject record,Uri tree,int flags){
        boolean checkpointed=false;
        try{
            AlbumDocuments.sourceAndCheckTarget(getContentResolver(),tree,record.getString("parentId"),record.getString("sourceId"),record.getJSONObject("to").getString("name"));
            int grant=flags&(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            if((grant&Intent.FLAG_GRANT_WRITE_URI_PERMISSION)==0)throw new SecurityException("没有获得写入权限");
            getContentResolver().takePersistableUriPermission(tree,grant);
            record.put("tree",tree.toString()).put("phase","pending");
            if(!write(renameFile,record.toString()))throw new IOException("无法保存改名记录，未修改文件夹");
            checkpointed=true;updateExclusions(read(stateFile,"{}"));
        draftWriter=new DraftWriter(this::persistDraft,message->{try{emit("onNativeSaveError",new JSONObject().put("message",message));}catch(Exception ignored){}});cancelThumbnails();thumbnails.evictAll();
            AlbumDocuments.Folder actual=AlbumDocuments.rename(getContentResolver(),tree,record.getString("parentId"),record.getString("sourceId"),record.getJSONObject("to").getString("name"));
            String expectedPrefix=record.getString("parentId")+"/";
            if(!actual.id.startsWith(expectedPrefix)||!actual.id.equals(expectedPrefix+actual.name))throw new IOException("系统返回的目录无法核对，请用文件管理器检查");
            JSONObject to=record.getJSONObject("to");String actualPath=AlbumPaths.parent(record.getJSONObject("from").getString("path"))+actual.name+"/";
            to.put("name",actual.name).put("path",actualPath).put("key",to.getString("volume")+"|"+actualPath);
            JSONArray protection=record.getJSONArray("protectExcluded");String oldKey=record.getJSONObject("from").getString("key");int protectionSize=protection.length();for(int i=0;i<protectionSize;i++){String old=protection.getString(i);if(old.startsWith(oldKey))protection.put(to.getString("key")+old.substring(oldKey.length()));}
            record.put("phase","done");if(!write(renameFile,record.toString()))throw new IOException("文件夹可能已经改名，但结果记录保存失败；请刷新核对");
            updateExclusions(read(stateFile,"{}"));
        draftWriter=new DraftWriter(this::persistDraft,message->{try{emit("onNativeSaveError",new JSONObject().put("message",message));}catch(Exception ignored){}});
            finishAlbumRename(record,"相册已改名为「"+actual.name+"」");
        }catch(Exception e){
            if(!checkpointed)releaseRenameGrant(record);
            else try{recoverAlbumRename();JSONObject recovered=new JSONObject(read(renameFile,"{}"));if(recovered.optString("phase").equals("done")){finishAlbumRename(recovered,"已核对文件夹改名结果");return;}}catch(Exception ignored){}
            finishAlbumRename(null,safeMessage(e));
        }
    }
    private void recoverAlbumRename()throws Exception{
        JSONObject record=new JSONObject(read(renameFile,"{}"));if(!record.optString("phase").equals("pending"))return;
        Uri tree=Uri.parse(record.getString("tree"));boolean sourceExists=false;AlbumDocuments.Folder target=null;
        String wanted=record.getString("parentId")+"/"+record.getJSONObject("to").getString("name");
        for(AlbumDocuments.Folder f:AlbumDocuments.children(getContentResolver(),tree,record.getString("parentId"))){if(f.id.equals(record.getString("sourceId")))sourceExists=true;if(f.id.equals(wanted)&&f.directory())target=f;}
        // Recovery only observes. It never retries a rename after interruption.
        if(!sourceExists&&target!=null){record.put("phase","done");if(!write(renameFile,record.toString()))throw new IOException("无法保存已核对的改名结果");}
        else if(sourceExists){if(write(renameFile,"{}"))releaseRenameGrant(record);}
        else throw new IOException("上次改名结果暂时无法核对，请在系统文件管理器检查原目录和目标目录");
        updateExclusions(read(stateFile,"{}"));
        draftWriter=new DraftWriter(this::persistDraft,message->{try{emit("onNativeSaveError",new JSONObject().put("message",message));}catch(Exception ignored){}});
    }
    private void releaseRenameGrant(JSONObject record){try{if(record.has("tree"))getContentResolver().releasePersistableUriPermission(Uri.parse(record.getString("tree")),Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);}catch(Exception ignored){}}
    private void finishAlbumRename(JSONObject record,String message){
        runOnUiThread(()->{executing=false;albumRename=null;albumRenameRequest=-1;try{emit("onNativeRename",new JSONObject().put("record",record==null?JSONObject.NULL:record).put("message",message));}catch(Exception ignored){}});
    }

    /** Staged cleanup operations always require the review and native confirmation. */
    private void prepare(String json){
        if(executing||closed)return;
        try{
            JSONArray input=new JSONArray(json);if(input.length()==0)return;
            JSONObject stored=new JSONObject(read(stateFile,"{}"));JSONObject drafts=stored.optJSONObject("draft");if(drafts==null)throw new IllegalArgumentException("请先保存草稿");
            List<JSONObject> plan=new ArrayList<>();Set<String> ids=new HashSet<>();int deletes=0,moves=0;
            for(int i=0;i<input.length();i++){
                JSONObject requested=input.getJSONObject(i);String id=requested.getString("id");JSONObject d=drafts.optJSONObject(id);
                if(d==null||!d.optString("token").equals(requested.optString("token"))||!ids.add(id))throw new IllegalArgumentException("草稿已变化，请返回重新确认");
                switch(d.getString("kind")){case "delete":deletes++;break;case "move":moves++;break;default:throw new IllegalArgumentException("无效操作");}
                plan.add(new JSONObject(d.toString()));
            }
            plan.sort(Comparator.comparingInt(d->d.optString("kind").equals("move")?0:d.optString("kind").equals("delete")?1:2));
            String destination=trashDestination;
            for(JSONObject d:plan)if(d.optString("kind").equals("delete"))d.put("trashDestination",destination);
            OperationRun run=new OperationRun(plan,false,destination);run.background=getSharedPreferences("tasks",MODE_PRIVATE).getBoolean("background",false);operationRun=run;executing=true;
            int renamed=0;for(JSONObject decision:plan)if(decision.optJSONObject("rename")!=null)renamed++;
            String message=(deletes>0?(destination.equals("app")?"应用回收站":"系统回收站")+"："+deletes+" 项":"")+(deletes>0&&moves>0?"\n":"")+(moves>0?"移入相册："+moves+" 项"+(renamed>0?"（含重命名 "+renamed+" 项）":""):"");
            requestConfirmation("确认执行这份清单？",message,"确认执行",()->startOperation(run),()->cancelOperation(run),"safelight");
        }catch(Exception e){executing=false;operationRun=null;confirmationToken=null;confirmAction=null;cancelAction=null;try{emit("onNativeDone",new JSONObject().put("results",new JSONArray()).put("message",safeMessage(e)));}catch(Exception ignored){}}
    }
    private MediaLibrary.Item validate(JSONObject d){return validate(d,library.find(d.optString("id")));}
    private MediaLibrary.Item validate(JSONObject d,MediaLibrary.Item actual){
        String id=d.optString("id");JSONObject source=d.optJSONObject("source");
        if(actual==null||actual.trashed||appTrash().matches(id,actual.fingerprint))throw new IllegalStateException("文件不可访问或已经在回收站");
        if(excluded.contains(actual.albumKey))throw new IllegalStateException("来源相册已被排除");
        if(source==null||!actual.fingerprint.equals(source.optString("fingerprint")))throw new IllegalStateException("文件已变化，请刷新后重新选择");
        if(d.optString("kind").equals("move")){
            JSONObject t=d.optJSONObject("target");if(t==null||!actual.volume.equals(t.optString("volume"))||!MediaLibrary.validDestination(t.optString("path"),actual.mime)||!t.optString("key").equals(actual.volume+"|"+t.optString("path")))throw new IllegalArgumentException("目标相册无效");
            if(actual.path.equals(t.optString("path")))throw new IllegalArgumentException("文件已在目标相册中");
            try{d.put("resolvedName",library.moveName(actual,d));}catch(JSONException e){throw new IllegalArgumentException("无法记录目标文件名");}
        }
        return actual;
    }
    private boolean current(OperationRun run){return !closed&&executing&&operationRun==run;}
    private void cancelOperation(OperationRun run){
        if(operationRun!=run)return;run.session.stop();operationRun=null;executing=false;
    }
    private void playTaskCue(boolean finished){if(activityVisible&&taskSounds!=null&&getSharedPreferences("tasks",MODE_PRIVATE).getBoolean("sound",true))taskSounds.play(finished,getSharedPreferences("tasks",MODE_PRIVATE).getInt("volume",80));}
    private void startOperation(OperationRun run){
        if(!current(run))return;
        playTaskCue(false);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if(run.purge)cancelThumbnails();
        taskProgress(run,"开始整理",true);
        busy("正在核对全部选择…");operationTask(run,()->submitNextOperation(run));
    }
    private void taskProgress(OperationRun run,String message,boolean start){
        if(run.purge)return;long now=android.os.SystemClock.elapsedRealtime();
        if(!start&&now-run.lastProgress<100)return;run.lastProgress=now;
        try{
            JSONArray items=new JSONArray(),segments=new JSONArray();Map<String,Integer> totals=new LinkedHashMap<>(),done=new HashMap<>();Map<String,String> kinds=new HashMap<>();
            for(JSONObject d:run.session.items){String kind=d.optString("kind");kinds.put(d.optString("token"),kind);totals.put(kind,totals.getOrDefault(kind,0)+1);if(start)items.put(new JSONObject().put("id",d.optString("id")).put("token",d.optString("token")));}
            for(JSONObject r:run.results){String kind=kinds.get(r.optString("token"));if(kind!=null)done.put(kind,done.getOrDefault(kind,0)+1);}
            for(String kind:totals.keySet())segments.put(new JSONObject().put("kind",kind).put("total",totals.get(kind)).put("done",done.getOrDefault(kind,0)).put("label",kind.equals("move")?"移动照片":run.trashMode.equals("app")?"加入应用回收站":"移入系统回收站"));
            emit("onNativeTask",new JSONObject().put("id",run.taskId).put("background",run.background).put("start",start).put("items",items).put("segments",segments).put("message",message));
        }catch(JSONException ignored){}
    }
    private void operationTask(OperationRun run,Runnable action){
        if(!current(run))return;
        try{worker.execute(()->{
            if(!current(run))return;
            try{action.run();}
            catch(OutOfMemoryError e){thumbnails.evictAll();finishOperation(run,"内存不足，已停止；重新打开后将核对已提交的结果");}
            catch(Exception e){finishOperation(run,"操作已暂停："+safeMessage(e));}
        });}catch(RejectedExecutionException ignored){/* Activity was destroyed; do not restart a mutation. */}
    }
    private void submitNextOperation(OperationRun run){
        try{
            while(current(run)){
                MediaConsentSession.Group<JSONObject> group=run.session.next();
                if(group==null){finishOperation(run,run.purge?"删除处理完成":"整理完成");return;}
                diagnosticPhase=group.kind+":validate-entire-selection";
                List<JSONObject> selected=new ArrayList<>(),rejected=new ArrayList<>();List<Uri> uris=new ArrayList<>();
                boolean local=!run.purge&&group.kind.equals("delete")&&run.trashMode.equals("app");
                Map<String,MediaLibrary.Item> snapshot=library.findAll(decisionIds(group.items));
                Map<String,JSONObject> successes=new HashMap<>();
                for(int j=0;j<journal.length();j++){JSONObject r=journal.optJSONObject(j);if(r!=null&&r.optBoolean("ok"))successes.put(r.optString("token"),r);}
                for(JSONObject d:group.items){
                    if(!current(run))return;
                    try{
                        if(!run.purge){JSONObject old=successes.get(d.optString("token"));if(old!=null){run.results.add(old);continue;}}
                        if(local&&appTrash().containsDecision(d.getString("id"),d.getString("token"))){rejected.add(resultEntry(d,true,"已核实应用回收站记录",d.getJSONObject("source").getString("fingerprint")));continue;}
                        MediaLibrary.Item item=run.purge?validateTrash(d,snapshot.get(d.optString("id")),run.trashMode):validate(d,snapshot.get(d.optString("id")));
                        if(local)d.put("source",item.json());
                        if(run.purge){d.put("source",item.json());d.put("kind","purge");if(!d.has("token"))d.put("token",run.taskId+":"+d.getString("id"));}
                        selected.add(d);uris.add(item.uri);
                    }catch(Exception e){
                        if(run.purge)throw e; // A changed trash selection must be reviewed again as a whole.
                        rejected.add(resultEntry(d,false,safeMessage(e),null));
                    }
                }
                saveResults(run,rejected);
                if(selected.isEmpty()){run.session.completeGroup();continue;}
                if(local){
                    checkpointAll(selected);
                    busy("正在保存应用回收站记录 · "+selected.size()+" 项…");
                    appTrash().addAll(selected,System.currentTimeMillis());
                    List<JSONObject> results=new ArrayList<>();
                    for(JSONObject d:selected)results.add(resultEntry(d,true,"已加入应用回收站，原图未移动",d.getJSONObject("source").getString("fingerprint")));
                    saveResults(run,results);run.session.completeGroup();continue;
                }
                MediaConsentSession.checkPlatformLimit(uris.size(),getApplicationInfo().targetSdkVersion);
                diagnosticPhase=group.kind+":create-single-system-request:"+uris.size();
                PendingIntent consent=run.purge?MediaStore.createDeleteRequest(getContentResolver(),uris)
                    :group.kind.equals("move")?MediaStore.createWriteRequest(getContentResolver(),uris)
                    :MediaStore.createTrashRequest(getContentResolver(),uris,true);
                // Save the whole trash request atomically once, before launching system consent.
                if(run.purge||group.kind.equals("delete"))checkpointAll(selected);
                run.requested=Collections.unmodifiableList(new ArrayList<>(selected));
                taskProgress(run,"等待 Android 系统授权",false);
                busy("请在 Android 系统窗口确认"+(run.purge?"彻底删除":group.kind.equals("move")?"移动授权":"移入回收站")+" · 共 "+selected.size()+" 项");
                runOnUiThread(()->{
                    if(!current(run))return;
                    try{
                        int request=mediaRequestCode();
                        run.session.awaitResult(request);diagnosticPhase=group.kind+":await-single-system-result";
                        resumingFromMediaConsent=true;
                        startIntentSenderForResult(consent.getIntentSender(),request,null,0,0,0);
                    }catch(Exception e){resumingFromMediaConsent=false;operationTask(run,()->finishOperation(run,"无法打开系统确认，本次未继续提交："+safeMessage(e)));}
                });
                return;
            }
        }catch(Exception e){finishOperation(run,"操作已暂停："+safeMessage(e));}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==EDIT_GRANT){MediaLibrary.Item item=editingPhoto;editingPhoto=null;if(result==RESULT_OK&&item!=null)openEditor(item);return;}
        if(request==EDIT_PHOTO){editingPhoto=null;thumbnails.evictAll();shootingCache.evictAll();worker.execute(photoDetail::close);refreshLibrary();return;}
        if(request==THEME_PICK){themePicking=false;if(result==RESULT_OK&&data!=null&&data.getData()!=null)readThemeDocument(data.getData());return;}
        if(request>=61000&&request<=65000){
            if(request!=albumRenameRequest||albumRename==null)return;
            JSONObject record=albumRename;albumRenameRequest=-1;
            if(result!=RESULT_OK||data==null||data.getData()==null){finishAlbumRename(null,"已取消，文件夹名称未改变");return;}
            Uri tree=data.getData();int flags=data.getFlags();busy("正在重命名文件夹并核对结果…");worker.execute(()->performAlbumRename(record,tree,flags));return;
        }
        if(request>=1000&&request<=60000){
            OperationRun run=operationRun;if(run==null||!current(run))return;
            MediaConsentSession.Group<JSONObject> group=run.session.takeResult(request);
            if(group==null)return; // Consume on the UI thread before queuing work; duplicates are ignored.
            final List<JSONObject> selected=run.requested;
            operationTask(run,()->completeOperation(run,group.kind,selected,result==RESULT_OK));
        }
    }
    private void completeOperation(OperationRun run,String kind,List<JSONObject> selected,boolean approved){
        try{
            diagnosticPhase=kind+":verify-single-result";
            if(!approved){
                {List<JSONObject> results=new ArrayList<>();for(JSONObject d:selected)results.add(resultEntry(d,false,"系统授权已取消",null));saveResults(run,results);}
                finishOperation(run,"已取消系统确认，未继续执行");return;
            }
            busy("系统已返回，正在核对全部 "+selected.size()+" 项…");
            if(run.purge)requireFullReadForAbsence(selected);
            Map<String,MediaLibrary.Item> snapshot=kind.equals("move")?Collections.emptyMap():library.findAll(decisionIds(selected));
            List<JSONObject> results=new ArrayList<>(),removed=new ArrayList<>();int checked=0;
            for(JSONObject d:selected){
                if(!current(run))return;
                try{
                    if(run.purge){
                        if(!snapshot.containsKey(d.getString("id")))removed.add(d);
                    }else if(kind.equals("move")){
                        MediaLibrary.Item item=validate(d);checkpointAll(Collections.singletonList(d));
                        MediaLibrary.Item moved=library.move(item,d.getJSONObject("target"),d.getString("resolvedName"));
                        saveResults(run,Collections.singletonList(resultEntry(d,true,"已移动"+(moved.name.equals(item.name)?"":"，文件名："+moved.name),moved.fingerprint)));
                    }else{
                        MediaLibrary.Item actual=snapshot.get(d.getString("id"));
                        if(actual==null||!actual.trashed)throw new IllegalStateException("系统结果尚无法核实，请刷新相册检查");
                        results.add(resultEntry(d,true,"已移入回收站",actual.fingerprint));
                    }
                }catch(Exception e){
                    if(!run.purge){
                        JSONObject failed=resultEntry(d,false,safeMessage(e),null);
                        if(kind.equals("move"))saveResults(run,Collections.singletonList(failed));else results.add(failed);
                    }
                }
                if(++checked%50==0)busy("正在核对结果 · "+checked+" / "+selected.size()+" 项");
            }
            if(run.purge){
                requireFullReadForAbsence(selected);
                if(run.trashMode.equals("app")&&!removed.isEmpty())appTrash().removeAll(removed);
                run.completed+=removed.size();
                for(JSONObject d:removed)results.add(resultEntry(d,true,"已核实彻底删除",null));
            }
            saveResults(run,results);run.session.completeGroup();submitNextOperation(run);
        }catch(Exception e){finishOperation(run,"结果记录暂未完成，已停止后续操作："+safeMessage(e));}
    }
    private void requireFullReadForAbsence(List<JSONObject> selected){
        Set<String> kinds=new HashSet<>();for(JSONObject p:selected)kinds.add(MediaBatchIds.parse(p.optString("id"))[1]);
        for(String kind:kinds){
            boolean allowed=Build.VERSION.SDK_INT<33?granted(Manifest.permission.READ_EXTERNAL_STORAGE):granted(kind.equals("image")?Manifest.permission.READ_MEDIA_IMAGES:Manifest.permission.READ_MEDIA_VIDEO);
            if(!allowed)throw new IllegalStateException("当前照片权限不足以核实彻底删除结果，回收站记录已保留；请恢复完整权限后刷新");
        }
    }
    private void checkpointAll(List<JSONObject> items)throws JSONException{
        List<JSONObject> entries=new ArrayList<>();
        String batch=operationRun==null?UUID.randomUUID().toString():operationRun.taskId;
        for(JSONObject d:items){
            if(!d.has("statistics")){JSONObject source=d.getJSONObject("source"),target=d.optJSONObject("target");
                d.put("statistics",new JSONObject().put("kind",d.getString("kind")).put("at",System.currentTimeMillis()).put("batch",batch).put("bytes",source.optLong("size",-1)).put("mime",source.optString("mime")).put("mode",d.optString("trashDestination",operationRun==null?"app":operationRun.trashMode)).put("album",target==null?"":target.optString("name")).put("albumKey",target==null?"":target.optString("key")));
            }
            entries.add(new JSONObject().put("token",d.getString("token")).put("id",d.getString("id")).put("pending",true).put("decision",d));
        }
        saveJournalEntries(entries);
    }
    private JSONObject resultEntry(JSONObject d,boolean ok,String message,String fingerprint)throws JSONException{
        JSONObject source=d.optJSONObject("source");
        JSONObject result=new JSONObject().put("id",d.getString("id")).put("token",d.getString("token")).put("ok",ok).put("message",message).put("name",source==null?d.optString("id"):source.optString("name"));if(fingerprint!=null)result.put("fingerprint",fingerprint);
        if(ok&&d.has("statistics"))result.put("statistics",new JSONObject(d.getJSONObject("statistics").toString()).put("at",System.currentTimeMillis()));
        if(!ok&&message.contains("同名"))result.put("code","name_conflict");
        return result;
    }
    private void saveResults(OperationRun run,List<JSONObject> results){
        if(results.isEmpty())return;saveJournalEntries(results);if(!run.purge)run.results.addAll(results);taskProgress(run,"正在整理照片",false);
    }
    private void saveJournalEntries(List<JSONObject> entries){
        if(entries.isEmpty())return;
        Map<String,JSONObject> merged=new LinkedHashMap<>();
        for(int i=0;i<journal.length();i++){JSONObject old=journal.optJSONObject(i);if(old!=null)merged.put(old.optString("token"),old);}
        for(JSONObject entry:entries)merged.put(entry.optString("token"),entry);
        JSONArray next=new JSONArray();for(JSONObject entry:merged.values())next.put(entry);
        if(!write(journalFile,next.toString()))throw new IllegalStateException("无法保存执行日志，已停止文件操作");
        journal=next;
    }
    private boolean syncStatistics(){
        if(statistics==null)return false;
        try{statistics.record(journal);statisticsError="";emit("onNativeStatistics",statistics.snapshot());return true;}
        catch(Exception e){statisticsError="统计尚未保存，执行日志已保留，下次打开将重新核对";try{emit("onNativeStatistics",new JSONObject().put("error",statisticsError));}catch(Exception ignored){}return false;}
    }
    private JSONArray journalResults(){JSONArray a=new JSONArray();for(int i=0;i<journal.length();i++){JSONObject o=journal.optJSONObject(i);if(o!=null&&!o.optBoolean("pending"))a.put(o);}return a;}
    private void reconcileJournal(){
        // Observe recorded outcomes only; never replay a mutation after process death.
        List<String> ids=new ArrayList<>();
        for(int i=0;i<journal.length();i++){JSONObject e=journal.optJSONObject(i);if(e!=null&&e.optBoolean("pending")){JSONObject d=e.optJSONObject("decision");if(d!=null&&(d.optString("kind").equals("purge")||!d.optString("trashDestination").equals("app")))ids.add(d.optString("id"));}}
        Map<String,MediaLibrary.Item> snapshot=Collections.emptyMap();boolean snapshotKnown=false;
        try{snapshot=library.findAll(ids);snapshotKnown=true;}catch(Exception ignored){/* Unknown outcomes remain pending. */}
        for(int i=0;i<journal.length();i++)try{
            JSONObject entry=journal.getJSONObject(i);if(!entry.optBoolean("pending"))continue;
            JSONObject d=entry.getJSONObject("decision");MediaLibrary.Item actual=snapshot.get(d.getString("id"));
            boolean local=d.optString("kind").equals("delete")&&d.optString("trashDestination").equals("app");
            boolean success;
            if(d.optString("kind").equals("purge")){if(!snapshotKnown)continue;requireFullReadForAbsence(Collections.singletonList(d));success=!snapshot.containsKey(d.getString("id"));}
            else if(d.optString("kind").equals("restore"))success=!appTrash().matches(d.getString("id"),d.getJSONObject("source").getString("fingerprint"));
            else success=local?appTrash().containsDecision(d.getString("id"),d.getString("token")):
                actual!=null&&(d.getString("kind").equals("delete")?actual.trashed:actual.path.equals(d.getJSONObject("target").getString("path"))&&actual.name.equals(d.optString("resolvedName",d.getJSONObject("source").getString("name")))&&actual.size==d.getJSONObject("source").getLong("size"));
            if(success)journal.put(i,resultEntry(d,true,"已核实上次执行结果",actual==null?d.getJSONObject("source").getString("fingerprint"):actual.fingerprint));
            else if(Arrays.asList("purge","restore").contains(d.optString("kind")))journal.put(i,resultEntry(d,false,"上次操作尚未完成",null));
        }catch(Exception ignored){}
        if(!write(journalFile,journal.toString())||!syncStatistics())return;
        // A result can be retired only after the UI has durably removed its corresponding draft.
        try{JSONObject drafts=new JSONObject(read(stateFile,"{}")).optJSONObject("draft");Set<String> tokens=new HashSet<>();if(drafts!=null){Iterator<String> keys=drafts.keys();while(keys.hasNext())tokens.add(drafts.getJSONObject(keys.next()).optString("token"));}JSONArray retained=new JSONArray();for(int i=0;i<journal.length();i++){JSONObject entry=journal.getJSONObject(i);if(tokens.contains(entry.optString("token"))||entry.optBoolean("pending")&&entry.optJSONObject("decision")!=null&&Arrays.asList("purge","restore").contains(entry.getJSONObject("decision").optString("kind")))retained.put(entry);}journal=retained;}catch(Exception ignored){}
        if(write(journalFile,journal.toString()))try{Set<String> retained=new HashSet<>();for(int i=0;i<journal.length();i++)retained.add(journal.getJSONObject(i).optString("token"));statistics.retainReceipts(retained);}catch(Exception ignored){}
    }
    private void finishOperation(OperationRun run,String reason){
        if(!current(run))return;
        syncStatistics();
        int success=run.purge?run.completed:0,failed=0;StringBuilder errors=new StringBuilder();JSONArray results=new JSONArray();
        for(JSONObject r:run.results){results.put(r);if(r.optBoolean("ok"))success++;else{failed++;if(failed<=8)errors.append("\n").append(r.optString("name")).append("：").append(r.optString("message"));}}
        try{
            int remaining=run.session.items.size()-success;
            JSONArray removed=new JSONArray(),updated=new JSONArray();boolean refreshNeeded=false;
            if(!run.purge){
                Map<String,JSONObject> decisions=new HashMap<>();for(JSONObject d:run.session.items)decisions.put(d.optString("token"),d);
                List<String> movedIds=new ArrayList<>();Set<String> changedAlbums=new HashSet<>();
                for(JSONObject r:run.results)if(r.optBoolean("ok")){
                    JSONObject d=decisions.get(r.optString("token"));if(d==null)continue;String id=d.optString("id");MediaLibrary.Item old=index.get(id);if(old!=null)changedAlbums.add(old.albumKey);
                    if(d.optString("kind").equals("delete")){index.remove(id);removed.put(id);}else movedIds.add(id);
                }
                try{for(MediaLibrary.Item item:library.findAll(movedIds).values()){index.put(item.id,item);updated.put(item.json());changedAlbums.add(item.albumKey);}}catch(Exception e){refreshNeeded=true;}
                for(String key:changedAlbums)coverIndex.remove(key);
                for(MediaLibrary.Item item:index.values())if(changedAlbums.contains(item.albumKey)&&item.mime.startsWith("image/")){MediaLibrary.Item old=coverIndex.get(item.albumKey);if(old==null||item.added>old.added||(item.added==old.added&&item.id.compareTo(old.id)>0))coverIndex.put(item.albumKey,item);}
            }
            JSONObject payload=new JSONObject().put("taskId",run.taskId).put("background",run.background).put("success",success).put("remaining",remaining).put("removed",removed).put("updated",updated).put("refreshNeeded",refreshNeeded).put("mode",run.trashMode).put("results",results).put("message",reason+"。\n已核对完成 "+success+" 项，未完成或尚未核实 "+remaining+" 项。"+errors);
            runOnUiThread(()->{
                if(!current(run))return;
                run.session.stop();operationRun=null;executing=false;diagnosticPhase="operation:finished";
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                // Fingerprinted cache keys invalidate changed files; unrelated previews remain warm.
                playTaskCue(true);emit(run.purge?"onNativeTrashDone":"onNativeDone",payload);
                if(run.purge)refreshTrash();
            });
        }catch(JSONException ignored){cancelOperation(run);}
    }
    private String safeMessage(Exception e){String m=e.getMessage();if(e instanceof SecurityException)return "照片权限已变化或系统拒绝了这项操作";return m==null?e.getClass().getSimpleName():m;}
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==MEDIA_LOCATION){String token=locationRequestToken;locationRequestToken="";try{emit("onNativePhotoLocationPermission",new JSONObject().put("token",token).put("granted",granted(Manifest.permission.ACCESS_MEDIA_LOCATION)));}catch(Exception ignored){}return;}if(request==ACCESS){if(surface.equals("trash"))refreshTrash();else refreshLibrary();}}
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_UI_HIDDEN){thumbnails.evictAll();shootingCache.evictAll();}
        else if(level>=TRIM_MEMORY_RUNNING_LOW)thumbnails.trimToSize(thumbnails.maxSize()/2);
    }
    @Override protected void onPause(){activityVisible=false;if(interactionSounds!=null)interactionSounds.stop();super.onPause();}
    @Override protected void onResume(){super.onResume();activityVisible=true;systemDark=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;applyNativeAppearance();sendAppearance();boolean fromConsent=resumingFromMediaConsent;resumingFromMediaConsent=false;if(ready&&!executing&&!fromConsent){if(surface.equals("trash"))refreshTrash();else refreshLibrary();}}
    private void handleBack(){if(executing&&confirmationToken==null&&(operationRun==null||!operationRun.background))return;if(ready)web.evaluateJavascript("window.onNativeBack()",null);else finish();}
    @Override public void onBackPressed(){handleBack();}
    @Override protected void onDestroy(){closed=true;OperationRun run=operationRun;if(run!=null)run.session.stop();operationRun=null;cancelThumbnails();thumbnailTimeouts.shutdownNow();if(taskSounds!=null)taskSounds.close();if(interactionSounds!=null)interactionSounds.close();mediaReader.shutdownNow();worker.submit(photoDetail::close);worker.shutdown();draftWriter.close();web.removeJavascriptInterface("Android");web.destroy();super.onDestroy();}
}
