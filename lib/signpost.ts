import { createHash } from "node:crypto";

/**
 * THE LOCKED CRISIS-SIGNPOST CONSTANT (spec §7.5 as rewritten 2026-07-04;
 * blueprint `99` §2.3). This is the ONLY source of the emergency signpost block
 * used in generated/assembled plans.
 *
 * HARD RULES:
 *  - Hand-verified against `03_Emergency_Signpost_Screen.md` and the live
 *    sources logged in `68`/`84` (last external verification 2026-07-03).
 *  - Hash-pinned: any byte change fails `verifySignpost()` (called by the
 *    assembly/delivery path and asserted in tests), so an edit here REQUIRES
 *    re-verifying every number/URL against the live services and updating
 *    SIGNPOST_SHA256 in the same change. That friction is the point.
 *  - No template, no interpolation, no model output anywhere near this string.
 *    (Case study: the July-2026 Papyrus incident — automated checks were
 *    confidently wrong about a crisis number twice. Constants + hashes don't
 *    have bad days.)
 */
export const SIGNPOST = `**If something is happening right now:**
- **Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened.** If it isn't an emergency, call the police on **101** now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.
- **Online sexual abuse, grooming, or pressure to move to a private/secret app where you suspect grooming or sexual exploitation → CEOP**: ceop.police.uk/ceop-reporting/
- **A nude or sexual image of you that's online, if you're under 18 (including fake/AI "nudify" images) → Report Remove** (Childline + IWF): childline.org.uk
- **Any other nude or sexual image of an under-18 → police on 101**, or 999 in an emergency. If it's online and you already know the web address, tell the Internet Watch Foundation: iwf.org.uk/report. Don't open, save or share it to report it.
- **Worried about a child and not sure where to start → NSPCC Helpline 0808 800 5000** (phone Mon–Fri 10am–4pm; email help@nspcc.org.uk 11am–4pm, every day).
- **Your child wants to talk to someone → Childline 0800 1111** (free, confidential, under-19s).
These services help, advise and act. This plan does not — it points you to them.`;

/**
 * SHA-256 of SIGNPOST, pinned at last hand-verification (2026-11-20). The police line changed on 29 December 2026
 * (Astra roll-96 Q12, J01-1): "urgent but not life-threatening — 101" could send a crime in progress to 101. It is now
 * the site's shared police line, word for word (lib/safety/tool-lines.ts TOOL_SAFETY_LINES.POLICE), which matches
 * GOV.UK's contact-the-police page: 999 if a crime is happening now or someone is in immediate danger, 101 otherwise.
 * The Northern Ireland line follows the first 101, as on every page (EMERGENCY_LINES.NI_101). The other routes are
 * unchanged. The picture route changed the same day (Astra roll-107 G023): Report Remove is only for under-18s reporting an online
 * picture of themselves (iwf.org.uk/our-technology/report-remove), so everyone else is sent to the IWF's public form or the police.
 * On 1 January 2027 the CEOP route was limited to suspected grooming or sexual exploitation (Astra roll-157, CLM-433-030): CEOP's own
 * form covers sexual harm and grooming, and not other online harms.
 */
export const SIGNPOST_SHA256 =
  "2d0d3ab1b98c48fedf270cd35f7fb787a5a609b20f26203239c899105d1ea178";

export function signpostHash(): string {
  return createHash("sha256").update(SIGNPOST, "utf8").digest("hex");
}

/**
 * Throws if the signpost has drifted from its verified bytes. Call this in the
 * plan-assembly/delivery path (and at build via the test suite) so a plan can
 * NEVER ship with an unverified crisis block.
 */
export function verifySignpost(): void {
  const actual = signpostHash();
  if (actual !== SIGNPOST_SHA256) {
    throw new Error(
      `signpost integrity check failed: expected ${SIGNPOST_SHA256}, got ${actual}. ` +
        "The crisis signpost changed without re-verification — re-check every number/URL " +
        "against the live services (log in 68), then update SIGNPOST_SHA256 in the same commit.",
    );
  }
}
