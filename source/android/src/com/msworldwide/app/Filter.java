package com.msworldwide.app;

/** Decides which hosts a live site may contact. Everything not on the site's own list is refused. */
final class Filter {
    private Filter() {}
    static boolean allowed(String host, String[] list) {
        if (host == null) return false;
        String h = host.toLowerCase(java.util.Locale.ROOT);
        for (String a : list) if (h.equals(a) || h.endsWith("." + a)) return true;
        return false;
    }
}
