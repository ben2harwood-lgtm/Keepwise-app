package uk.keepwise.app;

import static org.junit.Assert.*;

import android.os.CancellationSignal;
import java.io.ByteArrayInputStream;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowSystemClock;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class ShareReadsTest {
    // Capture the watchdog and advance elapsed time explicitly. The eight workers are real.
    private final BlockingQueue<Runnable> ui = new LinkedBlockingQueue<>();
    private final List<String> notes = new ArrayList<>();
    private final List<String> delivered = new ArrayList<>();
    private final CountDownLatch release = new CountDownLatch(1);
    private final BlockingQueue<Runnable> cancellations = new LinkedBlockingQueue<>();
    private Runnable timeout;
    private final ScheduledThreadPoolExecutor timer = new ScheduledThreadPoolExecutor(1) {
        @Override public ScheduledFuture<?> schedule(Runnable task, long delay, TimeUnit unit) {
            if (unit.toMillis(delay) == 15_000) cancellations.add(task);
            if (unit.toMillis(delay) == 16_000) timeout = task;
            return super.schedule(task, 1, TimeUnit.DAYS);
        }
    };
    private final MainActivity.ShareReads reads = new MainActivity.ShareReads(timer) {
        @Override void runOnUiThread(Runnable action) { ui.add(action); }
        @Override void showHomeNote(String note) { notes.add(note); }
    };

    @After public void stop() throws Exception {
        release.countDown();
        reads.close();
        assertTrue(reads.shareWorker.awaitTermination(5, TimeUnit.SECONDS));
    }

    private Runnable nextCallback() throws Exception {
        Runnable task = ui.poll(5, TimeUnit.SECONDS);
        assertNotNull("missing UI callback", task);
        return task;
    }

    private CancellationSignal stall() throws Exception {
        BlockingQueue<CancellationSignal> entered = new LinkedBlockingQueue<>();
        reads.replace(null);
        reads.submit(signal -> {
            ShareReader.readCapped(cancel -> {
                entered.add(cancel);
                while (true) {
                    try { release.await(); break; }
                    catch (InterruptedException ignored) { /* provider ignores interruption too */ }
                }
                return new ByteArrayInputStream(new byte[] { 1 });
            }, signal, timer, ShareImage.READ_TIMEOUT_MS);
            // Even a worker returning a usable result after cancellation cannot deliver.
            return "late picture";
        }, delivered::add);
        CancellationSignal signal = entered.poll(5, TimeUnit.SECONDS);
        assertNotNull("provider did not start", signal);
        return signal;
    }

    @Test public void uncooperativeProviderFailsAtSixteenSecondsAndLateResultIsDropped() throws Exception {
        CancellationSignal signal = stall();
        assertNotNull("expected a 16 second reporting watchdog", timeout);
        ShadowSystemClock.advanceBy(Duration.ofSeconds(15));
        cancellations.remove().run();
        for (int i = 0; i < 500 && !signal.isCanceled(); i++) Thread.sleep(10);
        assertTrue("the provider ignored cancellation", signal.isCanceled());
        assertTrue(ui.isEmpty());
        ShadowSystemClock.advanceBy(Duration.ofMillis(999));
        assertTrue(notes.isEmpty());
        ShadowSystemClock.advanceBy(Duration.ofMillis(1));
        timeout.run();
        nextCallback().run();
        assertEquals(List.of("share-failed"), notes);
        release.countDown();
        nextCallback().run();
        assertTrue(delivered.isEmpty());
        assertEquals(1, notes.size());
        assertTrue(signal.isCanceled());
    }

    @Test public void overdueCallbackWinsEvenIfWorkerFinishedWhileUiWasBusy() throws Exception {
        stall();
        ShadowSystemClock.advanceBy(Duration.ofSeconds(16));
        timeout.run();
        Runnable overdue = nextCallback();
        release.countDown();
        Runnable result = nextCallback();
        reads.shareWorker.shutdown();
        assertTrue(reads.shareWorker.awaitTermination(5, TimeUnit.SECONDS));
        overdue.run();
        result.run();
        assertEquals(List.of("share-failed"), notes);
        assertTrue(delivered.isEmpty());
    }

    @Test public void resultQueuedBeforeWatchdogCannotDeliverAfterReadDeadline() throws Exception {
        reads.replace(null);
        reads.submit(signal -> "picture", delivered::add);
        Runnable result = nextCallback();
        ShadowSystemClock.advanceBy(Duration.ofSeconds(16));
        result.run();
        timeout.run();
        nextCallback().run();
        assertEquals(List.of("share-failed"), notes);
        assertTrue(delivered.isEmpty());
    }

    @Test public void ninthShareReportsFailureWhileEightProvidersIgnoreCancellation() throws Exception {
        for (int i = 0; i < 8; i++) stall();
        assertTrue(notes.isEmpty());
        reads.replace(null);
        reads.submit(signal -> "ninth", delivered::add);
        assertEquals(List.of("share-failed"), notes);
        reads.shareWorker.setKeepAliveTime(1, TimeUnit.MILLISECONDS);
        release.countDown();
        for (int i = 0; i < 8; i++) nextCallback().run();
        assertTrue(delivered.isEmpty());
        assertEquals(1, notes.size());
        // A posted callback can precede the worker becoming idle.
        for (int i = 0; i < 500 && reads.shareWorker.getPoolSize() > 0; i++) Thread.sleep(10);
        assertEquals(0, reads.shareWorker.getPoolSize());
        reads.replace(null);
        reads.submit(signal -> "retry", delivered::add);
        nextCallback().run();
        assertEquals(List.of("retry"), delivered);
    }
}
