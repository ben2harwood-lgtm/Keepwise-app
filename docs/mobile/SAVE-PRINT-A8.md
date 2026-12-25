# A8: save, share and print in the apps

The website asks the `StoreRules` plugin, never the browser, to save a file or print. Both apps answer only while the
page on screen is on the KeepWise site (`KWSite` on iPhone, `keepwise_site` on Android, the site half of the
`householdUnlocked` check). Anything else, including the bundled pages, is refused.
The check looks at the main page's URL, the same as `householdUnlocked`, not at which frame made the call, so the
site must not embed third-party frames on pages where the plugin is reachable.

| Call | Answer |
|---|---|
| `fileSupport()` | `{ save: true, print: true }`, or rejects ("Not available here") |
| `saveFile({ name, type, base64 })` | `{ outcome: "shared" }` or `{ outcome: "cancelled" }`; rejects on a refused file, "busy", or an error |
| `print()` | `{ outcome: "opened" }` or `{ outcome: "cancelled" }`; rejects on "busy" or an error |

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
  shared with the system share sheet (no Save to Photos, no Assign to Contact, no Copy). The folder is deleted when
  the sheet closes, whatever happened. `shared` only when the sheet reports it completed. Cancelling a share
  extension inside the sheet doesn't finish it; a sheet that disappears without a final callback is finished on the
  next return to the app. The whole `KeepWiseFiles` folder is
  swept on start and whenever the app becomes active, never while a sheet is open. On iPad the sheet points at the
  middle of the page. Print uses the system print sheet with the page itself; no file.
- **Android.** Only the system "save to" picker (`ACTION_CREATE_DOCUMENT`). No temporary file, no FileProvider: the
  base64 is decoded only after a place is chosen, written straight there (truncating, so replacing a larger file
  leaves no old tail), then dropped. Nothing is ever deleted: the picker may return an existing file the person chose
  to replace. If the app is killed while the picker is open, the save is lost and nothing is written later. Print uses the system print sheet with
  the page itself; no file.

## Manual device test (both apps)

Use a signed-in member on the KeepWise site, with the web side's save and print controls switched on.

1. **Shared.** Save a backup (.json), the recovery code (.txt) and a privacy export. iPhone: pick Save to Files,
   then Mail. Android: pick a Downloads folder, then Drive. Expect "shared"; the file opens with the right content.
2. **Cancelled.** Open the sheet or picker and close it without choosing. Expect "cancelled"; no "saved" message.
   iPhone: open an extension (for example Mail), cancel it, then pick Save to Files: expect "shared".
3. **Failed.** Android: save to a provider that refuses writes (or with no space). Expect a rejection. Also replace a
   larger existing backup with a smaller one: the result must open cleanly (no old tail). iPhone: start a share to an extension and make it fail; expect "cancelled" or a rejection.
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
10. **Offline.** With no connection, a save or print from an already-open page still works (nothing is fetched).
