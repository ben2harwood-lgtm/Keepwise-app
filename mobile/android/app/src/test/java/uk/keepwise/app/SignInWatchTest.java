package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** Q02 J01-1: a change of signed-in account is noticed from the sign-in cookies; an hourly renewal is not one. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class SignInWatchTest {
    private static String token(String sub, long iat) {
        Base64.Encoder url = Base64.getUrlEncoder().withoutPadding();
        String claims = "{\"sub\":\"" + sub + "\",\"iat\":" + iat + "}";
        return url.encodeToString("{}".getBytes(StandardCharsets.UTF_8)) + "." +
            url.encodeToString(claims.getBytes(StandardCharsets.UTF_8)) + ".sig" + iat;
    }

    private static String cookies(String session, String renew) {
        StringBuilder header = new StringBuilder("other=1");
        if (session != null) header.append("; kw_adult_session=").append(session);
        if (renew != null) header.append("; kw_adult_renew=").append(renew);
        return header.toString();
    }

    @Test
    public void signInSignOutAndAnotherAdultAreChanges() {
        SignInWatch watch = new SignInWatch();
        assertFalse("the first look is the starting point", watch.changed(cookies(null, null)));
        assertTrue("signed in", watch.changed(cookies(token("adult-a", 1), null)));
        assertFalse(watch.changed(cookies(token("adult-a", 1), null)));
        assertTrue("another adult", watch.changed(cookies(token("adult-b", 2), "r2")));
        assertTrue("signed out", watch.changed(cookies(null, null)));
        assertFalse("no cookies at all is signed out, as before", watch.changed(null));
    }

    @Test
    public void anHourlyRenewalIsNotAChange() {
        SignInWatch watch = new SignInWatch();
        watch.changed(cookies(token("adult-a", 1), "renew-1"));
        // Both cookies get new values for the same adult.
        assertFalse(watch.changed(cookies(token("adult-a", 3601), "renew-2")));
        // The session ran out and the next page renews it: only the renewal cookie, nothing can be told.
        assertFalse(watch.changed(cookies(null, "renew-2")));
        assertFalse(watch.changed(cookies(token("adult-a", 7201), "renew-3")));
    }

    @Test
    public void onlyAHashOfTheAccountIsKept() {
        String hash = SignInWatch.account(token("adult-a", 1), null);
        assertEquals(64, hash.length());
        assertFalse(hash.contains("adult-a"));
        assertEquals(hash, SignInWatch.account(token("adult-a", 99), "x"));
        assertNull(SignInWatch.account(null, "renew"));
        assertEquals("adult-a", SignInWatch.subject(token("adult-a", 1)));
        assertNull(SignInWatch.subject("not-a-token"));
        assertNull(SignInWatch.cookieValue("a=1; kw_adult_session_x=2", "kw_adult_session"));
        assertEquals("2", SignInWatch.cookieValue("a=1; kw_adult_session=2", "kw_adult_session"));
    }

    @Test
    public void noSessionToSessionAndSessionToNoSessionAreBothChanges() {
        SignInWatch watch = new SignInWatch();
        watch.changed(cookies(null, null));
        assertTrue("sign-in: no session to session", watch.changed(cookies(token("adult-a", 1), null)));
        assertTrue("sign-out or expiry: session to no session", watch.changed(cookies(null, null)));
        assertTrue("signed in again", watch.changed(cookies(token("adult-a", 2), "renew-1")));
        // Sign-out clears the renewal cookie too, so a kept sign-in that ends is a change as well.
        assertTrue("a kept sign-in signed out", watch.changed(cookies(null, null)));
        // Starting signed in: a sign-out or expiry from the first look is a change.
        SignInWatch fromSignedIn = new SignInWatch();
        fromSignedIn.changed(cookies(token("adult-a", 1), null));
        assertTrue(fromSignedIn.changed(cookies(null, null)));
        // Empty values (a cookie being cleared) count as no session.
        SignInWatch cleared = new SignInWatch();
        cleared.changed(cookies(token("adult-a", 1), "renew-1"));
        assertTrue(cleared.changed(cookies("", "")));
    }

    /** The app's preferences, as SignInWatch sees them. */
    private static final class Prefs implements SignInWatch.Memory {
        final Map<String, String> values = new HashMap<>();
        @Override public String get(String key) { return values.get(key); }
        @Override public void put(String key, String value) { values.put(key, value); }
        @Override public void remove(String key) { values.remove(key); }
    }

    /** One run of the app: a fresh watch over the same preferences, its first look, and the commit after a change. */
    private static boolean start(Prefs prefs, String cookies) {
        SignInWatch watch = new SignInWatch(prefs);
        boolean changed = watch.changed(cookies);
        if (changed) watch.commit();
        return changed;
    }

    @Test
    public void theFirstStartEverRecordsTheAccountAndClearsNothing() {
        Prefs prefs = new Prefs();
        assertFalse(start(prefs, cookies(token("adult-a", 1), null)));
        String mark = prefs.values.get(SignInWatch.MARK);
        assertEquals(64, mark.length());
        assertEquals(32, prefs.values.get(SignInWatch.SALT).length());
        assertEquals(SignInWatch.mark(prefs.values.get(SignInWatch.SALT), "adult-a"), mark);
        // Only a salted hash of the account id: never the cookie, the token or the id itself.
        for (String value : prefs.values.values()) {
            assertFalse(value.contains("adult-a"));
            assertFalse(value.contains("sig1"));
        }
        assertFalse("not the unsalted in-memory hash", mark.equals(SignInWatch.account(token("adult-a", 1), null)));
        assertFalse("the same adult next time, after a renewal", start(prefs, cookies(token("adult-a", 3601), "r")));
        // A first start ever signed out stores nothing.
        Prefs signedOut = new Prefs();
        assertFalse(start(signedOut, cookies(null, null)));
        assertNull(signedOut.values.get(SignInWatch.MARK));
    }

    @Test
    public void anotherAccountWhileClosedIsAChange() {
        Prefs prefs = new Prefs();
        start(prefs, cookies(token("adult-a", 1), null));
        assertTrue(start(prefs, cookies(token("adult-b", 2), null)));
        assertEquals(SignInWatch.mark(prefs.values.get(SignInWatch.SALT), "adult-b"), prefs.values.get(SignInWatch.MARK));
        assertFalse(start(prefs, cookies(token("adult-b", 9), null)));
    }

    @Test
    public void aSignedOutStartWithAMarkStoredClearsThenForgetsIt() {
        Prefs prefs = new Prefs();
        start(prefs, cookies(token("adult-a", 1), null));
        SignInWatch watch = new SignInWatch(prefs);
        assertTrue("the sign-in ran out or ended while closed", watch.changed(cookies(null, null)));
        assertTrue("kept until the clearing is done", prefs.values.containsKey(SignInWatch.MARK));
        watch.commit();
        assertFalse(prefs.values.containsKey(SignInWatch.MARK));
        assertFalse("signed out again: nothing to clear", start(prefs, cookies(null, null)));
        // Signed in again later, with no mark left: the last account is unknown, so it counts as a change.
        assertTrue(start(prefs, cookies(token("adult-a", 5), null)));
        // Only the renewal cookie: nothing can be told, nothing changes, nothing is written.
        String before = prefs.values.get(SignInWatch.MARK);
        assertFalse(start(prefs, cookies(null, "renew-1")));
        assertEquals(before, prefs.values.get(SignInWatch.MARK));
    }

    @Test
    public void changesWhileRunningKeepTheMarkUpToDate() {
        Prefs prefs = new Prefs();
        SignInWatch watch = new SignInWatch(prefs);
        watch.changed(cookies(token("adult-a", 1), null));
        assertTrue(watch.changed(cookies(token("adult-b", 2), null)));
        watch.commit();
        assertEquals(SignInWatch.mark(prefs.values.get(SignInWatch.SALT), "adult-b"), prefs.values.get(SignInWatch.MARK));
        assertTrue(watch.changed(cookies(null, null)));
        watch.commit();
        assertNull(prefs.values.get(SignInWatch.MARK));
        // Without a memory (as before): the first look is only the starting point.
        assertFalse(new SignInWatch().changed(cookies(token("adult-a", 1), null)));
    }
}
