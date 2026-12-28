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
    public void lookedOnlyAfterTheFirstRealLook() {
        SignInWatch watch = new SignInWatch();
        assertFalse(watch.looked());
        watch.changed(cookies(null, null));
        assertTrue(watch.looked());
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

    // The joined website's cookies (lib/auth/renewal.ts): one set per sign-in, named by its 36-hex id (12 hex of time,
    // 8 random, 16 of whose it is), and kw_adult_current with the id's first 20. Made-up values.
    private static final String OLDER = "018bcfe56800a1b2c3d40123456789abcdef";
    private static final String NEWER = "018bcfe9a2f0e5f60718fedcba9876543210";
    private static final String KEPT = "77777777777777777777777777777777";

    private static String signIn(String id, String session, String renewToken, String renewMark, String kept) {
        StringBuilder header = new StringBuilder();
        if (session != null) header.append("; kw_adult_session-").append(id).append('=').append(session);
        if (renewToken != null) header.append("; kw_adult_renew-").append(id).append('=').append(renewMark).append('.').append(renewToken);
        if (kept != null) header.append("; kw_adult_kept-").append(id).append('=').append(kept);
        return header.toString();
    }

    private static String current(String id) { return "; kw_adult_current=" + id.substring(0, 20); }

    private static String header(String... parts) { return "other=1" + String.join("", parts); }

    @Test
    public void theJoinedSitesSignInIsTheOneItsCurrentCookieNames() {
        String a = token("adult-a", 1), b = token("adult-b", 2);
        String[] one = SignInWatch.choose(header(signIn(OLDER, a, "r1", KEPT, KEPT), current(OLDER)));
        assertEquals(a, one[0]);
        assertEquals(KEPT + ".r1", one[1]);
        // Two sign-ins after answers crossed: kw_adult_current picks one, even the older id.
        String both = signIn(OLDER, a, null, null, null) + signIn(NEWER, b, null, null, null);
        assertEquals(a, SignInWatch.choose(header(both, current(OLDER)))[0]);
        assertEquals(b, SignInWatch.choose(header(both, current(NEWER)))[0]);
        // It names the id's first 20 characters, no more and no fewer.
        assertNull(SignInWatch.choose(header(both, "; kw_adult_current=" + OLDER))[0]);
        assertNull(SignInWatch.choose(header(both, "; kw_adult_current=" + OLDER.substring(0, 19)))[0]);
        assertNull("no kw_adult_current: no sign-in in use", SignInWatch.choose(header(both))[0]);
        // Signed out: the sign-in's cookies went, kw_adult_current stayed. On its own it never means signed in.
        String[] out = SignInWatch.choose(header(current(OLDER)));
        assertNull(out[0]);
        assertNull(out[1]);
        assertEquals(SignInWatch.account(null, null), SignInWatch.account(out[0], out[1]));
        // Ids are 36 lowercase hex: anything else isn't a sign-in.
        String upper = OLDER.toUpperCase();
        assertNull(SignInWatch.choose(header("; kw_adult_session-" + upper + "=" + a, "; kw_adult_current=" + upper.substring(0, 20)))[0]);
    }

    @Test
    public void aRenewalCookieCountsOnlyWithTheMarkItCameWith() {
        String[] waiting = SignInWatch.choose(header(signIn(OLDER, null, "r1", KEPT, KEPT), current(OLDER)));
        assertNull(waiting[0]);
        assertEquals(KEPT + ".r1", waiting[1]);
        assertNull("renewal only: nothing can be told", SignInWatch.account(waiting[0], waiting[1]));
        // Kept missing or different: signed out since (a late renewal put it back). Signed out, session or not.
        for (String stale : new String[] { signIn(OLDER, null, "r1", KEPT, null),
                signIn(OLDER, null, "r1", KEPT, "88888888888888888888888888888888"),
                signIn(OLDER, token("adult-a", 1), "r1", KEPT, null),
                signIn(OLDER, null, "r1", "not-a-mark", "not-a-mark") }) {
            String[] picked = SignInWatch.choose(header(stale, current(OLDER)));
            assertNull(picked[0]);
            assertNull(picked[1]);
        }
        assertEquals("a session alone (not kept) is signed in", token("adult-a", 1),
            SignInWatch.choose(header(signIn(OLDER, token("adult-a", 1), null, null, null), current(OLDER)))[0]);
    }

    @Test
    public void theJoinedSitesRenewalAndSignInsAreSeenByTheWatch() {
        SignInWatch watch = new SignInWatch();
        assertFalse("the first look, signed out, is the starting point", watch.changed(header(current(OLDER))));
        assertTrue("signed in", watch.changed(header(signIn(OLDER, token("adult-a", 1), "r1", KEPT, KEPT), current(OLDER))));
        // The hourly renewal rewrites the same id's cookies with new values: not a change.
        assertFalse(watch.changed(header(signIn(OLDER, token("adult-a", 3601), "r2", KEPT, KEPT), current(OLDER))));
        assertFalse("renewal only: can't tell", watch.changed(header(signIn(OLDER, null, "r2", KEPT, KEPT), current(OLDER))));
        assertTrue("another adult", watch.changed(header(signIn(OLDER, token("adult-a", 3601), null, null, null),
            signIn(NEWER, token("adult-b", 9), null, null, null), current(NEWER))));
        assertTrue("signed out", watch.changed(header(current(NEWER))));
    }

    @Test
    public void theOlderFixedNamesCountOnlyWithNoNamedCookie() {
        String a = token("adult-a", 1);
        assertEquals("today's preview site", a, SignInWatch.choose(cookies(a, "r"))[0]);
        // Any named sign-in cookie here: the website's rule alone decides, and the old names are ignored.
        assertNull(SignInWatch.choose(cookies(a, null) + "; kw_adult_kept-" + OLDER + "=" + KEPT)[0]);
        assertNull(SignInWatch.choose(cookies(a, null) + signIn(OLDER, token("adult-b", 2), null, null, null))[0]);
        assertEquals(token("adult-b", 2), SignInWatch.choose(cookies(a, null) + signIn(OLDER, token("adult-b", 2), null, null, null) + current(OLDER))[0]);
        // The joined site never clears the old names: once kw_adult_current is here they never count.
        assertNull(SignInWatch.choose(cookies(a, null) + current(OLDER))[0]);
        assertNull(SignInWatch.choose(cookies(null, "r") + current(OLDER))[1]);
    }

    @Test
    public void aLeftoverOldRenewalCookieNeverHidesASignOut() {
        SignInWatch watch = new SignInWatch();
        String leftover = "; kw_adult_renew=old-renewal";
        assertFalse(watch.changed(header(current(OLDER))));
        assertTrue("signed in by name", watch.changed(header(signIn(OLDER, token("adult-a", 1), "r1", KEPT, KEPT), current(OLDER), leftover)));
        assertTrue("signed out: only the old renewal and kw_adult_current are left", watch.changed(header(leftover, current(OLDER))));
    }

    @Test
    public void repeatedNamesEmptyValuesAndANewerSignInThatSignedOut() {
        String a = token("adult-a", 1), b = token("adult-b", 2);
        // A repeated name: the last one counts, as on the site.
        assertEquals(a, SignInWatch.choose(header(signIn(OLDER, a, null, null, null), "; kw_adult_current=x", current(OLDER)))[0]);
        assertNull(SignInWatch.choose(header(signIn(OLDER, a, null, null, null), current(OLDER), "; kw_adult_current=x"))[0]);
        assertEquals(b, SignInWatch.choose(header("; kw_adult_session-" + OLDER + "=" + a, "; kw_adult_session-" + OLDER + "=" + b, current(OLDER)))[0]);
        // An empty value is no cookie.
        assertNull(SignInWatch.choose(header("; kw_adult_session-" + OLDER + "=", current(OLDER)))[0]);
        assertEquals(KEPT + ".r1", SignInWatch.choose(header("; kw_adult_session-" + OLDER + "=", signIn(OLDER, null, "r1", KEPT, KEPT), current(OLDER)))[1]);
        // The newer id signed out since, though kw_adult_current names it: no sign-in, not the older one.
        assertNull(SignInWatch.choose(header(signIn(OLDER, a, null, null, null), signIn(NEWER, b, "r2", KEPT, null), current(NEWER)))[0]);
    }
}
