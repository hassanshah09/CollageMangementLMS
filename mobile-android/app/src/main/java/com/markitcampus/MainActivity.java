package com.markitcampus;

import android.app.*;
import android.os.*;
import android.net.Uri;
import android.content.*;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import android.print.*;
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
    private ValueCallback<Uri[]> picker;
    private ByteArrayOutputStream buffer;
    private String name,mime;
    private byte[] export;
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
                if(Arrays.asList("/","/login","/demo","/subscribe").contains(uri.getPath()))return false;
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
                        external(target);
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
                note("Preparing download...");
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
            String u=j.optString("userId");
            Alerts.bind(this,u,j.optString("deviceId"),j.optString("logo"),j.optString("baseUrl"));
            if(!u.isEmpty()&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},41);
            break;
        case "alert":
            final String alertUser=Alerts.prefs(this).getString("user","");
            final String alertTag=j.optString("tag");
            final String alertTitle=j.optString("title");
            final String alertBody=j.optString("body");
            final String alertLogo=j.optString("logo");
            new Thread(()->Alerts.show(getApplicationContext(),alertUser,alertTag,alertTitle,alertBody,alertLogo)).start();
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
            if(buffer==null||export!=null){note("Please try one file at a time");return;}
            final byte[] dataBytes=buffer.toByteArray();
            final String fileName=(name==null||name.isEmpty())?"MarkIt":name;
            final String fileMime=(mime==null||mime.isEmpty())?"application/octet-stream":mime;
            buffer=null;
            final boolean isImg=fileMime.startsWith("image/")||fileName.toLowerCase(Locale.US).endsWith(".png")||fileName.toLowerCase(Locale.US).endsWith(".jpg")||fileName.toLowerCase(Locale.US).endsWith(".jpeg");
            final boolean isPdf="application/pdf".equalsIgnoreCase(fileMime)||fileName.toLowerCase(Locale.US).endsWith(".pdf");
            if(Build.VERSION.SDK_INT>=29&&(isImg||isPdf)){
                new Thread(()->{
                    boolean saved=saveDirectMediaStore(dataBytes,fileName,isImg?(fileMime.startsWith("image/")?fileMime:"image/png"):"application/pdf",isImg);
                    if(saved){
                        runOnUiThread(()->note(isImg?"Saved to Gallery (Pictures/MarkIt)":"PDF saved to Downloads (Download/MarkIt)"));
                    }else{
                        runOnUiThread(()->openCreateDocumentFallback(dataBytes,fileName,fileMime));
                    }
                }).start();
            }else{
                openCreateDocumentFallback(dataBytes,fileName,fileMime);
            }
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
    private boolean saveDirectMediaStore(byte[] bytes,String fileName,String fileMime,boolean isImage){
        if(Build.VERSION.SDK_INT<29)return false;
        ContentResolver cr=getContentResolver();
        ContentValues cv=new ContentValues();
        cv.put(MediaStore.MediaColumns.DISPLAY_NAME,fileName);
        cv.put(MediaStore.MediaColumns.MIME_TYPE,fileMime);
        cv.put(MediaStore.MediaColumns.RELATIVE_PATH,(isImage?Environment.DIRECTORY_PICTURES:Environment.DIRECTORY_DOWNLOADS)+"/MarkIt");
        cv.put(MediaStore.MediaColumns.IS_PENDING,1);
        Uri collection=isImage?MediaStore.Images.Media.EXTERNAL_CONTENT_URI:MediaStore.Downloads.EXTERNAL_CONTENT_URI;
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
            return true;
        }catch(Exception e){
            if(uri!=null)try{cr.delete(uri,null,null);}catch(Throwable ignored){}
            return false;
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
    protected void onDestroy(){if(channel!=null)channel.close();web.destroy();super.onDestroy();}
}
