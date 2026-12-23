import React from "react";

/** Easy-read device precautions on /first-hour. Registered word for word (CLM-3053 and CLM-3055 to 3058). */
export const precautions = {
  disconnect: "Did you let them control your phone or computer? Did you install an app they asked you to use? If either happened, disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable.",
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
