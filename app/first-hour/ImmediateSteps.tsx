import React from "react";

type Precautions = {
  disconnect: string;
  landline: string;
  beforePasswords: React.ReactNode;
};

export function ImmediateSteps({ disconnect, landline, beforePasswords }: Precautions) {
  return (
    <>
      <h3>1. Stop</h3>
      <ul>
        <li>Stop talking to them.</li>
        <li>Do not send more money.</li>
        <li>Do not argue.</li>
        <li>If they ring back, hang up.</li>
        <li>{disconnect}</li>
      </ul>
      <h3>2. Call your bank</h3>
      <ul>
        <li>{landline}</li>
        <li>Call the number on the back of your card.</li>
        <li>Or call 159.</li>
        <li>Say what happened.</li>
        <li>Ask them to try to stop the payment.</li>
        <li>Write down who you spoke to.</li>
      </ul>
      <h3>3. Change your passwords</h3>
      <ul>
        {beforePasswords}
        <li>Change your email password first.</li>
        <li>Then your bank password.</li>
        <li>Turn on 2-step checks if you can.</li>
      </ul>
    </>
  );
}
