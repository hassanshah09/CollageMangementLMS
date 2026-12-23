package com.markitcampus;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Shader;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Base64;
import java.net.*;
import java.io.*;
import java.util.*;
import org.json.*;

public class Alerts extends JobService {
    static final String BASE="https://collagemangementlms.65912.workers.dev";
    static final String CHANNEL_ID="school_alerts_v3";
    static final long[] LONG_VIBRATION=new long[]{0, 600, 200, 600, 200, 800, 200, 600};
    private static String cachedLogoUrl="";
    private static Bitmap cachedLogoBmp=null;

    static SharedPreferences prefs(Context c){return c.getSharedPreferences("alerts",0);}

    static String resolvedBase(Context c){
        String saved=prefs(c).getString("base","");
        if(saved!=null&&(saved.startsWith("https://")||saved.startsWith("http://")))return saved.replaceAll("/+$","");
        return BASE;
    }

    static boolean isDefaultLogoUrl(String raw){
        if(raw==null)return true;
        String clean=raw.trim();
        if(clean.isEmpty())return true;
        if("/assets/markit-logo.jpg".equals(clean)||clean.endsWith("/assets/markit-logo.jpg"))return true;
        if(clean.startsWith("data:image/svg"))return true;
        return false;
    }

    static void ensureChannel(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm==null)return;
        if(nm.getNotificationChannel(CHANNEL_ID)!=null)return;
        NotificationChannel ch=new NotificationChannel(CHANNEL_ID,"MarkIt School Alerts",NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Class reminders, exam duties, attendance alerts, and principal notices");
        ch.enableVibration(true);
        ch.setVibrationPattern(LONG_VIBRATION);
        ch.enableLights(true);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        AudioAttributes attrs=new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),attrs);
        nm.createNotificationChannel(ch);
    }

    static void triggerStrongVibration(Context c){
        try{
            Vibrator v;
            if(Build.VERSION.SDK_INT>=31){
                VibratorManager vm=(VibratorManager)c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                v=vm!=null?vm.getDefaultVibrator():null;
            }else{
                v=(Vibrator)c.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if(v==null||!v.hasVibrator())return;
            v.vibrate(VibrationEffect.createWaveform(LONG_VIBRATION,-1));
        }catch(Exception ignored){}
    }

    private static Bitmap toCircularBadge(Bitmap src){
        if(src==null)return null;
        int size=192;
        int w=src.getWidth(),h=src.getHeight();
        if(w<=0||h<=0)return src;
        Bitmap out=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(out);
        Paint bg=new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setColor(0xFFFFFFFF);
        canvas.drawCircle(size/2f,size/2f,size/2f,bg);
        float scale=Math.min((float)(size-16)/w,(float)(size-16)/h);
        int dw=Math.max(1,Math.round(w*scale));
        int dh=Math.max(1,Math.round(h*scale));
        Bitmap scaled=Bitmap.createScaledBitmap(src,dw,dh,true);
        Bitmap padded=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        Canvas pc=new Canvas(padded);
        pc.drawColor(0xFFFFFFFF);
        pc.drawBitmap(scaled,(size-dw)/2f,(size-dh)/2f,null);
        Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(padded,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP));
        canvas.drawCircle(size/2f,size/2f,size/2f,p);
        return out;
    }

    static Bitmap getDefaultLogoBitmap(Context c){
        try{
            android.graphics.drawable.Drawable appIcon=c.getApplicationInfo().loadIcon(c.getPackageManager());
            if(appIcon!=null){
                int size=192;
                Bitmap out=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
                Canvas canvas=new Canvas(out);
                appIcon.setBounds(0,0,size,size);
                appIcon.draw(canvas);
                return out;
            }
        }catch(Throwable ignored){}
        Bitmap raw=BitmapFactory.decodeResource(c.getResources(),R.drawable.markit_logo);
        return toCircularBadge(raw);
    }

    static Bitmap loadSchoolLogoBitmap(Context c,String logoInput){
        Bitmap fallback=getDefaultLogoBitmap(c);
        String explicit=logoInput!=null?logoInput.trim():"";
        if(isDefaultLogoUrl(explicit)){
            explicit=prefs(c).getString("logo","");
        }
        if(isDefaultLogoUrl(explicit)){
            return fallback;
        }
        String raw=explicit.trim();
        String base=resolvedBase(c);
        String resolved=raw.startsWith("data:image/")||raw.startsWith("https://")||raw.startsWith("http://")
            ?raw
            :base+(raw.startsWith("/")?"":"/")+raw;
        synchronized(Alerts.class){
            if(resolved.equals(cachedLogoUrl)&&cachedLogoBmp!=null&&!cachedLogoBmp.isRecycled())return cachedLogoBmp;
        }
        try{
            Bitmap bmp=null;
            if(resolved.startsWith("data:image/")){
                int comma=resolved.indexOf(',');
                if(comma>0){
                    byte[] bytes=Base64.decode(resolved.substring(comma+1),Base64.DEFAULT);
                    bmp=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
                }
            }else if(resolved.startsWith("https://")||resolved.startsWith("http://")){
                String targetUrl=resolved;
                for(int hop=0;hop<4;hop++){
                    HttpURLConnection conn=null;
                    try{
                        conn=(HttpURLConnection)new URL(targetUrl).openConnection();
                        conn.setInstanceFollowRedirects(true);
                        conn.setRequestProperty("Accept","image/*,*/*;q=0.8");
                        conn.setConnectTimeout(6000);conn.setReadTimeout(8000);
                        int code=conn.getResponseCode();
                        if(code>=300&&code<400){
                            String loc=conn.getHeaderField("Location");
                            if(loc==null||loc.isEmpty())break;
                            if(loc.startsWith("/"))targetUrl=base+loc;
                            else if(loc.startsWith("https://")||loc.startsWith("http://"))targetUrl=loc;
                            else break;
                            continue;
                        }
                        if(code==200){
                            if(isDefaultLogoUrl(targetUrl))break;
                            ByteArrayOutputStream out=new ByteArrayOutputStream();
                            byte[] buf=new byte[8192];int n;
                            try(InputStream in=conn.getInputStream()){
                                while((n=in.read(buf))!=-1){
                                    out.write(buf,0,n);
                                    if(out.size()>2*1024*1024)break;
                                }
                            }
                            byte[] bytes=out.toByteArray();
                            bmp=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
                        }
                        break;
                    }finally{if(conn!=null)conn.disconnect();}
                }
            }
            if(bmp!=null){
                Bitmap badge=toCircularBadge(bmp);
                if(badge!=null){
                    synchronized(Alerts.class){cachedLogoUrl=resolved;cachedLogoBmp=badge;}
                    return badge;
                }
            }
        }catch(Exception ignored){}
        return fallback;
    }

    static synchronized void bind(Context c,String user,String device){
        bind(c,user,device,"","");
    }

    static synchronized void bind(Context c,String user,String device,String logo,String base){
        SharedPreferences p=prefs(c);
        ensureChannel(c);
        String cleanUser=user==null?"":user.trim();
        String cleanDev=device==null?"":device.trim();
        String cleanBase=base==null?"":base.trim().replaceAll("/+$","");
        String prevLogo=p.getString("logo","");
        boolean hasLogoArg=logo!=null;
        String cleanLogo=logo==null?"":logo.trim();
        boolean sameUser=cleanUser.equals(p.getString("user","")) && cleanDev.equals(p.getString("device",""));
        SharedPreferences.Editor ed;
        if(!sameUser){
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            if(nm!=null)nm.cancelAll();
            ed=p.edit().clear().putString("user",cleanUser).putString("device",cleanDev);
            synchronized(Alerts.class){cachedLogoUrl="";cachedLogoBmp=null;}
        }else{
            ed=p.edit();
        }
        if(cleanBase.startsWith("https://")||cleanBase.startsWith("http://")){
            ed.putString("base",cleanBase);
        }
        if(hasLogoArg){
            if(isDefaultLogoUrl(cleanLogo)){
                ed.remove("logo");
                synchronized(Alerts.class){cachedLogoUrl="";cachedLogoBmp=null;}
            }else{
                ed.putString("logo",cleanLogo);
                if(!cleanLogo.equals(prevLogo)){
                    synchronized(Alerts.class){cachedLogoUrl="";cachedLogoBmp=null;}
                }
            }
        }
        ed.apply();
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(js==null)return;
        if(cleanUser.isEmpty()){
            js.cancel(22);
            js.cancel(23);
        }else{
            if(!isDefaultLogoUrl(p.getString("logo",""))){
                final String warmLogo=p.getString("logo","");
                new Thread(()->loadSchoolLogoBitmap(c,warmLogo)).start();
            }
            if(js.getPendingJob(22)==null) js.schedule(new JobInfo.Builder(22,new ComponentName(c,Alerts.class))
                .setPeriodic(900000).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
            scheduleQuickFollowUp(js,c);
            new Thread(()->fetchAndShow(c)).start();
        }
    }

    static void scheduleQuickFollowUp(JobScheduler js,Context c){
        if(js==null)return;
        js.schedule(new JobInfo.Builder(23,new ComponentName(c,Alerts.class))
            .setMinimumLatency(60000).setOverrideDeadline(120000).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
    }

    static synchronized void show(Context c,String user,String tag,String title,String message){
        show(c,user,tag,title,message,"");
    }

    static synchronized void show(Context c,String user,String tag,String title,String message,String logoUrl){
        SharedPreferences p=prefs(c);
        if(user==null||user.isEmpty()||!user.equalsIgnoreCase(p.getString("user","")))return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm==null||!nm.areNotificationsEnabled())return;
        ensureChannel(c);
        if(tag==null||tag.isEmpty())tag=title+message;
        Set<String> seen=new HashSet<>(p.getStringSet("seen",Collections.emptySet()));
        if(seen.contains(tag))return;
        if(seen.size()>=1000)seen.remove(seen.iterator().next());
        PendingIntent open=PendingIntent.getActivity(c,0,
            new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE);
        Bitmap largeIcon=loadSchoolLogoBitmap(c,logoUrl);
        Notification.Builder nb=new Notification.Builder(c,CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notif_markit)
            .setColor(0xFF0A2463)
            .setLargeIcon(largeIcon)
            .setContentIntent(open)
            .setAutoCancel(true)
            .setContentTitle(title)
            .setContentText(message)
            .setCategory(Notification.CATEGORY_EVENT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setStyle(new Notification.BigTextStyle().bigText(message));
        nm.notify(tag,1,nb.build());
        triggerStrongVibration(c);
        seen.add(tag);
        p.edit().putStringSet("seen",seen).apply();
    }

    static void fetchAndShow(Context c){
        SharedPreferences p=prefs(c);
        String u=p.getString("user","");
        String d=p.getString("device","");
        if(u.isEmpty()||d.isEmpty())return;
        HttpURLConnection conn=null;
        try {
            URL url=new URL(resolvedBase(c)+"/api/device/notifications?deviceId="+Uri.encode(d)+"&userId="+Uri.encode(u));
            conn=(HttpURLConnection)url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);conn.setReadTimeout(20000);
            try(BufferedReader r=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
                StringBuilder data=new StringBuilder();
                for(String line;(line=r.readLine())!=null;)data.append(line);
                JSONObject obj=new JSONObject(data.toString());
                boolean hasCustom=obj.optBoolean("hasCustomLogo",false);
                String serverLogo=obj.optString("schoolLogoUrl","");
                if(!hasCustom||isDefaultLogoUrl(serverLogo)){
                    if(p.contains("logo"))p.edit().remove("logo").apply();
                    synchronized(Alerts.class){cachedLogoUrl="";cachedLogoBmp=null;}
                    serverLogo="";
                }else if(!serverLogo.equals(p.getString("logo",""))){
                    p.edit().putString("logo",serverLogo).apply();
                    synchronized(Alerts.class){cachedLogoUrl="";cachedLogoBmp=null;}
                }
                JSONArray list=obj.optJSONArray("notifications");
                if(obj.optBoolean("authorized")&&list!=null)for(int i=0;i<list.length()&&!Thread.interrupted();i++){
                    JSONObject n=list.getJSONObject(i);
                    if(!n.optBoolean("read")&&n.has("id"))
                        show(c,u,"markit-"+u+"-"+n.getString("id"),n.optString("title","MarkIt"),n.optString("message"),serverLogo);
                }
            }
        }catch(Exception ignored){}finally{
            if(conn!=null)conn.disconnect();
        }
    }

    volatile Thread thread;
    public boolean onStartJob(JobParameters job){
        thread=new Thread(()->{
            try {
                fetchAndShow(this);
                if(job.getJobId()==23 && !prefs(this).getString("user","").isEmpty()){
                    scheduleQuickFollowUp(getSystemService(JobScheduler.class),this);
                }
            } finally { if(thread==Thread.currentThread())jobFinished(job,false); }
        });
        thread.start();
        return true;
    }
    public boolean onStopJob(JobParameters job){Thread t=thread;thread=null;if(t!=null)t.interrupt();return false;}
}
