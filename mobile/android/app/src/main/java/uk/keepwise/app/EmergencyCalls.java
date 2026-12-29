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
    /**
     * H10 J01-3, H11 J01-2: the offline emergency page's sections a website link may open (the ids in
     * mobile/held/emergency.html). Same list as EMERGENCY_SECTIONS in components/StoreTabs.tsx and the iPhone's
     * emergencySections. Anything else opens the top of the page.
     */
    static final java.util.List<String> EMERGENCY_SECTIONS = java.util.List.of("no-voice", "child-threatened", "missing",
        "hurt", "image-shared", "bullying", "grooming", "scam", "another-adult", "platform", "distress", "school", "worried",
        "when-you-call", "support-options");

    /** The section to open, or null for the top. */
    static String emergencySection(String asked) {
        return asked != null && EMERGENCY_SECTIONS.contains(asked) ? asked : null;
    }

    private static final Pattern LEAVE = Pattern.compile("<[a-z]+\\b[^>]*\\bdata-kw-leave\\b[^>]*>([^<]{1,60})</");

    /**
     * H11 J01-1: a way out that closes this screen and takes it out of Recents. Its words come from the bundled page
     * (an element marked data-kw-leave, "Leave this page now", CLM-8541), so it shows only once the page carrying
     * those approved words is the one in the app; until then there is no button.
     */
    static String leave(String html) {
        if (html == null) return null;
        Matcher found = LEAVE.matcher(html);
        return found.find() ? found.group(1).trim() : null;
    }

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
