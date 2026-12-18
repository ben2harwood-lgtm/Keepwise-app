/**
 * Academy activities for adults on passwords, updates and backup, ways back into an account, restore tests and
 * ending helper access (education-rigour batch L2). They turn the draft lessons CUR-07-L3, CUR-07-L4, CUR-15-L1,
 * CUR-15-L2 and CUR-12-L6 into the scene-first step format. Every case is made up. Nothing is typed in, stored or
 * sent: no passwords, codes or account names are asked for.
 *
 * Methods used (named for the review note): retrieval practice (the recall prompt in each last step), worked
 * example then a changed setting (transfer cases), implementation intentions (“If ..., then I ...”, Gollwitzer),
 * and teach-back to another adult. Same copy rules as tracks.ts: calm, no fear as the lever, no statistics, no
 * held topics (G2). Facts about guidance from NCSC, Apple and Google are in the claims register (CLM-2900 to
 * CLM-2907) with a dated source. Menus move between versions, so each platform step says “search the setting name”.
 *
 * CUR-12-L6 is marked held in content/academy/lessons (W22, real adult sharing). Here it is a made-up scene and a
 * conversation only: no real service, account or sharing feature is walked through. The JSON draft is left as it is.
 */
import { hmm, no, ok, type Step } from "../../components/course/types";
import type { Activity } from "./tracks";

const end = (mission: string, extra: string[] = []): Step => ({
  kind: "end", title: "Now do it for real",
  body: [...extra, `Your mission: ${mission} The steps are below this practice round.`],
  links: [{ label: "See the mission", href: "#mission" }],
});

