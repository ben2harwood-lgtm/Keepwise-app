import React from "react";
import { PrintButton } from "@/components/free-tools/PrintButton";
import { KitPage, Source } from "../kit";

export default function Page() {
  return (
    <KitPage item="first-phone">
      <p>Put both phones on the table. Ask your child which app they want to try first. Use the section for their phone.</p>
      <PrintButton label="Print the first-phone sheet" />
      <h2>iPhone · Choose the overnight apps</h2>
      <p>On your device, open your child’s Screen Time settings. Choose a passcode that differs from the phone unlock code and keep it private. Decide together which apps can be used overnight.</p>
      <Source guide="first-iphone" />
      <h2>Android · Agree a bedtime</h2>
      <p>Set up supervision for your child’s Google Account. Keep both phones together until you see that supervision is on. Check which apps need your approval and agree a daily limit and bedtime together.</p>
      <Source guide="first-android" />
      <h2>Before you put the phones away</h2>
      <p>Talk through what you would both do if someone called asking for money or a password. Practise ending the call and ringing back on the number already in your contacts.</p>
    </KitPage>
  );
}
