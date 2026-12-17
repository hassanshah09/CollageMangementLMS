package com.markit.campus;
import android.app.*;
import android.content.*;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.provider.Settings;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import org.json.JSONObject;

public final class AppUpdate extends BroadcastReceiver {
    private static long next;
    private static boolean busy;
    private static HttpURLConnection open(String path) throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(Alerts.BASE+"/downloads/"+path).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(12000); c.setReadTimeout(30000); c.setUseCaches(false);
        c.setRequestProperty("Accept-Encoding","identity");
        if(c.getResponseCode()!=200){c.disconnect();throw new IOException();}
        return c;
    }
    static void check(Activity a){
        if(busy||System.currentTimeMillis()<next)return;
        next=System.currentTimeMillis()+3600000;
        new Thread(()->{
            try{
                HttpURLConnection c=open("version.json");
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                try(InputStream stream=c.getInputStream()){
                    int b;
                    while((b=stream.read())!=-1 && out.size()<16384)out.write(b);
                }finally{c.disconnect();}
                JSONObject m=new JSONObject(out.toString("UTF-8"));
                if(!a.getPackageName().equals(m.getString("applicationId"))||
                    m.getInt("versionCode")<=a.getPackageManager().getPackageInfo(a.getPackageName(),0).versionCode)return;
                String v=m.getString("versionName");
                a.runOnUiThread(()->{
                    if(a.isFinishing()||a.isDestroyed()||!a.hasWindowFocus()) {next=0;return;}
                    new AlertDialog.Builder(a).setTitle("MarkIt "+v+" available")
                        .setMessage("Save your work first. Android will ask you to confirm the update. Your app data stays on this device.")
                        .setNegativeButton("Later",null).setPositiveButton("Update",(d,w)->{
                            if(!a.getPackageManager().canRequestPackageInstalls()){
                                next=0;
                                try{a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+a.getPackageName())));}
                                catch(Exception e){Toast.makeText(a,"Open Android settings to allow app updates.",Toast.LENGTH_LONG).show();}
                                return;
                            }
                            busy=true;
                            Toast.makeText(a,"Downloading MarkIt…",Toast.LENGTH_LONG).show();
                            new Thread(()->install(a,m)).start();
                        }).show();
                });
            }catch(Exception e){a.runOnUiThread(()->next=System.currentTimeMillis()+60000);}
        }).start();
    }
    private static void install(Activity a,JSONObject m){
        PackageInstaller pi=a.getPackageManager().getPackageInstaller();
        int id=-1;
        try{
            long size=m.getLong("sizeBytes");
            if(size<=0||size>64000000)throw new IOException();
            PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(a.getPackageName());
            id=pi.createSession(params);
            try(PackageInstaller.Session s=pi.openSession(id)){
                HttpURLConnection c=open("MarkIt.apk");
                MessageDigest hash=MessageDigest.getInstance("SHA-256");
                long total=0;
                try(InputStream in=c.getInputStream();OutputStream out=s.openWrite("base.apk",0,size)){
                    byte[] buf=new byte[32768]; int n;
                    while((n=in.read(buf))!=-1){
                        total+=n;if(total>size)throw new IOException();
                        hash.update(buf,0,n);out.write(buf,0,n);
                    }
                    s.fsync(out);
                }finally{c.disconnect();}
                StringBuilder hex=new StringBuilder();
                for(byte b:hash.digest())hex.append(String.format("%02x",b&255));
                if(total!=size||!hex.toString().equalsIgnoreCase(m.getString("sha256")))throw new IOException();
                int flags=PendingIntent.FLAG_UPDATE_CURRENT;
                if(android.os.Build.VERSION.SDK_INT>=31)flags|=PendingIntent.FLAG_MUTABLE;
                s.commit(PendingIntent.getBroadcast(a,id,new Intent(a,AppUpdate.class),flags).getIntentSender());
            }
        }catch(Exception e){
            if(id>=0)try{pi.abandonSession(id);}catch(Exception ignored){}
            a.runOnUiThread(()->{busy=false;next=0;Toast.makeText(a,"Could not verify update. Retry later.",Toast.LENGTH_LONG).show();});
        }
    }
    public void onReceive(Context c,Intent result){
        busy=false;
        int state=result.getIntExtra(PackageInstaller.EXTRA_STATUS,-1);
        if(state==PackageInstaller.STATUS_PENDING_USER_ACTION){
            Intent prompt=result.getParcelableExtra(Intent.EXTRA_INTENT);
            if(prompt!=null)try{c.startActivity(prompt.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));return;}catch(Exception ignored){}
        }
        if(state!=PackageInstaller.STATUS_SUCCESS)Toast.makeText(c,"Update not installed. Your current version is still available.",Toast.LENGTH_LONG).show();
    }
}
