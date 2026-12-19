# iPad foreground replacement check

Use an authorised, isolated test build with dummy pictures and a local checker fixture. Leave the live checker and default build off.

1. Put KeepWise beside the sharing app in Split View. Share A and hold the fixture’s ready response. Confirm KeepWise is polling and stays in the foreground.
2. In the test build, prevent atomic replacement and removal of `share-request` for B. Keep A’s marker readable and the existing `share-owner` file writable in place, as in `SharedInboxTests.testForegroundFailureWithSurvivingMarkerDropsWaitingPicture`.
3. Share B from the other app. Confirm the extension reports failure and the original marker survives. Release the ready response within the ten-second window. Check the fixture’s event log now and after returning to KeepWise.
4. Restore normal writes and share C. Repeat in Slide Over.

Expect no `kw:share-image` event for A or B and exactly one for C. A run that backgrounds KeepWise does not exercise this case.

Result (build, iPad, iPadOS, date, tester and observations) ________________________________
