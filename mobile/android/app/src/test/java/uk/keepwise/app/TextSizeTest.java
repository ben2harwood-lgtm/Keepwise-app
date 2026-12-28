package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Context;
import android.content.res.Configuration;
import android.webkit.WebView;
import androidx.test.core.app.ApplicationProvider;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** Helper three (28 Dec): the WebView's own text zoom is off and the phone's font scale goes to the page. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class TextSizeTest {
    private static final Set<String> OURS = new HashSet<>(java.util.Arrays.asList("https://keepwise.uk", "https://localhost"));

    private static WebView webViewAt(float fontScale) {
        Context app = ApplicationProvider.getApplicationContext();
        Configuration config = new Configuration(app.getResources().getConfiguration());
        config.fontScale = fontScale;
        return new WebView(app.createConfigurationContext(config));
    }

    private static Configuration configAt(float fontScale) {
        Context app = ApplicationProvider.getApplicationContext();
        Configuration config = new Configuration(app.getResources().getConfiguration());
        config.fontScale = fontScale;
        return config;
    }

    @Test
    public void textZoomIsOffAndTheConfiguredFontScaleGoesToThePage() {
        WebView view = webViewAt(2.0f);
        view.getSettings().setTextZoom(200); // as the WebView would set it at this font size
        String script = new TextSize().apply(view, OURS);
        assertEquals(100, view.getSettings().getTextZoom());
        assertEquals(TextSize.script(2.0f), script);
        assertTrue(script.contains("var v=\"2\";"));
        assertTrue(script.contains("setProperty(\"--kw-type-scale\",v)"));
    }

    @Test
    public void theDefaultSizeIsOne() {
        assertTrue(new TextSize().apply(webViewAt(1.0f), OURS).contains("var v=\"1\";"));
    }

    @Test
    public void theScaleIsAPlainNumber() {
        assertEquals("0.85", TextSize.scale(0.85f));
        assertEquals("1.3", TextSize.scale(1.3f));
        assertEquals("1.15", TextSize.scale(1.15f));
        assertEquals("2", TextSize.scale(2.0f));
        assertEquals("1", TextSize.scale(0f));
        assertEquals("1", TextSize.scale(-1f));
        assertEquals("1", TextSize.scale(Float.NaN));
        assertEquals("1", TextSize.scale(Float.POSITIVE_INFINITY));
    }

    @Test
    public void aFontSizeChangedWhileTheAppIsOpenReachesThePageShowingNow() {
        WebView view = webViewAt(1.0f);
        TextSize textSize = new TextSize();
        textSize.apply(view, OURS);
        view.loadUrl("https://keepwise.uk/library");
        assertFalse(textSize.refresh(view, OURS, configAt(1.0f)));
        assertNull(shadowOf(view).getLastEvaluatedJavascript());
        assertTrue(textSize.refresh(view, OURS, configAt(1.5f)));
        assertEquals(TextSize.script(1.5f), shadowOf(view).getLastEvaluatedJavascript());
        assertTrue(shadowOf(view).getLastEvaluatedJavascript().contains("var v=\"1.5\";"));
        // Asked again at the same size: nothing more to do.
        assertFalse(textSize.refresh(view, OURS, configAt(1.5f)));
    }

    @Test
    public void onlyOurPagesAreGivenIt() {
        WebView view = webViewAt(1.0f);
        TextSize textSize = new TextSize();
        textSize.apply(view, OURS);
        view.loadUrl("https://example.com/");
        assertTrue(textSize.refresh(view, OURS, configAt(2.0f)));
        assertNull(shadowOf(view).getLastEvaluatedJavascript());
        view.loadUrl("https://localhost/lock.html");
        textSize.setOn(view, OURS);
        assertEquals(TextSize.script(2.0f), shadowOf(view).getLastEvaluatedJavascript());
    }

    @Test
    public void originsAreMatchedExactly() {
        assertTrue(TextSize.ours("https://KEEPWISE.uk/guides", OURS));
        assertTrue(TextSize.ours("https://localhost/index.html#site-unreachable", OURS));
        assertFalse(TextSize.ours("https://keepwise.uk.example.com/", OURS));
        assertFalse(TextSize.ours("http://keepwise.uk/", OURS));
        assertFalse(TextSize.ours("https://localhost:8080/", OURS));
        assertFalse(TextSize.ours(null, OURS));
        assertFalse(TextSize.ours("about:blank", Collections.emptySet()));
    }
}
