package com.markit.campus;

import android.app.*;
import android.os.*;
import android.net.Uri;
import android.content.*;
import android.webkit.*;
import android.view.*;
import android.widget.*;
import android.print.*;
import android.speech.RecognizerIntent;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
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
    private void note(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    private boolean home(Uri uri){return "https".equals(uri.getScheme()) && BASE.equals("https://"+uri.getAuthority());}
    private void external(Uri uri){
        if(Arrays.asList("https","mailto","tel","whatsapp").contains(uri.getScheme()))
            try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
            catch(ActivityNotFoundException e){note("No app available to open link");}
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
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if(Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(!home(uri))return null;
                String path=uri.getPath();
                if(path==null||path.isEmpty())path="/";
                if(path.startsWith("/api/")||path.equals("/ws"))return null;
                String file=req.isForMainFrame()?"index.html":path.substring(1);
                if(file.contains(".."))return null;
                String ext=file.substring(file.lastIndexOf('.')+1);
                String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                if(ext.equals("js"))type="application/javascript";
                if(ext.equals("css"))type="text/css";
                if(ext.equals("html"))type="text/html";
                if(ext.equals("svg"))type="image/svg+xml";
                try{
                    String encoding=type!=null&&type.startsWith("image/")?null:"UTF-8";
                    return new WebResourceResponse(type,encoding,200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),getAssets().open(file));
                }
                catch(IOException e){return null;}
            }
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
                Uri uri=r.getUrl();
                if(!r.isForMainFrame())return false;
                if(home(uri)&&Arrays.asList("/","/login","/demo","/subscribe").contains(uri.getPath()))return false;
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
                    .setMessage("Restart the portal or open School Markaz in your browser.")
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
        web.setDownloadListener((url,ua,cd,type,len)->external(Uri.parse(url)));
        web.loadUrl(BASE+"/");
        web.postDelayed(()->checkPortal(70),220);
        launch.postDelayed(()->{if(!rendered&&!isDestroyed())launch.failure(failureCode);},15000);
    }
    private void handle(JSONObject j)throws Exception {
        switch(j.getString("type")){
        case "connected": android.util.Log.i("MarkIt","Live status and pricing received");break;
        case "bind":
            String u=j.optString("userId");
            Alerts.bind(this,u,j.optString("deviceId"));
            if(!u.isEmpty()&&Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},41);
            break;
        case "alert":
            Alerts.show(this,Alerts.prefs(this).getString("user",""),j.optString("tag"),j.optString("title"),j.optString("body"));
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
            export=buffer.toByteArray();buffer=null;
            try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name),11);}
            catch(Exception e){export=null;note("File picker unavailable");}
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
    public void onBackPressed(){if(web.canGoBack())web.goBack();else moveTaskToBack(true);}
    protected void onDestroy(){if(channel!=null)channel.close();web.destroy();super.onDestroy();}
}


