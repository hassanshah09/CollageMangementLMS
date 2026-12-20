package com.markit.campus;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.webkit.WebView;
import android.widget.FrameLayout;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.appopen.AppOpenAd;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

public final class AdMobBridge {
    private static final String TAG = "MarkItAdMob";
    private static boolean initialized = false;
    private static AppOpenAd preloadedAppOpen = null;
    private static boolean loadingAppOpen = false;
    private static long lastAppOpenShownMs = 0L;
    private static AdView bannerView = null;
    private static String activeBannerUnit = "";

    private AdMobBridge() {}

    private static void removeBannerView() {
        if (bannerView != null) {
            try {
                ViewParent parent = bannerView.getParent();
                if (parent instanceof ViewGroup) {
                    ((ViewGroup) parent).removeView(bannerView);
                }
                bannerView.destroy();
            } catch (Throwable ignored) {}
            bannerView = null;
            activeBannerUnit = "";
        }
    }

    private static void ensureInit(Activity activity, boolean blockAdultAds) {
        RequestConfiguration.Builder cfg = new RequestConfiguration.Builder();
        if (blockAdultAds) {
            cfg.setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G);
        }
        MobileAds.setRequestConfiguration(cfg.build());
        if (!initialized) {
            initialized = true;
            try {
                MobileAds.initialize(activity.getApplicationContext(), status ->
                    Log.i(TAG, "AdMob initialized: " + status));
            } catch (Throwable t) {
                Log.w(TAG, "AdMob init error", t);
            }
        }
    }

    private static AdRequest buildRequest(boolean blockAdultAds) {
        AdRequest.Builder builder = new AdRequest.Builder();
        return builder.build();
    }

    public static void configure(
        Activity activity,
        String appId,
        String bannerUnitId,
        String appOpenUnitId,
        boolean enabled,
        boolean blockAdultAds
    ) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        new Handler(Looper.getMainLooper()).post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            if (!enabled) {
                removeBannerView();
                return;
            }
            ensureInit(activity, blockAdultAds);

            String primaryBannerId = bannerUnitId != null ? bannerUnitId.split(",")[0].trim() : "";
            if (primaryBannerId.isEmpty()) {
                removeBannerView();
            } else if (bannerView == null || !primaryBannerId.equals(activeBannerUnit)) {
                ViewGroup root = activity.findViewById(android.R.id.content);
                if (root != null) {
                    removeBannerView();
                    final AdView adView = new AdView(activity);
                    adView.setAdUnitId(primaryBannerId);
                    adView.setAdSize(AdSize.BANNER);
                    adView.setVisibility(View.GONE);
                    adView.setAdListener(new AdListener() {
                        @Override
                        public void onAdLoaded() {
                            if (bannerView == adView) {
                                adView.setVisibility(View.VISIBLE);
                            }
                        }
                        @Override
                        public void onAdFailedToLoad(LoadAdError err) {
                            Log.w(TAG, "Banner failed (" + primaryBannerId + "): " + err.getMessage());
                            if (bannerView == adView) {
                                adView.setVisibility(View.GONE);
                            }
                        }
                    });
                    FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                    );
                    root.addView(adView, lp);
                    bannerView = adView;
                    activeBannerUnit = primaryBannerId;
                    adView.loadAd(buildRequest(blockAdultAds));
                }
            }

            if (appOpenUnitId != null && !appOpenUnitId.trim().isEmpty() && preloadedAppOpen == null && !loadingAppOpen) {
                String primaryOpenId = appOpenUnitId.split(",")[0].trim();
                if (!primaryOpenId.isEmpty()) {
                    loadingAppOpen = true;
                    AppOpenAd.load(
                        activity,
                        primaryOpenId,
                        buildRequest(blockAdultAds),
                        new AppOpenAd.AppOpenAdLoadCallback() {
                            @Override
                            public void onAdLoaded(AppOpenAd ad) {
                                loadingAppOpen = false;
                                preloadedAppOpen = ad;
                            }
                            @Override
                            public void onAdFailedToLoad(LoadAdError err) {
                                loadingAppOpen = false;
                            }
                        }
                    );
                }
            }
        });
    }

    public static void maybeShowAppOpenOnResume(Activity activity, String appOpenUnitId, boolean blockAdultAds) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        if (preloadedAppOpen == null) return;
        long now = System.currentTimeMillis();
        if (now - lastAppOpenShownMs < 120_000L) return;
        lastAppOpenShownMs = now;
        final AppOpenAd ad = preloadedAppOpen;
        preloadedAppOpen = null;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                configure(activity, "", "", appOpenUnitId, true, blockAdultAds);
            }
            @Override
            public void onAdFailedToShowFullScreenContent(AdError adError) {
                configure(activity, "", "", appOpenUnitId, true, blockAdultAds);
            }
        });
        ad.show(activity);
    }

    public static void showRewardedOrAppOpen(
        Activity activity,
        JSONArray unitIdsJson,
        boolean blockAdultAds,
        WebView web
    ) {
        if (activity == null || web == null) return;
        List<String> units = new ArrayList<>();
        if (unitIdsJson != null) {
            for (int i = 0; i < unitIdsJson.length(); i++) {
                String u = unitIdsJson.optString(i, "").trim();
                if (!u.isEmpty()) units.add(u);
            }
        }
        if (units.isEmpty()) {
            emitResult(web, false, false, "No AdMob unit configured");
            return;
        }
        new Handler(Looper.getMainLooper()).post(() -> {
            ensureInit(activity, blockAdultAds);
            try {
                web.evaluateJavascript("window.admobRewardResult?.({\"supported\":true,\"loading\":true})", null);
            } catch (Throwable ignored) {}
            tryLoadNextUnit(activity, units, 0, blockAdultAds, web);
        });
    }

    private static void tryLoadNextUnit(
        Activity activity,
        List<String> units,
        int idx,
        boolean blockAdultAds,
        WebView web
    ) {
        if (activity.isFinishing() || activity.isDestroyed() || idx >= units.size()) {
            emitResult(web, false, false, null);
            return;
        }
        String unitId = units.get(idx);
        // App Open unit fallback if preloaded or specified in waterfall
        if (unitId.endsWith("/2863792742")) {
            if (preloadedAppOpen != null) {
                final AppOpenAd openAd = preloadedAppOpen;
                preloadedAppOpen = null;
                openAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdDismissedFullScreenContent() {
                        emitResult(web, true, true, null);
                    }
                    @Override
                    public void onAdFailedToShowFullScreenContent(AdError adError) {
                        tryLoadNextUnit(activity, units, idx + 1, blockAdultAds, web);
                    }
                });
                openAd.show(activity);
                return;
            }
            AppOpenAd.load(activity, unitId, buildRequest(blockAdultAds), new AppOpenAd.AppOpenAdLoadCallback() {
                @Override
                public void onAdLoaded(AppOpenAd openAd) {
                    openAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override
                        public void onAdDismissedFullScreenContent() {
                            emitResult(web, true, true, null);
                        }
                        @Override
                        public void onAdFailedToShowFullScreenContent(AdError adError) {
                            tryLoadNextUnit(activity, units, idx + 1, blockAdultAds, web);
                        }
                    });
                    openAd.show(activity);
                }
                @Override
                public void onAdFailedToLoad(LoadAdError err) {
                    tryLoadNextUnit(activity, units, idx + 1, blockAdultAds, web);
                }
            });
            return;
        }

        RewardedAd.load(activity, unitId, buildRequest(blockAdultAds), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd rewardedAd) {
                final boolean[] earned = { false };
                rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdDismissedFullScreenContent() {
                        emitResult(web, true, earned[0], earned[0] ? null : "Rewarded video closed before completion.");
                    }
                    @Override
                    public void onAdFailedToShowFullScreenContent(AdError adError) {
                        tryLoadNextUnit(activity, units, idx + 1, blockAdultAds, web);
                    }
                });
                rewardedAd.show(activity, rewardItem -> earned[0] = true);
            }
            @Override
            public void onAdFailedToLoad(LoadAdError loadAdError) {
                Log.w(TAG, "Rewarded failed (" + unitId + "): " + loadAdError.getMessage());
                tryLoadNextUnit(activity, units, idx + 1, blockAdultAds, web);
            }
        });
    }

    private static void emitResult(WebView web, boolean supported, boolean rewarded, String error) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("supported", supported);
            obj.put("rewarded", rewarded);
            if (error != null && !error.isEmpty()) obj.put("error", error);
            web.post(() -> web.evaluateJavascript("window.admobRewardResult?.(" + obj.toString() + ")", null));
        } catch (Throwable ignored) {}
    }
}
