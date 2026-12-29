import React from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { inStoreApp } from "../../lib/billing/offers";
import { SiteFooter } from "../../components/SiteFooter";
import { ClearHiddenChoices, OtherAccountClears, SignedOutNotice } from "../../components/household/ClearSavedChoices";
import { AdultField } from "../../components/household/AdultField";
import { AdultPage } from "../../components/household/AdultPage";
import { adultTag } from "../../lib/household/adult-tag";
import { brand } from "../../lib/brand";
import { authConfigured, getAdultSession } from "../../lib/auth/session";
import { safeReturnPath } from "../../lib/auth/policy";
import { LOCAL_SIGN_OUT } from "../../lib/household/gate-words";
import { claimSignedOff } from "../../lib/trust/claims";
import { keptSignIn, signInHere } from "../../lib/auth/renewal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Adult sign in", robots: { index: false, follow: false } };

export default async function SignInPage(props: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const next = safeReturnPath(searchParams?.next);
  const reason = typeof searchParams?.reason === "string" ? searchParams.reason : "";
  const paying = reason === "pay";
  const deleting = next === "/account/delete";
  const available = authConfigured();
  const session = await getAdultSession();
  const codeAsked = searchParams?.sent === "1" || reason === "code-invalid";
  // A kept sign-in that could not be renewed just now is not a sign-out: it can open this browser again.
  const signedOut = !!searchParams?.signed_out && session.status !== "authenticated" && !keptSignIn(signInHere(await cookies()));
  // An adult who is already signed in may be here to confirm it's them, so each later step must keep the form and code box.
  const reconfirm = deleting || paying || codeAsked || ["code-no-request", "code-wait", "invalid", "expired", "unavailable"].includes(reason);
  const down = !available || reason === "unavailable" || session.status === "unavailable";
  const unavailable = "Sign-in is not available at the moment. Please try again later.";
  // First, because it matters most to someone who has lost a phone, and an outage is when signing out everywhere fails.
  const stillSignedIn = reason === "still-signed-in" ? "We could not sign you out everywhere, so your other devices may still be signed in. Please try again." : null;
  const notice = stillSignedIn ? (down ? `${stillSignedIn} ${unavailable}` : stillSignedIn) : down ? unavailable
    : reason === "code-invalid"
      ? "That code did not work. Check it and type it again, or request a new email."
      : reason === "code-wait"
        ? claimSignedOff("CLM-400-380") ? "Too many codes have been tried. Open the link in your email in this browser instead, or try a code again in an hour." : unavailable
      : reason === "code-no-request"
        ? "Type the code in the same browser where you asked for the email, within ten minutes. If that time has passed, or to sign in here instead, request a new email below."
        : reason === "invalid" || reason === "expired"
          ? "That link has expired, or it was opened in a different browser from the one that asked. Go back to the browser where you asked and type the code from the email there, or request a new email here."
          : reason === "link-required"
            ? "This sign-in could not be linked to an existing account. Please contact support using the details on your receipt."
            : signedOut && (searchParams?.signed_out === "1" || searchParams?.signed_out === "everywhere")
              ? <SignedOutNotice everywhereLine={claimSignedOff("CLM-400-069") ? "We’ve ended your sign-ins. Other open pages, even on this device, may still show your information until they check again." : null} />
              : searchParams?.sent === "1" ? "Your sign-in request was accepted. If an email can be sent to that address, it holds a link and a code. Open the link in this browser, or type the code below." : null;
  const codeForm = available ? (
              <form method="post" action="/auth/code" data-sign-in-code>
                <input type="hidden" name="next" value={next} />
                <p><label htmlFor="sign-in-code">{codeAsked ? "Code from the email" : "Already asked for an email on this browser? Type its code"}</label></p>
                <input id="sign-in-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={20} required />
                <button className={codeAsked ? "button button-primary" : "button button-secondary"} type="submit">Sign in with the code</button>
              </form>
  ) : null;
  const content = (
      <main>
        <section className="page-hero">
          <div className="container narrow">
            <p className="eyebrow">Adult account</p>
            <h1 className="page-title">{session.status === "authenticated" && !reconfirm ? "You are signed in." : `Sign in to ${brand.name}.`}</h1>
            {session.status === "authenticated" && !reconfirm ? (
              <>
                <p className="page-lede">Signed in as {session.user.email}.</p>
                {stillSignedIn && <p className="memo" role="status">{stillSignedIn}</p>}
                {stillSignedIn && <form method="post" action="/auth/sign-out-everywhere"><AdultField id={session.user.id} />
                  <button className="button button-primary" type="submit">Sign out everywhere</button>
                </form>}
                <p><Link className={`button button-${stillSignedIn ? "secondary" : "primary"}`} href={next} prefetch={false}>Continue</Link></p>
                {stillSignedIn && claimSignedOff("CLM-400-096") && <p>{LOCAL_SIGN_OUT}</p>}
                <form method="post" action="/auth/sign-out"><AdultField id={session.user.id} />
                  <button className="button button-secondary" type="submit">Sign out and clear saved choices</button>
                </form>
              </>
            ) : (
              <>
                {paying ? <p>To carry on, use a new sign-in email to confirm it’s you.</p> : deleting && <p>Sign in again to review and confirm account deletion.</p>}
                <p className="page-lede">Use your own adult email address. We will email you a one-use sign-in link and code; there is no password to remember.</p>
                {typeof notice === "string" ? <p className="memo" role="status">{notice}</p> : notice}
                <OtherAccountClears line={claimSignedOff("CLM-400-052") && "Signing in to a different account clears the previous account’s saved choices and progress in this browser. A downloaded copy stays on the device and someone else could read it. If it’s safe to keep a copy here, sign back in to your original account and download your plan before switching."} />
                {codeAsked ? codeForm : null}
                <form method="post" action="/auth/request">
                  <input type="hidden" name="next" value={next} />
                  <p><label htmlFor="adult-email">Your email address</label></p>
                  <input id="adult-email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={!available} />
                  <p><label><input name="adult" type="checkbox" value="yes" required disabled={!available} style={{ width: "auto", marginRight: 8 }} />I am an adult signing in to my own account.</label></p>
                  <p><label><input name="keep" type="checkbox" value="yes" disabled={!available} style={{ width: "auto", marginRight: 8 }} />Keep me signed in on this device for up to 30 days. Leave this unticked on a device a child uses.</label></p>
                  <button className={codeAsked ? "button button-secondary" : "button button-primary"} type="submit" disabled={!available}>{codeAsked ? "Email me a new link and code" : "Email me a sign-in link"}</button>
                </form>
                {codeAsked ? null : codeForm}
                <p className="fine">The email has a link and a code for the same sign-in. Use one of them, once, within ten minutes. Open the link in this browser, or, if you read the email on another device or in a mail app, type the code here. Without the 30-day tick, you are signed out after an hour. Signing in does not purchase anything.</p>
                {codeAsked ? null : <ClearHiddenChoices />}
              </>
            )}
          </div>
        </section>
      </main>
  );
  return (
    <>
      <SiteHeader descriptor="Your account" storeApp={await inStoreApp()} />
      {session.status === "authenticated" ? <AdultPage owner={adultTag(session.user.id)}>{content}</AdultPage> : content}
      <SiteFooter />
    </>
  );
}
