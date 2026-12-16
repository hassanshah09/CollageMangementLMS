package com.markit.campus;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import java.net.*;
import java.io.*;
import java.util.*;
import org.json.*;

public class Alerts extends JobService {
    static final String BASE="https://collagemangementlms.65912.workers.dev";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("alerts",0);}
    static synchronized void bind(Context c,String user,String device){
        SharedPreferences p=prefs(c);
        if(!user.equals(p.getString("user","")) || !device.equals(p.getString("device",""))){
            c.getSystemService(NotificationManager.class).cancelAll();
            p.edit().clear().putString("user",user).putString("device",device).apply();
        }
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(user.isEmpty()) js.cancel(22);
        else if(js.getPendingJob(22)==null) js.schedule(new JobInfo.Builder(22,new ComponentName(c,Alerts.class))
            .setPeriodic(900000).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
    }
    static synchronized void show(Context c,String user,String tag,String title,String message){
        SharedPreferences p=prefs(c);
        if(user.isEmpty()||!user.equals(p.getString("user","")))return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(!nm.areNotificationsEnabled())return;
        if(tag.isEmpty())tag=title+message;
        Set<String> seen=new HashSet<>(p.getStringSet("seen",Collections.emptySet()));
        if(seen.contains(tag))return;
        if(seen.size()>=1000)seen.remove(seen.iterator().next());
        nm.createNotificationChannel(new NotificationChannel("school","School alerts",NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        nm.notify(tag,1,new Notification.Builder(c,"school").setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentIntent(open).setAutoCancel(true).setContentTitle(title).setContentText(message)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setStyle(new Notification.BigTextStyle().bigText(message)).build());
        seen.add(tag);
        p.edit().putStringSet("seen",seen).apply();
    }
    volatile Thread thread;
    public boolean onStartJob(JobParameters job){
        thread=new Thread(()->{
            String u=prefs(this).getString("user","");
            String d=prefs(this).getString("device","");
            HttpURLConnection conn=null;
            try {
                URL url=new URL(BASE+"/api/device/notifications?deviceId="+Uri.encode(d)+"&userId="+Uri.encode(u));
                conn=(HttpURLConnection)url.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(20000);conn.setReadTimeout(30000);
                try(BufferedReader r=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
                    StringBuilder data=new StringBuilder();
                    for(String line;(line=r.readLine())!=null;)data.append(line);
                    JSONObject obj=new JSONObject(data.toString());
                    JSONArray list=obj.optJSONArray("notifications");
                    if(obj.optBoolean("authorized")&&list!=null)for(int i=0;i<list.length()&&!Thread.interrupted();i++){
                        JSONObject n=list.getJSONObject(i);
                        if(!n.optBoolean("read")&&n.has("id"))show(this,u,"markit-"+u+"-"+n.getString("id"),n.optString("title","MarkIt"),n.optString("message"));
                    }
                }
            }catch(Exception ignored){}finally{
                if(conn!=null)conn.disconnect();
                if(thread==Thread.currentThread())jobFinished(job,false);
            }
        });thread.start();return true;
    }
    public boolean onStopJob(JobParameters job){Thread t=thread;thread=null;if(t!=null)t.interrupt();return false;}
}
