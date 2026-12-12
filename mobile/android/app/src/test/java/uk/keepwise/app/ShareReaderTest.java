package uk.keepwise.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.ExifInterface;
import android.os.CancellationSignal;
import android.os.OperationCanceledException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.file.Files;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/** The Android share reader on Robolectric: stalled providers, newer shares, caps, EXIF rotation and sizes. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class ShareReaderTest {
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();

    @After
    public void stop() {
        timer.shutdownNow();
    }

    /** A provider that never answers until it is cancelled, like a cloud photo that never downloads. */
    private static ShareReader.Opener stallsOnOpen(CountDownLatch released) {
        return signal -> {
            while (!signal.isCanceled()) {
                if (released.await(10, TimeUnit.MILLISECONDS)) break;
            }
            signal.throwIfCanceled();
            return new ByteArrayInputStream(new byte[] { 1 });
        };
    }

    /** A provider that opens, sends a little, then stalls mid-read. */
    private static ShareReader.Opener stallsMidRead() {
        return signal -> new InputStream() {
            private boolean sent = false;
            private volatile boolean closed = false;
            @Override public int read() { return -1; }
            @Override public int read(byte[] b, int off, int len) throws java.io.IOException {
                if (!sent) { sent = true; b[off] = 1; return 1; }
                while (!closed) {
                    try { Thread.sleep(10); } catch (InterruptedException e) { throw new java.io.IOException(e); }
                }
                throw new java.io.IOException("closed");
            }
            @Override public void close() { closed = true; }
        };
    }

    @Test(timeout = 5_000)
    public void aProviderStalledOnOpenIsCutOffAfterTheTimeLimit() {
        long start = System.nanoTime();
        assertNull(ShareReader.readCapped(stallsOnOpen(new CountDownLatch(1)), new CancellationSignal(), timer, 200));
        long ms = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);
        assertTrue("took " + ms + " ms", ms >= 150 && ms < 2_000);
    }

    @Test(timeout = 5_000)
    public void aProviderStalledMidReadIsCutOff() {
        assertNull(ShareReader.readCapped(stallsMidRead(), new CancellationSignal(), timer, 200));
    }

    @Test(timeout = 5_000)
    public void aNewerShareCancelsAStalledReadAtOnce() throws Exception {
        CancellationSignal cancel = new CancellationSignal();
        timer.schedule(cancel::cancel, 50, TimeUnit.MILLISECONDS); // what openShared does for a newer share
        long start = System.nanoTime();
        assertNull(ShareReader.readCapped(stallsOnOpen(new CountDownLatch(1)), cancel, timer, 60_000));
        assertTrue(TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start) < 2_000);
    }

    @Test
    public void readsAWholeSmallPictureOnce() {
        byte[] data = new byte[300_000];
        for (int i = 0; i < data.length; i++) data[i] = (byte) i;
        int[] opens = { 0 };
        byte[] read = ShareReader.readCapped(signal -> { opens[0]++; return new ByteArrayInputStream(data); }, new CancellationSignal(), timer, 5_000);
        assertArrayEquals(data, read);
        assertEquals(1, opens[0]);
    }

    @Test
    public void refusesEmptyOrOversizedInput() {
        assertNull(ShareReader.readCapped(signal -> new ByteArrayInputStream(new byte[0]), new CancellationSignal(), timer, 5_000));
        InputStream endless = new InputStream() {
            @Override public int read() { return 0; }
            @Override public int read(byte[] b, int off, int len) { return len; }
        };
        assertNull(ShareReader.readCapped(signal -> endless, new CancellationSignal(), timer, 30_000));
        assertNull(ShareReader.readCapped(signal -> { throw new OperationCanceledException(); }, new CancellationSignal(), timer, 5_000));
    }

    @Test
    public void runningOutOfMemoryIsAnUnreadablePicture() {
        InputStream greedy = new InputStream() {
            @Override public int read() { return 0; }
            @Override public int read(byte[] b, int off, int len) { throw new OutOfMemoryError("test"); }
        };
        assertNull(ShareReader.readCapped(signal -> greedy, new CancellationSignal(), timer, 5_000));
    }

    private static byte[] jpeg(int width, int height) {
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        bitmap.eraseColor(Color.WHITE);
        // A dark block in the top-left corner shows which way up the result is.
        for (int y = 0; y < height / 4; y++) for (int x = 0; x < width / 4; x++) bitmap.setPixel(x, y, Color.BLACK);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.JPEG, 90, out);
        return out.toByteArray();
    }

    private static byte[] withOrientation(byte[] jpeg, int orientation) throws Exception {
        File file = File.createTempFile("kwshare", ".jpg");  // the prefix needs 3+ characters
        try {
            try (FileOutputStream out = new FileOutputStream(file)) { out.write(jpeg); }
            ExifInterface exif = new ExifInterface(file.getAbsolutePath());
            exif.setAttribute(ExifInterface.TAG_ORIENTATION, Integer.toString(orientation));
            exif.saveAttributes();
            return Files.readAllBytes(file.toPath());
        } finally {
            file.delete();
        }
    }

    private static Bitmap decode(byte[] jpeg) {
        Bitmap bitmap = BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length);
        assertNotNull(bitmap);
        return bitmap;
    }

    @Test
    public void aBigPhotoIsShrunkToTheAgreedSize() {
        Bitmap out = decode(ShareReader.shrink(jpeg(4000, 3000)));
        assertEquals(2000, out.getWidth());
        assertEquals(1500, out.getHeight());
    }

    @Test
    public void aScreenshotAlreadySmallEnoughKeepsItsSize() {
        Bitmap out = decode(ShareReader.shrink(jpeg(1179, 1800)));
        assertEquals(1179, out.getWidth());
        assertEquals(1800, out.getHeight());
    }

    @Test
    public void aSidewaysCameraPhotoComesOutUpright() throws Exception {
        // Stored 3000 × 1500 with "rotate 90" in EXIF: upright it is 1000 × 2000 after shrinking.
        Bitmap out = decode(ShareReader.shrink(withOrientation(jpeg(3000, 1500), ExifInterface.ORIENTATION_ROTATE_90)));
        assertEquals(1000, out.getWidth());
        assertEquals(2000, out.getHeight());
        // Rotating 90° clockwise moves the stored top-left block to the top-right.
        assertTrue(Color.red(out.getPixel(out.getWidth() - 20, 20)) < 80);
        assertTrue(Color.red(out.getPixel(20, 20)) > 180);
    }

    @Test
    public void anExtremeShapeNeverBecomesZeroWide() {
        byte[] out = ShareReader.shrink(jpeg(4, 4500));
        assertNotNull(out);
        Bitmap bitmap = decode(out);
        assertTrue(bitmap.getWidth() >= 1);
        assertEquals(2000, bitmap.getHeight());
    }

    @Test
    public void notAPictureGivesNothing() {
        assertNull(ShareReader.shrink(new byte[] { 1, 2, 3, 4 }));
        assertNull(ShareReader.shrink(null));
        assertNull(ShareReader.shrink(new byte[0]));
    }
}
