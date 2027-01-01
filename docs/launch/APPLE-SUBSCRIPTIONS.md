# Apple subscriptions: the server's side

The iPhone app can sell a membership through Apple. Apple is the seller: it takes the money, renews, cancels and refunds. Our
server records what Apple has signed and opens the pages. Nothing is on sale until Ben says yes.

## What has to be true before anyone can buy
1. Ben has said yes to selling in the app, and `APPLE_SALES_READY` in `lib/account-release.mjs` is true.
2. `KEEPWISE_APPLE_IAP=1` and the release is r1.
3. The keys below are set, and every line in `lib/apple-iap/copy.ts` except the Family Plus placeholder (CLM-393-020) is approved (CLM-400-350 and 357 and CLM-393-014 to 018 among them), with CLM-1227-059 and CLM-400-236 to 238. The deletion page's CLM-400-120, 121, 123, 351 and 358 must be approved too: Apple refuses an app without the first four, and 358 warns that a purchase still waiting for approval can go through after the account is deleted. Nobody can buy, a reviewer included, until all of these are (`NEEDED_TO_BUY`). `/account/delete` must be served and its email-only rollback off. Before sending the app in, delete one free, one website and one Apple account all the way through.
4. The app has a link to `/app/membership`, on the account page and the locked members' pages. It shows only to an adult the start route would let buy, and only once the screen's own words are approved. The account page's "Restore purchases" link to the same screen shows to every signed-in adult in the iPhone app once Restore's own words are approved, whether or not they may buy. `middleware.ts` opens the screen itself with 1 and 2. It is not on the launch list, which is for pages on the website.
5. `kwa_apple.sql`, `kwa_r85_fixes.sql`, `kwa_r106_fixes.sql` and `kwa_r113_fixes.sql` are applied, and the real-phone sandbox tests at the end of this page have passed.
6. Every reviewer account on the live project is in `kwa_reviewers`, before payments of any kind open and before any `REVIEWER_…_EMAIL` setting is
   changed or removed. The migration marks only addresses of the form `review-…@keepwise.uk`. An older one in another form is marked when it next signs
   in, or here. In Supabase, run this with every address that has ever been in one of those settings, `REVIEWER_EMAIL` too:
   `select u.id, u.email from users u where lower(u.email) in ('first address', 'second address') and not exists (select 1 from kwa_reviewers r where r.user_id = u.id);`
   It must return no rows. For each row it returns, run `select kwa_mark_reviewer('the id');` and then check again.

## Settings
Ben sets the key straight into Cloudflare. It never goes through chat, a file or the code.

| Name | What it is |
| --- | --- |
| `APPLE_IAP_ENVIRONMENT` | `Production` on the live site, `Sandbox` anywhere else. A preview refuses `Production`. `Sandbox` works only on the preview (`KEEPWISE_PREVIEW=1`) or a developer's machine; every other server refuses it. Set it when building the site too: pages made at build time only send unfinished payments on if it was set then. |
| `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID` | From App Store Connect, Users and Access, Integrations, In-App Purchase. |
| `APPLE_IAP_KEY` (secret) | The contents of the key file Apple lets you download once. |
| `APPLE_IAP_APP_ID` | The app's number in App Store Connect. Needed for `Production`. |

In App Store Connect, set both App Store Server Notifications addresses, version 2: the live site's
`/api/billing/apple/notifications` for Production and the test site's for Sandbox. Also turn on the billing grace period, and leave
Family Sharing off for these subscriptions. One membership already covers a household.

## Words for App Store Connect
Apple shows these on the App Store, on its payment sheet and in the phone's Settings. All are pending: nobody types them in until Astra has
checked them and Ben has approved them. Apple allows 2 to 30 characters for a subscription's display name and 45 for its description, and asks for
different names for the app, the group and each subscription, with no emoji, accents or special characters. Its help pages give no number for the
group's name, so ours is kept within 30 as well. App Store Connect shows the limit when the words are typed in.

| Where | Words | Characters | Claim |
| --- | --- | --- | --- |
| Subscription group display name | KeepWise membership plans | 25 | CLM-400-239 |
| Yearly display name (`uk.keepwise.family.yearly`) | KeepWise Family yearly | 22 | CLM-400-240 |
| Monthly display name (`uk.keepwise.family.monthly`) | KeepWise Family monthly | 23 | CLM-400-241 |
| Description, yearly and monthly | Courses, guides and tools for one household | 43 | CLM-400-242 |

