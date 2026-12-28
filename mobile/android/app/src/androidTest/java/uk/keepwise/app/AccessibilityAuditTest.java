package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.Context;
import android.content.Intent;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.accessibility.AccessibilityNodeInfo;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckPreset;
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType;
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityHierarchyCheck;
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityHierarchyCheckResult;
import com.google.android.apps.common.testing.accessibility.framework.uielement.AccessibilityHierarchyAndroid;
import com.google.android.apps.common.testing.accessibility.framework.uielement.ViewHierarchyElement;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Google's Accessibility Test Framework (the checks behind Espresso's AccessibilityChecks and Accessibility Scanner)
 * on the app's own bundled screens: Home, Who to contact (EmergencyActivity), Home offline and the code word card
 * lock. Default font scale and 2.0, light and dark, a screenful at a time. The checks run on the window's
 * AccessibilityNodeInfo tree, which includes the web pages' own nodes. Nothing here signs in or unlocks.
 *
 * Needs an emulator or device: ./gradlew connectedDebugAndroidTest
 * (compiles with ./gradlew assembleDebugAndroidTest). Offline turns Wi-Fi and mobile data off for that screen only.
 * The font scale, dark mode and connection are put back afterwards.
 */
@RunWith(AndroidJUnit4.class)
public class AccessibilityAuditTest {
    private static final String TAG = "KeepWiseAudit";

    /**
     * Findings listed rather than fixed, each with its reason: "<screen>|<check>|<element text>" prefixes. Words and
     * the emergency page's 999-first order are never changed here. Empty until the first emulator run.
     */
    static final String[][] LISTED = {};

    private Instrumentation instrumentation;
    private UiAutomation ui;
    private Context context;
    private String fontScale;
    private boolean wasNight;

    @Before
    public void setUp() throws IOException {
        instrumentation = InstrumentationRegistry.getInstrumentation();
        ui = instrumentation.getUiAutomation();
        context = instrumentation.getTargetContext();
        fontScale = shell("settings get system font_scale").trim();
        wasNight = shell("cmd uimode night").contains("yes");
    }

    @After
    public void tearDown() throws IOException {
        shell("svc wifi enable");
        shell("svc data enable");
        if (fontScale.isEmpty() || fontScale.equals("null")) shell("settings delete system font_scale");
        else shell("settings put system font_scale " + fontScale);
        shell("cmd uimode night " + (wasNight ? "yes" : "no"));
    }

    @Test
    public void defaultFontScale() throws Exception {
        auditEveryScreen("1.0");
    }

    @Test
    public void fontScaleTwo() throws Exception {
        auditEveryScreen("2.0");
    }

    private void auditEveryScreen(String scale) throws Exception {
        shell("settings put system font_scale " + scale);
        List<String> found = new ArrayList<>();
        for (boolean dark : new boolean[] {false, true}) {
            shell("cmd uimode night " + (dark ? "yes" : "no"));
            String variant = "font " + scale + " " + (dark ? "dark" : "light");

            open(new Intent(context, MainActivity.class));
            audit("home", "Something happening now?", variant, found);

            open(EmergencyActivity.intent(context));
            audit("emergency", "Who to contact", variant, found);

            // The code word widget's own route (WidgetTapActivity hands lock.html#card to MainActivity).
            open(new Intent(context, WidgetTapActivity.class).setAction(WidgetData.ACTION)
                .putExtra(WidgetData.EXTRA, WidgetData.CODE_WORD));
            audit("lock", "Unlock", variant, found);

            shell("svc wifi disable");
            shell("svc data disable");
            try {
                open(new Intent(context, MainActivity.class));
                audit("offline", "You're offline", variant, found);
            } finally {
                shell("svc wifi enable");
                shell("svc data enable");
            }
        }
        String report = String.join("\n", found);
        Log.i(TAG, "font " + scale + ": " + found.size() + " findings\n" + report);
        assertEquals("Accessibility findings (font " + scale + "):\n" + report, 0, found.size());
    }

    private void open(Intent intent) {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
    }

