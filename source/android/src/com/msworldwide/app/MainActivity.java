package com.msworldwide.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    static final int SHELL = 2;
    static final String BASE = "https://raw.githubusercontent.com/TheeSwindler/Ms.-World-Wide/main/";
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";

    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences store, app;
    private FrameLayout root;
    private WebView web;
    private boolean gate = true, dark = true, booted = false, checking = false;
    private int version, assetVersion;
    private String pending, apkUrl;
    private Typeface face;

    /* live site */
    private LinearLayout site;
    private WebView siteWeb;
    private TextView siteNote;
    private String siteId, siteJs, siteCss, siteTitle, siteUrl;
    private String[] siteAllow, siteNav;
    private volatile boolean siteBlock;
    private final Runnable poll = new Runnable() { public void run() { if (siteWeb != null) { readScores(null); ui.postDelayed(this, 3000); } } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        store = getSharedPreferences("store", MODE_PRIVATE);
        app = getSharedPreferences("app", MODE_PRIVATE);
        try { face = Typeface.createFromAsset(getAssets(), "archivo600.ttf"); } catch (RuntimeException e) { face = Typeface.DEFAULT_BOLD; }
        try { assetVersion = new JSONObject(new String(Bundles.all(getAssets().open("www/version.json"), 1000), "UTF-8")).getInt("v"); } catch (Exception e) { assetVersion = 1; }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        setWorkers();
        hideRecents(true);
        choose();
        start();
    }

    /** Use the newest downloaded set, unless it failed to start last time. */
    private void choose() {
        int trying = app.getInt("trying", 0);
        if (trying > 0) { /* it never reported ready; give it a second chance in case the app was simply closed early */
            int n = app.getInt("tries", 0) + 1; SharedPreferences.Editor e = app.edit().putInt("trying", 0).putInt("tries", n);
            if (n >= 2) e.putInt("bad", trying).putInt("tries", 0); e.commit();
        }
        int v = app.getInt("ver", 0), bad = app.getInt("bad", 0);
        version = v > assetVersion && v != bad && new File(dir(v), "index.html").isFile() ? v : assetVersion;
        File[] old = new File(getFilesDir(), "b").listFiles();
        if (old != null) for (File f : old) if (!f.getName().equals(String.valueOf(version)) && !f.getName().equals(String.valueOf(v))) Bundles.wipe(f);
    }
    private File dir(int v) { return new File(new File(getFilesDir(), "b"), String.valueOf(v)); }

    private void start() {
        booted = false;
        if (version != assetVersion) app.edit().putInt("trying", version).commit();
        if (web != null) { root.removeView(web); web.destroy(); }
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setLongClickable(false); web.setHapticFeedbackEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) { root.removeView(web); web.destroy(); web = null; start(); } return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(HOME);
        final int v = version;
        ui.postDelayed(new Runnable() { public void run() { if (!booted && version == v && v != assetVersion && !isFinishing()) { choose(); start(); } } }, 9000);
    }

    private WebResourceResponse serve(Uri u) {
        if (!HOST.equals(u.getHost())) return empty();
        String p = u.getPath() == null ? "" : u.getPath().substring(1);
        try {
            if (p.contains("..")) return empty();
            InputStream in = version == assetVersion ? getAssets().open("www/" + p) : new FileInputStream(new File(dir(version), p));
            String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".svg") ? "image/svg+xml" : p.endsWith(".json") ? "application/json" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            return new WebResourceResponse(t, t.startsWith("font") ? null : "utf-8", in);
        } catch (IOException e) { return empty(); }
    }
    private static WebResourceResponse empty() { return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0])); }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    /* ---------- talking to the screens */
    private class Bridge {
        @JavascriptInterface public String load() { return store.getString("s", null); }
        @JavascriptInterface public void save(String s) { store.edit().putString("s", s).apply(); }
        @JavascriptInterface public void gate(final boolean on) { ui.post(new Runnable() { public void run() { gate = on; hideRecents(on); } }); }
        @JavascriptInterface public boolean night() { return isNight(); }
        @JavascriptInterface public String version() { return SHELL + "." + MainActivity.this.version; }
        @JavascriptInterface public void ready() { ui.post(new Runnable() { public void run() { booted = true; app.edit().putInt("trying", 0).putInt("tries", 0).commit(); if (System.currentTimeMillis() - app.getLong("checked", 0) > 3 * 3600000L) MainActivity.this.check(false); } }); }
        @JavascriptInterface public void theme(final boolean d) { ui.post(new Runnable() { public void run() { dark = d; paintBars(); } }); }
        @JavascriptInterface public void open(final String id, final boolean block) { ui.post(new Runnable() { public void run() { openSite(id, block); } }); }
        @JavascriptInterface public void check() { ui.post(new Runnable() { public void run() { MainActivity.this.check(true); } }); }
        @JavascriptInterface public void apply() { ui.post(new Runnable() { public void run() { choose(); start(); } }); }
        @JavascriptInterface public void getApk() { ui.post(new Runnable() { public void run() { if (apkUrl != null) try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl))); } catch (RuntimeException e) { toast("No browser found"); } } }); }
        @JavascriptInterface public void backup(final String s) { ui.post(new Runnable() { public void run() { pending = s; Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("application/json"); i.putExtra(Intent.EXTRA_TITLE, "ms-world-wide-scores.json"); pick(i, 1); } }); }
        @JavascriptInterface public void restore() { ui.post(new Runnable() { public void run() { Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); pick(i, 2); } }); }
    }
    private void pick(Intent i, int code) { try { startActivityForResult(i, code); } catch (RuntimeException e) { toast("No file app found"); } }
    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    @Override protected void onActivityResult(int code, int res, Intent d) {
        super.onActivityResult(code, res, d);
        if (res != RESULT_OK || d == null || d.getData() == null) return;
        try {
            if (code == 1) { OutputStream o = getContentResolver().openOutputStream(d.getData(), "wt"); try { o.write(pending.getBytes("UTF-8")); } finally { o.close(); } toast("Scores saved"); }
            else if (code == 2) {
                String s = new String(Bundles.all(getContentResolver().openInputStream(d.getData()), 20000000), "UTF-8");
                web.evaluateJavascript("FC.restored(" + JSONObject.quote(s) + ")", new ValueCallback<String>() { public void onReceiveValue(String r) { toast("true".equals(r) ? "Scores restored" : "That isn’t a scores file"); } });
            }
        } catch (Exception e) { toast(code == 1 ? "Couldn’t save the file" : "Couldn’t open the file"); }
    }

    private boolean isNight() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }
    private void paintBars() {
        int c = dark ? Color.BLACK : Color.WHITE;
        getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); root.setBackgroundColor(c); if (web != null) web.setBackgroundColor(c);
        /* 0x10 is SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (Android 8+) */
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10);
    }
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); js("FC.resume()"); }
    @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); web.resumeTimers(); if (booted) js("FC.resume()"); } if (siteWeb != null) { siteWeb.onResume(); ui.removeCallbacks(poll); ui.post(poll); } if (booted && System.currentTimeMillis() - app.getLong("checked", 0) > 3 * 3600000L) check(false); }
    @Override protected void onPause() { super.onPause(); ui.removeCallbacks(poll); if (siteWeb != null) { readScores(null); siteWeb.onPause(); } }
    /** While the gift lock is on, leaving the app closes any live site and asks for the code again. */
    @Override protected void onStop() { super.onStop(); if (gate) { closeSite(); js("window.FC&&FC.lock()"); } }
    /** Keeps the app's contents out of the recent apps preview while it is locked (Android 13 and later). */
    private void hideRecents(boolean hide) { try { Activity.class.getMethod("setRecentsScreenshotEnabled", boolean.class).invoke(this, !hide); } catch (Exception e) { /* older Android */ } }
    @Override public void onBackPressed() {
        if (siteWeb != null) { if (siteWeb.canGoBack()) siteWeb.goBack(); else closeSite(); return; }
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.FC?FC.back():false", new ValueCallback<String>() { public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); } });
    }

    /* ---------- updates */
    private void check(final boolean asked) {
        if (checking) return; checking = true;
        new Thread(new Runnable() { public void run() {
            String r = "fail";
            try {
                JSONObject m = new JSONObject(new String(Bundles.get(BASE + "update.json?t=" + System.currentTimeMillis() / 60000, 20000), "UTF-8"));
                app.edit().putLong("checked", System.currentTimeMillis()).apply();
                int v = m.getInt("v"), have = Math.max(version, app.getInt("ver", 0));
                r = "none";
                if (m.optInt("apkShell", SHELL) > SHELL && m.has("apk")) { apkUrl = m.getString("apk"); r = "apk"; }
                else if (v > have && v != app.getInt("bad", 0) && m.optInt("needsShell", 1) <= SHELL) {
                    byte[] z = Bundles.get(BASE + m.getString("zip"), 30000000);
                    if (!Bundles.sha(z).equalsIgnoreCase(m.getString("sha256"))) throw new IOException("checksum");
                    new File(getFilesDir(), "b").mkdirs();
                    Bundles.unzip(z, dir(v)); app.edit().putInt("ver", v).commit(); r = "ready";
                } else if (app.getInt("ver", 0) > version && app.getInt("ver", 0) != app.getInt("bad", 0)) r = "ready";
            } catch (Exception e) { r = "fail"; }
            final String s = r;
            ui.post(new Runnable() { public void run() { checking = false; if (asked || !"fail".equals(s)) js("window.FC&&FC.update('" + s + "')"); } });
        } }).start();
    }

    /* ---------- MapTap and Daily Orbs */
    private static String[] strs(JSONArray a) throws Exception { String[] s = new String[a.length()]; for (int i = 0; i < s.length; i++) s[i] = a.getString(i); return s; }
    private int dp(float d) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, d, getResources().getDisplayMetrics())); }

    private void setWorkers() { /* requests made by a site's background worker skip the normal check, so check them here too */
        try {
            ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
                @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return refuse(r.getUrl()) ? empty() : null; }
            });
        } catch (Throwable t) { /* not available: nothing to guard */ }
    }
    private boolean refuse(Uri u) {
        String[] a = siteAllow; String sch = u.getScheme();
        if (!siteBlock || a == null || sch == null || !(sch.startsWith("http") || sch.startsWith("ws"))) return false;
        return !Filter.allowed(u.getHost(), a);
    }

    private void openSite(String id, boolean block) {
        if (siteWeb != null) return;
        try {
            InputStream in = version == assetVersion ? getAssets().open("www/sites.json") : new FileInputStream(new File(dir(version), "sites.json"));
            JSONObject o = new JSONObject(new String(Bundles.all(in, 200000), "UTF-8")).getJSONObject(id);
            siteId = id; siteTitle = o.getString("title"); siteUrl = o.getString("url"); siteAllow = strs(o.getJSONArray("allow")); siteNav = strs(o.getJSONArray("nav")); siteJs = o.getString("js"); siteCss = o.optString("css"); siteBlock = block;
        } catch (Exception e) { toast("Couldn’t open this game"); return; }
        final int ink = dark ? Color.WHITE : Color.BLACK, bg = dark ? Color.BLACK : Color.WHITE, mute = dark ? 0xFFA0A0A0 : 0xFF5C5C5C;
        site = new LinearLayout(this); site.setOrientation(LinearLayout.VERTICAL); site.setBackgroundColor(bg); site.setClickable(true);
        FrameLayout bar = new FrameLayout(this);
        ImageButton back = new ImageButton(this); back.setImageDrawable(new Chevron(ink, dp(1))); back.setBackground(null); back.setContentDescription("Back");
        back.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { closeSite(); } });
        bar.addView(back, new FrameLayout.LayoutParams(dp(60), dp(56), Gravity.START));
        TextView t = new TextView(this); t.setText(siteTitle); t.setTextColor(ink); t.setTypeface(face); t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 18); t.setGravity(Gravity.CENTER);
        bar.addView(t, new FrameLayout.LayoutParams(-2, dp(56), Gravity.CENTER));
        site.addView(bar, new LinearLayout.LayoutParams(-1, dp(56)));
        FrameLayout body = new FrameLayout(this);
        siteWeb = new WebView(this); siteWeb.setBackgroundColor(bg);
        WebSettings s = siteWeb.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(siteWeb, !block);
        final WebView me = siteWeb;
        siteWeb.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message m) { return false; } /* no pop-ups or new tabs */
            @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
        });
        siteWeb.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return refuse(r.getUrl()) ? empty() : null; }
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); if ("https".equals(u.getScheme()) && Filter.allowed(u.getHost(), siteNav)) return false;
                if (!r.isForMainFrame()) return refuse(u);
                if (!siteBlock && r.hasGesture() && u.getScheme() != null && u.getScheme().startsWith("http")) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException e) {}
                return true;
            }
            @Override public void onPageCommitVisible(WebView v, String url) { if (siteNote != null) siteNote.setVisibility(View.GONE); style(v); }
            @Override public void onPageFinished(WebView v, String url) { style(v); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() && v == siteWeb && siteNote != null) { siteNote.setText("Couldn’t reach " + siteTitle + ".\nTap to try again."); siteNote.setVisibility(View.VISIBLE); } }
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == siteWeb) closeSite(); return true; }
        });
        body.addView(siteWeb, new FrameLayout.LayoutParams(-1, -1));
        siteNote = new TextView(this); siteNote.setText("Loading " + siteTitle); siteNote.setTextColor(mute); siteNote.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 16); siteNote.setGravity(Gravity.CENTER); siteNote.setBackgroundColor(bg);
        siteNote.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { if (siteWeb != null) { siteNote.setText("Loading " + siteTitle); siteWeb.loadUrl(siteUrl); } } });
        body.addView(siteNote, new FrameLayout.LayoutParams(-1, -1));
        site.addView(body, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(site, new FrameLayout.LayoutParams(-1, -1));
        siteWeb.loadUrl(siteUrl); siteWeb.requestFocus();
        ui.postDelayed(poll, 3000);
    }
    private void style(WebView v) {
        if (!siteBlock || siteCss == null || siteCss.length() == 0) return;
        v.evaluateJavascript("(function(){if(document.getElementById('fc-css'))return;var s=document.createElement('style');s.id='fc-css';s.textContent=" + JSONObject.quote(siteCss) + ";document.documentElement.appendChild(s)})()", null);
    }
    /** Ask the page for its saved results and pass them to Scores. */
    private void readScores(final Runnable then) {
        final String id = siteId; final WebView w = siteWeb;
        if (w == null || w.getUrl() == null || !Filter.allowed(Uri.parse(w.getUrl()).getHost(), siteNav)) { if (then != null) then.run(); return; }
        w.evaluateJavascript(siteJs, new ValueCallback<String>() { public void onReceiveValue(String r) {
            if (r != null && r.length() > 4 && r.startsWith("\"") && r.endsWith("\"")) js("FC.site('" + id + "'," + r + ")");
            if (then != null) then.run();
        } });
    }
    private void closeSite() {
        if (siteWeb == null) return;
        ui.removeCallbacks(poll);
        final WebView w = siteWeb; final View panel = site;
        final boolean[] gone = {false};
        final Runnable end = new Runnable() { public void run() { if (gone[0]) return; gone[0] = true; w.stopLoading(); ((ViewGroup) w.getParent()).removeView(w); w.destroy(); } };
        readScores(end);
        siteWeb = null; site = null; siteNote = null;
        root.removeView(panel);
        ui.postDelayed(end, 1500);
        if (web != null) web.requestFocus();
        js("FC.resume()");
    }

    private static class Chevron extends android.graphics.drawable.Drawable {
        private final android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG); private final float u;
        Chevron(int c, float u) { this.u = u; p.setColor(c); p.setStyle(android.graphics.Paint.Style.STROKE); p.setStrokeWidth(2.2f * u); p.setStrokeCap(android.graphics.Paint.Cap.ROUND); p.setStrokeJoin(android.graphics.Paint.Join.ROUND); }
        @Override public int getIntrinsicWidth() { return Math.round(24 * u); }
        @Override public int getIntrinsicHeight() { return Math.round(24 * u); }
        @Override public void draw(android.graphics.Canvas c) { android.graphics.Rect b = getBounds(); android.graphics.Path q = new android.graphics.Path(); q.moveTo(b.left + 15 * u, b.top + 5 * u); q.lineTo(b.left + 8 * u, b.top + 12 * u); q.lineTo(b.left + 15 * u, b.top + 19 * u); c.drawPath(q, p); }
        @Override public void setAlpha(int a) { p.setAlpha(a); }
        @Override public void setColorFilter(android.graphics.ColorFilter f) { p.setColorFilter(f); }
        @Override public int getOpacity() { return android.graphics.PixelFormat.TRANSLUCENT; }
    }
}