**Family Plus has no words, on purpose, and isn't sent to Apple with the first version.** It is not on sale on the website, and nothing in the
library opens for Plus alone. `appleProductsOnSale()` keeps it off the purchase screen and refuses to start a purchase until the website offers it.
Don't make `uk.keepwise.familyplus.yearly` available in App Store Connect before then: a member could switch to it in the phone's Settings,
which our server can't stop. Its description must say what it really includes on the day it goes on sale.

## How it works
- **Start** (`/api/billing/apple/start`): the app asks before Apple's sheet opens. The answer is no if anyone in the household already
  pays, a web checkout is open, another adult is buying, or a free year or gift has more than 30 days left. Otherwise the
  household's place is held for 26 hours for that one press of Subscribe (its `attempt` id), and the web checkout is closed to them for that
  time. The same attempt may ask again. Any other waits, on the same phone too, until the purchase it was held for is recorded, Apple's sheet
  is closed without buying or never opened (the app says so with `cancelled: true`, and the
  start answer's `accountToken`, so the right account's place goes back even if somebody else has signed in since) or the time runs out and the catch-up below has
  read Apple's list past that time. When Apple waits for somebody's approval (Ask to Buy, or
  the bank), the app says `waiting: true` and the 26 hours start again, in the app and on the website. Apple drops an unanswered request after
  24 hours and never tells an app about a refusal, so a family whose request was declined waits until then, and for the next check or two, to buy. If they write, ask them to check
  that the request is gone, then give the place back: `delete from kwa_reservations where user_id = 'the id';`. It also refuses until every line the buy button needs is approved.
- **Transaction** (`/api/billing/apple/transaction`): the app hands over what Apple signed. The server checks the signature, asks Apple how the
  subscription stands now, and records it in one step. A Restore names the account that pressed it (`account`), and is refused with `sign_in` if
  somebody else is signed in by then. The app finishes the purchase only after `recorded: true`,
  or after `reason: over`: Apple says the subscription has ended, and the KeepWise account it was bought for has gone. It opens nothing, and
  finishing it lets the person buy again on that phone. One that is still running, or that we can't check, is kept.
- **Notifications** (`/api/billing/apple/notifications`): Apple's own messages. Each is a reason to ask Apple how things stand, never a fact by
  itself, so an old or repeated message can't undo a newer one. Apple takes any answer from 200 to 206 as delivered; ours is 200. After any other answer
  it tries again five times, 1, 12, 24, 48 and 72 hours after the try before. That is for real purchases only: a test shop message is sent once
  (https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications).
- **Catch-up** (`/api/ops/apple`): the timer calls it once an hour. It deals with messages Apple couldn't deliver, checks each running subscription
  about once a day and tells support what needs a person. The history it reads only lists what Apple couldn't deliver.
  **A place whose 26 hours have passed opens only after this check has worked** (`kwa_held`), because Apple may have taken the money while our site
  was down. That is usually one to two hours later. Until then the website, other phones and other adults in the home stay closed to buying. It
  also stays closed while support has an open `stuck:`, `unread:` or `gap:` case about a time the purchase could have been paid in. An answer from Apple that isn't a full list
  counts as a failed run, never as nothing missed. So while the timer is off, Apple doesn't
  answer or the Apple keys are missing, these places never open: before buying opens, the timer must run and a failed run must reach somebody,
  and the keys must never be taken away afterwards. `select * from kwa_runs;` shows how far it has read.
- **Restore, Manage and sending on unfinished payments** need `APPLE_IAP_ENVIRONMENT` and their own approved lines only. No sales switch stops them.
- The last three stay open when nothing is on sale, because people who have paid stay members.
- Apple's request for what a customer has used (`CONSUMPTION_REQUEST`) is marked as seen and never answered.
- We send no renewal reminders to people who pay Apple (Ben, 22 December 2026). Whether any duty is ours still needs a legal answer.
- Test purchases on the live site count only for the app reviewer's account, only while `KEEPWISE_REVIEW_PURCHASE` or Apple sales are on, and cover nobody else.

## The iPhone app's side
- The app finishes a purchase with Apple only after the transaction route answers `recorded: true` with a well-formed `account`, or `reason: over`. Only the
  purchase screen, which knows who is signed in, also checks that `account` is its own. The phone keeps nothing about the account, except while
  an Ask to Buy request waits: then a note holds the product, the time and which account asked (no name or email). It counts for 24 hours, and
  is deleted when the purchase arrives or the next time the app looks after that.
- Each purchase is sent once at a time, told apart by the transactionId in what Apple signed (Apple re-signs it each time it hands it over),
  so the purchase screen and the every-page check never both send it. One check of unfinished purchases runs at a time.
- A purchase Apple took but the phone couldn't verify is never sent. The screen keeps saying it is waiting, and the server learns of it from
  Apple's notifications and the catch-up timer instead.
