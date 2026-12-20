import React from "react";
import { PrintButton } from "@/components/free-tools/PrintButton";
import { KitPage, Source } from "../kit";

export default function Page() {
  return (
    <KitPage item="first-phone">
      <p>Put both phones on the table. Ask your child which app they want to try first. Use the section for their phone.</p>
      <PrintButton label="Print the first-phone sheet" />
      <h2>iPhone · Choose the overnight apps</h2>
      <p>Once your child is in your Apple Family group, open Settings on your iPhone or iPad. Choose Family, your child’s name and then Screen Time. Set a private Screen Time passcode that’s different from the phone’s unlock code. Decide together which apps to allow overnight.</p>
      <Source guide="first-iphone" />
      <h2>Android · Agree a bedtime</h2>
      <p>Open Family Link together. If your child already has a Google Account, they’ll need to agree to supervision on their device. If your child needs a new account, create it in Family Link. Keep both phones together until supervision shows as on. Check which apps need approval and agree a daily limit and bedtime.</p>
      <Source guide="first-android" />
      <h2>Before you put the phones away</h2>
      <p>Practise what to do if a caller asks for money or a password. Hang up, keep your password private and don’t send money. Ask a trusted adult to help you check using a number you already know.</p>
    </KitPage>
  );
}
