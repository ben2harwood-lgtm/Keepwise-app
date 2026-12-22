package uk.keepwise.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** A5: days until the next family check-in reminder, worked out on the phone from the reminder choice. */
public class CheckInWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        manager.updateAppWidget(ids, Widgets.checkInViews(context));
    }
}