export const L2_ADULTS: Activity[] = [{
  id: "one-password-each", title: "Give each account its own password", pillar: "setup", minutes: 8,
  summary: "After this, you can say why each account needs its own password, choose what to do on a shared computer, and say what to check before you rely on a password manager.",
  practice: [
    { kind: "choice", title: "Two accounts, one password", lead: "A made-up person, Sam, uses the same password for an email account and a photo account. What should Sam do first?", options: [
      no("Keep the shared password but add a different number on the end of it for each account, so they are all slightly different", "The two passwords would still be close cousins. Someone who learns one can guess the other. Try giving each account a password that has nothing in common with the others."),
      hmm("Start with the email account, because it can be used to reset the others", "A good place to begin. The photo account still needs its own password after that."),
      ok("Give each account its own long password, starting with email, and let a password manager make and remember them", "Yes. Then one leak does not open every account, and Sam does not have to remember each one."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: one password for each account, and email first.",
      "NCSC, the UK’s National Cyber Security Centre, says a password manager can help you create and store strong, unique passwords.",
      "Email matters most because many services send a reset link to it. A password manager may already be built into your phone or browser. Menus move, so search for “passwords” in your settings.",
    ] },
    { kind: "choice", title: "A computer other people use", lead: "Sam is on a shared family computer. Everyone uses the same profile. The browser asks: “Save this password?”", options: [
      ok("Choose not to save, then sign in later from a device only Sam can open", "Yes. Saving on a profile others can open could let them in."),
      no("Save it, because it will be quicker next time and nobody else is likely to look at the saved list", "Quicker, but anyone who opens that profile could use it. Say no to the offer, then sign in from a device you control."),
      hmm("Ask whoever owns the computer if Sam can have a separate profile", "A good idea for next time. For today, choose not to save."),
    ] },
    { kind: "choice", title: "The manager does not fill it in", lead: "Later Sam opens a link in an email. It looks like the photo site, but the password manager does not offer to fill in anything.", options: [
      no("Type the password in by hand this once, because the manager must be broken and the page is probably just slow", "There can be other reasons. One is that the page is not the site you saved. Stop before you type anything."),
      ok("Pause, close the page and open the photo site the way Sam normally does, then see if the manager fills it in", "Yes. If it fills in there, the email link was the odd one. If not, check the manager’s settings."),
      hmm("Look at the web address for odd spellings first", "A good habit. Add one more step: open the site yourself rather than from the email."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say to another adult: why does each account get its own password? Then finish: “If a site or the manager acts oddly, then I ...” Listener: ask “what would you check first?”", example: ["Example: “If the manager does not fill something in, then I stop, open the site myself, and only then type anything.”"] },
    end("make one account’s password its own, starting with email.", ["Recall first: without looking up, say which account to change first and why.", "Next month, check one more account. Nothing is stored."]),
  ],
  mission: { title: "One account, one new password", steps: [
    "Name one person you will do this with, such as a partner, friend or sibling, and pick a day this week.",
    "On that day, open your password settings. Search for “passwords” if you cannot find them.",
    "Choose your email account first. Change it to a long password that nothing else uses, and keep it out of this page and out of messages.",
    "Check how you would get back into the password manager if you lost your device, and write that route down on paper.",
    "Agree one if-then: “If I am on a computer other people use, then I do not save the password.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["Which account would be hardest to lose?", "How would you get back into your password manager?", "Facilitator: if they pick a wrong option, say “that one is tempting, what would you look at next?” and move on. Never ask anyone to say or type a real password. Stop if it becomes a test."],
}, {
  id: "updates-and-backup", title: "Check updates, backups and the way back in", pillar: "setup", minutes: 10,
  summary: "After this, you can find the date of your last completed backup, choose when to update, and name a way back into your account that does not need your usual phone.",
  practice: [
    { kind: "choice", title: "An update is waiting", lead: "A made-up Mac owner, Priya, sees “An update is available”. She opens the backup menu. It says a backup is in progress. What does she do?", options: [
      no("Install the update now to get it over with, since the backup can finish by itself afterwards", "If the update goes wrong, the latest copy of her files may not be finished. Wait for the backup to finish first."),
      ok("Wait until the menu shows a completed backup date, then plan a time for the update", "Yes. Apple’s guide says it is a good idea to back up before installing new software."),
      hmm("Switch off the backup so the update can start sooner", "That would remove the copy the update plan depends on. Let the backup finish and plan the update after it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: see a finished backup, then update.",
      "On a Mac, the Time Machine menu shows how much of the current backup is done, or the date and time of the latest one. Apple’s Software Update guide is where updates are found: System Settings, then General, then Software Update.",
      "A date is only what the menu says. It does not show that a restore would work. That is the next activity.",
      "Menus move between versions, so search the setting name if you cannot find it. Your phone or another device has its own maker’s guide. A work device belongs to the people who manage it.",
    ] },
    { kind: "choice", title: "Locked out of the usual phone", lead: "Priya’s Apple Account normally approves sign-ins on her phone. The phone is in a bag on a train she has just left. Her laptop asks for approval. What helps most?", options: [
      hmm("Wait for the phone to turn up", "It may. If it does not, she needs a route that does not depend on it. Ask what else is set up."),
      ok("Use another route she set up earlier, such as another trusted device or a recovery contact", "Yes. If nothing else is set up, Apple says account recovery may take several days or more, so setting it up first is the kinder plan."),
      no("Ask a helper online who says they can get her back into the account if she shares a few details", "Anyone who offers to get into an account for you may be after it. Use the provider’s own recovery steps."),
    ] },
    { kind: "choice", title: "A different device", lead: "Priya’s brother has a work laptop. His IT team looks after it, and it asks for an update. He wants to just follow Priya’s steps.", options: [
      no("Follow Priya’s steps, because laptops are all much the same", "Work devices have their own rules and may be managed. Follow the steps for your own device, not hers."),
      hmm("Skip the update altogether and hope the laptop carries on working as it is", "Not updating at all is a risk too. Ask the IT team when and how."),
      ok("Ask the IT team, who manage that laptop and its updates", "Yes. Asking is never wrong, and here it is the right route."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say to another adult: the three checks are the backup date, the update, and the way back in. Then finish: “If a backup shows ‘in progress’ or has no date, then I ...”", example: ["Example: “If a backup shows in progress or has no date, then I wait and leave the update for later.”"] },
    end("find the date of your last completed backup and name one way back in.", ["Recall first: without looking, name the three checks.", "Check again next month. Nothing is stored."]),
  ],
  mission: { title: "Three checks", steps: [
    "Choose one person to do this with, such as a friend or relative, and a day this week. Leave managed work devices alone.",
    "Find the date of your last completed backup. If there is none, write “not seen yet” and leave it open.",
    "Check whether an update is waiting. Choose a time for it after a completed backup.",
    "Read your account provider’s recovery guide and note one way back in that does not need your usual phone. Write the route on paper and keep codes off this page.",
    "Agree one if-then: “If I cannot see a completed backup, then I do not install the update yet.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What would you lose if your device broke today?", "Who could you reach if your phone was gone?", "Facilitator: if they get it wrong, say “not yet, what would you check first?” Keep it light. Stop if anyone starts changing real settings without a completed backup."],
}, {
  id: "circular-recovery", title: "Spot a recovery circle", pillar: "setup", minutes: 10,
  summary: "After this, you can follow a recovery route step by step, spot when it loops back to the missing item, and say what would break the circle.",
  practice: [
    { kind: "choice", title: "Phone, email, phone", lead: "A made-up account, Jo’s, has a recovery email. The email signs in with a prompt on Jo’s phone. Jo’s phone is lost. What is true?", options: [
      no("The recovery email gets Jo back in, so Jo is covered, because there is an email on file", "The email needs the phone, so it loops back to the missing item. Draw the steps on paper and cross out the phone."),
      hmm("It depends on the phone, so Jo should buy a new phone first", "A new phone may help, but only if the number and prompts can move to it. Look for a route that does not depend on the old phone."),
      ok("Both routes need the lost phone, so Jo needs a third way in that does not", "Yes. Following the steps showed the circle. A third way, such as a backup code kept on paper or a security key, may break it."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: follow each route one step at a time, and cross out the item that is missing.",
      "Google’s help page on losing a phone lists ways in such as another signed-in phone, a saved backup code, a security key or a passkey on another device. NCSC says to keep recovery details up to date and store backup codes somewhere secure.",
      "Two options can still depend on the same item. A second route only counts if you can reach it without the missing item. If you cannot tell, write “unknown” and check the provider’s guide. Menus move, so search “recovery options”.",
    ] },
    { kind: "choice", title: "A spare device", lead: "Jo says: “I have a spare tablet. It can approve sign-ins.” The tablet is signed in using a code sent to the lost phone.", options: [
      ok("Mark the tablet as dependent, and look for a route that needs no phone", "Yes. It is only useful if it works without the missing phone."),
      no("Count the tablet as the way in, because it is a separate device with its own screen", "A separate device can still depend on the same phone. Follow its sign-in back one step."),
      hmm("Leave it, because it might work", "Possibly. Writing “unknown” and checking the guide beats guessing."),
    ] },
    { kind: "choice", title: "Someone else’s account", lead: "Jo’s mum asks Jo to check her recovery setup. She starts reading out her password and a code from a text.", options: [
      hmm("Write the code down somewhere private so you can check it later", "Codes can be used by anyone who sees them. Keep passwords and codes out of notes and messages."),
      ok("Ask her to stop, and trace the routes using names only", "Yes. You can follow the circle without any password or code."),
      no("Take her phone and try the recovery steps yourself", "Her accounts are hers, and a recovery step could lock her out. Sit with her while she does it, and keep it to names."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say to another adult: what is a recovery circle, and what would break it? Then finish: “If my recovery route needs my phone, then I ...”", example: ["Example: “If my recovery route needs my phone, then I add a route that does not need it and check that it works on its own.”"] },
    end("draw your own recovery routes for one account and cross out your phone.", ["Recall first: without looking, say what a recovery circle is.", "Come back in a month and check again. Nothing is stored."]),
  ],
  mission: { title: "Cross out the phone", steps: [
    "Pick one person who can look at the drawing with you, and a day this week.",
    "On paper, draw your main account and what each recovery route needs. Use names only: “email”, “phone”. No passwords or codes.",
    "Cross out your phone. Does any route still work? Mark it “yes”, “no” or “unknown”.",
    "For “unknown”, read your provider’s recovery guide and note the next check.",
    "Agree one if-then: “If every route needs the same item, then I add one that does not.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["Which of your accounts only has one way back in?", "Who could you ask for help while you rebuild a route?", "Facilitator: if they get stuck, say “follow it one step, what does this need?” Keep passwords out of the room. Stop if anyone starts reading out real codes."],
}, {
  id: "restore-test", title: "What a restore test shows", pillar: "setup", minutes: 10,
  summary: "After this, you can say exactly what a sample restore showed, what it did not, and one harmless next check.",
  practice: [
    { kind: "choice", title: "The receipt says “Match”", lead: "A made-up practice receipt for a backup drill says: “Match. One generated sample. Backup location (reported by the adult): external drive.” A friend says: “Great, so the whole backup works.” What do you say?", options: [
      ok("One sample matched. The rest and the route to it were not tested", "Yes. You can say what was seen: one sample, at that time."),
      no("Yes, it matched, so everything on the drive is fine and nothing else needs checking", "A match covers the one sample only. Ask which files and which date the receipt names."),
      hmm("It matched, but the drive could break next week", "True of any drive, but not what this receipt shows. Look at what was tested: one sample."),
      no("A match means nothing, so the test was a waste", "It showed one sample came back correctly. That is a real result. It just stops there."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: say what was tested, and name what was not.",
      "NCSC’s guide to backing up says to learn how to restore a backup and check it holds your important data. One sample does not do that for everything.",
      "A good restore note names the sample, the date and where the backup was kept. If another file, another date or the path you used to find it was not part of the test, those stay “not tested”.",
    ] },
    { kind: "choice", title: "A different file comes back", lead: "In a second drill, the file that came back is different from the reference. The receipt says the backup location is “reported by the adult”.", options: [
      no("Try restoring over the original file to see if that fixes the mismatch and move on", "That could replace a real file. Stop before anything is overwritten."),
      ok("Keep every copy, and check the sample, reference and date belong to the same run", "Yes. A mix-up in the drill is a sensible first thing to rule out. Nothing is replaced while you check."),
      no("Delete the odd one and try again", "Deleting might remove the only copy. Keep all copies until you know why they differ."),
    ] },
    { kind: "choice", title: "Your own device", lead: "A real Mac owner, Dee, wants to try a Time Machine restore. Her only copy of one file is the one on her Mac.", options: [
      no("Restore it over the original, to make sure it works on the file she cares about most", "Time Machine can return items to their original place. Overwriting your only copy is a risk. Restore a spare or copy file instead."),
      ok("Choose a spare file she has copied, restore it, and stop before overwriting", "Yes. A harmless test shows the route works without risking a real file."),
      hmm("Ask a friend to do it for her", "Asking is never wrong. Here she can do it herself, with a spare file."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say to another adult what a restore receipt can say and what it cannot. Then finish: “If a restore test matches, then I say it showed ... and I still need to check ...”", example: ["Example: “If a restore test matches, then I say it showed one file came back, and I still need to check the rest and the route I used.”"] },
    end("do one harmless restore test, or write down what you would test.", ["Recall first: without looking, say what one sample match does not show.", "Repeat after your next big change. Nothing is stored."]),
  ],
  mission: { title: "A harmless restore test", steps: [
    "Pick one person who can watch you do it, and a day this week.",
    "Choose a spare file you do not need, such as a copy of a photo. Keep real files out of it.",
    "Restore only that file, following your maker’s guide. Stop before anything is overwritten.",
    "Write down: what came back, on what date, from where, and what was not tested.",
    "Agree one if-then: “If a restore test matches, then I write down what it covered and what it did not.”",
  ], link: { href: "/guides/hacked-account-or-lost-phone", label: "Read: hacked account or lost phone" } },
  talk: ["What would you most hate to lose?", "How would you know a restore had worked?", "Facilitator: if they say “it all works”, ask “what exactly came back?” Keep it light. Stop if anyone is about to overwrite a real file."],
}, {
  id: "ending-helper-access", title: "End a helper’s access", pillar: "setup", minutes: 8,
  summary: "After this, you can ask whether help is still wanted, say how you would end it, and say what ending does not undo.",
  practice: [
    { kind: "choice", title: "The job is done", lead: "A made-up helper, Kit, set up a relative’s tablet last month. Kit still has the invitation card for helping. The relative, Ana, says: “I think we’re finished now.” What does Kit do?", options: [
      no("Leave it open, because Ana might want help again", "That would be Kit’s choice, not Ana’s. Ana’s decision to stop comes first. Ask Ana what she wants."),
      hmm("Ask Ana to say again next week whether she still wants it ended, to be sure", "Checking is kind. Ana has already said she is finished, so start by ending it."),
      ok("End the role now with Ana, then check what a new attempt would show", "Yes. It is her choice, and checking afterwards shows it worked."),
    ] },
    { kind: "read", title: "What you just did", body: [
      "The rule: ask if help is still wanted, then end it when the person says so.",
      "In a made-up card exercise, once the role ends the helper’s card shows “Access ended”. The exercise does not show what a helper may remember or have copied. That is a separate talk.",
      "On a real service, check its own instructions for ending sharing and how it shows the change took effect. Menus move, so search “sharing” or “access”. If you are unsure, keep sharing paused and look for official guidance.",
    ] },
    { kind: "choice", title: "Earlier copies", lead: "After access ends, Ana asks: “Does Kit still have my photos from the setup?”", options: [
      hmm("Say they will all be gone now", "Ending access may not remove copies already made. Say what you do not know."),
      no("Say it doesn’t matter, because access has ended and the helper has no way in now", "It matters to Ana. Ending access and earlier copies are two different questions."),
      ok("Say what ending changes (new access) and what it may not (earlier copies)", "Yes. Being clear about what you do not know is part of respecting Ana’s choice."),
    ] },
    { kind: "choice", title: "A service you don’t know", lead: "Kit helped on a different service. Its help page is unclear about how to end sharing.", options: [
      ok("Pause sharing if possible, read the official help, and ask Ana first", "Yes. Pausing is easy to undo while you look."),
      no("Guess which button ends it and click through until something changes on the screen", "A wrong click might change something Ana has not chosen. Stop and read the official help."),
      hmm("Ask Kit’s friend, who used the service once and says it was easy to end sharing", "A friend may know, but check the service’s own help too."),
    ] },
    { kind: "say", title: "Teach it back", prompt: "Say to another adult how you would end help for someone. Then finish: “If someone says they are finished with my help, then I ...” Listener: ask “what would you check afterwards?”", example: ["Example: “If someone says they are finished with my help, then I end it with them and check what a new attempt would show.”"] },
    end("ask one person you help whether they still want it.", ["Recall first: without looking, say what ending access does and does not change.", "Ask again in three months. Nothing is stored."]),
  ],
  mission: { title: "Is help still wanted?", steps: [
    "Name one person you help with a device or account, and pick a day this week.",
    "Ask them: “Do you still want my help with this?” Listen to the answer.",
    "If they say no, end it together using the service’s own instructions, and check what a new attempt would show.",
    "Say plainly what ending does not change, such as copies already made.",
    "Agree one if-then: “If someone says they are finished with my help, then I end it with them that day.”",
  ] },
  talk: ["Who helps you, and do you still want that?", "What would you want to know when help ends?", "Facilitator: if they find it awkward, say “it’s a kind question, not an accusation”. Keep it light. Stop if the person does not want to talk about it."],
}];
