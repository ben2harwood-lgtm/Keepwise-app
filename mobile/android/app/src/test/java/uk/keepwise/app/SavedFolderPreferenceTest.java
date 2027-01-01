package uk.keepwise.app;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.test.core.app.ApplicationProvider;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class SavedFolderPreferenceTest {
    @Test public void malformedFolderIsForgottenWithoutTouchingOtherPreferences() {
        Context c = ApplicationProvider.getApplicationContext();
        SharedPreferences p = c.getSharedPreferences("synthetic-folder-test", Context.MODE_PRIVATE);
        p.edit().clear().putBoolean("kw.saveFolder", true).putString("other", "keep").commit();
        assertNull(StoreRulesPlugin.rememberedFolder(p));
        assertFalse(p.contains("kw.saveFolder"));
        assertEquals("keep", p.getString("other", null));
        assertNull(StoreRulesPlugin.rememberedFolder(p));
        String fixture = "content://fictional.test/tree/example";
        p.edit().putString("kw.saveFolder", fixture).commit();
        assertEquals(fixture, StoreRulesPlugin.rememberedFolder(p));
        assertEquals(fixture, p.getString("kw.saveFolder", null));
    }
}
