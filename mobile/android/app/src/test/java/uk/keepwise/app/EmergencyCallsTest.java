package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;
import org.junit.Test;

/** J01-1: the native fallback's words and numbers all come from the bundled emergency page. */
public class EmergencyCallsTest {
    private static String page() throws Exception {
        return new String(Files.readAllBytes(Paths.get("../../www/emergency.html")), StandardCharsets.UTF_8);
    }

    @Test
    public void readsTheBundledPage() throws Exception {
        String html = page();
        assertEquals("Who to contact right now", EmergencyCalls.title(html));
        assertEquals("If a child is in immediate danger, call 999 now.", EmergencyCalls.band(html));
        List<EmergencyCalls.Call> calls = EmergencyCalls.calls(html);
        assertEquals("999 emergency services", calls.get(0).label);
        assertEquals("tel:999", calls.get(0).uri);
        assertEquals(11, calls.size());
        boolean helpline = false;
        for (EmergencyCalls.Call call : calls) helpline |= "tel:03456000459".equals(call.uri);
        assertTrue("03456000459 is one of the calls", helpline);
    }

    @Test
    public void ifThe999LinksStopMatchingItIsStillFirst() {
        String html = "<a class=\"x\" href=\"tel:999\" aria-label=\"999 emergency services\">999</a>"
            + "<a href=\"tel:101\" aria-label=\"101 police\">101</a>";
        List<EmergencyCalls.Call> calls = EmergencyCalls.calls(html);
        assertEquals(2, calls.size());
        assertEquals("tel:999", calls.get(0).uri);
        assertEquals("tel:101", calls.get(1).uri);
    }

    @Test
    public void withNoPageThereIsStill999() {
        assertNull(EmergencyCalls.title(null));
        List<EmergencyCalls.Call> calls = EmergencyCalls.calls(null);
        assertEquals(1, calls.size());
        assertEquals("tel:999", calls.get(0).uri);
    }
}
