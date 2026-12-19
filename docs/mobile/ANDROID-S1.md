# Android stalled provider check

Use an authorised, isolated test build with a local checker fixture and a test provider serving dummy pictures. Leave the live checker and default build off.

1. Have the provider block on open, ignore cancellation and interruption and return a picture only when released. Share one image and time from the share. Expect one failure note at about 16 seconds while the provider is still blocked.
2. Release it before 30 seconds. Check the fixture’s event log. No picture should arrive and the note should not repeat.
3. Block eight opens in succession, confirming each has started. While all eight remain blocked, share a ninth image. Expect the failure note immediately, with no ninth provider open.
4. Release all eight. Expect no late picture or extra note. Share a fresh image with a responsive provider and confirm only that image arrives, once.

Result (build, phone, Android version, date, tester, timing and observations) ________________________________
