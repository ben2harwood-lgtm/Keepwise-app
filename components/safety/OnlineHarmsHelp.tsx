import React from "react";
import { HELP, ONLINE_HARMS_PAGE } from "../../lib/safety/help-pages";
import { urgentLine } from "../../lib/safety/line-fixes";
import { HelpBlock } from "./HelpText";

const LINKS = {
  "Get help now": "/emergency",
  "Grooming, secret chats or pressure to meet": "/emergency#grooming",
};

/** The help at the top of /topics/online-harms. Its words are in lib/safety/help-pages.ts. */
export function OnlineHarmsHelp() {
  return [{ strong: urgentLine() }, HELP.NO_VOICE, HELP.CHECKED, { strong: HELP.PICTURE_RULE }, ONLINE_HARMS_PAGE.TELL]
    .map((block, i) => <HelpBlock key={i} block={block} page="/topics/online-harms" links={LINKS} />);
}
