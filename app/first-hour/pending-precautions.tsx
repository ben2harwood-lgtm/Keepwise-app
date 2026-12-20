import React from "react";

// CLM-3053–3058 are for editorial review only. The page uses the full instructions.
export const pendingPrecautions = {
  disconnect: "Did you let them control your phone or computer? Did you install an app they asked you to use? If either happened, turn off Wi-Fi and mobile data on that device now.",
  landline: "If the call was on a landline, use a different phone or wait five minutes before you call. The scammer may still be on the line.",
  beforePasswords: (
    <>
      <li>If you installed an app they asked you to use, remove it.</li>
      <li>
        If they controlled your device or you installed their app, do both of these things.
        <ul>
          <li>Do not use online banking on that device until it has been checked.</li>
          <li>Use another device you trust to change your passwords.</li>
        </ul>
      </li>
    </>
  ),
};
