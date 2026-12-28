package uk.keepwise.app;

import android.app.Activity;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * A plain native screen for when a web view can't help (J01-1, J01-2): lines of text and buttons, nothing else.
 * Callers pass only wording the app already uses elsewhere.
 */
final class NativeScreen {
    private final Activity activity;
    private final LinearLayout list;
    final View root;

    NativeScreen(Activity activity) {
        this(activity, true);
    }

    /** scrolls false: a fixed block sized to its content (J01-1 S3: the 999 header that never scrolls away). */
    NativeScreen(Activity activity, boolean scrolls) {
        this.activity = activity;
        list = new LinearLayout(activity);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = dp(24);
        list.setPadding(pad, pad, pad, pad);
        if (scrolls) {
            ScrollView scroll = new ScrollView(activity);
            scroll.setFillViewport(true);
            scroll.addView(list);
            root = scroll;
        } else {
            root = list;
        }
        root.setFitsSystemWindows(true);
        TypedValue background = new TypedValue();
        if (activity.getTheme().resolveAttribute(android.R.attr.colorBackground, background, true)) {
            root.setBackgroundColor(background.data);
        }
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }

    NativeScreen text(String words, int sp) {
        if (words == null) return this;
        TextView line = new TextView(activity);
        line.setText(words);
        line.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        line.setGravity(Gravity.CENTER);
        line.setPadding(0, 0, 0, dp(16));
        list.addView(line);
        return this;
    }

    NativeScreen button(String words, Runnable action) {
        Button button = new Button(activity);
        button.setText(words);
        button.setAllCaps(false);
        button.setMinHeight(dp(56));
        button.setOnClickListener(v -> action.run());
        LinearLayout.LayoutParams fit = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        fit.bottomMargin = dp(8);
        list.addView(button, fit);
        return this;
    }

    View view() { return root; }
}
