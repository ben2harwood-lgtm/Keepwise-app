// Independent expectations for the public homepage. These are cues, not evidence
// that a person understood the page in five seconds or chose correctly unaided.
export const firstClicks = [
  // Red-team 18 Dec (L2): "Something has happened" is now a choice between these two routes.
  [/child is being threatened or blackmailed.*Help with threats and blackmail/i, "/emergency#child-threatened"],
  [/scammed.*The first hour/i, "/first-hour"],
  [/A first phone.*iPhone or Android.*Start the first-phone plan/i, "/start"],
  [/An AI rule.*homework.*AI and schoolwork guide/i, "/guides/ai-and-schoolwork"],
  [/Helping a relative.*call back plan.*Make the family card/i, "/code-word"],
  [/Lost phone or hacked account/i, "/guides/hacked-account-or-lost-phone"],
  [/Set up an iPad or Fire tablet/i, "/guides/tablets"],
  [/Set up a Windows laptop or PC/i, "/guides/windows-pc"],
] as const;

export const purpose = /what to check, and who to call back.*gives your household one plan/i;
export const limits = /^It isn['’]t monitoring software, emergency help, or a guarantee\.$/i;