- No buy button shows until the line saying what the plan includes is approved (CLM-393-019 for Family), and every line of the UK information (CLM-393-021, CLM-393-022, CLM-400-243 to 249), except on the preview.
  They also wait for the Apple paragraph on /terms (CLM-1227-059) and the Apple section of /privacy (CLM-400-238), which the screen links to. They show together, straight before the plans. The prices in them come from Apple. A yearly plan also needs its monthly figure, which the app
  works out from Apple's price (`monthlyPrice`), so an app built before that can't sell the yearly plan.
- /terms shows the membership terms to anyone who may buy through Apple, or has, even while our own payments are closed (`noticeDetails` in `lib/legal.ts`).
  Its first paragraph (CLM-1227-059) says which parts are only for memberships bought on the website.
- Don't switch on promoted purchases, offer codes or win-back offers in App Store Connect without a legal view: people could then buy without seeing our screen.
- Apple's UK terms (9 December 2026) say Apple sends the renewal reminders and handles the 14-day right to withdraw. Check them again before
  selling opens: if they change, these lines are wrong.
- A purchase waiting for a parent (Ask to Buy) or the bank shows CLM-400-350, "We couldn’t confirm whether your purchase went through", because Apple
  never tells the app about a refusal. Nobody can buy until that line is approved. Pressing Subscribe looks at the phone's unfinished purchases
  again and then asks the server, whose own hold lasts longer than the phone's note. If the app can't tell the server (it tries five times in about six
  minutes), the 26 hours from pressing Subscribe still hold.
- While their wording waits for Ben, "waiting to be confirmed" (CLM-393-014) shows the approved "We're confirming your purchase" line instead.
  "Linked to a different account", "we need to check this purchase", "can't start a subscription right now" and "nothing to restore"
  (CLM-393-015 to 018) show no line at all until approved. The buy buttons stay hidden in each of those states.
- The server renews the sign-in cookie when the app sends these two requests. That is harmless.

## When support is told
The email names our own record, never a person or an Apple number. Find it in Supabase, `kwa_alerts` and `kwa_subscriptions`.

**Every open case is in the email once a day until somebody closes it**, because an email that was accepted can still bounce. Look at `kwa_alerts` as well if
no email comes. Close a case only once the family has been dealt with: in Supabase's SQL editor run `select kwa_close_alert('the key from the email');`.
It answers `true`. `false` means that no open case has that key. A closed case goes after 24 months. It stays closed for that purchase, except that
`stuck:` opens again if the same purchase gets stuck again, and `unknown:` if that person buys again. So never close `twice:` before one of the two is
cancelled.

