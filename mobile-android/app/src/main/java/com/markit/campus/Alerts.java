package com.markit.campus;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import java.net.*;
import java.io.*;
import java.util.*;
import org.json.*;

public class Alerts extends JobService {
    static final String BASE="https://collagemangementlms.65912.workers.dev";
    static final String CHANNEL_ID="school_alerts_v2";
    static final long[] LONG_VIBRATION=new long[]{0, 600, 200, 600, 200, 800, 200, 600};

    static SharedPreferences prefs(Context c){return c.getSharedPreferences("alerts",0);}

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

    static synchronized void bind(Context c,String user,String device){
        SharedPreferences p=prefs(c);
        ensureChannel(c);
        if(!user.equals(p.getString("user","")) || !device.equals(p.getString("device",""))){
            NotificationManager nm=c.getSystemService(NotificationManager.class);
            if(nm!=null)nm.cancelAll();
            p.edit().clear().putString("user",user).putString("device",device).apply();
        }
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(js==null)return;
        if(user.isEmpty()) js.cancel(22);
        else {
            if(js.getPendingJob(22)==null) js.schedule(new JobInfo.Builder(22,new ComponentName(c,Alerts.class))
                .setPeriodic(900000).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
            // Immediately check for unread notifications upon login/bind instead of waiting 15 min
            new Thread(()->fetchAndShow(c)).start();
        }
    }

    static synchronized void show(Context c,String user,String tag,String title,String message){
        SharedPreferences p=prefs(c);
        if(user.isEmpty()||!user.equals(p.getString("user","")))return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm==null||!nm.areNotificationsEnabled())return;
        ensureChannel(c);
        if(tag.isEmpty())tag=title+message;
        Set<String> seen=new HashSet<>(p.getStringSet("seen",Collections.emptySet()));
        if(seen.contains(tag))return;
        if(seen.size()>=1000)seen.remove(seen.iterator().next());
        PendingIntent open=PendingIntent.getActivity(c,0,
            new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb=new Notification.Builder(c,CHANNEL_ID)
            .setSmallIcon(R.mipmap.markit)
            .setLargeIcon(BitmapFactory.decodeResource(c.getResources(),R.mipmap.markit))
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
        String u=prefs(c).getString("user","");
        String d=prefs(c).getString("device","");
        if(u.isEmpty()||d.isEmpty())return;
        HttpURLConnection conn=null;
        try {
            URL url=new URL(BASE+"/api/device/notifications?deviceId="+Uri.encode(d)+"&userId="+Uri.encode(u));
            conn=(HttpURLConnection)url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);conn.setReadTimeout(20000);
            try(BufferedReader r=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
                StringBuilder data=new StringBuilder();
                for(String line;(line=r.readLine())!=null;)data.append(line);
                JSONObject obj=new JSONObject(data.toString());
                JSONArray list=obj.optJSONArray("notifications");
                if(obj.optBoolean("authorized")&&list!=null)for(int i=0;i<list.length()&&!Thread.interrupted();i++){
                    JSONObject n=list.getJSONObject(i);
                    if(!n.optBoolean("read")&&n.has("id"))
                        show(c,u,"markit-"+u+"-"+n.getString("id"),n.optString("title","MarkIt"),n.optString("message"));
                }
            }
        }catch(Exception ignored){}finally{
            if(conn!=null)conn.disconnect();
        }
    }

    volatile Thread thread;
    public boolean onStartJob(JobParameters job){
        thread=new Thread(()->{
            try { fetchAndShow(this); }
            finally { if(thread==Thread.currentThread())jobFinished(job,false); }
        });
        thread.start();
        return true;
    }
    public boolean onStopJob(JobParameters job){Thread t=thread;thread=null;if(t!=null)t.interrupt();return false;}
}
