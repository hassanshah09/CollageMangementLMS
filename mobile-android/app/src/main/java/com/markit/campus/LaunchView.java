package com.markit.campus;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.SystemClock;
import android.view.*;
import android.view.animation.*;
import android.widget.*;

final class LaunchView extends LinearLayout {
    private final long start=SystemClock.elapsedRealtime();
    private final Paint pen=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final View fill;
    private final TextView hint;
    private final LinearLayout actions;
    private final ValueAnimator progress=ValueAnimator.ofFloat(0f,0.92f);
    private boolean done;
    private int dp(float x){return Math.round(x*getResources().getDisplayMetrics().density);}
    private GradientDrawable box(int color,int radius){
        GradientDrawable shape=new GradientDrawable();
        shape.setColor(color);shape.setCornerRadius(dp(radius));return shape;
    }
    private TextView label(String text,int size,int color,int gap){
        TextView t=new TextView(getContext());
        t.setText(text);t.setTextSize(size);t.setTextColor(color);t.setGravity(Gravity.CENTER);
        LayoutParams p=new LayoutParams(-2,-2);p.topMargin=dp(gap);addView(t,p);return t;
    }
    LaunchView(Context c,Runnable retry,Runnable open){
        super(c);
        setOrientation(VERTICAL);setGravity(Gravity.CENTER);setClickable(true);setWillNotDraw(false);
        setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff122f70,0xff071947,0xff040e27}));
        ImageView icon=new ImageView(c);
        icon.setImageResource(R.drawable.markit_logo);
        icon.setScaleType(ImageView.ScaleType.CENTER_CROP);
        icon.setBackground(box(Color.WHITE,27));icon.setClipToOutline(true);icon.setElevation(dp(10));
        addView(icon,dp(110),dp(110));
        icon.setScaleX(.76f);icon.setScaleY(.76f);icon.setAlpha(.3f);
        icon.animate().scaleX(1).scaleY(1).alpha(1).setDuration(680).setInterpolator(new OvershootInterpolator(.9f)).start();
        TextView brand=label("MarkIt",36,Color.WHITE,20);
        brand.setTypeface(Typeface.create("sans-serif-medium",Typeface.BOLD));
        brand.setLetterSpacing(-.03f);
        label("SCHOOL MARKAZ",12,0xffffcc62,2).setLetterSpacing(.22f);
        FrameLayout track=new FrameLayout(c);track.setBackground(box(0x38ffffff,4));
        LayoutParams lp=new LayoutParams(dp(188),dp(4));lp.topMargin=dp(40);addView(track,lp);
        fill=new View(c);fill.setBackground(box(0xffffc148,4));fill.setPivotX(0);fill.setScaleX(.01f);
        track.addView(fill,new FrameLayout.LayoutParams(-1,-1));
        progress.addUpdateListener(a->fill.setScaleX((Float)a.getAnimatedValue()));
        progress.setDuration(2400);progress.setInterpolator(new DecelerateInterpolator());progress.start();
        hint=label("Opening your campus…",13,0xffc5d5f4,16);
        actions=new LinearLayout(c);actions.setGravity(Gravity.CENTER);actions.setVisibility(GONE);
        addView(actions);
        action("Retry",retry);action("Open website",open);
    }
    private void action(String text,Runnable task){
        Button b=new Button(getContext()); b.setText(text);b.setAllCaps(false);
        b.setTextColor(0xff071947);b.setBackground(box(0xffffc148,14));b.setOnClickListener(v->task.run());
        LayoutParams p=new LayoutParams(dp(130),dp(48));p.setMargins(dp(4),dp(14),dp(4),0);actions.addView(b,p);
    }
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);
        pen.setStyle(Paint.Style.STROKE);pen.setStrokeWidth(dp(1));
        for(int i=0;i<4;i++){
            pen.setColor(i==1?0x28ffcc66:0x14ffffff);
            canvas.drawCircle(getWidth()*.98f,getHeight()*.04f,dp(65+34*i),pen);
            canvas.drawCircle(0,getHeight()*.96f,dp(55+35*i),pen);
        }
    }
    void ready(){
        if(done)return;
        done=true;
        postDelayed(()->{
            progress.cancel();fill.animate().scaleX(1).setDuration(180).start();
            animate().alpha(0).setStartDelay(210).setDuration(250).withEndAction(()->setVisibility(GONE)).start();
        },Math.max(0,1450-(SystemClock.elapsedRealtime()-start)));
    }
    void failure(String code){
        if(done)return;
        progress.cancel();hint.setText("Could not open MarkIt ("+code+").\nUpdate Android System WebView or try again.");
        actions.setVisibility(VISIBLE);
    }
}
