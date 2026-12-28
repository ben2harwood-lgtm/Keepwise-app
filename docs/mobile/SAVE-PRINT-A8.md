# A8: save, share and print in the apps

The website asks the `StoreRules` plugin, never the browser, to save a file or print. Both apps answer only while the
page on screen is on the KeepWise site (`KWSite` on iPhone, `keepwise_site` on Android, the site half of the
`householdUnlocked` check). Anything else, including the bundled pages, is refused.
Save and print also check who is asking. On iPhone, `FileCallGate` looks at each message before the plugin sees it
and accepts save and print only from the main frame of the KeepWise site (`WKFrameInfo.isMainFrame` and its origin).
On Android, Capacitor's WebMessageListener bridge drops messages from sub-frames and checks the sender's origin;
the plugin doesn't get the origin itself, so save and print are refused when the WebView lacks WebMessageListener
support or the legacy bridge is configured. If Capacitor's call to add the listener fails at start, it falls back to
the older JavascriptInterface bridge (reachable from every frame) without saying so; so when the plugin loads it
repeats the same registration, with the same origin rules, and refuses all three calls unless that succeeds.
Capacitor is 9.2.1 or later on both platforms (advisory GHSA-7h4g-wwcm-g79w; on Android, the KeepWise site gets the
plugin interface after navigating from the bundled Home).
Both refuse save and print (reject "unavailable") while the app is covered, the lock screen is up or on its way, an
unlock prompt is open, or a page the household lock protects is on screen and locked. Saving from other pages still
works while the lock is set. A save or print belongs to the page and unlocked session that started it: on Android the
place chosen in the picker is written to only after the return to the app has checked the lock, and only if the
session hasn't re-locked and the same page is on screen (otherwise "unavailable", nothing written). On iPhone a
re-lock closes an open share sheet or print preview (answered "cancelled"); while the app is away the open sheet is
covered too. A file a destination already took, or a job already sent, is not affected.

| Call | Answer |
|---|---|
| `fileSupport()` | `{ save: true, print: <the device can print> }`, or rejects ("unavailable") |
| `saveFile({ name, type, base64 })` | `{ outcome: "shared" }` or `{ outcome: "cancelled" }`; rejects with "busy", "unavailable" or "failed" |
| `print()` | `{ outcome: "opened" }` or `{ outcome: "cancelled" }`; rejects with "busy", "unavailable" or "failed" |

The rejection's message is exactly one of those three words; the web helper (`lib/files/output.ts`) reads it.

One sheet at a time: a second save or print while one is open rejects with "busy".

## File rules (both apps, unit-tested)

- Name: 1 to 100 characters, only letters, digits, space, dot, dash and underscore; exactly one dot (so one
  extension), not at the start; never "..". Extension, lower case: .txt .ics .json .png .wav .pdf.
- Type must match the extension: text/plain, text/calendar, application/json, image/png, audio/wav (audio/x-wav
  also accepted), application/pdf. Parameters after ";" are ignored; the system is always given the plain type.
- Standard padded base64 only, at most 10 MB once decoded. The length is checked before anything is decoded.
- Rules: `StoreRules.fileMimeType` / `base64FileSize` / `decodeFile` (Android, `StoreRulesTest`) and `FileRules`
  in `FileSave.swift` (iPhone, `FileRulesTests`).

## How each app does it

- **iPhone and iPad.** The file is written to `tmp/KeepWiseFiles/<random>/` with complete file protection and
  shared with the system share sheet (no Save to Photos, no Assign to Contact, no Copy). The app attempts to remove its temporary copy when sharing finishes and retries cleanup when it next starts or becomes active. `shared` only when the sheet reports it completed. Cancelling a share
  extension inside the sheet doesn't finish it. A sheet that disappears without a final callback is finished once it
  has been seen off screen on two checks in a row (half a second apart, and at once when the app becomes active
  again); the answer is "failed" if the sheet reported any error, otherwise "cancelled". The whole `KeepWiseFiles` folder is
  swept on start and whenever the app becomes active, never while a sheet is open. On iPad the sheet points at the
  middle of the page. Print uses the system print sheet with the page itself; no file.
- **Android.** Only the system "save to" picker (`ACTION_CREATE_DOCUMENT`). No temporary file, no FileProvider: the
  base64 is decoded only after a place is chosen, written straight there, then dropped. The chosen file must be empty: a file with anything in it, or one
  whose size the provider won't report, is refused ("failed") and left unchanged. Only content:// documents the
  picker granted write access to are written. A failed save may leave an empty or incomplete file. Keep your previous backup until you have checked the new one. If the app is killed while the picker is open, the save is lost and nothing is written later. Print uses the system print sheet with
  the page itself; no file.

## Manual device test (both apps)

Use a signed-in member on the KeepWise site, with the web side's save and print controls switched on.

1. **Shared.** Save a backup (.json), the recovery code (.txt) and a privacy export. iPhone: pick Save to Files,
   then Mail. Android: pick a Downloads folder, then Drive. Expect "shared"; the file opens with the right content.
2. **Cancelled.** Open the sheet or picker and close it without choosing. Expect "cancelled"; no "saved" message.
   iPhone: open an extension (for example Mail), cancel it, then pick Save to Files: expect "shared".
3. **Failed.** Android: save to a provider that refuses writes (or with no space). Expect a rejection. iPhone: start a share to an extension and make it fail; expect "cancelled" or a rejection.
3a. **Existing file (Android).** In the picker, choose an existing backup to replace. Expect a refusal ("failed")
   and the old file unchanged. Also try Drive and any other provider you use: if a new file there is refused too, the
   provider doesn't report sizes; write down which ones.
4. **Busy.** Tap save twice quickly, or print while a save sheet is open. The second rejects with "busy".
5. **Kill and relaunch.** Open the sheet or picker, then kill the app from the app switcher and open it again.
   iPhone: `tmp/KeepWiseFiles` is gone (check with the Xcode container download or the Files debug build).
   Android: nothing written later (an empty file the picker made may remain; it is left alone on purpose).
6. **Temporary folder (iPhone).** After each of 1 to 3, `tmp/KeepWiseFiles` holds nothing.
7. **Print.** Print a household plan page. Expect the print sheet, the page's print layout, "opened" after
   printing or saving as PDF, and "cancelled" after closing it. No file is left behind.
8. **iPad.** The share and print sheets appear centred on the page in both orientations.
9. **Not KeepWise.** On a bundled page (Home, check-in, emergency) and on any other site, `fileSupport()`,
   `saveFile()` and `print()` all reject, and the web side shows no save or print controls.
9a. **Household lock.** With the lock on, open a protected page while it is locked: save and print are refused.
   Lock the phone, or switch away, with a save sheet about to open: refused. Save from an unprotected page while the
   lock is set: works. Unlock, start a save from a protected page, leave the picker or sheet open for over five
   minutes away from the app, then return: Android writes nothing ("unavailable"); iPhone's sheet or print preview
   is closed. The app switcher never shows an open sheet.
9b. **Android after Home.** Open the bundled Home, go on to the KeepWise site, and check that save and print are
   offered (`Capacitor.Plugins.StoreRules.fileSupport()` answers).
10. **Offline.** With no connection, a save or print from an already-open page still works (nothing is fetched).
