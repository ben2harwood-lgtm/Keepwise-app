# A8: save, share and print in the apps

The website asks the `StoreRules` plugin, never the browser, to save a file or print. Both apps answer only while the
page on screen is on the KeepWise site (`KWSite` on iPhone, `keepwise_site` on Android, the site half of the
`householdUnlocked` check). Anything else, including the bundled pages, is refused.
Save and print also check who is asking. On iPhone, `FileCallGate` looks at each message before the plugin sees it
and accepts save and print only from the main frame of the KeepWise site (`WKFrameInfo.isMainFrame` and its origin).
On Android, Capacitor's WebMessageListener bridge drops messages from sub-frames and checks the sender's origin;
the plugin doesn't get the origin itself, so save and print are refused when the WebView lacks WebMessageListener
support or the legacy bridge is configured. If Capacitor's call to add the listener fails at start, it falls back to
the older JavascriptInterface bridge (reachable from every frame) without saying so. So each call needs its own
positive record: MainActivity's interceptor notes the calls that arrive through the listener (on the main thread;
the fallback's calls arrive on another thread), with the page they came from, and `fileSupport`, `fileTicket`,
`saveFile`, `savePdf` and `print` refuse any call that wasn't recorded or whose page has since been replaced (the same interceptor as the
widgets').
Capacitor is 9.2.1 or later on both platforms (advisory GHSA-7h4g-wwcm-g79w; on Android, the KeepWise site gets the
plugin interface after navigating from the bundled Home).
Both refuse save and print (reject "unavailable") while the app is covered, the lock screen is up or on its way, an
unlock prompt is open, or a page the household lock protects is on screen and locked. Saving from other pages still
works while the lock is set. A save or print belongs to the tap that started it (Astra J01-12, J01-13). Each tap first
asks for a ticket, `fileTicket({ page })`, which is refused if `page` isn't the page on screen or files aren't allowed
there. The ticket is 128 random bits tied to the app's generation: a counter that only goes up, on every main-frame
page load (a reload of the same address too), every address change within the page (pushState, #fragment), a re-lock
or the lock screen coming up, and the app going to the background (on Android, not while our own folder picker or
print sheet is in front; a re-lock on return still counts). Only the newest ticket is kept, and each is used once.
`saveFile`, `savePdf` and `print` take `ticket`; it must belong to the current generation when the call arrives and
again before anything is shown or written. No clock is involved. Android checks again before the folder picker opens
(and right before it is launched), and once more after the return to the app has checked the lock, before anything is
written (otherwise "unavailable", nothing written). iPhone checks again just before showing the share sheet. Print and
Save as PDF on Android go through a wrapper round the WebView's print adapter: it refuses to lay out or write once the
generation has moved, and a move cancels drawing still running (the WebView draws the live page when asked to write).
On iPhone a move of the generation closes an open print preview (answered "cancelled").
On Android, print is off on any page the household lock protects while the lock is on, unlocked or not: `fileSupport`
answers `print: false` there and `print()` rejects "unavailable". Print works everywhere else, and on those pages
when the lock is off. Wrapping the print adapter, bringing the app back in front and cancelling the job on a re-lock
were looked at and can't be made reliable: the system print preview runs in the print spooler above the app, so the
app only notices a re-lock when it comes back itself; Android blocks an app from bringing itself to the front from
the background; and pages already rendered in the preview (and a PDF saved from them) don't ask the app again.
Instead, on those pages the print action becomes Save as PDF (`savePdf`): the WebView's own print adapter writes the
page as a PDF, with no preview, into a new document in the family's chosen folder, through the same save as backups
(the record, the ticket, the lock and the page on screen are checked before the folder is used and again just
before the page is drawn into the file, and the drawing is bound to the ticket's generation). The family prints it from Files or Drive. Its label, "Save as PDF to print",
is wording pending Ben's approval (CLM-414-001): until it is approved `fileSupport` answers `pdf: false`, `savePdf`
refuses, and the web side shows no Save as PDF control (print stays off there, as above). Once approved,
`SAVE_AS_PDF_APPROVED` in StoreRulesPlugin.java is set to true and `fileSupport` hands the label over as `pdfLabel`.
On iPhone a re-lock closes an open share sheet or print preview (answered "cancelled"); while the app is away the open sheet is
covered too. A file a destination already took, or a job already sent, is not affected.

| Call | Answer |
|---|---|
| `fileTicket({ page })` | `{ ticket }`, or rejects ("unavailable") |
| `fileSupport()` | `{ save: true, print: <the device can print, and print isn't off on this page>, pdf: <Android: Save as PDF is offered here>, pdfLabel? }`, or rejects ("unavailable") |
| `saveFile({ name, type, base64, ticket })` | `{ outcome: "shared" }` or `{ outcome: "cancelled" }`; rejects with "busy", "unavailable" or "failed" |
| `print({ ticket })` | `{ outcome: "opened" }` or `{ outcome: "cancelled" }`; rejects with "busy", "unavailable" or "failed" |
| `savePdf({ ticket })` (Android) | `{ outcome: "shared" }` or `{ outcome: "cancelled" }`; rejects with "busy", "unavailable" or "failed" |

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
- **Android.** The first save asks for a folder with the system folder picker (`ACTION_OPEN_DOCUMENT_TREE`, starting
  in Documents where the device has one); the grant is kept (`takePersistableUriPermission`) and later saves go
  straight to that folder. Each file is a new document made with `DocumentsContract.createDocument` (the provider
  adds " (1)" if the name is taken) and only then opened with "w", so an existing file is never written over. A
  folder whose provider can't create documents (no `FLAG_DIR_SUPPORTS_CREATE`) is refused ("failed") and forgotten,
  so the next save asks for a folder again; so is a folder whose grant has gone. No temporary file, no FileProvider:
  the base64 is decoded only once the folder is known, written straight into the new file, then dropped. Only
  content:// folders the app holds write access to (never its own providers) are used. Known behaviour: on Android
  11 and later the system picker won't allow the top of Downloads or the top of the phone's storage; choose a folder
  inside them (for example Documents, or a new folder in Downloads). Before the picker opens the first time, the app
  will show one line, "Choose a folder for your KeepWise files. Next time they’ll save there.", with the system's own
  OK and Cancel; that line is wording pending Ben's approval (CLM-414-002), so until `FOLDER_LINE_APPROVED` is set the
  picker opens with no app text. The app has no control yet to choose a different folder later (that needs new
  wording). A refused, failed or cancelled save leaves no file: the new file is deleted (Save as PDF too, which also
  stops after 60 seconds or when the app closes). If the storage provider won't delete it, an empty or incomplete
  file can remain; a file that was written but whose provider then fails the close is kept (it may be complete)
  and the save is answered "failed". Keep your previous backup until you have checked the new one. If the app is killed while the picker is open, the save is lost and nothing is written later. Print uses the system print sheet with
  the page itself; no file.

## Manual device test (both apps)

Use a signed-in member on the KeepWise site, with the web side's save and print controls switched on.

1. **Shared.** Save a backup (.json), the recovery code (.txt) and a privacy export. iPhone: pick Save to Files,
   then Mail. Android: the first save asks for a folder (pick Documents or a folder in Downloads); the next saves go
   there without asking. Then repeat on a fresh install choosing a Drive folder. Expect "shared"; the file opens with the right content.
2. **Cancelled.** Open the sheet or picker and close it without choosing. Expect "cancelled"; no "saved" message.
   iPhone: open an extension (for example Mail), cancel it, then pick Save to Files: expect "shared".
3. **Failed.** Android: save to a provider that refuses writes (or with no space). Expect a rejection. iPhone: start a share to an extension and make it fail; expect "cancelled" or a rejection.
3a. **Existing file (Android).** Save the same backup twice into the same folder. Expect two files (the second
   named with " (1)" or similar) and the first unchanged. Try the top of Downloads in the folder picker: the system
   doesn't allow it (Android 11+); pick a folder inside. Also try Drive and any other provider you use: if saving
   there is refused ("failed"), the provider can't create files in that folder; write down which ones.
4. **Busy.** Tap save twice quickly, or print while a save sheet is open. The second rejects with "busy".
5. **Kill and relaunch.** Open the sheet or picker, then kill the app from the app switcher and open it again.
   iPhone: `tmp/KeepWiseFiles` is gone (check with the Xcode container download or the Files debug build).
   Android: nothing written later.
6. **Temporary folder (iPhone).** After each of 1 to 3, `tmp/KeepWiseFiles` holds nothing.
7. **Print.** Print a household plan page (Android: with the household lock off; with it on, print isn't offered
   there and `print()` is refused).
   Expect the print sheet, the page's print layout, "opened" after printing or saving as PDF, and "cancelled" after
   closing it. No file is left behind.
7a. **Save as PDF (Android, once CLM-414-001 is approved).** With the lock on and unlocked, on a household plan page,
   `fileSupport()` answers `pdf: true` with the label. Save as PDF: a new PDF of the page appears in the chosen folder
   (a second one gets " (1)"); it opens and prints from Files or Drive. Before approval: `pdf: false` and `savePdf()`
   is refused. Tap Save as PDF, then lock and stay away past the lock time while the folder picker is open: nothing
   is written ("unavailable") and no empty PDF is left in the folder.
8. **iPad.** The share and print sheets appear centred on the page in both orientations.
9. **Not KeepWise.** On a bundled page (Home, check-in, emergency) and on any other site, `fileSupport()`,
   `saveFile()` and `print()` all reject, and the web side shows no save or print controls.
9a. **Household lock.** With the lock on, open a protected page while it is locked: save and print are refused.
   Lock the phone, or switch away, with a save sheet about to open: refused. Save from an unprotected page while the
   lock is set: works. Unlock, start a save from a protected page, leave the picker or sheet open for over five
   minutes away from the app, then return: Android writes nothing ("unavailable"); iPhone's sheet or print preview
   is closed. The app switcher never shows an open sheet. Android, lock on: print isn't offered on a protected page
   (`fileSupport` says `print: false`) and `print()` is refused, even when unlocked. iPhone: open a print preview on a
   protected page, stay away past the lock time, come back: the preview is gone and no PDF can be saved from it. Tap save, then change page before the sheet appears: refused.
9c. **One ticket per tap.** In the web inspector (debug build): get a ticket with `fileTicket({ page: location.href })`,
   run `history.pushState({}, "", "/elsewhere"); history.pushState({}, "", <the first address>)`, then `saveFile` or
   `print` with that ticket: refused ("unavailable"). Reload the page and try the old ticket: refused. A ticket used
   once is refused the second time. iPhone: open a print preview and switch to another app and back: the preview is
   gone ("cancelled"). Android: start a print, then make the page navigate (from the inspector) before the preview
   draws: the preview shows no pages.
9b. **Android after Home.** Open the bundled Home, go on to the KeepWise site, and check that save and print are
   offered (`Capacitor.Plugins.StoreRules.fileSupport()` answers).
10. **Offline.** With no connection, a save or print from an already-open page still works (nothing is fetched).
11. **Android 15 and 16 log check (needs a real device).** With the phone connected, run `adb logcat` while doing a
   Save as PDF (CLM-414-001 approved build). There must be no hidden-API or "Accessing hidden" warnings naming the
   print layout or write callbacks used by `android.print.PdfWriter`, and the PDF must be written.

## Known risks for the first version

Accepted for the first version, with no code change (Astra J01-9, J01-10, J01-11):

- **A stalled storage provider (Android, J01-9).** Writing a saved file to the chosen place has no deadline (Save as
  PDF stops drawing the page after 60 seconds). If the provider never
  answers, save and print stay "busy" until the app is restarted. The chosen file may be empty or incomplete.
- **Print outcomes (Android, J01-10).** A print job the system reports as blocked is answered "opened", and one whose
  state is still unresolved after the last check is answered "cancelled". "Opened" means the page reached the print
  system, not that it was printed.
- **A very late share answer (iPhone, J01-11).** If the share sheet's own result arrives long after the sheet has gone,
  the save can be reported as "cancelled" although it went through. The file the family chose is kept by the
  destination; only the app's message is wrong.
