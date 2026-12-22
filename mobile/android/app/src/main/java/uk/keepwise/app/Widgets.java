package uk.keepwise.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDateTime;

/**
 * A5 Home Screen widgets: drawing them and their taps. No network, no account, nothing from the household plan.
 * Each tap is an explicit, immutable intent to MainActivity, which opens one of three fixed bundled pages
 * (WidgetData.page). Who to contact goes to the offline help page, where a number opens the phone's dialer
 * to confirm the call (KeepWise can't place calls). The code word widget has no word to show: it opens the lock page.
 */
final class Widgets {
    private static final String PREFS = "keepwise_widgets";

    private Widgets() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void saveCheckIn(Context context, String choice) {
        prefs(context).edit().putString(WidgetData.KEY, WidgetData.stored(choice)).apply();
    }

    static String checkIn(Context context) {
        return WidgetData.stored(prefs(context).getString(WidgetData.KEY, WidgetData.OFF));
    }

    /** The tap for one widget. Its own request code, so the three never replace each other. */
    static PendingIntent open(Context context, String widget, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(WidgetData.ACTION)
            .putExtra(WidgetData.EXTRA, widget)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, requestCode, intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /**
     * The bundled page a widget tap asks for, or null if this Intent isn't a widget tap. Used once: the Activity's
     * kept Intent loses the action and extra, so it can't reopen the page later.
     */
    static String take(Intent intent) {
        if (intent == null || !WidgetData.ACTION.equals(intent.getAction())) return null;
        String page;
        try {
            page = WidgetData.page(intent.getStringExtra(WidgetData.EXTRA));
            intent.removeExtra(WidgetData.EXTRA);
        } catch (RuntimeException unreadable) {
            // Another app can send this action too; extras it can't unparcel open nothing.
            page = null;
        }
        intent.setAction(null);
        return page;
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

    static RemoteViews checkInViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_check_in);
        String title = context.getString(R.string.widget_check_in);
        int days = WidgetData.daysUntil(checkIn(context), LocalDateTime.now());
        String spoken;
        if (days < 0) {
            // No reminder on this phone: like the home ring, no count. A tap still opens the check-in.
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

    /** Redraw the check-in widgets after the app changes the reminder. The other two never change. */
    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CheckInWidget.class));
        if (ids != null && ids.length > 0) manager.updateAppWidget(ids, checkInViews(context));
    }
}
