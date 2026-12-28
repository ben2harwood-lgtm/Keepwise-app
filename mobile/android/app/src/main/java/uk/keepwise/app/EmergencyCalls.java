package uk.keepwise.app;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * J01-1: what the native fallback for Who to contact shows when this phone has no working WebView. Everything comes
 * from the bundled www/emergency.html (its title, its 999 line and each number's own label), so the fallback never
 * has wording of its own. Plain Java, so it tests on the JVM.
 */
final class EmergencyCalls {
    /** One button: the number's label as the page gives it (aria-label) and its tel: or sms: link. */
    static final class Call {
        final String label;
        final String uri;

        Call(String label, String uri) {
            this.label = label;
            this.uri = uri;
        }
    }

    // If the page can't be read at all: 999, with the page's own label for it.
    static final Call EMERGENCY = new Call("999 emergency services", "tel:999");

    private static final Pattern TITLE = Pattern.compile("<title>([^<]+)</title>");
    private static final Pattern BAND = Pattern.compile("<p class=\"band\"><a [^>]*>([^<]+)</a></p>");
    private static final Pattern LINK = Pattern.compile("<a href=\"((?:tel|sms):[^\"]+)\" aria-label=\"([^\"]+)\">");

    private EmergencyCalls() {}

    static String title(String html) {
        Matcher m = html == null ? null : TITLE.matcher(html);
        return m != null && m.find() ? m.group(1).trim() : null;
    }

    /** The page's top line: "If a child is in immediate danger, call 999 now." */
    static String band(String html) {
        Matcher m = html == null ? null : BAND.matcher(html);
        return m != null && m.find() ? m.group(1).trim() : null;
    }

    /** Each number on the page once, in page order, without the top line's own link. Always starts with or includes 999. */
    static List<Call> calls(String html) {
        Map<String, Call> found = new LinkedHashMap<>();
        if (html != null) {
            Matcher m = LINK.matcher(BAND.matcher(html).replaceAll(""));
            while (m.find()) found.putIfAbsent(m.group(2), new Call(m.group(2), m.group(1)));
        }
        List<Call> calls = new ArrayList<>(found.values());
        // 999 is always there and always first, even if a later edit to the page stops its links matching.
        boolean has999 = false;
        for (Call call : calls) has999 |= EMERGENCY.uri.equals(call.uri);
        if (!has999) calls.add(0, EMERGENCY);
        return calls;
    }
}
