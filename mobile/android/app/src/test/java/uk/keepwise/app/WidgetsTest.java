package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;

import android.content.Context;
import android.content.Intent;
import androidx.test.core.app.ApplicationProvider;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** J09-12: the widget tap hand-off (J09-5), a malformed preference (J09-7) and the schedule's end (J09-8). */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class WidgetsTest {
    private static Context context() { return ApplicationProvider.getApplicationContext(); }

    private static Intent fromAnotherApp(String widget) {
        return new Intent(WidgetData.ACTION).putExtra(WidgetData.EXTRA, widget);
    }

    @Test
    public void anotherAppsWidgetActionOpensNothing() {
        Intent intent = fromAnotherApp(WidgetData.CONTACT);
        assertNull(Widgets.take(intent));
        // And nothing is left on the kept Intent to reopen a page later.
        assertNull(intent.getAction());
        assertFalse(intent.hasExtra(WidgetData.EXTRA));
    }

    @Test
    public void theHandOffFromTheWidgetEntryPointOpensItsPageOnce() {
        Widgets.handOff("emergency.html");
        // The page comes from the hand-off, whatever extra the Intent carries.
        assertEquals("emergency.html", Widgets.take(fromAnotherApp(WidgetData.CHECK_IN)));
        assertNull(Widgets.take(fromAnotherApp(WidgetData.CHECK_IN)));
        // Not a widget tap: the hand-off is left for the tap it belongs to.
        Widgets.handOff("check-in.html");
        assertNull(Widgets.take(new Intent(Intent.ACTION_MAIN)));
        assertEquals("check-in.html", Widgets.take(new Intent(WidgetData.ACTION)));
    }

    @Test
    public void aStoredValueOfAnotherTypeCountsAsOffAndIsCleared() {
        context().getSharedPreferences("keepwise_widgets", Context.MODE_PRIVATE).edit().putInt(WidgetData.KEY, 3).commit();
        assertEquals(WidgetData.OFF, Widgets.checkIn(context()));
        assertFalse(context().getSharedPreferences("keepwise_widgets", Context.MODE_PRIVATE).contains(WidgetData.KEY));
    }

    @Test
    public void theScheduleEndIsKeptWithAReminderAndDroppedWithOff() {
        long until = 1_830_000_000_000L;
        Widgets.saveCheckIn(context(), "monthly", until);
        assertEquals("monthly", Widgets.checkIn(context()));
        assertEquals(Instant.ofEpochMilli(until).atZone(ZoneId.systemDefault()).toLocalDateTime(),
            Widgets.lastReminder(context()));
        Widgets.saveCheckIn(context(), "off", until);
        assertEquals(WidgetData.OFF, Widgets.checkIn(context()));
        assertNull(Widgets.lastReminder(context()));
        // A malformed end counts as none: no count.
        context().getSharedPreferences("keepwise_widgets", Context.MODE_PRIVATE).edit().putString(WidgetData.UNTIL, "soon").commit();
        LocalDateTime none = Widgets.lastReminder(context());
        assertNull(none);
    }

    @Test
    @Config(sdk = 35)
    public void noCountWhereTheHostDoesNotSay() {
        assertFalse(Widgets.onHomeScreen(context(), null));
        assertFalse(Widgets.onHomeScreen(context(), new android.os.Bundle()));
    }

    @Test
    public void theReminderTokenIsMadeOnceAndOnlyItMatches() {
        android.content.SharedPreferences prefs = context().getSharedPreferences("token_test", Context.MODE_PRIVATE);
        assertFalse(ReminderToken.matches(prefs, ""));
        String token = ReminderToken.get(prefs);
        assertEquals(token, ReminderToken.get(prefs));
        org.junit.Assert.assertTrue(ReminderToken.matches(prefs, token));
        // A forged reminder action: no token, or a guess.
        assertFalse(ReminderToken.matches(prefs, null));
        assertFalse(ReminderToken.matches(prefs, "0123456789abcdef0123456789abcdef"));
    }

    @Test
    public void aForgedReminderIntentLosesThePluginsExtrasBeforeThePluginSeesIt() {
        android.content.SharedPreferences prefs = context().getSharedPreferences("screen_test", Context.MODE_PRIVATE);
        String token = ReminderToken.get(prefs);

        // S2: another app sends the exported launcher a notification action: no token, a wrong one, or none at all.
        for (String forged : new String[] {
            "{\"id\":1001,\"extra\":{\"at\":1}}",
            "{\"id\":1001,\"extra\":{\"token\":\"0123456789abcdef0123456789abcdef\"}}",
            "not json",
            null }) {
            Intent intent = new Intent(Intent.ACTION_MAIN)
                .putExtra(ReminderToken.ID_EXTRA, 1001)
                .putExtra(ReminderToken.ACTION_EXTRA, "tap");
            if (forged != null) intent.putExtra(ReminderToken.OBJECT_EXTRA, forged);
            assertFalse(ReminderToken.screen(prefs, intent));
            assertFalse(intent.hasExtra(ReminderToken.ID_EXTRA));
            assertFalse(intent.hasExtra(ReminderToken.OBJECT_EXTRA));
            assertFalse(intent.hasExtra(ReminderToken.ACTION_EXTRA));
        }

        // A real reminder tap carries this install's token and keeps its extras for the plugin.
        Intent real = new Intent(Intent.ACTION_MAIN)
            .putExtra(ReminderToken.ID_EXTRA, 1001)
            .putExtra(ReminderToken.OBJECT_EXTRA, "{\"id\":1001,\"extra\":{\"at\":1,\"token\":\"" + token + "\"}}");
        org.junit.Assert.assertTrue(ReminderToken.screen(prefs, real));
        org.junit.Assert.assertTrue(real.hasExtra(ReminderToken.ID_EXTRA));

        // An ordinary launch is left alone.
        Intent launch = new Intent(Intent.ACTION_MAIN).putExtra("other", 1);
        assertFalse(ReminderToken.screen(prefs, launch));
        org.junit.Assert.assertTrue(launch.hasExtra("other"));
    }
}
