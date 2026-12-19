# DRAFT for Ben — Store apps

**User** A parent who wants offline help and a check-in reminder on an iPhone or Android phone.

**Built** PR #44 (3ada1d6) added the app shells, reminders and bundled help in `mobile/www/app.js` and `mobile/www/emergency.html`. PR #194 (496ebb2) added an offline notice in `mobile/www/account-deletion.html` and blocked deletion routes in `lib/store-app.ts`. The notice sends no request.

**Held** Store submission awaits account setup, device checks and a working deletion route. PR #75 (55d9273) hardened image sharing in `mobile/www/share-handover.js`. Sharing into the checker stays off pending separate checks on failed or delayed shares and the checker itself.

**Missing evidence** `docs/mobile/RELEASE.md` calls for signed builds and recorded checks on both platforms. Verify offline help, reminders, support contacts, absence of purchase prompts and end-to-end deletion with a test account. The listing must match the tested build.

**Risk** A user could think they had requested deletion. A listing that promises message checking would send families to an unavailable feature.

**Decision for Ben** Should the next device review cover only offline help, reminders and account controls, with share-to-check excluded?
