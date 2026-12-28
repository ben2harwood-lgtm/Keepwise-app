package uk.keepwise.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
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
}
