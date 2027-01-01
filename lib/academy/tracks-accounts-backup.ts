/**
 * Academy activities for adults on passwords, updates and backup, ways back into an account, and restore
 * tests (education-rigour batch L2). They turn the draft lessons CUR-07-L3, CUR-07-L4, CUR-15-L1
 * and CUR-15-L2 into the scene-first step format. Every case is made up. Nothing is typed in, stored or
 * sent: no passwords, codes or account names are asked for.
 *
 * Methods used (named for the review note): retrieval practice (the recall prompt in each last step), worked
 * example then a changed setting (transfer cases), implementation intentions (“If ..., then I ...”, Gollwitzer),
 * and teach-back, alone or with someone. Same copy rules as tracks.ts: calm, no fear as the lever, no statistics, no
 * held topics (G2). Facts about guidance from NCSC, Apple and Google are in the claims register (CLM-2900 to
 * CLM-2907) with a dated source. CLM-2908 to CLM-2912 cover the password mission and spare tablet scenario.
 *
 * CUR-12-L6 (ending helper access) is held (W22) and is not built here; its JSON draft is unchanged.
 */
import { end, hmm, no, ok } from "./steps";
import type { Activity } from "./tracks";

export const L2_ADULTS: Activity[] = [{
  id: "one-password-each", title: "Give each account its own password", pillar: "setup", minutes: 7,
  summary: "Already typed a password into a page you don’t trust? Open “Hacked account or lost phone”, linked under the mission, now. After this, you can give each account its own password, choose what to do on a shared computer, and stop when your password manager doesn’t fill something in.",
  practice: [
    { kind: "choice", title: "Two accounts, one password", lead: "A made-up person, Sam, uses the same password for an email account and a photo account. Which plan sorts out both accounts?", options: [
      no("Keep the shared password but add a different number on the end of it for each account, so they are all slightly different", "The two passwords would still be close cousins. Someone who learns one can guess the other. Try giving each account a password that has nothing in common with the others."),
      hmm("Start with the email account, because it can be used to reset the others", "A good place to begin. The photo account still needs its own password after that."),
      ok("Give each account its own long password, starting with email, and let a password manager make and remember them", "Yes. If one password leaks, it won’t work on Sam’s other accounts. Email still needs extra care, because it can reset the others. And Sam doesn’t have to remember each password."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: one password for each account, and email first. Take extra care of your email and your password manager, because either could open the way to other accounts.",
      "NCSC, the UK’s National Cyber Security Centre, says a password manager can help you create and store strong, unique passwords.",
      "Email matters most because many services send a reset link to it. A password manager may already be built into your phone or browser. Menus move, so search for “passwords” in your settings.",
      "Plan a way back in too. Sam’s email account gives Sam backup codes. Sam writes them on paper and keeps them somewhere private, away from the phone. If the phone goes missing, Sam can still get in with a code.",
      "Some accounts offer a passkey. NCSC says passkeys are an easier and more secure way to sign in than passwords.",
    ] },
    { kind: "choice", title: "A computer other people use", lead: "Sam is on a shared family computer. Everyone uses the same profile. The browser asks: “Save this password?”", options: [
      ok("Choose not to save, sign out before leaving, and next time use a device only Sam can open", "Yes. Saving on a profile others can open could let them in. If you’ve already signed in here, sign out before you leave the computer."),
      no("Save it, because it will be quicker next time and nobody else is likely to look at the saved list", "Quicker, but anyone who opens that profile could use it. Choose not to save. If you’ve already signed in, sign out before you leave the computer. Next time, use a device only you can open."),
      hmm("Ask if Sam can have a separate profile on this computer", "A good idea for next time, though someone else on the computer may still be able to open it. For today, choose not to save. If you’ve already signed in, sign out before you leave the computer."),
    ] },
    { kind: "choice", title: "The manager does not fill it in", lead: "Later Sam opens a link in an email. It looks like the photo site, but the password manager does not offer to fill in anything.", options: [
      no("Type the password in by hand this once, because the manager must be broken and the page is probably just slow", "There can be other reasons. One is that the page is not the site you saved. Stop before you type anything, close the page and open the site yourself."),
      ok("Pause, close the page and open the photo site the way Sam normally does, then see if the manager fills it in", "Yes. That way Sam doesn’t rely on the email’s link. A manager can stay quiet for several reasons, so it can’t tell you if a page is real. Still not sure? Don’t type the password. Already typed it into a page you don’t trust? Open “Hacked account or lost phone”, linked under the mission, now."),
      hmm("Look at the web address for odd spellings first", "A good habit. Add one more step: open the site yourself rather than from the email."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through on your own. Why does each account get its own password? Then finish: “If a site or the manager acts oddly, then I ...”", example: ["Example: “If the manager does not fill something in, then I stop and open the site myself. If I’m still not sure, I don’t type my password.”"] },
    end("plan Sam’s new passwords first. Changing one of your own is up to you.", ["Recall, aloud or in your head: which account would you change first, and why?", "Might a password have leaked? If someone who hurts or controls you could be watching this device or your accounts, get help first, from a device they can’t check. Otherwise, change it now on that account, and anywhere else you used it. If nothing has leaked, you can check one more account next month. Your practice answers aren’t saved."]),
  ],
  mission: { title: "One account, one new password", steps: [
    "Practise first with Sam’s made-up accounts. Which one would Sam change first? What could get Sam back in without the usual phone? You can stop there.",
    "If anyone is in immediate danger or someone is threatening violence, call 999 now. Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
    "If you choose to change a real password, do it in private, on a device only you control. First check that only you can open your password manager, and that you could get back in without your usual device. Never show anyone your password, codes or way back in.",
    "Then open your email provider’s app or website. In your account settings, change your email password to a long one you use nowhere else.",
    "Then save the new password in your password manager. Keep it off this page and out of messages.",
    "Choose one if-then: “If I use a computer other people use, then I don’t save my password, and I sign out when I finish.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["Which account would Sam most need to get back into?", "What could get Sam back in if the usual phone was missing?", "Facilitator: if they pick a wrong option, say “that one is tempting, what would you look at next?” and move on. Never ask anyone to say or type a real password. Stop if it becomes a test."],
}, {
  id: "updates-and-backup", title: "Check updates, backups and the way back in", pillar: "setup", minutes: 7,
  summary: "Lost your phone for real? Open “Hacked account or lost phone”, linked under the mission, now. After this, you can let a backup finish and then update soon, name a way back into your account without your usual phone, and say who to ask about a work device.",
  practice: [
    { kind: "choice", title: "An update is waiting", lead: "A made-up Mac owner, Priya, sees “An update is available”. She opens the backup menu. It says a backup is in progress. What does she do?", options: [
      no("Install the update now to get it over with, since the backup can finish by itself afterwards", "If the update goes wrong, the latest copy of her files may not be finished. Wait for the backup to finish first."),
      ok("Wait until the menu shows a completed backup date, then update the same day", "Yes. Apple’s guide says it is a good idea to back up before installing new software."),
      hmm("Let the backup finish, and leave the update until things are quieter", "Letting it finish is right. But updates often fix security problems, so a long wait has its own risk. When could she do it today?"),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: let the backup finish, then update soon. NCSC says to install updates as soon as they’re available. If you have no backup, start one today, somewhere only you can open. If a backup fails or gets stuck, use the device maker’s help, and don’t put the update off for long.",
      "On a Mac, the Time Machine menu shows how much of the current backup is done, or the date and time of the latest one. If you can’t see that menu, search for Time Machine in System Settings. To find updates on a recent Mac, open System Settings, then General, then Software Update. Older Macs may look different.",
      "A date is only what the menu says. It does not show that a restore would work. The lesson “What a restore test shows” covers that.",
      "Menus move between versions, so search the setting name if you cannot find it. Your phone or another device has its own maker’s guide. If your workplace manages a device, follow its instructions.",
    ] },
    { kind: "choice", title: "Priya has lost her phone", lead: "Priya has just left her iPhone on a train. She had already switched on Find My, so she uses it on another device to mark the phone as lost. Then she calls her mobile network. That phone normally approves sign-ins to her Apple Account, and now her laptop asks for approval. What should she try?", options: [
      hmm("Wait for the phone to turn up", "She may get it back, but she can’t count on it. Marking it as lost came first. Now she needs a way in that doesn’t use that phone. What else has she set up?"),
      ok("Use another trusted Apple device, or a trusted phone number she can still use", "Yes. Either one can give her a sign-in code. If she has neither, she can follow Apple’s own account recovery steps. Apple says account recovery may take several days or more. If she had set up a recovery contact, they could help with those steps, but not with an ordinary sign-in."),
      no("Ask a helper online who says they can get her back into the account if she shares a few details", "Anyone who offers to get into an account for you may be after it. Use the provider’s own recovery steps."),
    ] },
    { kind: "choice", title: "A different device", lead: "Priya’s brother has a work laptop. His IT team looks after it, and it asks for an update. He wants to just follow Priya’s steps.", options: [
      no("Follow Priya’s steps, because laptops are all much the same", "Work devices have their own rules and may be managed. Try again: ask the people who look after this laptop."),
      hmm("Leave it alone, because the IT team will sort it out", "They may do. Some updates wait for the person to restart or say yes, though. One message to the team would tell him."),
      ok("Ask the IT team, who manage that laptop and its updates", "Yes. Asking is never wrong, and here it is the right route."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through on your own. The three checks are the backup date, the update, and the way back in. Then finish: “If an update is waiting and my backup isn’t finished, then I ...”", example: ["Example: “If an update is waiting and my backup isn’t finished, then I let it finish and update the same day.”"] },
    end("practise the three checks with Priya’s made-up Mac. Checking your own device is up to you.", ["Recall, aloud or in your head: what are the three checks?", "Check again next month. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Three checks", steps: [
    "Practise first with Priya’s made-up Mac and phone. What would she check, and in what order? You can stop there.",
    "If anyone is in immediate danger or someone is threatening violence, call 999 now. Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
    "If you choose to check your own device, do it in private, on one only you control. If your workplace manages it, ask the IT team instead.",
    "Find the date of your last completed backup. If there is none, start one today, somewhere only you can open. The device maker’s help guide shows how.",
    "Check whether an update is waiting. Let a running backup finish, then update the same day. If the backup fails or gets stuck, use the device maker’s help, and don’t put the update off for long.",
    "In private, read your account provider’s recovery guide. Check you have one way back in that does not need your usual phone. Keep it, and any codes, to yourself.",
    "Choose one if-then: “If an update is waiting, then I let my backup finish and update the same day.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What might Priya lose if her Mac broke today?", "How could Priya reach someone if her phone was gone?", "Facilitator: if they get it wrong, say “not yet, what would you check first?” Keep it light. Stay with Priya’s made-up Mac. Don’t ask to see anyone’s screen, backup or way back in. Real checks are private and up to them."],
}, {
  id: "circular-recovery", title: "Spot a recovery circle", pillar: "setup", minutes: 7,
  summary: "After this, you can follow a recovery route step by step, without any passwords or codes, and spot when it loops back to the missing item.",
  practice: [
    { kind: "choice", title: "Phone, email, phone", lead: "Jo is made up. Jo can get into an account with a prompt on a phone, or by using a recovery email. Opening that email needs a prompt on the same phone. The phone is lost. What is true?", options: [
      no("The recovery email gets Jo back in, so Jo is covered, because there is an email on file", "The email needs the phone, so it loops back to the missing item. Draw the steps on paper and cross out the phone."),
      hmm("It depends on the phone, so Jo should buy a new phone first", "A new phone may not fix this. Getting the same number back may help with codes sent by text, but a prompt may still need a device that’s already signed in. Look for a route that does not depend on the old phone."),
      ok("Both routes need the lost phone, so Jo needs a third way in that does not", "Yes. Following the steps showed the circle. A third way, such as a backup code kept on paper or a security key, may break it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: follow each route one step at a time, and cross out the item that is missing.",
      "Google’s help page on losing a phone lists ways in such as another signed-in phone, a saved backup code, a security key or a passkey on another device. NCSC says to keep recovery details up to date and store backup codes somewhere secure.",
      "Two options can still depend on the same item. A second route only counts if you can reach it without the missing item. If you cannot tell, write “unknown” and check the provider’s guide. Menus move, so search “recovery options” inside the provider’s own app or help pages.",
    ] },
    { kind: "choice", title: "A spare device", lead: "Jo’s spare tablet is signed out. To sign in now, Jo needs a code sent to the lost phone. What should Jo do?", options: [
      ok("Mark the tablet as dependent and look for a route that works without the lost phone", "Yes. It is only useful if it works without the missing phone."),
      no("Count the tablet as the way in, because it is a separate device with its own screen", "A separate device can still depend on the same phone. Follow its sign-in back one step."),
      hmm("Leave it, because it might work", "Jo still needs the code. Where was it sent?"),
    ] },
    { kind: "choice", title: "Someone else’s account", lead: "Jo’s mum asks Jo to check her recovery setup. She starts reading out her password and a code from a text.", options: [
      hmm("Look away while she reads them out, then carry on", "Looking away is thoughtful. You would still hear them, and so could anyone nearby. Tell her that you only need the names of things."),
      ok("Ask her to stop, and trace the routes using names only", "Yes. You can follow the circle without any password or code."),
      no("Take her phone and try the recovery steps yourself", "Her accounts are hers, and a recovery step could lock her out. Let her trace the steps herself, using names only. Don’t start a password reset or a recovery for practice."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through: what is a recovery circle, and what would break it? Then finish: “If my recovery route needs my phone, then I ...”", example: ["Example: “If my recovery route needs my phone, then I look in my provider’s own help for a route that does not need it.”"] },
    end("draw Jo’s made-up account and cross out the phone.", ["Recall first: without looking, say what a recovery circle is.", "Come back in a month and try it again. Your practice answers aren’t saved."]),
  ],
  mission: { title: "Cross out the phone", steps: [
    "Pick a day this week. You can do this alone, or with someone else if you’d like to. Use Jo’s made-up account, not your own.",
    "On paper, draw Jo’s account and what each route needs. Use names only: “email”, “phone”, “tablet”. Cross out the phone. Does any route still work?",
    "Now add a backup code that Jo kept on paper. Does that route work without the phone?",
    "Looking at your own account is optional. Could a partner, an ex or someone close to you be watching your accounts or your phone? If you’re afraid of them, get domestic abuse advice first, from a device they can’t check.",
    "Otherwise, if you’d like to, think through your own routes privately, on a device only you control. Use your provider’s own help pages. Don’t write or draw your real routes for anyone else. Stop if a change could put you at risk or tip someone off.",
    "Choose one if-then: “If every route needs the same item, then I look for one that does not.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What could leave Jo with only one way back in?", "Where could Jo look for help with getting back in?", "Facilitator: if they get stuck, say “follow it one step, what does this need?” Use Jo’s account only. If anyone starts reading out a real password or code, stop. If they’re afraid of someone who may be watching the account, they should get domestic abuse advice before changing anything, from a device that person can’t check. Otherwise, they can change that password themselves, privately, in the provider’s own app or website."],
}, {
  id: "restore-test", title: "What a restore test shows", pillar: "setup", minutes: 7,
  summary: "After this, you can say what a sample restore showed and what it did not, and choose a harmless file for your own test.",
  practice: [
    { kind: "choice", title: "The receipt says “Match”", lead: "A made-up practice receipt for a backup drill says: “Match. One generated sample. Backup location (reported by the adult): external drive.” A friend says: “Great, so the whole backup works.” What do you say?", options: [
      ok("One sample matched. It doesn’t show where that copy came from, or whether other files would come back", "Yes. You can say what was seen: one sample matched, at that time."),
      no("Yes, it matched, so everything on the drive is fine and nothing else needs checking", "A match covers the one sample only. Ask which files were tested, and from which date."),
      hmm("It matched, but the drive could break next week", "True of any drive, but not what this receipt shows. Look at what was tested: one sample."),
      no("A match means nothing, so the test was a waste", "It showed that one sample matched. That is a real result. It just stops there."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: say what was tested, and name what was not.",
      "NCSC’s guide to backing up says to learn how to restore a backup and check it holds your important data. One sample does not do that for everything.",
      "A good restore note names the sample, the date and the kind of backup, such as an external drive. If you didn’t test another file, or a backup from another date, write “not tested” next to it.",
    ] },
    { kind: "choice", title: "A different file comes back", lead: "In a second drill, the file that came back is different from the reference. The receipt says the backup location is “reported by the adult”.", options: [
      no("Try restoring over the original file to see if that fixes the mismatch and move on", "That could replace a real file. Stop before anything is overwritten."),
      ok("Keep every copy, and check the sample, reference and date belong to the same run", "Yes. A mix-up in the drill is a sensible first thing to rule out. Nothing is replaced while you check."),
      no("Delete the odd one and try again", "Deleting might remove the only copy. Keep all copies until you know why they differ."),
      hmm("Write down “did not match” and leave it for now", "An honest note, and nothing gets replaced. Keep both copies. Add which sample, which reference and what date, so you can find out why."),
    ] },
    { kind: "choice", title: "Your own device", lead: "Dee, a made-up Mac owner, wants to try a Time Machine restore. The file she cares about most has changed since her last backup. The newest version is only on her Mac.", options: [
      no("Restore it over the original, to make sure it works on the file she cares about most", "Time Machine can return items to their original place. The older copy could replace her newest version. Use a test file instead."),
      ok("Make a test file, check it’s in the backup, and restore a separate copy without replacing anything", "Yes. If the two copies match, she knows it worked for that file, that time. If she can’t tell whether something would be replaced, she should cancel."),
      hmm("Ask a friend to do it for her", "Asking how to do it is fine. A friend doing it could see her private files. She can keep control of her own Mac and use a test file."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say it aloud, or think it through: what can a restore receipt show, and what can’t it show? Then finish: “If a restore test matches, then I say it showed ... and I still need to check ...”", example: ["Example: “If a restore test matches, then I say it showed one file matched that time, and I still need to check other files and which backup it came from.”"] },
    end("plan one harmless restore test. Trying it is up to you.", ["Recall first: without looking, say what one sample match does not show.", "Repeat after your next big change. Your practice answers aren’t saved."]),
  ],
  mission: { title: "A harmless restore test", steps: [
    "Pick a day this week and plan a made-up test on paper: a test file, a backup and what you would compare. That’s enough to finish. Nobody needs to watch.",
    "If you’d like to try it, do it privately, on a device only you control. Skip it if it could put you at risk or tip someone off. Make a test file with only the word “practice” in it. Check that it has been backed up.",
    "Follow your maker’s guide to restore a separate copy of that file. If you can’t tell whether something would be replaced, cancel and use your paper plan.",
    "Compare the two copies. Note the date, the kind of backup, what matched and what was not tested. Keep the note private.",
    "Choose one if-then: “If a restore test matches, then I write down what it covered and what it did not.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What would you most hate to lose?", "How would you know a restore had worked?", "Facilitator: if they say “it all works”, ask “what exactly came back?” Keep it light. Stop if anyone is about to overwrite a real file."],
}];
