package uk.keepwise.app;

import java.util.Base64;

/**
 * A shared screenshot for the scam checker, handed over in memory (agreed with Team 5): the app opens
 * /library/check#share-image, then dispatches a "kw:share-image" event with the image once the page says it
 * is ready. Never in the URL, never written to disk. Plain Java for unit tests.
 */
final class ShareImage {
    static final int MAX_SIDE = 2000;
    static final int MAX_BYTES = 4 * 1024 * 1024;
    static final int JPEG_QUALITY = 85;
    static final String FRAGMENT = "#share-image";

    private ShareImage() {}

    static String checkUrl(String site) {
        return site + "/library/check" + FRAGMENT;
    }

    static boolean isImage(String type) {
        if (type == null) return false;
        return type.split(";", 2)[0].trim().toLowerCase(java.util.Locale.ROOT).startsWith("image/");
    }

    /** Power-of-two sample size so the decoded bitmap's longest side is close to, but not under, MAX_SIDE. */
    static int sampleSize(int width, int height) {
        int longest = Math.max(width, height);
        int sample = 1;
        while (longest / (sample * 2) >= MAX_SIDE) sample *= 2;
        return sample;
    }

    /** The script that hands the image to the page, retrying until the page is ready (up to 10 s). */
    static String handOverScript(byte[] jpeg) {
        if (jpeg == null || jpeg.length == 0 || jpeg.length > MAX_BYTES) return null;
        String dataUrl = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(jpeg);
        return "(function(d){var n=0;function go(){"
            + "if(location.pathname!=='/library/check')return;"
            + "if(window.__kwShareImageReady){window.dispatchEvent(new CustomEvent('kw:share-image',{detail:d}));return;}"
            + "if(++n<20)setTimeout(go,500);}go();})({type:'image/jpeg',dataUrl:'" + dataUrl + "'});";
    }
}
