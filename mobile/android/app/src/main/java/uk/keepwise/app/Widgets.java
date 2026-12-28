package uk.keepwise.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * A5 Home Screen widgets: drawing them and their taps. No network, no account, nothing from the household plan.
 * Each tap is an explicit, immutable intent to the private WidgetTapActivity, which hands one of three fixed bundled
 * pages (WidgetData.page) to MainActivity inside the process (J09-5). Who to contact goes to the offline help page, where a number opens the phone's dialer
 * to confirm the call (KeepWise can't place calls). The code word widget has no word to show: it opens the lock page.
 */
final class Widgets {
    private static final String PREFS = "keepwise_widgets";

    private Widgets() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** J09-8: the choice, and for a reminder, when the last one actually scheduled is due (off: none). */
    static void saveCheckIn(Context context, String choice, long until) {
        String stored = WidgetData.stored(choice);
        SharedPreferences.Editor edit = prefs(context).edit().putString(WidgetData.KEY, stored);
        if (WidgetData.OFF.equals(stored) || until <= 0) edit.remove(WidgetData.UNTIL);
        else edit.putLong(WidgetData.UNTIL, until);
        edit.apply();
    }

    /** J09-8: when the last scheduled reminder is due, on this phone's clock, or null if none is known. */
    static LocalDateTime lastReminder(Context context) {
        Object raw;
        try {
            raw = prefs(context).getAll().get(WidgetData.UNTIL);
        } catch (RuntimeException unreadable) {
            raw = null;
        }
        long until = WidgetData.lastReminder(raw);
        return until > 0 ? Instant.ofEpochMilli(until).atZone(ZoneId.systemDefault()).toLocalDateTime() : null;
    }

    static String checkIn(Context context) {
        // J09-7: read the raw value. getString would throw ClassCastException on a value of another type and stop
        // every widget redraw; anything that isn't one of the three choices counts as off and is cleared.
        SharedPreferences prefs = prefs(context);
        Object raw;
        try {
            raw = prefs.getAll().get(WidgetData.KEY);
        } catch (RuntimeException unreadable) {
            raw = null;
        }
        String choice = WidgetData.stored(raw);
        if (raw != null && !choice.equals(raw)) prefs.edit().remove(WidgetData.KEY).apply();
        return choice;
    }

    /** The tap for one widget. Its own request code, so the three never replace each other. */
    static PendingIntent open(Context context, String widget, int requestCode) {
        Intent intent = new Intent(context, WidgetTapActivity.class)
            .setAction(WidgetData.ACTION)
            .putExtra(WidgetData.EXTRA, widget)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, requestCode, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    // J09-5: the page the private WidgetTapActivity is handing to MainActivity. Only code in this process can set it.
    private static String handOffPage;
    private static long handOffAt;

    /** Called by WidgetTapActivity just before it opens MainActivity. */
    static synchronized void handOff(String page) {
        handOffPage = page;
        handOffAt = SystemClock.elapsedRealtime();
    }

    private static synchronized String takeHandOff() {
        String page = handOffPage;
        handOffPage = null;
        return page != null && WidgetData.freshHandOff(SystemClock.elapsedRealtime() - handOffAt) ? page : null;
    }

    /**
     * The bundled page a widget tap asks for, or null if this Intent isn't a widget tap. The page comes only from the
     * in-process hand-off (J09-5): the action alone opens nothing, and any extra in the Intent is ignored, so another
     * app addressing the exported MainActivity can't choose a page. Used once: the Activity's kept Intent loses the
     * action and extra, so it can't reopen the page later.
     */
    static String take(Intent intent) {
        if (intent == null || !WidgetData.ACTION.equals(intent.getAction())) return null;
        try {
            intent.removeExtra(WidgetData.EXTRA);
        } catch (RuntimeException unreadable) {
            // Extras another app sent that can't be unparcelled: nothing to keep anyway.
        }
        intent.setAction(null);
        return takeHandOff();
    }

    /** A widget that only names where it goes: Who to contact, and the code word card. */
    static RemoteViews label(Context context, int text, int icon, String widget, int requestCode) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_label);
        String title = context.getString(text);
        views.setTextViewText(R.id.widget_title, title);
        views.setImageViewResource(R.id.widget_icon, icon);
        views.setContentDescription(R.id.widget_root, title);
        views.setOnClickPendingIntent(R.id.widget_root, open(context, widget, requestCode));
        return views;
    }

    static RemoteViews checkInViews(Context context, boolean showCount) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_check_in);
        String title = context.getString(R.string.widget_check_in);
        int days = showCount ? WidgetData.daysUntil(checkIn(context), LocalDateTime.now(), lastReminder(context)) : -1;
        String spoken;
        if (days < 0) {
            // No reminder on this phone, or none left in the schedule (J09-8): like the home ring, no count. A tap
            // still opens the check-in.
            views.setViewVisibility(R.id.widget_count, View.GONE);
            views.setViewVisibility(R.id.widget_unit, View.GONE);
            spoken = title;
        } else {
            String unit = context.getString(days == 1 ? R.string.widget_day : R.string.widget_days);
            views.setTextViewText(R.id.widget_count, String.valueOf(days));
            views.setTextViewText(R.id.widget_unit, unit);
            views.setViewVisibility(R.id.widget_count, View.VISIBLE);
            views.setViewVisibility(R.id.widget_unit, View.VISIBLE);
            spoken = title + ", " + days + " " + unit;
        }
        views.setTextViewText(R.id.widget_title, title);
        views.setContentDescription(R.id.widget_root, spoken);
        views.setOnClickPendingIntent(R.id.widget_root, open(context, WidgetData.CHECK_IN, 2));
        return views;
    }

    /**
     * J01-11: the count shows only where the widget is certainly not on a lock screen or hub (WidgetData.countSafe):
     * the host must say Home Screen, and the device must be one where the widget can't be on a lock screen or hub.
     * Otherwise, or if the host doesn't say, the label only: the reminder timing stays private.
     */
    static boolean onHomeScreen(Context context, Bundle options) {
        int category = options == null ? -1 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY, -1);
        int smallest = context.getResources().getConfiguration().smallestScreenWidthDp;
        return WidgetData.countSafe(Build.VERSION.SDK_INT, smallest, category);
    }

    /** Draw these check-in widgets, each with a count only if it is on a Home Screen (J01-11). */
    static void drawCheckIn(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null) return;
        for (int id : ids) manager.updateAppWidget(id, checkInViews(context, onHomeScreen(context, manager.getAppWidgetOptions(id))));
    }

    /** Redraw the check-in widgets after the app changes the reminder. The other two never change. */
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CheckInWidget.class));
        drawCheckIn(context, manager, ids);
    }
}
