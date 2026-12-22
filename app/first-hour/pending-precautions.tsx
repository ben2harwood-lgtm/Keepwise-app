import React from "react";

// CLM-3053 and CLM-3055–3058 are for editorial review only. The page uses the full instructions.
// The bank lines are the approved 21 Dec lines from the page (CLM-8309, CLM-8322, CLM-8310), word for word;
// the draft's own landline line (CLM-3054) was dropped on 22 Dec 2026 in favour of them.
export const pendingPrecautions = {
  disconnect: "Did you let them control your phone or computer? Did you install an app they asked you to use? If either happened, disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable.",
  bank: (
    <>
      <li>Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.</li>
      <li>If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.</li>
      <li>159 connects you to your own bank and covers most UK current accounts. If it doesn&apos;t work for your bank or phone, use the number on your card or statement. Your phone provider sets the call charge. 159 will never call you. Don&apos;t use a number a caller gives you. The sooner the bank knows, the more it may be able to do.</li>
    </>
  ),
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