    private void audit(String screen, String shows, String variant, List<String> found) throws Exception {
        long until = SystemClock.uptimeMillis() + 30_000;
        while (!shows(shows)) {
            assertTrue(screen + " did not show \"" + shows + "\"", SystemClock.uptimeMillis() < until);
            SystemClock.sleep(250);
        }
        SystemClock.sleep(1000); // Fonts and the text size settle.
        DisplayMetrics screenSize = context.getResources().getDisplayMetrics();
        Set<String> seen = new LinkedHashSet<>();
        String last = "";
        int unchanged = 0;
        for (int part = 0; part < 20 && unchanged < 2; part++) {
            AccessibilityNodeInfo root = ui.getRootInActiveWindow();
            if (root == null) { SystemClock.sleep(250); continue; }
            String picture = fingerprint(root);
            if (picture.equals(last)) {
                unchanged++;
            } else {
                unchanged = 0;
                last = picture;
                AccessibilityHierarchyAndroid hierarchy = AccessibilityHierarchyAndroid.newBuilder(root, context).build();
                for (AccessibilityHierarchyCheck check
                    : AccessibilityCheckPreset.getAccessibilityHierarchyChecksForPreset(AccessibilityCheckPreset.LATEST)) {
                    for (AccessibilityHierarchyCheckResult result : check.runCheckOnHierarchy(hierarchy)) {
                        AccessibilityCheckResultType type = result.getType();
                        if (type != AccessibilityCheckResultType.ERROR && type != AccessibilityCheckResultType.WARNING) {
                            continue;
                        }
                        String key = screen + "|" + check.getClass().getSimpleName() + "|" + label(result.getElement());
                        if (listed(key) || !seen.add(key)) continue;
                        found.add(variant + " " + type + " " + key + " | " + result.getMessage(Locale.UK)
                            + " | " + (result.getElement() == null ? "-" : result.getElement().getBoundsInScreen()));
                    }
                }
            }
            int x = screenSize.widthPixels / 2;
            shell("input swipe " + x + " " + (screenSize.heightPixels * 3 / 4) + " " + x + " "
                + (screenSize.heightPixels / 4) + " 400");
            SystemClock.sleep(600);
        }
    }

    private boolean shows(String text) {
        AccessibilityNodeInfo root = ui.getRootInActiveWindow();
        return root != null && !root.findAccessibilityNodeInfosByText(text).isEmpty();
    }

    /** What is on screen now: each visible node's text and place, to tell when a swipe moved nothing. */
    private static String fingerprint(AccessibilityNodeInfo node) {
        StringBuilder out = new StringBuilder();
        collect(node, out, 0);
        return out.toString();
    }

    private static void collect(AccessibilityNodeInfo node, StringBuilder out, int depth) {
        if (node == null || depth > 60) return;
        if (node.isVisibleToUser()) {
            android.graphics.Rect bounds = new android.graphics.Rect();
            node.getBoundsInScreen(bounds);
            out.append(node.getText()).append('@').append(bounds.toShortString()).append(';');
        }
        for (int i = 0; i < node.getChildCount(); i++) collect(node.getChild(i), out, depth + 1);
    }

    private static String label(ViewHierarchyElement element) {
        if (element == null) return "";
        CharSequence text = element.getText() != null ? element.getText().toString()
            : element.getContentDescription() != null ? element.getContentDescription().toString() : "";
        return text.toString();
    }

    private static boolean listed(String key) {
        for (String[] entry : LISTED) if (key.startsWith(entry[0])) return true;
        return false;
    }

    private String shell(String command) throws IOException {
        ParcelFileDescriptor output = ui.executeShellCommand(command);
        StringBuilder text = new StringBuilder();
        try (InputStream in = new FileInputStream(output.getFileDescriptor())) {
            byte[] buffer = new byte[4096];
            for (int read; (read = in.read(buffer)) > 0; ) text.append(new String(buffer, 0, read, StandardCharsets.UTF_8));
        } finally {
            output.close();
        }
        return text.toString();
    }
}