- **Paying twice** (`twice:` and the subscription's id). The family keeps access and their account page tells them. If they ask, refund the web
  payment in Stripe and cancel that subscription straight away. Only Apple can refund Apple's: send them to https://reportaproblem.apple.com, and to
  https://apps.apple.com/account/subscriptions to cancel. This can happen when a purchase waits for a parent's approval (Ask to Buy) or is
  made in the phone's Settings, or when one adult pays from two Apple Accounts. Support is told even when one of them won't renew, because both
  are paid for now; the account page's line shows only while both would go on taking money.
- **No account** (`claim:`). Someone sent us a purchase with no KeepWise account attached. Our app always attaches one, so this should be rare, and
  it is never given to whoever sends it. When they write, ask for the order number on Apple's receipt and check it with Apple's Look Up
  Order ID before changing anything. Then a developer names their account to Apple, as in the next line, and Restore records it. Never
  tell them about another account.
- **Account no longer exists** (`unknown:`). Usually somebody deleted their account and is still paying Apple, or a parent approved the purchase after the
  account was deleted. To have that payment back, they ask Apple at https://reportaproblem.apple.com. If they write, tell them how to
  cancel with Apple. If they want KeepWise again, they make a new account. Once Apple's subscription has run out, they can buy again in the app with it.
  While it is still running Apple won't sell them another, so after checking the order number a developer names the new account to Apple
  (Apple's Set App Account Token, `nameAccount` in `lib/billing/apple/store.ts`). Opening the app again and pressing Restore then records it for the new account.
- **Not recorded** (`stuck:`). Apple told us about a purchase and we could not put it on record in seven days, so somebody may have paid and have no
  membership. Its Apple number is in `kwa_unresolved`. The daily check goes on trying it and clears the row once it works. Look in the logs for why it
  fails. If the family writes, check the order number as for `claim:`.
- **Not read** (`unread:` and the message's own mark, one case for each message). Apple's list held a message that we couldn't read, so we don't know which purchase it was about. Look in App Store
  Connect and in the logs for why: Apple may have changed how it signs, and then `lib/billing/apple/signed.ts` needs a fix. The check has already
  gone past that message. So once it can be read, go back to before the trouble, `update kwa_runs set read_to = 'the time before it';`, let the
  hourly check run, and close each case once every purchase since then is on record. A message that comes later has its own case, so closing the ones in
  the email you worked from never closes that.
- **Messages gone** (`gap:`, the shop, where the check should have started and where Apple's list now starts). If there are several, each covers a longer time and is closed by itself. The check had not worked for so long that Apple no longer had everything: it keeps real messages for
  180 days and test ones for 30. Purchases begun before that can't be ruled out, so those people can't buy again. Find them with
  `select user_id, product, started from kwa_reservations where until < now();`, ask each, and check the order number with Apple. Give back the place of anybody who paid nothing with
  `kwa_release`, as at the end of this page. Close the case once every one of them has been settled.
- **While a `stuck:`, `unread:` or `gap:` case is open**, anybody whose Apple purchase began before it (for `gap:`, before the time Apple still has) and was never settled can't buy again, because it could be
  theirs. Closing the case lets them, so never close one before you know whose the payment was.
  A purchase that keeps failing also holds the check's place for its first seven days, and longer if nothing else from Apple works. Every run then fails and
  somebody is told. To let one family buy sooner, check with Apple that they paid nothing, then use `kwa_release` as at the end of this page.
- **Reviewer charged** (`reviewer:`). Apple took a real payment on one of our app reviewer accounts. Nothing opened for it. Cancel it in the phone's
  Settings and ask for the money back at https://reportaproblem.apple.com, from the Apple Account that paid.

## Deleting an account
It never waits for Apple. The page tells them to cancel with Apple as well (CLM-400-121), and warns them while a purchase may still be waiting for approval
(CLM-400-358). The support script (`scripts/delete-account.mjs`) shows both to whoever runs it. If the purchase goes through later, support gets an `unknown:` case. The purchases go with the account, and a fingerprint of Apple's
number stays, so a later message can't rebuild the record and nobody else can claim it. It goes 24 months after Apple last mentions it, or as soon
as the subscription is recorded for another account.

## Tests still to run on a real iPhone, once Ben's Apple account is open
Also let the hourly check run against Apple's test shop when nothing was missed, and see that it works and `kwa_runs` moves on: it refuses a list without `notificationHistory` and `hasMore`.
Buy, renew, change plan both ways, cancel, let it lapse, buy again, refund, a failed payment with and without grace time, Ask to Buy, buying in Settings with
no app open, Restore on a second phone, two adults buying at the same moment, no connection straight after paying, and deleting the account while subscribed.

## While Apple reviews the app
Apple tries a purchase before the app is let into the App Store, when our sales are still closed. `KEEPWISE_REVIEW_PURCHASE=1` lets the
"never had" and "expired" reviewer accounts, and nobody else (not the "active" one), start one in Apple's test shop. **Setting it needs
Ben's yes.** It needs the reviewer sign-in (docs/mobile/SUBMISSION.md, `REVIEWER_SIGN_IN=1`), the Apple keys above and the purchase
screen's lines approved.
- The server decides: the account from its sign-in, and the shop from the app record Apple signs. Everyone else gets the same closed answer as before.
- The purchase opens the reviewer's own pages and covers nobody else. A real payment never counts for any address of the form
  `review-…@keepwise.uk`, whatever the settings say, nor for an account that ever had one (`kwa_reviewers`), and support is told if Apple takes one. To end review sign-in, unset `REVIEWER_SIGN_IN`.
- During the review, point both notification addresses in App Store Connect at the live site. The test shop renews every few minutes, and the live
  site has to hear about it. Test purchases by anyone else are ignored there. Afterwards, point Sandbox back at the test site.
- Tell Apple in the review notes: sign in, open Your account, then “Membership in the KeepWise app”. If a purchase won't start, go back to
  Your account and open that screen again.
- A buyer who opens Apple's payment sheet and then loses the app, or tries on another phone, is asked to wait 26 hours and the next check or two, because we can't tell
  whether a purchase is still on its way. The same goes for a purchase that Apple says failed after its sheet opened, though pressing Subscribe
  again on the same screen works. Closing the sheet with Cancel ends the wait at once. If they are sure they bought nothing and Apple shows no purchase, support can
  end it: `select kwa_release(user_id, attempt) from kwa_reservations where user_id = '<account id>';`. Reviewers never wait.
- Take the setting off when the review ends. `npm run release:ready` refuses the full launch while it is on. It can only see the settings it is
  run with, so check the Worker's settings too.
