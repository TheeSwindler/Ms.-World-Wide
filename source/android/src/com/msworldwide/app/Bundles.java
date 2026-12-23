package com.msworldwide.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Downloads, checks and unpacks a new set of screens and questions. No Android classes, so it can be tested on a computer. */
final class Bundles {
    private Bundles() {}
    static byte[] get(String url, int max) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(30000); c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            return all(c.getInputStream(), max);
        } finally { c.disconnect(); }
    }
    static byte[] all(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
        try { while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too large"); } } finally { in.close(); }
        return o.toByteArray();
    }
    static String sha(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x & 255));
        return s.toString();
    }
    static void unzip(byte[] zip, File dir) throws IOException {
        File tmp = new File(dir.getPath() + ".tmp"); wipe(tmp);
        if (!tmp.mkdirs()) throw new IOException("mkdir");
        String root = tmp.getCanonicalPath() + File.separator;
        ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip)); ZipEntry e; long total = 0; byte[] b = new byte[16384];
        try {
            while ((e = z.getNextEntry()) != null) {
                File f = new File(tmp, e.getName());
                if (!f.getCanonicalPath().startsWith(root)) throw new IOException("bad path");
                if (e.isDirectory()) { f.mkdirs(); continue; }
                f.getParentFile().mkdirs();
                FileOutputStream o = new FileOutputStream(f); int n;
                try { while ((n = z.read(b)) > 0) { total += n; if (total > 60000000L) throw new IOException("too large"); o.write(b, 0, n); } } finally { o.close(); }
            }
        } finally { z.close(); }
        if (!new File(tmp, "index.html").isFile() || !new File(tmp, "app.js").isFile() || !new File(tmp, "data.js").isFile()) { wipe(tmp); throw new IOException("incomplete"); }
        wipe(dir);
        if (!tmp.renameTo(dir)) throw new IOException("rename");
    }
    static void wipe(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) wipe(x); f.delete(); }
}
