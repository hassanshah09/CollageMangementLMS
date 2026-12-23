package com.markitcampus;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.drawable.Icon;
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
    static final String CHANNEL_ID="school_alerts_v4";
    static final long[] LONG_VIBRATION=new long[]{0, 600, 200, 600, 200, 800, 200, 600};
    private static String cachedLogoUrl="";
    private static Bitmap cachedLogoBmp=null;
    private static Bitmap cachedSmallMaskBmp=null;

    private static final class LogoBundle {
        final Bitmap largeIcon;
        final Bitmap smallMask;
        LogoBundle(Bitmap largeIcon,Bitmap smallMask){
            this.largeIcon=largeIcon;
            this.smallMask=smallMask;
        }
    }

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

    private static void clearCustomLogoCache(Context c){
        synchronized(Alerts.class){
            cachedLogoUrl="";
            cachedLogoBmp=null;
            cachedSmallMaskBmp=null;
        }
        try{
            File rawFile=new File(c.getFilesDir(),"school_notif_raw.png");
            if(rawFile.exists())rawFile.delete();
            File sigFile=new File(c.getFilesDir(),"school_notif_sig.txt");
            if(sigFile.exists())sigFile.delete();
        }catch(Exception ignored){}
    }

    private static void saveRawLogoToDisk(Context c,String resolved,Bitmap bmp){
        if(bmp==null||resolved==null||resolved.isEmpty())return;
        try{
            File rawFile=new File(c.getFilesDir(),"school_notif_raw.png");
            try(FileOutputStream fos=new FileOutputStream(rawFile)){
                bmp.compress(Bitmap.CompressFormat.PNG,100,fos);
            }
            File sigFile=new File(c.getFilesDir(),"school_notif_sig.txt");
            try(FileOutputStream fos=new FileOutputStream(sigFile)){
                fos.write(resolved.getBytes("UTF-8"));
            }
        }catch(Exception ignored){}
    }

    private static Bitmap loadRawLogoFromDisk(Context c,String expectedResolved){
        try{
            File sigFile=new File(c.getFilesDir(),"school_notif_sig.txt");
            File rawFile=new File(c.getFilesDir(),"school_notif_raw.png");
            if(!sigFile.exists()||!rawFile.exists())return null;
            byte[] sigBytes=new byte[(int)Math.min(sigFile.length(),524288)];
            try(FileInputStream fis=new FileInputStream(sigFile)){
                int read=fis.read(sigBytes);
                if(read<=0)return null;
                String savedSig=new String(sigBytes,0,read,"UTF-8");
                if(!expectedResolved.equals(savedSig))return null;
            }
            return BitmapFactory.decodeFile(rawFile.getAbsolutePath());
        }catch(Exception ignored){
            return null;
        }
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

    private static Bitmap buildCustomSmallMask(Bitmap src){
        if(src==null)return null;
        try{
            int sampleSize=72;
            Bitmap sample=Bitmap.createScaledBitmap(src,sampleSize,sampleSize,true);
            int[] px=new int[sampleSize*sampleSize];
            sample.getPixels(px,0,sampleSize,0,0,sampleSize,sampleSize);

            int transparentCount=0;
            long borderR=0,borderG=0,borderB=0;
            int borderOpaqueCount=0;
            int borderTotal=0;
            for(int y=0;y<sampleSize;y++){
                for(int x=0;x<sampleSize;x++){
                    int c=px[y*sampleSize+x];
                    int a=Color.alpha(c);
                    if(a<96)transparentCount++;
                    if(x<4||x>=sampleSize-4||y<4||y>=sampleSize-4){
                        borderTotal++;
                        if(a>=96){
                            borderR+=Color.red(c);
                            borderG+=Color.green(c);
                            borderB+=Color.blue(c);
                            borderOpaqueCount++;
                        }
                    }
                }
            }

            boolean hasAlphaBg=transparentCount>(px.length*0.10f);
            int[] outPx=new int[px.length];
            int fgCount=0;

            if(hasAlphaBg){
                for(int i=0;i<px.length;i++){
                    int a=Color.alpha(px[i]);
                    if(a>=80){
                        outPx[i]=Color.argb(a,255,255,255);
                        fgCount++;
                    }else{
                        outPx[i]=0;
                    }
                }
            }else if(borderOpaqueCount>0){
                int bgR=(int)(borderR/borderOpaqueCount);
                int bgG=(int)(borderG/borderOpaqueCount);
                int bgB=(int)(borderB/borderOpaqueCount);
                int bgLum=(bgR*299+bgG*587+bgB*114)/1000;
                int borderMatchCount=0;
                for(int y=0;y<sampleSize;y++){
                    for(int x=0;x<sampleSize;x++){
                        if(x<4||x>=sampleSize-4||y<4||y>=sampleSize-4){
                            int c=px[y*sampleSize+x];
                            int diff=Math.abs(Color.red(c)-bgR)+Math.abs(Color.green(c)-bgG)+Math.abs(Color.blue(c)-bgB);
                            if(diff<85)borderMatchCount++;
                        }
                    }
                }
                boolean uniformBorder=borderTotal>0&&borderMatchCount>(borderTotal*0.45f);
                if(uniformBorder){
                    for(int i=0;i<px.length;i++){
                        int c=px[i];
                        int a=Color.alpha(c);
                        int r=Color.red(c),g=Color.green(c),b=Color.blue(c);
                        int diff=Math.abs(r-bgR)+Math.abs(g-bgG)+Math.abs(b-bgB);
                        int lum=(r*299+g*587+b*114)/1000;
                        if(a>=96&&(diff>=72||Math.abs(lum-bgLum)>=34)){
                            outPx[i]=0xFFFFFFFF;
                            fgCount++;
                        }else{
                            outPx[i]=0;
                        }
                    }
                }
            }

            float fgRatio=(float)fgCount/(float)px.length;
            // Fallback for full-bleed circular/colored crests without a plain outer background:
            // carve a clean crest silhouette using inner contrast inside a circular status-bar frame.
            if(fgRatio<0.06f||fgRatio>0.82f){
                fgCount=0;
                long lumSum=0;
                int innerTotal=0;
                float center=(sampleSize-1)/2f;
                float maxR=sampleSize*0.44f;
                float ringInner=sampleSize*0.39f;
                for(int y=0;y<sampleSize;y++){
                    for(int x=0;x<sampleSize;x++){
                        float dist=(float)Math.hypot(x-center,y-center);
                        if(dist<=ringInner){
                            int c=px[y*sampleSize+x];
                            int lum=(Color.red(c)*299+Color.green(c)*587+Color.blue(c)*114)/1000;
                            lumSum+=lum;
                            innerTotal++;
                        }
                    }
                }
                int meanLum=innerTotal>0?(int)(lumSum/innerTotal):128;
                int lightOnDark=0,darkOnLight=0;
                for(int y=0;y<sampleSize;y++){
                    for(int x=0;x<sampleSize;x++){
                        float dist=(float)Math.hypot(x-center,y-center);
                        if(dist<=ringInner){
                            int c=px[y*sampleSize+x];
                            int lum=(Color.red(c)*299+Color.green(c)*587+Color.blue(c)*114)/1000;
                            if(lum>=meanLum+18)lightOnDark++;
                            else if(lum<=meanLum-18)darkOnLight++;
                        }
                    }
                }
                boolean pickLight=lightOnDark>=darkOnLight;
                for(int y=0;y<sampleSize;y++){
                    for(int x=0;x<sampleSize;x++){
                        int idx=y*sampleSize+x;
                        float dist=(float)Math.hypot(x-center,y-center);
                        if(dist>maxR){
                            outPx[idx]=0;
                        }else if(dist>=ringInner){
                            outPx[idx]=0xFFFFFFFF;
                            fgCount++;
                        }else{
                            int c=px[idx];
                            int lum=(Color.red(c)*299+Color.green(c)*587+Color.blue(c)*114)/1000;
                            boolean on=pickLight?(lum>=meanLum+12):(lum<=meanLum-12);
                            if(on){
                                outPx[idx]=0xFFFFFFFF;
                                fgCount++;
                            }else{
                                outPx[idx]=0;
                            }
                        }
                    }
                }
            }

            if(fgCount==0)return null;
            Bitmap rawMask=Bitmap.createBitmap(sampleSize,sampleSize,Bitmap.Config.ARGB_8888);
            rawMask.setPixels(outPx,0,sampleSize,0,0,sampleSize,sampleSize);
            int outSize=96;
            Bitmap padded=Bitmap.createBitmap(outSize,outSize,Bitmap.Config.ARGB_8888);
            Canvas canvas=new Canvas(padded);
            Bitmap scaled=Bitmap.createScaledBitmap(rawMask,outSize-12,outSize-12,true);
            canvas.drawBitmap(scaled,6,6,null);
            return padded;
        }catch(Throwable ignored){
            return null;
        }
    }

    static Bitmap getDefaultLogoBitmap(Context c){
        try{
            Bitmap raw=BitmapFactory.decodeResource(c.getResources(),R.drawable.markit_logo);
            if(raw!=null)return toCircularBadge(raw);
        }catch(Throwable ignored){}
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
        return null;
    }

    static LogoBundle loadSchoolLogoBundle(Context c,String logoInput){
        Bitmap fallback=getDefaultLogoBitmap(c);
        String explicit=logoInput!=null?logoInput.trim():"";
        if(isDefaultLogoUrl(explicit)){
            explicit=prefs(c).getString("logo","");
        }
        if(isDefaultLogoUrl(explicit)){
            return new LogoBundle(fallback,null);
        }
        String raw=explicit.trim();
        String base=resolvedBase(c);
        String resolved=raw.startsWith("data:image/")||raw.startsWith("https://")||raw.startsWith("http://")
            ?raw
            :base+(raw.startsWith("/")?"":"/")+raw;
        synchronized(Alerts.class){
            if(resolved.equals(cachedLogoUrl)&&cachedLogoBmp!=null&&!cachedLogoBmp.isRecycled()){
                Bitmap sm=(cachedSmallMaskBmp!=null&&!cachedSmallMaskBmp.isRecycled())?cachedSmallMaskBmp:null;
                return new LogoBundle(cachedLogoBmp,sm);
            }
        }
        Bitmap bmp=null;
        try{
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
        }catch(Exception ignored){}
        if(bmp==null){
            bmp=loadRawLogoFromDisk(c,resolved);
        }else{
            saveRawLogoToDisk(c,resolved,bmp);
        }
        if(bmp!=null){
            Bitmap badge=toCircularBadge(bmp);
            Bitmap smallMask=buildCustomSmallMask(bmp);
            if(badge!=null){
                synchronized(Alerts.class){
                    cachedLogoUrl=resolved;
                    cachedLogoBmp=badge;
                    cachedSmallMaskBmp=smallMask;
                }
                return new LogoBundle(badge,smallMask);
            }
        }
        return new LogoBundle(fallback,null);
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
            clearCustomLogoCache(c);
        }else{
            ed=p.edit();
        }
        if(cleanBase.startsWith("https://")||cleanBase.startsWith("http://")){
            ed.putString("base",cleanBase);
        }
        if(hasLogoArg){
            if(isDefaultLogoUrl(cleanLogo)){
                ed.remove("logo");
                clearCustomLogoCache(c);
            }else{
                ed.putString("logo",cleanLogo);
                if(!cleanLogo.equals(prevLogo)){
                    clearCustomLogoCache(c);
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
                new Thread(()->loadSchoolLogoBundle(c,warmLogo)).start();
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
        LogoBundle bundle=loadSchoolLogoBundle(c,logoUrl);
        Notification.Builder nb=new Notification.Builder(c,CHANNEL_ID)
            .setColor(0xFF0A2463)
            .setContentIntent(open)
            .setAutoCancel(true)
            .setContentTitle(title)
            .setContentText(message)
            .setCategory(Notification.CATEGORY_EVENT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setStyle(new Notification.BigTextStyle().bigText(message));
        if(bundle.largeIcon!=null){
            nb.setLargeIcon(bundle.largeIcon);
        }
        if(bundle.smallMask!=null){
            try{
                nb.setSmallIcon(Icon.createWithBitmap(bundle.smallMask));
            }catch(Throwable ignored){
                nb.setSmallIcon(R.drawable.ic_notif_markit);
            }
        }else{
            nb.setSmallIcon(R.drawable.ic_notif_markit);
        }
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
                    clearCustomLogoCache(c);
                    serverLogo="";
                }else if(!serverLogo.equals(p.getString("logo",""))){
                    p.edit().putString("logo",serverLogo).apply();
                    clearCustomLogoCache(c);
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
