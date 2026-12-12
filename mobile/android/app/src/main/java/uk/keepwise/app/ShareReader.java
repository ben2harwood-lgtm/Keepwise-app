package uk.keepwise.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.os.CancellationSignal;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Reads a shared picture once (capped and with a time limit), then shrinks it and turns it upright. No Activity, so
 * it is tested with Robolectric: a stalled provider, EXIF rotation, sizes. Runs off the main thread.
 */
final class ShareReader {
    /** Opens the shared picture; the signal cancels a provider call that is still opening. */
    interface Opener {
        InputStream open(CancellationSignal cancel) throws Exception;
    }

    private ShareReader() {}

    /**
     * The whole picture, or null if it is empty, bigger than MAX_INPUT_BYTES, cancelled, or not handed over within
     * timeoutMs (counted from before the provider is asked). Cancelling the signal from another thread (a newer
     * share) ends it at once.
     */
    static byte[] readCapped(Opener opener, CancellationSignal cancel, ScheduledExecutorService timer, long timeoutMs) {
        final AtomicReference<InputStream> open = new AtomicReference<>();
        cancel.setOnCancelListener(() -> {
            InputStream in = open.get();
            if (in != null) try { in.close(); } catch (Exception ignored) { }
        });
        // The timer only starts the cancel; a provider whose cancel blocks can't hold up the timer (or anything else).
        ScheduledFuture<?> watchdog = timer.schedule(() -> cancelInBackground(cancel), timeoutMs, TimeUnit.MILLISECONDS);
        try (InputStream in = opener.open(cancel); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            if (in == null || cancel.isCanceled()) return null;
            open.set(in);
            if (cancel.isCanceled()) return null;
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                if (Thread.currentThread().isInterrupted() || cancel.isCanceled()) return null;
                if (out.size() + n > ShareImage.MAX_INPUT_BYTES) return null;
                out.write(buf, 0, n);
            }
            return out.size() > 0 && !cancel.isCanceled() ? out.toByteArray() : null;
        } catch (Exception | OutOfMemoryError e) {
            // A big picture on a phone short of memory: treat it like any unreadable picture (the person is told).
            return null;
        } finally {
            watchdog.cancel(false);
        }
    }

    /**
     * Cancels on a throwaway thread. Cancelling closes the provider's stream and may call into the provider, either of
     * which can block; never do that on the main thread or the timer.
     */
    static void cancelInBackground(CancellationSignal cancel) {
        if (cancel == null) return;
        Thread thread = new Thread(cancel::cancel, "keepwise-share-cancel");
        thread.setDaemon(true);
        thread.start();
    }

    /** JPEG bytes: longest side at most MAX_SIDE, upright, or null for anything odd (too big, not a picture). */
    static byte[] shrink(byte[] input) {
        if (input == null || input.length == 0) return null;
        Bitmap bitmap = null;
        Bitmap upright = null;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(input, 0, input.length, bounds);
            if (!ShareImage.withinLimits(bounds.outWidth, bounds.outHeight)) return null;
            int orientation = ExifInterface.ORIENTATION_NORMAL;
            try {
                orientation = new ExifInterface(new ByteArrayInputStream(input))
                    .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            } catch (Exception e) {
                // No readable EXIF (screenshots, PNGs): keep it as it is.
            }
            if (Thread.currentThread().isInterrupted()) return null;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = ShareImage.sampleSize(bounds.outWidth, bounds.outHeight);
            bitmap = BitmapFactory.decodeByteArray(input, 0, input.length, opts);
            if (bitmap == null) return null;
            float scale = ShareImage.scaleFor(bitmap.getWidth(), bitmap.getHeight());
            Matrix matrix = new Matrix();
            matrix.postScale(scale, scale);
            orient(matrix, orientation);
            upright = matrix.isIdentity() ? bitmap : Bitmap.createBitmap(bitmap, 0, 0, bitmap.getWidth(), bitmap.getHeight(), matrix, true);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!upright.compress(Bitmap.CompressFormat.JPEG, ShareImage.JPEG_QUALITY, out)) return null;
            return out.toByteArray();
        } catch (Exception | OutOfMemoryError e) {
            return null;
        } finally {
            if (upright != null && upright != bitmap) upright.recycle();
            if (bitmap != null) bitmap.recycle();
        }
    }

    /** Camera photos are stored sideways with an EXIF note saying which way is up; JPEG output drops that note. */
    static void orient(Matrix m, int orientation) {
        switch (orientation) {
            case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_180: m.postRotate(180); break;
            case ExifInterface.ORIENTATION_FLIP_VERTICAL: m.postScale(1, -1); break;
            case ExifInterface.ORIENTATION_TRANSPOSE: m.postRotate(90); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_90: m.postRotate(90); break;
            case ExifInterface.ORIENTATION_TRANSVERSE: m.postRotate(270); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_270: m.postRotate(270); break;
            default: break;
        }
    }
}
