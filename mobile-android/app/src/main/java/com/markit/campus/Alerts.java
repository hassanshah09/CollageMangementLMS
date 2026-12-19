package com.markit.campus;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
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
        if(saved!=null&&saved.startsWith("https://"))return saved.replaceAll("/+$","");
        return BASE;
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

    static Bitmap loadSchoolLogoBitmap(Context c,String logoInput){
        Bitmap fallback=BitmapFactory.decodeResource(c.getResources(),R.mipmap.markit);
        String raw=logoInput!=null&&!logoInput.trim().isEmpty()?logoInput.trim():prefs(c).getString("logo","");
        if(raw==null||raw.isEmpty()||"/assets/markit-logo.jpg".equals(raw))return fallback;
        String base=resolvedBase(c);
        String resolved=raw.startsWith("data:image/")||raw.startsWith("https://")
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
            }else if(resolved.startsWith("https://")){
                HttpURLConnection conn=null;
                try{
                    conn=(HttpURLConnection)new URL(resolved).openConnection();
                    conn.setConnectTimeout(5000);conn.setReadTimeout(7000);
                    if(conn.getResponseCode()==200){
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
                }finally{if(conn!=null)conn.disconnect();}
            }
            if(bmp!=null){
                int maxDim=256;
                if(bmp.getWidth()>maxDim||bmp.getHeight()>maxDim){
                    float scale=Math.min((float)maxDim/bmp.getWidth(),(float)maxDim/bmp.getHeight());
                    bmp=Bitmap.createScaledBitmap(bmp,Math.max(1,Math.round(bmp.getWidth()*scale)),Math.max(1,Math.round(bmp.getHeight()*scale)),true);
                }
                synchronized(Alerts.class){cachedLogoUrl=resolved;cachedLogoBmp=bmp;}
                return bmp;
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
        if(!cleanUser.equals(p.getString("user","")) || !cleanDev.equals(p.getString("device",""))){
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            if(nm!=null)nm.cancelAll();
            SharedPreferences.Editor ed=p.edit().clear().putString("user",cleanUser).putString("device",cleanDev);
            if(logo!=null&&!logo.trim().isEmpty())ed.putString("logo",logo.trim());
            if(base!=null&&base.trim().startsWith("https://"))ed.putString("base",base.trim());
            ed.apply();
        }else{
            SharedPreferences.Editor ed=p.edit();
            if(logo!=null&&!logo.trim().isEmpty())ed.putString("logo",logo.trim());
            if(base!=null&&base.trim().startsWith("https://"))ed.putString("base",base.trim());
            ed.apply();
        }
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(js==null)return;
        if(cleanUser.isEmpty()){
            js.cancel(22);
            js.cancel(23);
        }else{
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
            .setSmallIcon(R.mipmap.markit)
            .setLargeIcon(largeIcon)
            .setContentIntent(open)
            .setAutoCancel(true)
            .setContentTitle(title)
            .setContentText(message)
            .setCategory(Notification.CATEGORY_ALARM)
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
                String serverLogo=obj.optString("schoolLogoUrl","");
                if(!serverLogo.isEmpty()&&!serverLogo.equals(p.getString("logo",""))){
                    p.edit().putString("logo",serverLogo).apply();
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
