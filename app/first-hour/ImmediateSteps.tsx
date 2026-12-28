import React from "react";

type Precautions = {
  /** The full page's own step titles, so both versions use the same words. */
  titles: readonly [string, string, string];
  disconnect: string;
  /** The bank lines. On the page these are the approved 21 Dec lines, passed in word for word. */
  bank: React.ReactNode;
  /** What comes before the device: someone on their way, or an abuser watching it. */
  first?: React.ReactNode;
  beforePasswords: React.ReactNode;
};

export function ImmediateSteps({ titles, disconnect, bank, first, beforePasswords }: Precautions) {
  return (
    <>
      <h3>1. {titles[0]}</h3>
      <ul>
        {first}
        <li>{disconnect}</li>
        <li>Stop talking to them.</li>
        <li>Do not send more money.</li>
        <li>Do not argue.</li>
        <li>If they ring back, hang up.</li>
      </ul>
      <h3>2. {titles[1]}</h3>
      <ul>
        {bank}
        <li>Say what happened.</li>
        <li>Ask them to try to stop the payment.</li>
        <li>Write down who you spoke to.</li>
      </ul>
      <h3>3. {titles[2]}</h3>
      <ul>
        {beforePasswords}
        <li>Change your email password first.</li>
        <li>Then your bank password.</li>
        <li>Turn on 2-step checks if you can.</li>
      </ul>
    </>
  );
}
