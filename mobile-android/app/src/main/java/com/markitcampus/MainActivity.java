package com.markitcampus;

import android.app.*;
import android.os.*;
import android.net.Uri;
import android.content.*;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import android.print.*;
import android.media.MediaScannerConnection;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.util.*;

public class MainActivity extends Activity {
    private WebView web;
    private LaunchView launch;
    private boolean rendered;
    private String failureCode="TIMEOUT";
    private void checkPortal(int tries){
        if(rendered||isDestroyed()||isFinishing())return;
        web.evaluateJavascript("(function(){var a=document.getElementById('app');return !!(a&&a.firstElementChild&&a.innerText.trim().length>4&&a.firstElementChild.getBoundingClientRect().height>0)})()",
            value->{
                if(isDestroyed()||rendered)return;
                if("true".equals(value)){
                    rendered=true;
                    android.util.Log.i("MarkIt","Portal content rendered");
                    launch.ready();
                }else if(tries>0)web.postDelayed(()->checkPortal(tries-1),240);
                else launch.failure(failureCode);
            });
    }
    private WebMessagePort channel;
    private final java.util.concurrent.ExecutorService alertsExecutor=java.util.concurrent.Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> picker;
    private ByteArrayOutputStream buffer;
    private String name,mime;
    private byte[] export;
    private byte[] pendingLegacyBytes;
    private String pendingLegacyName,pendingLegacyMime;
    private ByteArrayOutputStream jsSaveBuffer;
    private String jsSaveName,jsSaveMime;
    private PermissionRequest pendingWebPermission;
    private static final String BASE=Alerts.BASE;
    private String admobAppId="",admobBannerId="",admobAppOpenId="";
    private boolean admobEnabled=false,admobBlockAdult=true;
    private void note(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private boolean home(Uri uri){return "https".equals(uri.getScheme()) && BASE.equals("https://"+uri.getAuthority());}
    private void external(Uri uri){
        if(uri==null)return;
        String scheme=uri.getScheme();
        if(scheme==null)return;
        if("intent".equalsIgnoreCase(scheme)){
            try{
                Intent parsed=Intent.parseUri(uri.toString(),Intent.URI_INTENT_SCHEME);
                parsed.setComponent(null);
                parsed.setSelector(null);
                parsed.addCategory(Intent.CATEGORY_BROWSABLE);
                if(parsed.resolveActivity(getPackageManager())!=null){
                    startActivity(parsed);
                    return;
                }
                String fallback=parsed.getStringExtra("browser_fallback_url");
                if(fallback!=null&&(fallback.startsWith("https://")||fallback.startsWith("http://"))){
                    external(Uri.parse(fallback));
                    return;
                }
            }catch(Exception ignored){}
            return;
        }
        if(Arrays.asList("https","http","market","mailto","tel","whatsapp").contains(scheme.toLowerCase(Locale.US))){
            try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
            catch(ActivityNotFoundException e){note("No app available to open link");}
        }
    }
    protected void onResume(){
        super.onResume();
        if(!Alerts.prefs(this).getString("user","").isEmpty()){
            new Thread(()->Alerts.fetchAndShow(this)).start();
        }
        if(admobEnabled&&!admobAppOpenId.isEmpty()){
            try{
                Class<?> c=Class.forName("com.markitcampus.AdMobBridge");
                c.getMethod("maybeShowAppOpenOnResume",Activity.class,String.class,boolean.class)
                    .invoke(null,this,admobAppOpenId,admobBlockAdult);
            }catch(Throwable ignored){}
        }
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        web=new WebView(this);
        FrameLayout layout=new FrameLayout(this);
        layout.setBackgroundColor(0xff071947);
        web.setBackgroundColor(0xfff8fafc);
        layout.addView(web,new FrameLayout.LayoutParams(-1,-1));
        launch=new LaunchView(this,this::recreate,()->external(Uri.parse(BASE+"/")));
        layout.addView(launch,new FrameLayout.LayoutParams(-1,-1));
        layout.setOnApplyWindowInsetsListener((v,i)->{
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(layout);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        try {
            int code=getPackageManager().getPackageInfo(getPackageName(),0).versionCode;
            settings.setUserAgentString(settings.getUserAgentString()+" MarkItAndroid/"+code);
        } catch(android.content.pm.PackageManager.NameNotFoundException ignored) {}
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if(Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface
            public boolean beginSave(String fileName,String fileMime){
                try{
                    jsSaveBuffer=new ByteArrayOutputStream();
                    jsSaveName=sanitizeSaveName(fileName);
                    jsSaveMime=(fileMime==null||fileMime.isEmpty())?"application/octet-stream":fileMime.split(";")[0].trim();
                    return true;
                }catch(Exception e){
                    jsSaveBuffer=null;
                    return false;
                }
            }
            @JavascriptInterface
            public boolean appendSaveChunk(String base64Chunk){
                try{
                    if(jsSaveBuffer==null||base64Chunk==null)return false;
                    byte[] decoded=Base64.decode(base64Chunk,Base64.DEFAULT);
                    if(jsSaveBuffer.size()+decoded.length>33554432){jsSaveBuffer=null;return false;}
                    jsSaveBuffer.write(decoded);
                    return true;
                }catch(Exception e){
                    jsSaveBuffer=null;
                    return false;
                }
            }
            @JavascriptInterface
            public boolean commitSave(){
                final ByteArrayOutputStream buf=jsSaveBuffer;
                final String fName=jsSaveName;
                final String fMime=jsSaveMime;
                jsSaveBuffer=null;
                if(buf==null||buf.size()==0)return false;
                final byte[] bytes=buf.toByteArray();
                runOnUiThread(()->persistExportBytes(bytes,fName,fMime));
                return true;
            }
            @JavascriptInterface
            public boolean saveBase64(String fileName,String fileMime,String base64Data){
                try{
                    if(base64Data==null||base64Data.isEmpty())return false;
                    String clean=base64Data;
                    int comma=clean.indexOf(',');
                    if(comma>=0)clean=clean.substring(comma+1);
                    final byte[] bytes=Base64.decode(clean,Base64.DEFAULT);
                    if(bytes.length==0||bytes.length>33554432)return false;
                    final String fName=sanitizeSaveName(fileName);
                    final String fMime=(fileMime==null||fileMime.isEmpty())?"application/octet-stream":fileMime.split(";")[0].trim();
                    runOnUiThread(()->persistExportBytes(bytes,fName,fMime));
                    return true;
                }catch(Exception e){
                    return false;
                }
            }
        },"AndroidSaveBridge");
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface
            public void bind(String userId,String deviceId,String logoUrl,String baseUrl){
                final Context appCtx=getApplicationContext();
                alertsExecutor.execute(()->{
                    try{
                        Alerts.bind(appCtx,userId,deviceId,logoUrl,baseUrl);
                        if(userId!=null&&!userId.trim().isEmpty()&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
                            runOnUiThread(()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},41));
                        }
                    }catch(Throwable ignored){}
                });
            }
            @JavascriptInterface
            public void show(String tag,String title,String body,String logoUrl){
                final Context appCtx=getApplicationContext();
                alertsExecutor.execute(()->{
                    try{
                        String activeUser=Alerts.prefs(appCtx).getString("user","");
                        Alerts.show(appCtx,activeUser,tag,title,body,logoUrl);
                    }catch(Throwable ignored){}
                });
            }
            @JavascriptInterface
            public boolean areNotificationsEnabled(){
                try{
                    NotificationManager nm=getSystemService(NotificationManager.class);
                    boolean channelOk=nm==null||nm.areNotificationsEnabled();
                    boolean permOk=Build.VERSION.SDK_INT<33||checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0;
                    return channelOk&&permOk;
                }catch(Throwable t){
                    return false;
                }
            }
            @JavascriptInterface
            public void requestNotificationPermission(){
                final Context appCtx=getApplicationContext();
                runOnUiThread(()->{
                    if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
                        SharedPreferences uiPrefs=getSharedPreferences("markit_ui",0);
                        boolean askedBefore=uiPrefs.getBoolean("askedNotifPerm",false);
                        if(askedBefore&&!shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS")){
                            openAppNotificationSettings();
                        }else{
                            uiPrefs.edit().putBoolean("askedNotifPerm",true).apply();
                            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},41);
                        }
                        return;
                    }
                    NotificationManager nm=getSystemService(NotificationManager.class);
                    if(nm!=null&&!nm.areNotificationsEnabled()){
                        openAppNotificationSettings();
                        return;
                    }
                    Alerts.ensureChannel(appCtx);
                    if(!Alerts.prefs(appCtx).getString("user","").isEmpty()){
                        new Thread(()->Alerts.fetchAndShow(appCtx)).start();
                    }
                    web.evaluateJavascript("window.dispatchEvent(new CustomEvent('markit-android-notif-perm',{detail:{granted:true}}))",null);
                });
            }
            @JavascriptInterface
            public void startVoice(String lang){
                final String targetLang=(lang==null||lang.trim().isEmpty())?"en-US":lang.trim();
                runOnUiThread(()->{
                    Intent speech=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE,targetLang);
                    try{startActivityForResult(speech,12);}catch(Exception e){voice("");note("Speech recognition unavailable");}
                });
            }
        },"AndroidAlertsBridge");
        web.setWebViewClient(new WebViewClient(){
            private String resolveMimeType(String path,boolean mainFrame,String contentType){
                if(mainFrame||"/".equals(path)||"/login".equals(path)||"/demo".equals(path)||"/subscribe".equals(path))
                    return "text/html";
                int dot=path.lastIndexOf('.');
                String ext=dot>=0?path.substring(dot+1).toLowerCase(Locale.US):"";
                if("js".equals(ext)||"mjs".equals(ext))return "application/javascript";
                if("css".equals(ext))return "text/css";
                if("html".equals(ext))return "text/html";
                if("svg".equals(ext))return "image/svg+xml";
                if("json".equals(ext))return "application/json";
                if("png".equals(ext))return "image/png";
                if("jpg".equals(ext)||"jpeg".equals(ext))return "image/jpeg";
                if("webp".equals(ext))return "image/webp";
                if("woff2".equals(ext))return "font/woff2";
                String mapped=ext.isEmpty()?null:MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if(mapped!=null)return mapped;
                if(contentType!=null&&!contentType.isEmpty())return contentType.split(";")[0].trim();
                return "application/octet-stream";
            }
            public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!home(uri))return null;
                String path=uri.getPath();
                if(path==null||path.isEmpty())path="/";
                if(!"GET".equals(req.getMethod())||path.startsWith("/ocr/")||path.startsWith("/api/")||path.equals("/ws")||path.equals("/ad-frame")||path.startsWith("/downloads/"))return null;
                String file=req.isForMainFrame()?"index.html":path.substring(1);
                if(file.contains(".."))return null;
                HttpURLConnection conn=null;
                try{
                    conn=(HttpURLConnection)new URL(uri.toString()).openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(3500);
                    conn.setReadTimeout(5000);
                    conn.setUseCaches(false);
                    conn.setRequestProperty("Cache-Control","no-cache");
                    if(conn.getResponseCode()==200){
                        String liveType=resolveMimeType(path,req.isForMainFrame(),conn.getContentType());
                        String encoding=liveType.startsWith("image/")||liveType.startsWith("font/")||liveType.equals("application/octet-stream")?null:"UTF-8";
                        ByteArrayOutputStream out=new ByteArrayOutputStream();
                        byte[] chunk=new byte[8192];
                        int n;
                        try(InputStream in=conn.getInputStream()){
                            while((n=in.read(chunk))!=-1){
                                out.write(chunk,0,n);
                                if(out.size()>12*1024*1024)break;
                            }
                        }
                        return new WebResourceResponse(liveType,encoding,200,"OK",
                            Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(out.toByteArray()));
                    }
                }catch(IOException ignored){
                    // Offline or unreachable: fall back cleanly to bundled APK assets below.
                }finally{
                    if(conn!=null)conn.disconnect();
                }
                String type=resolveMimeType(file,req.isForMainFrame(),null);
                try{
                    String encoding=type.startsWith("image/")||type.startsWith("font/")||type.equals("application/octet-stream")?null:"UTF-8";
                    return new WebResourceResponse(type,encoding,200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),getAssets().open(file));
                }
                catch(IOException e){return null;}
            }
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                Uri uri=r.getUrl();
                String s=uri.getScheme();
                if("intent".equalsIgnoreCase(s)||"market".equalsIgnoreCase(s)||"whatsapp".equalsIgnoreCase(s)||"mailto".equalsIgnoreCase(s)||"tel".equalsIgnoreCase(s)){
                    external(uri);
                    return true;
                }
                if(!home(uri)){
                    if(r.isForMainFrame()||r.hasGesture()){
                        external(uri);
                        return true;
                    }
                    return false;
                }
                if(!r.isForMainFrame())return false;
                String p=uri.getPath();
                if(p!=null&&p.startsWith("/api/export/download/")){
                    downloadWithManager(uri,null,null);
                    return true;
                }
                if(Arrays.asList("/","/login","/demo","/subscribe").contains(p))return false;
                if(r.hasGesture())external(uri);
                return true;
            }
            public void onReceivedError(WebView w,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()&&!rendered)launch.failure("NET "+error.getErrorCode());
            }
            public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail detail){
                ((ViewGroup)w.getParent()).removeView(w);
                w.destroy();
                rendered=true;
                new AlertDialog.Builder(MainActivity.this).setTitle("MarkIt stopped loading")
                    .setMessage("Restart the portal or open MarkIt Campus in your browser.")
                    .setPositiveButton("Retry",(d,i)->recreate())
                    .setNegativeButton("Open website",(d,i)->external(Uri.parse(BASE+"/"))).show();
                return true;
            }
            public void onPageFinished(WebView w,String url){
                if(!home(Uri.parse(url)))return;
                if(channel!=null)channel.close();
                WebMessagePort[] pair=w.createWebMessageChannel();
                channel=pair[0];
                channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    public void onMessage(WebMessagePort p,WebMessage m){
                        try{handle(new JSONObject(m.getData()));}
                        catch(Exception e){buffer=null;note("Could not complete Android action");}
                    }
                });
                w.postWebMessage(new WebMessage("campus-port",new WebMessagePort[]{pair[1]}),Uri.parse(BASE));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onCreateWindow(WebView view,boolean isDialog,boolean isUserGesture,Message resultMsg){
                if(resultMsg==null)return false;
                WebView popup=new WebView(view.getContext());
                final boolean[] handled={false};
                popup.setWebViewClient(new WebViewClient(){
                    private boolean dispatch(Uri target){
                        if(target==null||handled[0])return true;
                        handled[0]=true;
                        String tp=target.getPath();
                        if(home(target)&&tp!=null&&tp.startsWith("/api/export/download/")){
                            downloadWithManager(target,null,null);
                        }else{
                            external(target);
                        }
                        popup.post(()->{try{popup.destroy();}catch(Throwable ignored){}});
                        return true;
                    }
                    public boolean shouldOverrideUrlLoading(WebView pw,WebResourceRequest req){
                        return dispatch(req.getUrl());
                    }
                    public void onPageStarted(WebView pw,String url,android.graphics.Bitmap favicon){
                        if(url!=null&&!"about:blank".equals(url))dispatch(Uri.parse(url));
                    }
                });
                WebView.WebViewTransport transport=(WebView.WebViewTransport)resultMsg.obj;
                transport.setWebView(popup);
                resultMsg.sendToTarget();
                return true;
            }
            public boolean onConsoleMessage(ConsoleMessage msg){
                if(!rendered&&msg.messageLevel()==ConsoleMessage.MessageLevel.ERROR){
                    String text=msg.message();
                    failureCode=(text.contains("SyntaxError")?"JS":text.contains("TypeError")?"TYPE":"START")+"-"+msg.lineNumber();
                    android.util.Log.w("MarkIt",failureCode);
                }
                return true;
            }
            public void onPermissionRequest(PermissionRequest request){
                if(request==null)return;
                runOnUiThread(()->{
                    String[] res=request.getResources();
                    boolean wantsAudio=false;
                    if(res!=null)for(String r:res)if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)){wantsAudio=true;break;}
                    if(!wantsAudio){request.deny();return;}
                    if(checkSelfPermission("android.permission.RECORD_AUDIO")==0){
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    }else{
                        if(pendingWebPermission!=null)try{pendingWebPermission.deny();}catch(Throwable ignored){}
                        pendingWebPermission=request;
                        requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},43);
                    }
                });
            }
            public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                try{startActivityForResult(params.createIntent(),10);}
                catch(Exception e){picker=null;cb.onReceiveValue(null);note("File picker unavailable");}
                return true;
            }
        });
        web.setDownloadListener((url,ua,cd,type,len)->{
            if(url!=null&&(url.startsWith("blob:")||url.startsWith("data:"))){
                note("Saving file...");
                return;
            }
            if(url!=null&&(url.startsWith("https://")||url.startsWith("http://"))){
                downloadWithManager(Uri.parse(url),cd,type);
                return;
            }
            external(Uri.parse(url));
        });
        web.loadUrl(BASE+"/");
        web.postDelayed(()->checkPortal(70),220);
        launch.postDelayed(()->{if(!rendered&&!isDestroyed())launch.failure(failureCode);},15000);
    }
    private void handle(JSONObject j)throws Exception {
        switch(j.getString("type")){
        case "connected": android.util.Log.i("MarkIt","Live status and pricing received");break;
        case "bind":
            final String u=j.optString("userId");
            final String devId=j.optString("deviceId");
            final String bindLogo=j.optString("logo");
            final String bindBase=j.optString("baseUrl");
            alertsExecutor.execute(()->Alerts.bind(getApplicationContext(),u,devId,bindLogo,bindBase));
            if(!u.isEmpty()&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},41);
            break;
        case "alert":
            final String alertTag=j.optString("tag");
            final String alertTitle=j.optString("title");
            final String alertBody=j.optString("body");
            final String alertLogo=j.optString("logo");
            alertsExecutor.execute(()->{
                String alertUser=Alerts.prefs(getApplicationContext()).getString("user","");
                Alerts.show(getApplicationContext(),alertUser,alertTag,alertTitle,alertBody,alertLogo);
            });
            break;
        case "print":
            getSystemService(PrintManager.class).print("MarkIt",web.createPrintDocumentAdapter("MarkIt"),new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            break;
        case "voice":
            Intent speech=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE,j.optString("lang","en-US"));
            try{startActivityForResult(speech,12);}catch(Exception e){voice("");note("Speech recognition unavailable");}
            break;
        case "file":
            buffer=new ByteArrayOutputStream();
            name=j.optString("name","MarkIt").replace('/','_');
            mime=j.optString("mime").split(";")[0];
            break;
        case "part":
            if(buffer!=null){
                buffer.write(Base64.decode(j.getString("data"),Base64.DEFAULT));
                if(buffer.size()>33554432)buffer=null;
            }
            break;
        case "save":
            if(buffer==null){note("Please try one file at a time");return;}
            final byte[] dataBytes=buffer.toByteArray();
            final String fileName=sanitizeSaveName(name);
            final String fileMime=(mime==null||mime.isEmpty())?"application/octet-stream":mime;
            buffer=null;
            persistExportBytes(dataBytes,fileName,fileMime);
            break;
        case "admob_config":
            admobAppId=j.optString("appId");
            admobBannerId=j.optString("bannerUnitId");
            admobAppOpenId=j.optString("appOpenUnitId");
            admobEnabled=j.optBoolean("enabled",true);
            admobBlockAdult=j.optBoolean("blockAdultAds",true);
            android.util.Log.i("MarkIt","AdMob config synced: "+admobAppId);
            try{
                Class<?> c=Class.forName("com.markitcampus.AdMobBridge");
                c.getMethod("configure",Activity.class,String.class,String.class,String.class,boolean.class,boolean.class)
                    .invoke(null,this,admobAppId,admobBannerId,admobAppOpenId,admobEnabled,admobBlockAdult);
            }catch(Throwable ignored){}
            break;
        case "admob_rewarded":
            try{
                Class<?> c=Class.forName("com.markitcampus.AdMobBridge");
                c.getMethod("showRewardedOrAppOpen",Activity.class,org.json.JSONArray.class,boolean.class,WebView.class)
                    .invoke(null,this,j.optJSONArray("unitIds"),j.optBoolean("blockAdultAds",true),web);
            }catch(Throwable t){
                web.evaluateJavascript("window.admobRewardResult?.({\"supported\":false})",null);
            }
            break;
        }
    }
    private String sanitizeSaveName(String raw){
        String clean=(raw==null||raw.trim().isEmpty())?"MarkIt.png":raw.trim().replaceAll("[\\\\/:*?\"<>|]","_");
        return clean.isEmpty()?"MarkIt.png":clean;
    }
    private boolean isImageFile(String fileName,String fileMime){
        String lower=fileName.toLowerCase(Locale.US);
        return fileMime.startsWith("image/")||lower.endsWith(".png")||lower.endsWith(".jpg")||lower.endsWith(".jpeg")||lower.endsWith(".webp");
    }
    private void persistExportBytes(byte[] dataBytes,String rawName,String rawMime){
        final String fileName=sanitizeSaveName(rawName);
        final String lower=fileName.toLowerCase(Locale.US);
        final boolean isImg=isImageFile(fileName,rawMime);
        final boolean isPdf="application/pdf".equalsIgnoreCase(rawMime)||lower.endsWith(".pdf");
        final String fileMime=isImg?(rawMime.startsWith("image/")?rawMime:(lower.endsWith(".jpg")||lower.endsWith(".jpeg")?"image/jpeg":"image/png")):(isPdf?"application/pdf":(rawMime==null||rawMime.isEmpty()?"application/octet-stream":rawMime));
        if(Build.VERSION.SDK_INT>=29){
            new Thread(()->{
                String savedLoc=saveDirectMediaStore(dataBytes,fileName,fileMime,isImg);
                if(savedLoc!=null){
                    final String msg=(isImg?"Saved to Gallery: ":"Saved to Downloads: ")+savedLoc;
                    runOnUiThread(()->note(msg));
                }else{
                    runOnUiThread(()->openCreateDocumentFallback(dataBytes,fileName,fileMime));
                }
            }).start();
            return;
        }
        if(checkSelfPermission("android.permission.WRITE_EXTERNAL_STORAGE")==0){
            new Thread(()->{
                String savedLoc=saveLegacyPublicDir(dataBytes,fileName,fileMime,isImg);
                if(savedLoc!=null){
                    final String msg=(isImg?"Saved to Gallery: ":"Saved to Downloads: ")+savedLoc;
                    runOnUiThread(()->note(msg));
                }else{
                    runOnUiThread(()->openCreateDocumentFallback(dataBytes,fileName,fileMime));
                }
            }).start();
        }else{
            pendingLegacyBytes=dataBytes;
            pendingLegacyName=fileName;
            pendingLegacyMime=fileMime;
            requestPermissions(new String[]{"android.permission.WRITE_EXTERNAL_STORAGE"},42);
        }
    }
    private String saveDirectMediaStore(byte[] bytes,String fileName,String fileMime,boolean isImage){
        if(Build.VERSION.SDK_INT<29)return null;
        ContentResolver cr=getContentResolver();
        long nowSec=System.currentTimeMillis()/1000L;
        // Attempt 1: Pictures/MarkIt for images (shows in Gallery) or Download/MarkIt for docs
        String primaryDir=(isImage?Environment.DIRECTORY_PICTURES:Environment.DIRECTORY_DOWNLOADS)+"/MarkIt";
        Uri primaryCol=isImage?MediaStore.Images.Media.EXTERNAL_CONTENT_URI:MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        if(writeMediaStoreEntry(cr,primaryCol,primaryDir,fileName,fileMime,bytes,nowSec)){
            return primaryDir+"/"+fileName;
        }
        // Attempt 2: Always fallback to Download/MarkIt (universally writable on all OEMs)
        String dlDir=Environment.DIRECTORY_DOWNLOADS+"/MarkIt";
        if(writeMediaStoreEntry(cr,MediaStore.Downloads.EXTERNAL_CONTENT_URI,dlDir,fileName,fileMime,bytes,nowSec)){
            return dlDir+"/"+fileName;
        }
        return null;
    }
    private boolean writeMediaStoreEntry(ContentResolver cr,Uri collection,String relativePath,String fileName,String fileMime,byte[] bytes,long nowSec){
        ContentValues cv=new ContentValues();
        cv.put(MediaStore.MediaColumns.DISPLAY_NAME,fileName);
        cv.put(MediaStore.MediaColumns.MIME_TYPE,fileMime);
        cv.put(MediaStore.MediaColumns.RELATIVE_PATH,relativePath);
        cv.put(MediaStore.MediaColumns.DATE_ADDED,nowSec);
        cv.put(MediaStore.MediaColumns.DATE_MODIFIED,nowSec);
        cv.put(MediaStore.MediaColumns.IS_PENDING,1);
        Uri uri=null;
        try{
            uri=cr.insert(collection,cv);
            if(uri==null)return false;
            try(OutputStream out=cr.openOutputStream(uri)){
                if(out==null)throw new IOException("No output stream");
                out.write(bytes);
                out.flush();
            }
            cv.clear();
            cv.put(MediaStore.MediaColumns.IS_PENDING,0);
            cr.update(uri,cv,null,null);
            try{
                File target=new File(Environment.getExternalStorageDirectory(),relativePath+"/"+fileName);
                MediaScannerConnection.scanFile(this,new String[]{target.getAbsolutePath()},new String[]{fileMime},null);
            }catch(Throwable ignored){}
            return true;
        }catch(Exception e){
            if(uri!=null)try{cr.delete(uri,null,null);}catch(Throwable ignored){}
            return false;
        }
    }
    private String saveLegacyPublicDir(byte[] bytes,String fileName,String fileMime,boolean isImage){
        try{
            File baseDir=Environment.getExternalStoragePublicDirectory(isImage?Environment.DIRECTORY_PICTURES:Environment.DIRECTORY_DOWNLOADS);
            File dir=new File(baseDir,"MarkIt");
            if(!dir.exists()&&!dir.mkdirs())return null;
            File outFile=new File(dir,fileName);
            try(FileOutputStream fos=new FileOutputStream(outFile)){
                fos.write(bytes);
                fos.flush();
            }
            MediaScannerConnection.scanFile(this,new String[]{outFile.getAbsolutePath()},new String[]{fileMime},null);
            return (isImage?"Pictures":"Download")+"/MarkIt/"+fileName;
        }catch(Exception e){
            return null;
        }
    }
    private void downloadWithManager(Uri uri,String contentDisposition,String mimeType){
        try{
            String guessed=URLUtil.guessFileName(uri.toString(),contentDisposition,mimeType);
            String fName=sanitizeSaveName(guessed);
            DownloadManager.Request req=new DownloadManager.Request(uri);
            if(mimeType!=null&&!mimeType.isEmpty())req.setMimeType(mimeType);
            req.setTitle(fName);
            req.setDescription("Downloading from MarkIt...");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            String cookies=CookieManager.getInstance().getCookie(uri.toString());
            if(cookies!=null)req.addRequestHeader("Cookie",cookies);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,fName);
            DownloadManager dm=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);
            if(dm!=null){
                dm.enqueue(req);
                note("Downloading to Downloads: "+fName);
                return;
            }
        }catch(Exception ignored){}
        external(uri);
    }
    private void openAppNotificationSettings(){
        try{
            startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));
        }catch(Exception e){
            try{
                startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));
            }catch(Exception ignored){}
        }
    }
    public void onRequestPermissionsResult(int code,String[] perms,int[] grants){
        super.onRequestPermissionsResult(code,perms,grants);
        if(code==41){
            boolean granted=grants.length>0&&grants[0]==0;
            if(granted){
                Alerts.ensureChannel(getApplicationContext());
                if(!Alerts.prefs(this).getString("user","").isEmpty()){
                    new Thread(()->Alerts.fetchAndShow(getApplicationContext())).start();
                }
            }
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('markit-android-notif-perm',{detail:{granted:"+granted+"}}))",null);
        }else if(code==42&&pendingLegacyBytes!=null){
            final byte[] bytes=pendingLegacyBytes;
            final String fName=pendingLegacyName;
            final String fMime=pendingLegacyMime;
            pendingLegacyBytes=null;
            pendingLegacyName=null;
            pendingLegacyMime=null;
            if(grants.length>0&&grants[0]==0){
                final boolean isImg=isImageFile(fName,fMime);
                new Thread(()->{
                    String loc=saveLegacyPublicDir(bytes,fName,fMime,isImg);
                    if(loc!=null)runOnUiThread(()->note("Saved: "+loc));
                    else runOnUiThread(()->openCreateDocumentFallback(bytes,fName,fMime));
                }).start();
            }else{
                openCreateDocumentFallback(bytes,fName,fMime);
            }
        }else if(code==43&&pendingWebPermission!=null){
            PermissionRequest req=pendingWebPermission;
            pendingWebPermission=null;
            if(grants.length>0&&grants[0]==0){
                try{req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});}catch(Throwable ignored){}
            }else{
                try{req.deny();}catch(Throwable ignored){}
            }
        }
    }
    private void openCreateDocumentFallback(byte[] bytes,String fileName,String fileMime){
        export=bytes;
        try{
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(fileMime).putExtra(Intent.EXTRA_TITLE,fileName),11);
        }catch(Exception e){
            export=null;
            note("File picker unavailable");
        }
    }
    private void voice(String text){web.evaluateJavascript("window.voiceResult?.("+JSONObject.quote(text)+")",null);}
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==10&&picker!=null){
            Uri[] files=WebChromeClient.FileChooserParams.parseResult(result,data);
            if(files!=null)for(Uri f:files)if(!"content".equals(f.getScheme())){files=null;break;}
            picker.onReceiveValue(files);picker=null;
        }else if(code==11){
            byte[] bytes=export;export=null;
            if(result==RESULT_OK&&data!=null&&bytes!=null){
                Uri target=data.getData();
                new Thread(()->{
                    try(OutputStream out=getContentResolver().openOutputStream(target)){out.write(bytes);}
                    catch(Exception e){runOnUiThread(()->note("File could not be saved"));return;}
                    runOnUiThread(()->note("File saved"));
                }).start();
            }
        }else if(code==12){
            ArrayList<String> words=data==null?null:data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            voice(words==null||words.isEmpty()?"":words.get(0));
        }
    }
    public void onBackPressed(){
        web.evaluateJavascript("(function(){var open=!!document.getElementById('markit-demo-ad-overlay');window.dispatchEvent(new CustomEvent('markit-android-back'));return open?'closed':'none'})()",val->{
            if("\"closed\"".equals(val))return;
            if(web.canGoBack())web.goBack();
            else moveTaskToBack(true);
        });
    }
    protected void onDestroy(){alertsExecutor.shutdownNow();if(channel!=null)channel.close();web.destroy();super.onDestroy();}
}
